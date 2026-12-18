import { db } from "hatchable";

export const access = "admin";
export const methods = ["PATCH", "PUT"];

export default async function (req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");

  const id = String(req.params?.id || "");
  const status = req.body?.status;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    return res.status(404).json({ error: "Privacy request not found." });
  }
  if (!["verifying", "in_progress", "completed", "rejected"].includes(status)) {
    return res.status(400).json({ error: "Choose a valid privacy request status." });
  }

  try {
    const current = await db.query(
      "SELECT id, email, request_type, status FROM privacy_requests WHERE id = $1",
      [id]
    );
    const request = current.rows[0];
    if (!request) return res.status(404).json({ error: "Privacy request not found." });

    if (request.request_type === "withdraw_consent" && status === "completed") {
      const tx = await db.transaction([
        { sql: "UPDATE contact_inquiries SET marketing_consent = false, marketing_consent_at = NULL, updated_at = now() WHERE lower(email) = lower($1)", params: [request.email] },
        { sql: "UPDATE privacy_requests SET status = 'completed', updated_at = now() WHERE id = $1", params: [id] },
        { sql: "INSERT INTO admin_audit_logs (actor_id, action, entity_type, entity_id) VALUES ($1, $2, $3, $4)", params: [String(req.member.id), "privacy.marketing_consent_withdrawn", "privacy_request", id] }
      ]);
      console.log("admin.privacy.marketing_consent_withdrawn", {
        actorId: String(req.member.id),
        requestId: id,
        updatedEnquiries: tx.results[0].rowCount
      });
      return res.json({ ok: true, updatedEnquiries: tx.results[0].rowCount });
    }

    if (request.request_type === "deletion" && status === "completed") {
      // The owner must verify the requester before selecting Completed.
      // Delete matching enquiry records, redact the request record, and write
      // an audit row atomically; never log the email or message content.
      const tx = await db.transaction([
        { sql: "DELETE FROM contact_inquiries WHERE lower(email) = lower($1)", params: [request.email] },
        { sql: "UPDATE privacy_requests SET name = '[redacted]', email = 'redacted+' || id || '@invalid.local', details = '[redacted]', status = 'completed', updated_at = now() WHERE id = $1", params: [id] },
        { sql: "INSERT INTO admin_audit_logs (actor_id, action, entity_type, entity_id) VALUES ($1, $2, $3, $4)", params: [String(req.member.id), "privacy.deletion_completed", "privacy_request", id] }
      ]);
      console.log("admin.privacy.deletion_completed", { actorId: String(req.member.id), requestId: id, deletedEnquiries: tx.results[0].rowCount });
      return res.json({ ok: true, deletedEnquiries: tx.results[0].rowCount, redacted: true });
    }

    await db.transaction([
      { sql: "UPDATE privacy_requests SET status = $1, updated_at = now() WHERE id = $2", params: [status, id] },
      { sql: "INSERT INTO admin_audit_logs (actor_id, action, entity_type, entity_id) VALUES ($1, $2, $3, $4)", params: [String(req.member.id), "privacy_request.status_changed", "privacy_request", id] }
    ]);
    console.log("admin.privacy_request.status_changed", { actorId: String(req.member.id), requestId: id, status });
    return res.json({ ok: true, status });
  } catch (error) {
    console.error("admin.privacy_request.mutation.failed", { message: String(error?.message || "unknown").slice(0, 160) });
    return res.status(500).json({ error: "The privacy request could not be updated. Try again." });
  }
}