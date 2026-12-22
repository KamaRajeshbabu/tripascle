import { db, storage } from "hatchable";

export const access = "scheduler";
export const methods = ["POST"];

const PAGE_SIZE = 300;
const MAX_PAGES_PER_TABLE = 2000;

async function pruneOneExpiredBackup() {
  try {
    const expired = await db.query(
      "SELECT id, storage_key FROM backup_runs WHERE status = 'complete' AND created_at < now() - interval '30 days' ORDER BY created_at ASC LIMIT 1"
    );
    const backup = expired.rows[0];
    if (!backup) return;

    const stored = await storage.get(backup.storage_key);
    if (!stored?.buffer) throw new Error("Expired backup manifest is unavailable.");

    const manifest = JSON.parse(new TextDecoder().decode(stored.buffer));
    const files = Array.isArray(manifest.files) ? manifest.files : [];
    for (const file of files) {
      if (typeof file.key === "string" && file.key.startsWith("backups/")) {
        await storage.del(file.key);
      }
    }
    await storage.del(backup.storage_key);
    await db.query(
      "DELETE FROM backup_runs WHERE id = $1 AND status = 'complete'",
      [backup.id]
    );
    console.log("backup.retention.pruned", { backupId: backup.id, fileCount: files.length });
  } catch (error) {
    console.warn("backup.retention.prune_failed", {
      message: String(error?.message || "unknown").slice(0, 160)
    });
  }
}

async function sha256(value) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map(byte => byte.toString(16).padStart(2, "0"))
    .join("");
}

export default async function (req, res) {
  const startedAt = new Date().toISOString();
  const runKey = startedAt.replace(/[:.]/g, "-");
  const prefix = "backups/" + runKey + "/";
  const manifest = {
    format: "tripascle-postgres-export",
    schema_version: 1,
    snapshot_started_at: startedAt,
    tables: {},
    files: []
  };

  const specs = [
    {
      name: "contact_inquiries",
      first: "SELECT id, name, email, organization, interest, message, created_at, status, updated_at, privacy_consent, privacy_notice_version, privacy_consent_at, privacy_consent_purpose_hash, marketing_consent, marketing_consent_at FROM contact_inquiries WHERE created_at <= $1::timestamptz ORDER BY created_at, id LIMIT $2",
      next: "SELECT id, name, email, organization, interest, message, created_at, status, updated_at, privacy_consent, privacy_notice_version, privacy_consent_at, privacy_consent_purpose_hash, marketing_consent, marketing_consent_at FROM contact_inquiries WHERE created_at <= $1::timestamptz AND (created_at, id) > ($2::timestamptz, $3) ORDER BY created_at, id LIMIT $4",
      cursor: row => [row.created_at, row.id]
    },
    {
      name: "privacy_requests",
      first: "SELECT id, name, email, request_type, details, status, created_at, updated_at, idempotency_key, identity_verified_at, export_storage_key, export_created_at, export_checksum_sha256, identity_verification_method, correction_applied_at, correction_field, fulfilled_contact_id, response_delivered_at, fulfillment_method, fulfillment_note, fulfilled_at FROM privacy_requests WHERE created_at <= $1::timestamptz ORDER BY created_at, id LIMIT $2",
      next: "SELECT id, name, email, request_type, details, status, created_at, updated_at, idempotency_key, identity_verified_at, export_storage_key, export_created_at, export_checksum_sha256, identity_verification_method, correction_applied_at, correction_field, fulfilled_contact_id, response_delivered_at, fulfillment_method, fulfillment_note, fulfilled_at FROM privacy_requests WHERE created_at <= $1::timestamptz AND (created_at, id) > ($2::timestamptz, $3) ORDER BY created_at, id LIMIT $4",
      cursor: row => [row.created_at, row.id]
    },
    {
      name: "notification_outbox",
      first: "SELECT id, event_type, event_id, status, attempts, next_attempt_at, lease_until, sent_at, last_error, created_at, updated_at FROM notification_outbox WHERE created_at <= $1::timestamptz ORDER BY created_at, id LIMIT $2",
      next: "SELECT id, event_type, event_id, status, attempts, next_attempt_at, lease_until, sent_at, last_error, created_at, updated_at FROM notification_outbox WHERE created_at <= $1::timestamptz AND (created_at, id) > ($2::timestamptz, $3) ORDER BY created_at, id LIMIT $4",
      cursor: row => [row.created_at, row.id]
    },
    {
      name: "page_analytics",
      first: "SELECT page_path, viewed_on, view_count, updated_at FROM page_analytics WHERE updated_at <= $1::timestamptz ORDER BY viewed_on, page_path LIMIT $2",
      next: "SELECT page_path, viewed_on, view_count, updated_at FROM page_analytics WHERE updated_at <= $1::timestamptz AND (viewed_on, page_path) > ($2::date, $3) ORDER BY viewed_on, page_path LIMIT $4",
      cursor: row => [row.viewed_on, row.page_path]
    },
    {
      name: "admin_audit_logs",
      first: "SELECT id, actor_id, action, entity_type, entity_id, created_at FROM admin_audit_logs WHERE created_at <= $1::timestamptz ORDER BY created_at, id LIMIT $2",
      next: "SELECT id, actor_id, action, entity_type, entity_id, created_at FROM admin_audit_logs WHERE created_at <= $1::timestamptz AND (created_at, id) > ($2::timestamptz, $3) ORDER BY created_at, id LIMIT $4",
      cursor: row => [row.created_at, row.id]
    },
    {
      name: "backup_runs",
      first: "SELECT id, storage_key, checksum_sha256, row_counts, status, created_at FROM backup_runs WHERE created_at <= $1::timestamptz ORDER BY created_at, id LIMIT $2",
      next: "SELECT id, storage_key, checksum_sha256, row_counts, status, created_at FROM backup_runs WHERE created_at <= $1::timestamptz AND (created_at, id) > ($2::timestamptz, $3) ORDER BY created_at, id LIMIT $4",
      cursor: row => [row.created_at, row.id]
    },
    {
      name: "web_vitals_daily",
      first: "SELECT page_path, viewed_on, metric_name, bucket, sample_count, updated_at FROM web_vitals_daily WHERE updated_at <= $1::timestamptz ORDER BY viewed_on, page_path, metric_name, bucket LIMIT $2",
      next: "SELECT page_path, viewed_on, metric_name, bucket, sample_count, updated_at FROM web_vitals_daily WHERE updated_at <= $1::timestamptz AND (viewed_on, page_path, metric_name, bucket) > ($2::date, $3, $4, $5) ORDER BY viewed_on, page_path, metric_name, bucket LIMIT $6",
      cursor: row => [row.viewed_on, row.page_path, row.metric_name, row.bucket]
    }
  ];

  try {
    for (const spec of specs) {
      let cursor = null;
      let page = 0;
      let rowCount = 0;

      while (true) {
        if (page >= MAX_PAGES_PER_TABLE) {
          throw new Error("Backup safety page limit reached for " + spec.name);
        }

        const result = cursor
          ? await db.query(spec.next, [startedAt, cursor[0], cursor[1], PAGE_SIZE])
          : await db.query(spec.first, [startedAt, PAGE_SIZE]);
        const rows = result.rows || [];
        if (rows.length === 0) break;

        const pageNumber = page + 1;
        const content = JSON.stringify({
          table: spec.name,
          snapshot_started_at: startedAt,
          page: pageNumber,
          rows
        });
        const checksum = await sha256(content);
        const key = prefix + spec.name + "/part-" + String(pageNumber).padStart(4, "0") + ".json";
        await storage.put(key, new TextEncoder().encode(content), "application/json");

        manifest.files.push({
          key,
          table: spec.name,
          page: pageNumber,
          row_count: rows.length,
          sha256: checksum
        });
        rowCount += rows.length;
        cursor = spec.cursor(rows[rows.length - 1]);
        page += 1;

        if (rows.length < PAGE_SIZE) break;
      }

      manifest.tables[spec.name] = {
        row_count: rowCount,
        pages: page
      };
    }

    const manifestText = JSON.stringify(manifest);
    const checksum = await sha256(manifestText);
    await storage.put(prefix + "manifest.json", new TextEncoder().encode(manifestText), "application/json");

    const inserted = await db.query(
      "INSERT INTO backup_runs (storage_key, checksum_sha256, row_counts, status) VALUES ($1, $2, $3::jsonb, 'complete') RETURNING id",
      [prefix + "manifest.json", checksum, JSON.stringify(manifest.tables)]
    );

    console.log("backup.completed", {
      backup_id: inserted.rows[0].id,
      tables: Object.keys(manifest.tables).length,
      files: manifest.files.length,
      checksum
    });
    await pruneOneExpiredBackup();
    return res.json({
      ok: true,
      backup_id: inserted.rows[0].id,
      storage_key: prefix + "manifest.json",
      checksum_sha256: checksum,
      tables: manifest.tables,
      file_count: manifest.files.length
    });
  } catch (error) {
    const message = String(error?.message || "unknown backup error").slice(0, 200);
    console.error("backup.failed", { storage_key: prefix, message });
    try {
      await db.query(
        "INSERT INTO backup_runs (storage_key, checksum_sha256, row_counts, status) VALUES ($1, 'failed', $2::jsonb, 'failed')",
        [prefix + "INCOMPLETE", JSON.stringify({ error: message })]
      );
    } catch (recordError) {
      console.error("backup.failure_record_failed", {
        message: String(recordError?.message || "unknown").slice(0, 160)
      });
    }
    return res.status(500).json({ error: "The database export did not complete. No successful backup was recorded." });
  }
}