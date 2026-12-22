import { db } from "hatchable";

export const access = "admin";
export const methods = ["GET"];

const STATUSES = new Set(["new", "verifying", "in_progress", "completed", "rejected"]);
const ID_PATTERN = /^[a-f0-9-]{32,36}$/i;

export default async function (req, res) {
  res.setHeader("Cache-Control", "no-store");

  const limitRaw = Number.parseInt(String(req.query?.limit || "20"), 10);
  const limit = Number.isFinite(limitRaw) ? Math.max(1, Math.min(limitRaw, 40)) : 20;
  const status = typeof req.query?.status === "string" ? req.query.status : "";
  const cursorCreatedAt = typeof req.query?.cursor_created_at === "string"
    ? req.query.cursor_created_at : "";
  const cursorId = typeof req.query?.cursor_id === "string" ? req.query.cursor_id : "";

  if (status && !STATUSES.has(status)) return res.status(400).json({ error: "Unknown request status." });
  if (Boolean(cursorCreatedAt) !== Boolean(cursorId) ||
      (cursorCreatedAt && !Number.isFinite(Date.parse(cursorCreatedAt))) ||
      (cursorId && !ID_PATTERN.test(cursorId))) {
    return res.status(400).json({ error: "The privacy-request page cursor is invalid. Refresh the inbox and retry." });
  }

  try {
    // Build only validated predicates, keeping the indexed cursor/status paths sargable.
    const parameters = [];
    const filters = [];
    if (status) {
      parameters.push(status);
      filters.push("pr.status = $" + parameters.length);
    }
    if (cursorCreatedAt) {
      parameters.push(cursorCreatedAt, cursorId);
      const timestampParameter = parameters.length - 1;
      filters.push("(pr.created_at, pr.id) < ($" + timestampParameter + "::timestamptz, $" + (timestampParameter + 1) + "::text)");
    }
    parameters.push(limit + 1);
    const limitPlaceholder = "$" + parameters.length;
    const where = filters.length ? "WHERE " + filters.join(" AND ") : "";

    // Page the parent records first, then fetch all related enquiries in two set-based joins.
    // This avoids one correlated enquiry lookup per privacy request and keeps the response bounded.
    const result = await db.query(
      `WITH page AS (
         SELECT pr.id, pr.name, pr.email, pr.request_type, pr.details, pr.status,
                pr.created_at, pr.updated_at, pr.identity_verified_at,
                pr.identity_verification_method, pr.export_created_at,
                pr.correction_applied_at, pr.correction_field,
                pr.response_delivered_at, pr.fulfillment_method, pr.fulfilled_at,
                pr.fulfilled_contact_id
           FROM privacy_requests pr
           ${where}
          ORDER BY pr.created_at DESC, pr.id DESC
          LIMIT ${limitPlaceholder}
       ),
       related AS (
         SELECT p.id AS privacy_id, ci.id, ci.created_at, ci.interest, ci.organization
           FROM page p
           JOIN contact_inquiries ci ON lower(ci.email) = lower(p.email)
         UNION
         SELECT p.id AS privacy_id, ci.id, ci.created_at, ci.interest, ci.organization
           FROM page p
           JOIN contact_inquiries ci ON ci.id = p.fulfilled_contact_id
       ),
       related_aggregates AS (
         SELECT privacy_id,
                json_agg(
                  json_build_object(
                    'id', id,
                    'created_at', created_at,
                    'interest', interest,
                    'organization', organization
                  ) ORDER BY created_at ASC, id ASC
                ) AS related_enquiries
           FROM related
          GROUP BY privacy_id
       )
       SELECT p.id, p.name, p.email, p.request_type, p.details, p.status,
              p.created_at, p.updated_at, p.identity_verified_at,
              p.identity_verification_method, p.export_created_at,
              p.correction_applied_at, p.correction_field,
              p.response_delivered_at, p.fulfillment_method, p.fulfilled_at,
              COALESCE(a.related_enquiries, '[]'::json) AS related_enquiries
         FROM page p
         LEFT JOIN related_aggregates a ON a.privacy_id = p.id
        ORDER BY p.created_at DESC, p.id DESC`,
      parameters
    );

    const requests = result.rows.slice(0, limit);
    const hasMore = result.rows.length > limit;
    const last = requests[requests.length - 1];
    return res.json({
      requests,
      count: requests.length,
      nextCursor: hasMore && last ? { created_at: last.created_at, id: last.id } : null
    });
  } catch (error) {
    console.error("privacy.admin_list.failed", {
      message: String(error?.message || "unknown").slice(0, 160)
    });
    return res.status(500).json({ error: "Privacy requests are temporarily unavailable." });
  }
}
