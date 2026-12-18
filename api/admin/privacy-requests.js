import { db } from "hatchable";

export const access = "admin";
export const methods = ["GET"];

const TYPES = new Set(["access", "correction", "deletion", "withdraw_consent"]);
const STATUSES = new Set(["new", "verifying", "in_progress", "completed", "rejected"]);

export default async function (req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  const limitRaw = Number.parseInt(req.query?.limit || "30", 10);
  const limit = Number.isFinite(limitRaw) ? Math.max(1, Math.min(limitRaw, 100)) : 30;
  const status = typeof req.query?.status === "string" ? req.query.status : "";

  if (status && !STATUSES.has(status)) {
    return res.status(400).json({ error: "Unknown request status." });
  }

  try {
    const result = status
      ? await db.query(
          "SELECT id, name, email, request_type, details, status, created_at, updated_at FROM privacy_requests WHERE status = $1 ORDER BY created_at DESC LIMIT $2",
          [status, limit]
        )
      : await db.query(
          "SELECT id, name, email, request_type, details, status, created_at, updated_at FROM privacy_requests ORDER BY created_at DESC LIMIT $1",
          [limit]
        );

    return res.json({
      requests: result.rows,
      count: result.rows.length,
      allowed_types: Array.from(TYPES)
    });
  } catch (error) {
    console.error("privacy.admin_list.failed", {
      message: String(error?.message || "unknown").slice(0, 160)
    });
    return res.status(500).json({ error: "Privacy requests are temporarily unavailable." });
  }
}