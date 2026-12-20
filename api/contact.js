import { db, email as mailer, config } from "hatchable";

export const access = "public";
export const methods = ["POST"];

const NOTICE_VERSION = "2026-12-20";
// SHA-256 of the versioned consent purpose text:
// "To receive and respond to an enquiry submitted through the TRIPASCLE website; record privacy acknowledgement and separately optional marketing consent."
const CONSENT_PURPOSE_HASH = "35ea2e487189d49f69f39825db8ef672a5b24301aba6f853ddbdc34b8322e411";
const KEY_PATTERN = /^[a-f0-9-]{32,36}$/i;

export default async function (req, res) {
  setApiHeaders(res);
  const body = req.body && typeof req.body === "object" ? req.body : {};

  if (!sameOrigin(req)) return res.status(403).json({ error: "This form can only be submitted from the TRIPASCLE website." });
  if (clean(body.website, 200)) return res.status(201).json({ ok: true });

  const name = clean(body.name, 120);
  const email = clean(body.email, 254).toLowerCase();
  const organization = clean(body.organization, 160);
  const interest = clean(body.interest, 120);
  const message = clean(body.message, 5000);
  const privacyConsent = body.privacyConsent === true;
  const marketingConsent = body.marketingConsent === true;
  const idempotencyKey = clean(body.idempotencyKey, 36);

  if (!name || !email || !interest || !message || !privacyConsent) {
    return res.status(400).json({ error: "Complete the required fields and accept the privacy notice before sending." });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: "Enter a valid email address." });
  }
  if (message.length < 12) {
    return res.status(400).json({ error: "Please add a little more detail so the team can understand your enquiry." });
  }
  if (idempotencyKey && !KEY_PATTERN.test(idempotencyKey)) {
    return res.status(400).json({ error: "The request retry key is invalid. Refresh the page and try again." });
  }

  try {
    if (idempotencyKey) {
      const prior = await db.query("SELECT id FROM contact_inquiries WHERE idempotency_key = $1 LIMIT 1", [idempotencyKey]);
      if (prior.rows[0]) return res.status(201).json({ ok: true, reference: prior.rows[0].id.slice(0, 8), duplicate: true });
    }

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
      "INSERT INTO contact_inquiries (name, email, organization, interest, message, privacy_consent, privacy_notice_version, privacy_consent_at, privacy_consent_purpose_hash, marketing_consent, marketing_consent_at, idempotency_key) VALUES ($1, $2, $3, $4, $5, true, $6, now(), $7, $8, $9, $10) RETURNING id",
      [name, email, organization, interest, message, NOTICE_VERSION, CONSENT_PURPOSE_HASH, marketingConsent, marketingAt, idempotencyKey || null]
    );
    const id = inserted.rows[0].id;
    console.log("contact.inquiry.created", { id, interest, marketingConsent, noticeVersion: NOTICE_VERSION, purposeHash: CONSENT_PURPOSE_HASH });

    let notificationConfigured = false;
    let notificationSent = false;
    try {
      const recipient = await config.get("owner_notification_email");
      notificationConfigured = Boolean(recipient);
      if (recipient) {
        await mailer.send({
          to: recipient,
          subject: "New TRIPASCLE enquiry · " + id.slice(0, 8),
          text: [
            "A new enquiry has been received by TRIPASCLE.",
            "Reference: " + id.slice(0, 8),
            "Name: " + name,
            "Email: " + email,
            "Organisation: " + (organization || "Not provided"),
            "Interest: " + interest,
            "",
            "Message:",
            message,
            "",
            "Open the authenticated owner inbox to review and manage this enquiry."
          ].join("\n"),
          html: "<h2>New TRIPASCLE enquiry</h2><p><strong>Reference:</strong> " + escapeHtml(id.slice(0, 8)) +
            "</p><p><strong>Name:</strong> " + escapeHtml(name) +
            "<br><strong>Email:</strong> " + escapeHtml(email) +
            "<br><strong>Organisation:</strong> " + escapeHtml(organization || "Not provided") +
            "<br><strong>Interest:</strong> " + escapeHtml(interest) +
            "</p><p><strong>Message</strong></p><p>" + escapeHtml(message).replace(/\n/g, "<br>") +
            "</p><p>Review this record in the authenticated TRIPASCLE owner inbox.</p>"
        });
        notificationSent = true;
      }
    } catch (notificationError) {
      console.warn("contact.notification.failed", { reference: id.slice(0, 8), message: String(notificationError?.message || "unknown").slice(0, 120) });
    }

    return res.status(201).json({
      ok: true,
      reference: id.slice(0, 8),
      notificationConfigured,
      notificationSent
    });
  } catch (error) {
    if (idempotencyKey) {
      try {
        const prior = await db.query("SELECT id FROM contact_inquiries WHERE idempotency_key = $1 LIMIT 1", [idempotencyKey]);
        if (prior.rows[0]) return res.status(201).json({ ok: true, reference: prior.rows[0].id.slice(0, 8), duplicate: true });
      } catch (_) {}
    }
    console.error("contact.inquiry.failed", { message: String(error?.message || "unknown").slice(0, 180) });
    return res.status(500).json({ error: "We could not submit your enquiry right now. Your details have not been confirmed as received; please try again." });
  }
}

function clean(value, max) {
  if (typeof value !== "string") return "";
  return value.normalize("NFKC").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, max);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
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