import { db } from "hatchable";

export const access = "public";
export const methods = ["POST"];

const ALLOWED_PATHS = new Set([
  "/", "/work", "/studio", "/contact", "/privacy",
  "/terms", "/cookies", "/data-rights"
]);

const LIMITS = {
  LCP: { good: 2500, needs: 4000, max: 60000 },
  CLS: { good: 0.1, needs: 0.25, max: 5 },
  INP_PROXY: { good: 200, needs: 500, max: 60000 },
  TTFB: { good: 800, needs: 1800, max: 60000 }
};

export default async function (req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!sameOrigin(req)) {
    return res.status(403).json({ error: "Cross-origin telemetry requests are not accepted." });
  }

  const path = typeof req.body?.path === "string" ? req.body.path : "";
  const metrics = Array.isArray(req.body?.metrics) ? req.body.metrics.slice(0, 4) : [];
  if (!ALLOWED_PATHS.has(path) || !metrics.length) {
    return res.status(400).json({ error: "A valid page and performance sample are required." });
  }

  const rows = [];
  const seen = new Set();
  for (const metric of metrics) {
    const name = String(metric?.name || "");
    const rule = LIMITS[name];
    const value = Number(metric?.value);
    if (!rule || seen.has(name) || !Number.isFinite(value) || value < 0 || value > rule.max) continue;
    seen.add(name);
    const bucket = value <= rule.good ? "good" : value <= rule.needs ? "needs_improvement" : "poor";
    rows.push({ name, bucket });
  }

  if (!rows.length) return res.status(400).json({ error: "No supported performance samples were supplied." });

  try {
    await db.query(
      `INSERT INTO web_vitals_daily (page_path, viewed_on, metric_name, bucket, sample_count)
       SELECT $1, current_date, incoming.metric_name, incoming.bucket, 1
       FROM unnest($2::text[], $3::text[]) AS incoming(metric_name, bucket)
       ON CONFLICT (page_path, viewed_on, metric_name, bucket)
       DO UPDATE SET sample_count = web_vitals_daily.sample_count + EXCLUDED.sample_count,
                     updated_at = now()`,
      [path, rows.map(row => row.name), rows.map(row => row.bucket)]
    );
    return res.status(202).json({ ok: true, accepted: rows.length });
  } catch (error) {
    console.error("analytics.web_vitals.failed", {
      path,
      code: String(error?.code || "database_error").slice(0, 40)
    });
    return res.status(503).json({ error: "Performance telemetry is temporarily unavailable." });
  }
}

function sameOrigin(req) {
  const fetchSite = String(req.headers?.["sec-fetch-site"] || "").toLowerCase();
  if (fetchSite && !["same-origin", "same-site"].includes(fetchSite)) return false;
  const origin = req.headers?.origin;
  if (!origin) return fetchSite === "same-origin";
  try {
    const parsed = new URL(origin);
    const host = String(req.headers?.host || "").toLowerCase();
    return parsed.protocol === "https:" && !!host && parsed.host.toLowerCase() === host;
  } catch {
    return false;
  }
}
