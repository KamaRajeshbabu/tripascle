import { db } from "hatchable";

export const access = "public";
export const methods = ["POST"];

const ALLOWED_PATHS = new Set([
  "/", "/work", "/studio", "/contact", "/privacy",
  "/terms", "/cookies", "/data-rights", "/404"
]);

export default async function (req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!sameOrigin(req)) {
    return res.status(403).json({ error: "Cross-origin analytics requests are not accepted." });
  }

  const path = typeof req.body?.path === "string" ? req.body.path : "";
  if (!ALLOWED_PATHS.has(path)) return res.status(400).json({ error: "Unknown page." });

  try {
    await db.query(
      "INSERT INTO page_analytics (page_path, viewed_on, view_count) VALUES ($1, current_date, 1) ON CONFLICT (page_path, viewed_on) DO UPDATE SET view_count = page_analytics.view_count + 1, updated_at = now()",
      [path]
    );
    return res.status(202).json({ ok: true });
  } catch (error) {
    console.error("analytics.pageview.failed", { path, message: String(error?.message || "unknown").slice(0, 140) });
    return res.status(503).json({ error: "Analytics is temporarily unavailable." });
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