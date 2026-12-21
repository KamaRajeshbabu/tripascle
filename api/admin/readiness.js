import { db, storage, config } from "hatchable";

export const access = "admin";
export const methods = ["GET"];

const MAX_VERIFY_FILES = 250;

function validRetentionDays(value) {
  const number = Number(value);
  return Number.isInteger(number) && number >= 30 && number <= 3650;
}

async function sha256(value) {
  const bytes = typeof value === "string" ? new TextEncoder().encode(value) : value;
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map(byte => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function verifyLatestBackup(row) {
  if (!row) {
    return { status: "blocked", detail: "No completed backup is recorded." };
  }

  try {
    const stored = await storage.get(row.storage_key);
    if (!stored?.buffer) {
      return { status: "blocked", detail: "The latest backup manifest cannot be read." };
    }

    const manifestText = new TextDecoder().decode(stored.buffer);
    const manifestHashValid = (await sha256(manifestText)) === row.checksum_sha256;
    if (!manifestHashValid) {
      return { status: "blocked", detail: "The manifest SHA-256 checksum does not match the database record." };
    }

    const manifest = JSON.parse(manifestText);
    if (manifest.format !== "tripascle-postgres-export" ||
        !manifest.tables || typeof manifest.tables !== "object" ||
        !Array.isArray(manifest.files)) {
      return { status: "blocked", detail: "The backup manifest format is invalid." };
    }

    if (manifest.files.length > MAX_VERIFY_FILES) {
      return {
        status: "pending",
        detail: "The manifest is valid, but it has more than " + MAX_VERIFY_FILES +
          " parts. Full file verification is deferred to avoid a long admin request.",
        filesExpected: manifest.files.length
      };
    }

    const counts = {};
    let verifiedFiles = 0;
    for (const file of manifest.files) {
      if (!file || typeof file.key !== "string" || !file.key.startsWith("backups/") ||
          typeof file.table !== "string" || typeof file.sha256 !== "string") {
        return { status: "blocked", detail: "A backup part entry is malformed." };
      }

      const partStored = await storage.get(file.key);
      if (!partStored?.buffer) {
        return { status: "blocked", detail: "A backup data part is missing: " + file.table + " / " + file.page };
      }

      const partText = new TextDecoder().decode(partStored.buffer);
      if ((await sha256(partText)) !== file.sha256) {
        return { status: "blocked", detail: "A backup data part checksum failed: " + file.table + " / " + file.page };
      }

      let part;
      try {
        part = JSON.parse(partText);
      } catch (_) {
        return { status: "blocked", detail: "A backup data part is not valid JSON." };
      }

      const rows = Array.isArray(part.rows) ? part.rows : null;
      if (part.table !== file.table || !rows || rows.length !== file.row_count) {
        return { status: "blocked", detail: "A backup data part row count or table identity does not match." };
      }

      counts[file.table] = (counts[file.table] || 0) + rows.length;
      verifiedFiles += 1;
    }

    for (const [table, entry] of Object.entries(manifest.tables)) {
      const expected = Number(entry?.row_count);
      const actual = counts[table] || 0;
      if (!Number.isInteger(expected) || expected < 0 || expected !== actual) {
        return { status: "blocked", detail: "The exported row count does not reconcile for " + table + "." };
      }
    }

    return {
      status: "pass",
      detail: "Manifest and all stored parts passed SHA-256 and row-count checks.",
      filesExpected: manifest.files.length,
      filesVerified: verifiedFiles,
      tables: Object.keys(manifest.tables).length,
      rowCounts: manifest.tables
    };
  } catch (error) {
    console.error("admin.readiness.backup_verification_failed", {
      message: String(error?.message || "unknown").slice(0, 160)
    });
    return { status: "blocked", detail: "Backup integrity verification could not be completed." };
  }
}

export default async function (req, res) {
  res.setHeader("Cache-Control", "no-store");

  try {
    const [
      database,
      backupResult,
      queueResult,
      recipient,
      siteKey,
      secret,
      contactRetention,
      privacyRetention
    ] = await Promise.all([
      db.query("SELECT now() AS checked_at"),
      db.query("SELECT id, storage_key, checksum_sha256, created_at FROM backup_runs WHERE status = 'complete' ORDER BY created_at DESC LIMIT 1"),
      db.query("SELECT status, count(*)::int AS count FROM notification_outbox GROUP BY status ORDER BY status"),
      config.get("owner_notification_email"),
      config.get("turnstile_site_key"),
      config.get("TURNSTILE_SECRET"),
      config.get("contact_retention_days"),
      config.get("privacy_retention_days")
    ]);

    const latest = backupResult.rows[0] || null;
    const backupAgeMinutes = latest
      ? Math.max(0, Math.floor((Date.now() - new Date(latest.created_at).getTime()) / 60000))
      : null;
    const backupIntegrity = await verifyLatestBackup(latest);
    const backupFresh = backupAgeMinutes !== null && backupAgeMinutes <= 36 * 60;
    const backupPass = backupFresh && backupIntegrity.status === "pass";
    const turnstileReady = Boolean(siteKey && secret);
    const notificationsReady = Boolean(recipient);
    const retentionReady = validRetentionDays(contactRetention) && validRetentionDays(privacyRetention);

    const queue = Object.fromEntries(queueResult.rows.map(row => [row.status, row.count]));
    const queuedNotifications = (queue.queued || 0) + (queue.retry || 0) + (queue.processing || 0);
    const failedNotifications = queue.failed || 0;

    const checks = [
      {
        id: "hero_video",
        label: "Homepage Earth video asset",
        status: "blocked",
        detail: "The homepage references /hero-earth-loop.mp4, but the MP4 is not present in the current project file inventory. The source and optimized export are available in the Library; the Hatchable transfer has not completed. Upload and verify the media asset before launch."
      },
      {
        id: "database",
        label: "PostgreSQL connectivity",
        status: "pass",
        detail: "The project database responded to a live query."
      },
      {
        id: "backup",
        label: "Latest backup freshness and integrity",
        status: backupPass ? "pass" : backupIntegrity.status === "pending" ? "pending" : "blocked",
        detail: latest
          ? "Latest completed backup: " + backupAgeMinutes + " minutes old. " + backupIntegrity.detail
          : backupIntegrity.detail
      },
      {
        id: "restore",
        label: "Isolated restore drill",
        status: "blocked",
        detail: "Not completed. Restore the export into a separate PostgreSQL environment, reconcile all tables, and test application recovery."
      },
      {
        id: "turnstile",
        label: "Cloudflare Turnstile",
        status: turnstileReady ? "pass" : "blocked",
        detail: turnstileReady
          ? "Both the public site key and server verification secret are configured."
          : "Owner action: add the Cloudflare Turnstile site key and TURNSTILE_SECRET in Hatchable project settings. Public form submissions are fail-closed until both exist."
      },
      {
        id: "notifications",
        label: "Owner email notifications",
        status: notificationsReady && queuedNotifications === 0 && failedNotifications === 0 ? "pass" : "blocked",
        detail: notificationsReady
          ? "Recipient configured. Pending queue: " + queuedNotifications + "; failed: " + failedNotifications + "."
          : "No owner notification recipient is configured. Pending queue: " + queuedNotifications + ". Set owner_notification_email; queued events are retained."
      },
      {
        id: "retention",
        label: "Approved personal-data retention",
        status: retentionReady ? "pass" : "pending",
        detail: retentionReady
          ? "Contact and privacy retention periods are configured within the allowed 30–3650 day range."
          : "Owner/legal decision required before enabling automated deletion or redaction. No retention period has been assumed."
      },
      {
        id: "monitoring",
        label: "External monitoring and alerting",
        status: "pending",
        detail: "A health endpoint exists, but no independent monitor or alert destination has been confirmed."
      },
      {
        id: "edge",
        label: "WAF and abuse protection",
        status: "pending",
        detail: "Application controls include same-origin validation, honeypots, idempotency and per-email quotas. Trusted IP-based throttling and provider WAF policy have not been verified."
      },
      {
        id: "legal",
        label: "Legal and vendor review",
        status: "pending",
        detail: "Confirm the contracting entity, address, privacy contact, processor terms, sub-processors, cross-border data details and asset/font rights."
      },
      {
        id: "visibility",
        label: "Public launch visibility",
        status: "pending",
        detail: "This project is currently Personal/private. The owner must change Settings → Sharing to Public when ready; a preview link is not a public launch."
      }
    ];

    const blockerCount = checks.filter(check => check.status === "blocked").length;
    const pendingCount = checks.filter(check => check.status === "pending").length;

    return res.json({
      generated_at: database.rows[0].checked_at,
      launch_ready: blockerCount === 0 && pendingCount === 0,
      blocker_count: blockerCount,
      pending_count: pendingCount,
      checks,
      backup: {
        latest_created_at: latest?.created_at || null,
        age_minutes: backupAgeMinutes,
        integrity: backupIntegrity,
        completed_count: Number((await db.query("SELECT count(*)::int AS count FROM backup_runs WHERE status = 'complete'")).rows[0]?.count || 0)
      },
      notifications: {
        configured: notificationsReady,
        pending: queuedNotifications,
        failed: failedNotifications,
        by_status: queue
      }
    });
  } catch (error) {
    console.error("admin.readiness.failed", {
      message: String(error?.message || "unknown").slice(0, 160)
    });
    return res.status(500).json({ error: "Launch readiness could not be calculated. Refresh and retry." });
  }
}
