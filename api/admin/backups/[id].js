import { db, storage } from "hatchable";

export const access = "admin";
export const methods = ["GET"];

export default async function (req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");

  const id = String(req.params?.id || "");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    return res.status(404).json({ error: "Backup not found." });
  }
  try {
    const result = await db.query(
      "SELECT storage_key FROM backup_runs WHERE id = $1 AND status = 'complete'",
      [id]
    );
    const row = result.rows[0];
    if (!row) return res.status(404).json({ error: "Backup not found." });
    const url = await storage.url(row.storage_key, { ttl: 60 });
    return res.json({ url, expires_in_seconds: 60 });
  } catch (error) {
    console.error("admin.backup.download_link.failed", { message: String(error?.message || "unknown").slice(0, 160) });
    return res.status(500).json({ error: "A download link could not be created. Try again." });
  }
}