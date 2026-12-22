import { db } from "hatchable";

export const access = "admin";
export const methods = ["GET"];

export default async function (req, res) {
  res.setHeader("Cache-Control", "no-store");
  try {
    // All independent overview aggregates are fetched in parallel.
    const [inquiries, privacy, views, backups, actions, webVitals] = await Promise.all([
      db.query("SELECT count(*)::int AS total, count(*) FILTER (WHERE status = 'new')::int AS new, count(*) FILTER (WHERE status = 'in_progress')::int AS in_progress, count(*) FILTER (WHERE status = 'resolved')::int AS resolved FROM contact_inquiries"),
      db.query("SELECT count(*)::int AS total, count(*) FILTER (WHERE status = 'new')::int AS new, count(*) FILTER (WHERE status = 'verifying')::int AS verifying FROM privacy_requests"),
      db.query("SELECT page_path, sum(view_count)::bigint AS views FROM page_analytics WHERE viewed_on >= current_date - interval '29 days' GROUP BY page_path ORDER BY views DESC"),
      db.query("SELECT id, storage_key, checksum_sha256, row_counts, status, created_at FROM backup_runs ORDER BY created_at DESC LIMIT 5"),
      db.query("SELECT count(*)::int AS total FROM admin_audit_logs WHERE created_at >= now() - interval '30 days'"),
      db.query("SELECT page_path, metric_name, bucket, sum(sample_count)::int AS samples FROM web_vitals_daily WHERE viewed_on >= current_date - interval '6 days' GROUP BY page_path, metric_name, bucket ORDER BY page_path, metric_name, bucket")
    ]);
    return res.json({
      inquiries: inquiries.rows[0],
      privacy_requests: privacy.rows[0],
      page_views_30d: views.rows,
      recent_backups: backups.rows,
      admin_actions_30d: actions.rows[0]?.total || 0,
      web_vitals_7d: webVitals.rows
    });
  } catch (error) {
    console.error("admin.overview.failed", {
      message: String(error?.message || "unknown").slice(0, 160)
    });
    return res.status(500).json({ error: "The operations overview could not be loaded. Try again." });
  }
}
