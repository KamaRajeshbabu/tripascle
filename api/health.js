import { db } from "hatchable";

export const access = "public";
export const methods = ["GET"];

export default async function (req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  try {
    const [database, backup] = await Promise.all([
      db.query("SELECT now() AS checked_at"),
      db.query("SELECT created_at, status FROM backup_runs WHERE status = 'complete' ORDER BY created_at DESC LIMIT 1")
    ]);
    const latest = backup.rows[0] || null;
    const ageMinutes = latest
      ? Math.max(0, Math.floor((Date.now() - new Date(latest.created_at).getTime()) / 60000))
      : null;
    const backupHealthy = ageMinutes !== null && ageMinutes <= 36 * 60;
    const ok = Boolean(database.rows[0]) && backupHealthy;
    const payload = {
      ok,
      service: "tripascle-corporate-site",
      database: "reachable",
      latestBackupAgeMinutes: ageMinutes,
      backup: latest ? "recent" : "missing",
      checkedAt: database.rows[0].checked_at
    };
    return res.status(ok ? 200 : 503).json(payload);
  } catch (_) {
    return res.status(503).json({
      ok: false,
      service: "tripascle-corporate-site",
      database: "unavailable",
      backup: "unknown"
    });
  }
}
