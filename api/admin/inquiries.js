import { db } from "hatchable";

export const access = "admin";
export const methods = ["GET"];

const ID_PATTERN = /^[a-f0-9-]{32,36}$/i;

export default async function (req, res) {
  res.setHeader("Cache-Control", "no-store");
  try {
    const rawLimit = Number.parseInt(String(req.query?.limit || "30"), 10);
    const limit = Number.isFinite(rawLimit) ? Math.min(50, Math.max(1, rawLimit)) : 30;
    const cursorCreatedAt = typeof req.query?.cursor_created_at === "string"
      ? req.query.cursor_created_at : "";
    const cursorId = typeof req.query?.cursor_id === "string" ? req.query.cursor_id : "";

    if (Boolean(cursorCreatedAt) !== Boolean(cursorId) ||
        (cursorCreatedAt && !Number.isFinite(Date.parse(cursorCreatedAt))) ||
        (cursorId && !ID_PATTERN.test(cursorId))) {
      return res.status(400).json({ error: "The enquiry page cursor is invalid. Refresh the inbox and retry." });
    }

    const parameters = [];
    let cursorFilter = "";
    if (cursorCreatedAt) {
      parameters.push(cursorCreatedAt, cursorId);
      cursorFilter = "WHERE (created_at, id) < ($1::timestamptz, $2::text)";
    }
    parameters.push(limit + 1);
    const limitPlaceholder = "$" + parameters.length;

    const { rows } = await db.query(
      `SELECT id, name, email, organization, interest, message, status,
              privacy_notice_version, marketing_consent, created_at, updated_at
         FROM contact_inquiries
         ${cursorFilter}
        ORDER BY created_at DESC, id DESC
        LIMIT ${limitPlaceholder}`,
      parameters
    );

    const inquiries = rows.slice(0, limit);
    const hasMore = rows.length > limit;
    const last = inquiries[inquiries.length - 1];
    return res.json({
      inquiries,
      nextCursor: hasMore && last ? { created_at: last.created_at, id: last.id } : null
    });
  } catch (error) {
    console.error("admin.inquiries.list.failed", {
      message: String(error?.message || "unknown").slice(0, 160)
    });
    return res.status(500).json({ error: "The enquiry inbox could not be loaded. Try again." });
  }
}
