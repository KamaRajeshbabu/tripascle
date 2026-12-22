import { db, storage, config } from "hatchable";

export const access = "scheduler";
export const methods = ["POST"];

function validDays(value) {
  const number = Number(value);
  return Number.isInteger(number) && number >= 30 && number <= 3650 ? number : null;
}

export default async function (req, res) {
  res.setHeader("Cache-Control", "no-store");
  const [contactRaw, privacyRaw] = await Promise.all([
    config.get("contact_retention_days"),
    config.get("privacy_retention_days")
  ]);
  const contactDays = validDays(contactRaw);
  const privacyDays = validDays(privacyRaw);

  let expiredExports = 0;
  const exports = await db.query(
    "SELECT id, export_storage_key FROM privacy_requests WHERE export_storage_key IS NOT NULL AND export_created_at < now() - interval '1 day' ORDER BY export_created_at ASC LIMIT 50"
  );
  for (const row of exports.rows) {
    try {
      await storage.del(row.export_storage_key);
      const cleared = await db.query(
        "UPDATE privacy_requests SET export_storage_key = NULL, export_created_at = NULL, export_checksum_sha256 = NULL, updated_at = now() WHERE id = $1 AND export_storage_key = $2",
        [row.id, row.export_storage_key]
      );
      if (cleared.rowCount) expiredExports += 1;
    } catch (_) {
      // Keep the storage key so a later hourly run can retry cleanup.
    }
  }

  let purgedEnquiries = 0;
  if (contactDays) {
    const result = await db.query(
      `WITH removed AS (
         DELETE FROM contact_inquiries
          WHERE status = 'resolved'
            AND created_at < now() - ($1::int * interval '1 day')
            AND NOT EXISTS (SELECT 1 FROM privacy_requests pr WHERE lower(pr.email) = lower(contact_inquiries.email) AND pr.status NOT IN ('completed', 'rejected'))
          RETURNING id
       ), outbox_removed AS (
         DELETE FROM notification_outbox
          WHERE event_type = 'contact_inquiry'
            AND event_id IN (SELECT id FROM removed)
          RETURNING id
       ), audited AS (
         INSERT INTO admin_audit_logs (actor_id, action, entity_type, entity_id)
         SELECT 'scheduler', 'contact.retention_purged', 'contact_inquiry', id
           FROM removed
         RETURNING entity_id
       )
       SELECT count(*)::int AS count FROM removed`,
      [contactDays]
    );
    purgedEnquiries = result.rows[0]?.count || 0;
  }

  let redactedPrivacyRequests = 0;
  if (privacyDays) {
    const result = await db.query(
      `WITH redacted AS (
         UPDATE privacy_requests
            SET name = '[redacted]',
                email = 'redacted+' || id || '@invalid.local',
                details = '[redacted]',
                idempotency_key = NULL,
                export_storage_key = NULL,
                export_created_at = NULL,
                export_checksum_sha256 = NULL,
                identity_verification_method = NULL,
                correction_field = NULL,
                fulfilled_contact_id = NULL,
                fulfillment_note = '[redacted]',
                updated_at = now()
          WHERE status IN ('completed', 'rejected')
            AND created_at < now() - ($1::int * interval '1 day')
            AND export_storage_key IS NULL
          RETURNING id
       ), outbox_removed AS (
         DELETE FROM notification_outbox
          WHERE event_type = 'privacy_request'
            AND event_id IN (SELECT id FROM redacted)
          RETURNING id
       ), audited AS (
         INSERT INTO admin_audit_logs (actor_id, action, entity_type, entity_id)
         SELECT 'scheduler', 'privacy.retention_redacted', 'privacy_request', id
           FROM redacted
         RETURNING entity_id
       )
       SELECT count(*)::int AS count FROM redacted`,
      [privacyDays]
    );
    redactedPrivacyRequests = result.rows[0]?.count || 0;
  }

  // Aggregate performance telemetry is operational data, not customer content.
  // Keep a bounded 90-day window to prevent daily metric buckets growing indefinitely.
  let prunedPerformanceDays = 0;
  try {
    const pruned = await db.query(
      "DELETE FROM web_vitals_daily WHERE viewed_on < current_date - interval '90 days'"
    );
    prunedPerformanceDays = Number(pruned.rowCount || 0);
  } catch (error) {
    // Older deployments may not have the telemetry migration yet.
    if (!/web_vitals_daily/i.test(String(error?.message || ""))) throw error;
  }

  console.log("retention.completed", {
    contactRetentionConfigured: Boolean(contactDays),
    privacyRetentionConfigured: Boolean(privacyDays),
    expiredExports,
    purgedEnquiries,
    redactedPrivacyRequests,
    prunedPerformanceDays
  });
  return res.json({
    ok: true,
    contactRetentionDays: contactDays,
    privacyRetentionDays: privacyDays,
    expiredExports,
    purgedEnquiries,
    redactedPrivacyRequests,
    note: "Unconfigured retention periods do not trigger record deletion. Private access exports are eligible for deletion after 24 hours; the cleanup runs hourly."
  });
}
