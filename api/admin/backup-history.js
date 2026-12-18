import { db } from "hatchable";

export const access = "admin";
export const methods = ["GET"];

export default async function (req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  try {
    const result = await db.query(
      "SELECT id, storage_key, checksum_sha256, row_counts, status, created_at FROM backup_runs ORDER BY created_at DESC LIMIT 30"
    );
    return res.json({ backups: result.rows, count: result.rows.length });
  } catch (error) {
    console.error("backup.history.failed", {
      message: String(error?.message || "unknown").slice(0, 160)
    });
    return res.status(500).json({ error: "Backup history is temporarily unavailable." });
  }
}