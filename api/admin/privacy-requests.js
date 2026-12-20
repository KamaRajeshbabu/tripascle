import { db } from "hatchable";

export const access = "admin";
export const methods = ["GET"];

const STATUSES = new Set(["new", "verifying", "in_progress", "completed", "rejected"]);

export default async function (req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");

  const limitRaw = Number.parseInt(req.query?.limit || "30", 10);
  const limit = Number.isFinite(limitRaw) ? Math.max(1, Math.min(limitRaw, 100)) : 30;
  const status = typeof req.query?.status === "string" ? req.query.status : "";
  if (status && !STATUSES.has(status)) return res.status(400).json({ error: "Unknown request status." });

  const columns = `
    pr.id, pr.name, pr.email, pr.request_type, pr.details, pr.status,
    pr.created_at, pr.updated_at, pr.identity_verified_at,
    pr.identity_verification_method, pr.export_created_at,
    pr.correction_applied_at, pr.correction_field,
    pr.response_delivered_at, pr.fulfillment_method, pr.fulfilled_at,
    COALESCE((
      SELECT json_agg(json_build_object(
        'id', ci.id,
        'created_at', ci.created_at,
        'interest', ci.interest,
        'organization', ci.organization
      ) ORDER BY ci.created_at ASC)
      FROM contact_inquiries ci
      WHERE lower(ci.email) = lower(pr.email) OR ci.id = pr.fulfilled_contact_id
    ), '[]'::json) AS related_enquiries
  `;

  try {
    const result = status
      ? await db.query("SELECT " + columns + " FROM privacy_requests pr WHERE pr.status = $1 ORDER BY pr.created_at DESC LIMIT $2", [status, limit])
      : await db.query("SELECT " + columns + " FROM privacy_requests pr ORDER BY pr.created_at DESC LIMIT $1", [limit]);
    return res.json({ requests: result.rows, count: result.rows.length });
  } catch (error) {
    console.error("privacy.admin_list.failed", { message: String(error?.message || "unknown").slice(0, 160) });
    return res.status(500).json({ error: "Privacy requests are temporarily unavailable." });
  }
}
