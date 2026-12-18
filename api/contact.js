import { db } from "hatchable";

export const access = "public";
export const methods = ["POST"];

const NOTICE_VERSION = "2026-12-19";

export default async function (req, res) {
  setApiHeaders(res);
  const body = req.body && typeof req.body === "object" ? req.body : {};

  // Reject cross-origin browser submissions. Requests without Origin (e.g. tests)
  // are still validated; no permissive CORS headers are ever returned.
  if (!sameOrigin(req)) return res.status(403).json({ error: "This form can only be submitted from the TRIPASCLE website." });

  // Bots that fill the invisible field receive a generic success response.
  if (clean(body.website, 200)) return res.status(201).json({ ok: true });

  const name = clean(body.name, 120);
  const email = clean(body.email, 254).toLowerCase();
  const organization = clean(body.organization, 160);
  const interest = clean(body.interest, 120);
  const message = clean(body.message, 5000);
  const privacyConsent = body.privacyConsent === true;
  const marketingConsent = body.marketingConsent === true;

  if (!name || !email || !interest || !message || !privacyConsent) {
    return res.status(400).json({ error: "Complete the required fields and accept the privacy notice before sending." });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: "Enter a valid email address." });
  }
  if (message.length < 12) {
    return res.status(400).json({ error: "Please add a little more detail so the team can understand your enquiry." });
  }

  try {
    const recent = await db.query(
      "SELECT count(*)::int AS total FROM contact_inquiries WHERE email = $1 AND created_at > now() - interval '15 minutes'",
      [email]
    );
    if ((recent.rows[0]?.total || 0) >= 3) {
      return res.status(429).json({ error: "Too many enquiries from this email in a short period. Please try again later." });
    }

    const daily = await db.query(
      "SELECT count(*)::int AS total FROM contact_inquiries WHERE email = $1 AND created_at > now() - interval '24 hours'",
      [email]
    );
    if ((daily.rows[0]?.total || 0) >= 10) {
      return res.status(429).json({ error: "This email has reached the daily enquiry limit. Please try again tomorrow." });
    }

    const marketingAt = marketingConsent ? new Date().toISOString() : null;
    const inserted = await db.query(
      "INSERT INTO contact_inquiries (name, email, organization, interest, message, privacy_consent, privacy_notice_version, marketing_consent, marketing_consent_at) VALUES ($1, $2, $3, $4, $5, true, $6, $7, $8) RETURNING id",
      [name, email, organization, interest, message, NOTICE_VERSION, marketingConsent, marketingAt]
    );

    console.log("contact.inquiry.created", { id: inserted.rows[0].id, interest, marketingConsent });
    return res.status(201).json({ ok: true, reference: inserted.rows[0].id.slice(0, 8) });
  } catch (error) {
    console.error("contact.inquiry.failed", { message: String(error?.message || "unknown").slice(0, 180) });
    return res.status(500).json({ error: "We could not submit your enquiry right now. Your details have not been confirmed as received; please try again." });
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

function setApiHeaders(res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
}