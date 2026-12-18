import { db } from "hatchable";

export const access = "public";
export const methods = ["POST"];

const ALLOWED_PATHS = new Set([
  "/", "/work", "/studio", "/contact", "/privacy",
  "/terms", "/cookies", "/data-rights", "/404"
]);

export default async function (req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.headers?.origin) {
    try {
      const origin = new URL(req.headers.origin);
      if (origin.protocol !== "https:" || origin.host.toLowerCase() !== String(req.headers?.host || "").toLowerCase()) {
        return res.status(403).json({ error: "Cross-origin analytics requests are not accepted." });
      }
    } catch {
      return res.status(403).json({ error: "Invalid request origin." });
    }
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