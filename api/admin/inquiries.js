import { db } from "hatchable";

export const access = "admin";
export const methods = ["GET"];

export default async function (req, res) {
  setHeaders(res);
  try {
    const rawLimit = Number.parseInt(String(req.query?.limit || "50"), 10);
    const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, rawLimit)) : 50;
    const { rows } = await db.query(
      "SELECT id, name, email, organization, interest, message, status, privacy_consent, privacy_notice_version, marketing_consent, created_at, updated_at FROM contact_inquiries ORDER BY created_at DESC, id DESC LIMIT $1",
      [limit]
    );
    return res.json({ inquiries: rows });
  } catch (error) {
    console.error("admin.inquiries.list.failed", { message: String(error?.message || "unknown").slice(0, 160) });
    return res.status(500).json({ error: "The enquiry inbox could not be loaded. Try again." });
  }
}

function setHeaders(res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
}