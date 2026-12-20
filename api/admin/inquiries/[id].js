import { db } from "hatchable";

export const access = "admin";
export const methods = ["PATCH", "PUT", "DELETE"];

export default async function (req, res) {
  setHeaders(res);
  const id = String(req.params?.id || "");
  if (!isUuid(id)) return res.status(404).json({ error: "Enquiry not found." });

  try {
    if (req.method === "PATCH" || req.method === "PUT") {
      const status = req.body?.status;
      if (!["new", "in_progress", "resolved"].includes(status)) {
        return res.status(400).json({ error: "Choose a valid enquiry status." });
      }
      const updated = await db.query(
        "WITH changed AS (UPDATE contact_inquiries SET status = $1, updated_at = now() WHERE id = $2 RETURNING id, status), audited AS (INSERT INTO admin_audit_logs (actor_id, action, entity_type, entity_id) SELECT $3, $4, $5, id FROM changed RETURNING entity_id) SELECT changed.id, changed.status FROM changed JOIN audited ON audited.entity_id = changed.id",
        [status, id, String(req.member.id), "inquiry.status_changed", "contact_inquiry"]
      );
      if (!updated.rows.length) return res.status(404).json({ error: "Enquiry not found." });
      console.log("admin.inquiry.status_changed", { actorId: String(req.member.id), inquiryId: id, status });
      return res.json({ ok: true, inquiry: updated.rows[0] });
    }

    const deleted = await db.query(
      "WITH removed AS (DELETE FROM contact_inquiries WHERE id = $1 RETURNING id), outbox_removed AS (DELETE FROM notification_outbox WHERE event_type = 'contact_inquiry' AND event_id IN (SELECT id FROM removed) RETURNING id), audited AS (INSERT INTO admin_audit_logs (actor_id, action, entity_type, entity_id) SELECT $2, $3, $4, id FROM removed RETURNING entity_id) SELECT removed.id FROM removed JOIN audited ON audited.entity_id = removed.id",
      [id, String(req.member.id), "inquiry.deleted", "contact_inquiry"]
    );
    if (!deleted.rows.length) return res.status(404).json({ error: "Enquiry not found." });
    console.log("admin.inquiry.deleted", { actorId: String(req.member.id), inquiryId: id });
    return res.json({ ok: true });
  } catch (error) {
    console.error("admin.inquiry.mutation.failed", { message: String(error?.message || "unknown").slice(0, 160) });
    return res.status(500).json({ error: "The enquiry could not be updated. Try again." });
  }
}

function isUuid(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function setHeaders(res) {
  res.setHeader("Cache-Control", "no-store");
}