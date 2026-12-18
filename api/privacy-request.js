import { db } from "hatchable";

export const access = "public";
export const methods = ["POST"];

export default async function (req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");

  if (!sameOrigin(req)) return res.status(403).json({ error: "This request can only be submitted from the TRIPASCLE website." });
  const body = req.body && typeof req.body === "object" ? req.body : {};
  if (clean(body.website, 200)) return res.status(201).json({ ok: true });

  const name = clean(body.name, 120);
  const email = clean(body.email, 254).toLowerCase();
  const requestType = clean(body.requestType, 30);
  const details = clean(body.details, 3000);

  const acknowledged = body.requestAcknowledgement === true || body.requestAcknowledgement === "on";
  if (!name || !email || !["access", "correction", "deletion", "withdraw_consent"].includes(requestType) || !acknowledged) {
    return res.status(400).json({ error: "Provide your name, a valid email address, a request type and confirm that you are authorised to make this request." });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: "Enter a valid email address." });
  }

  try {
    const recent = await db.query(
      "SELECT count(*)::int AS total FROM privacy_requests WHERE email = $1 AND created_at > now() - interval '24 hours'",
      [email]
    );
    if ((recent.rows[0]?.total || 0) >= 2) {
      return res.status(429).json({ error: "Too many privacy requests from this email today. Please try again later." });
    }

    const result = await db.query(
      "INSERT INTO privacy_requests (name, email, request_type, details) VALUES ($1, $2, $3, $4) RETURNING id",
      [name, email, requestType, details]
    );
    console.log("privacy.request.received", { id: result.rows[0].id, requestType });
    return res.status(201).json({ ok: true, reference: result.rows[0].id.slice(0, 8) });
  } catch (error) {
    console.error("privacy.request.failed", { message: String(error?.message || "unknown").slice(0, 180) });
    return res.status(500).json({ error: "We could not record your request right now. Please try again." });
  }
}

function clean(value, max) {
  if (typeof value !== "string") return "";
  return value.normalize("NFKC").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, max);
}

function sameOrigin(req) {
  const origin = req.headers?.origin;
  if (!origin) return true;
  try {
    const parsed = new URL(origin);
    const host = String(req.headers?.host || "").toLowerCase();
    return parsed.protocol === "https:" && !!host && parsed.host.toLowerCase() === host;
  } catch {
    return false;
  }
}