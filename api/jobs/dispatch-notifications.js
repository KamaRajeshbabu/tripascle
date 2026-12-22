import { db, email, config } from "hatchable";

export const access = "scheduler";
export const methods = ["POST"];

const BATCH_SIZE = 5;
const MAX_ATTEMPTS = 6;

export default async function (req, res) {
  res.setHeader("Cache-Control", "no-store");
  const recipient = await config.get("owner_notification_email");
  if (!recipient) {
    const counts = await db.query(
      "SELECT status, count(*)::int AS count FROM notification_outbox GROUP BY status"
    );
    return res.json({ ok: true, configured: false, dispatched: 0, queue: counts.rows });
  }

  const claimed = await db.query(
    `WITH candidates AS (
       SELECT id
         FROM notification_outbox
        WHERE ((status IN ('queued', 'retry') AND next_attempt_at <= now())
           OR (status = 'processing' AND lease_until < now()))
        ORDER BY created_at ASC
        LIMIT $1
        FOR UPDATE SKIP LOCKED
     )
     UPDATE notification_outbox AS outbox
        SET status = 'processing',
            attempts = outbox.attempts + 1,
            lease_until = now() + interval '2 minutes',
            updated_at = now()
       FROM candidates
      WHERE outbox.id = candidates.id
     RETURNING outbox.id, outbox.event_type, outbox.event_id, outbox.attempts`,
    [BATCH_SIZE]
  );

  let sent = 0;
  let skipped = 0;
  let retried = 0;
  let failed = 0;

  // Fetch all source records in two bounded queries instead of one read per queued job.
  const contactIds = claimed.rows
    .filter(job => job.event_type === "contact_inquiry")
    .map(job => job.event_id);
  const privacyIds = claimed.rows
    .filter(job => job.event_type === "privacy_request")
    .map(job => job.event_id);

  const [contactSources, privacySources] = await Promise.all([
    contactIds.length
      ? db.query(
          "SELECT id, name, email, organization, interest, created_at FROM contact_inquiries WHERE id = ANY($1::text[])",
          [contactIds]
        )
      : Promise.resolve({ rows: [] }),
    privacyIds.length
      ? db.query(
          "SELECT id, name, email, request_type, created_at FROM privacy_requests WHERE id = ANY($1::text[])",
          [privacyIds]
        )
      : Promise.resolve({ rows: [] })
  ]);

  const contactsById = new Map((contactSources.rows || []).map(row => [row.id, row]));
  const privacyById = new Map((privacySources.rows || []).map(row => [row.id, row]));

  for (const job of claimed.rows) {
    try {
      let subject = "";
      let textBody = "";
      let htmlBody = "";

      if (job.event_type === "contact_inquiry") {
        const row = contactsById.get(job.event_id);
        if (!row) {
          await markSkipped(job.id, "source_record_missing");
          skipped += 1;
          continue;
        }
        const reference = row.id.slice(0, 8);
        subject = "New TRIPASCLE enquiry · " + reference;
        textBody = [
          "A new TRIPASCLE enquiry is waiting in the owner inbox.",
          "Reference: " + reference,
          "Name: " + row.name,
          "Email: " + row.email,
          "Organisation: " + (row.organization || "Not provided"),
          "Interest: " + row.interest,
          "Received: " + row.created_at,
          "",
          "Open the authenticated owner inbox to review the message."
        ].join("\n");
        htmlBody = "<h2>New TRIPASCLE enquiry</h2><p><strong>Reference:</strong> " + escapeHtml(reference) +
          "</p><p><strong>Name:</strong> " + escapeHtml(row.name) +
          "<br><strong>Email:</strong> " + escapeHtml(row.email) +
          "<br><strong>Organisation:</strong> " + escapeHtml(row.organization || "Not provided") +
          "<br><strong>Interest:</strong> " + escapeHtml(row.interest) +
          "</p><p>Open the authenticated owner inbox to review the message.</p>";
      } else if (job.event_type === "privacy_request") {
        const row = privacyById.get(job.event_id);
        if (!row) {
          await markSkipped(job.id, "source_record_missing");
          skipped += 1;
          continue;
        }
        const reference = row.id.slice(0, 8);
        subject = "New TRIPASCLE privacy request · " + reference;
        textBody = [
          "A privacy request is waiting in the authenticated owner inbox.",
          "Reference: " + reference,
          "Requester: " + row.name,
          "Email: " + row.email,
          "Request type: " + row.request_type,
          "Received: " + row.created_at,
          "",
          "Verify the requester's identity through an appropriate channel before taking action."
        ].join("\n");
        htmlBody = "<h2>New TRIPASCLE privacy request</h2><p><strong>Reference:</strong> " + escapeHtml(reference) +
          "</p><p><strong>Requester:</strong> " + escapeHtml(row.name) +
          "<br><strong>Email:</strong> " + escapeHtml(row.email) +
          "<br><strong>Request type:</strong> " + escapeHtml(row.request_type) +
          "</p><p>Verify identity before taking action in the authenticated owner inbox.</p>";
      } else {
        await markSkipped(job.id, "unsupported_event_type");
        skipped += 1;
        continue;
      }

      await email.send({ to: recipient, subject, text: textBody, html: htmlBody });
      await db.query(
        "UPDATE notification_outbox SET status = 'sent', sent_at = now(), lease_until = NULL, last_error = NULL, updated_at = now() WHERE id = $1 AND status = 'processing'",
        [job.id]
      );
      sent += 1;
    } catch (error) {
      const terminal = job.attempts >= MAX_ATTEMPTS;
      const retryMinutes = Math.min(1440, 5 * Math.pow(2, Math.max(0, job.attempts - 1)));
      await db.query(
        "UPDATE notification_outbox SET status = $1, next_attempt_at = now() + ($2::int * interval '1 minute'), lease_until = NULL, last_error = $3, updated_at = now() WHERE id = $4 AND status = 'processing'",
        [terminal ? "failed" : "retry", retryMinutes, safeErrorCode(error), job.id]
      );
      if (terminal) failed += 1;
      else retried += 1;
    }
  }

  const counts = await db.query(
    "SELECT status, count(*)::int AS count FROM notification_outbox GROUP BY status"
  );
  return res.json({
    ok: true,
    configured: true,
    claimed: claimed.rows.length,
    sent,
    skipped,
    retried,
    failed,
    queue: counts.rows
  });
}

async function markSkipped(id, reason) {
  await db.query(
    "UPDATE notification_outbox SET status = 'skipped', last_error = $1, lease_until = NULL, updated_at = now() WHERE id = $2",
    [reason, id]
  );
}

function safeErrorCode(error) {
  const message = String(error?.message || "");
  if (/allowlist|not allowed|recipient/i.test(message)) return "recipient_not_permitted_by_email_provider";
  if (/rate|quota|limit/i.test(message)) return "provider_rate_or_quota_limit";
  return "provider_delivery_error";
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}
