import { config } from "hatchable";

export const access = "public";
export const methods = ["GET"];

export default async function (req, res) {
  res.setHeader("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
  const [siteKey, secret] = await Promise.all([
    config.get("turnstile_site_key"),
    config.get("TURNSTILE_SECRET")
  ]);
  const enabled = Boolean(siteKey && secret);
  return res.json({
    turnstileEnabled: enabled,
    turnstileSiteKey: enabled ? siteKey : null
  });
}
