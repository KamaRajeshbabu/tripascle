import { db, scheduler, config } from "hatchable";

export const access = "public";
export const methods = ["POST"];

const NOTICE_VERSION = "2026-12-20";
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
  if (!KEY_PATTERN.test(idempotencyKey)) {
    return res.status(400).json({ error: "The secure retry key is missing or invalid. Refresh the page and try again." });
  }

  try {
    const captcha = await verifyOptionalTurnstile(body.turnstileToken, idempotencyKey, req, "contact");
    if (!captcha.ok) return res.status(captcha.status).json({ error: captcha.error });

    const prior = await db.query(
      "SELECT id FROM contact_inquiries WHERE idempotency_key = $1 LIMIT 1",
      [idempotencyKey]
    );
    if (prior.rows[0]) {
      return res.status(201).json({
        ok: true,
        reference: prior.rows[0].id.slice(0, 8),
        duplicate: true,
        notificationQueued: true
      });
    }

    // Serialize quota check + insert per normalized email so concurrent requests
    // cannot all pass the same count before any of them writes.
    const transaction = await db.transaction([
      {
        sql: "SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",
        params: [email]
      },
      {
        sql: `WITH quota AS (
          SELECT
            (SELECT count(*)::int FROM contact_inquiries
             WHERE email = $2 AND created_at > now() - interval '15 minutes') AS recent_total,
            (SELECT count(*)::int FROM contact_inquiries
             WHERE email = $2 AND created_at > now() - interval '24 hours') AS daily_total
        ), new_inquiry AS (
          INSERT INTO contact_inquiries (
            name, email, organization, interest, message,
            privacy_consent, privacy_notice_version, privacy_consent_at,
            privacy_consent_purpose_hash, marketing_consent,
            marketing_consent_at, idempotency_key
          )
          SELECT $1, $2, $3, $4, $5, true, $6, now(), $7, $8,
                 CASE WHEN $8 THEN now() ELSE NULL END, $9
          FROM quota
          WHERE recent_total < 3 AND daily_total < 10
          ON CONFLICT (idempotency_key) WHERE idempotency_key IS NOT NULL DO NOTHING
          RETURNING id
        ), queued AS (
          INSERT INTO notification_outbox (event_type, event_id)
          SELECT 'contact_inquiry', id FROM new_inquiry
          ON CONFLICT (event_type, event_id) DO NOTHING
          RETURNING id
        )
        SELECT new_inquiry.id FROM new_inquiry LEFT JOIN queued ON true`,
        params: [
          name, email, organization, interest, message,
          NOTICE_VERSION, CONSENT_PURPOSE_HASH, marketingConsent, idempotencyKey
        ]
      }
    ]);
    let id = transaction.results[1]?.rows?.[0]?.id;
    if (!id) {
      // A simultaneous retry with the same key may have committed while this
      // request waited on the email lock. Resolve it before returning a quota error.
      const concurrentPrior = await db.query(
        "SELECT id FROM contact_inquiries WHERE idempotency_key = $1 LIMIT 1",
        [idempotencyKey]
      );
      if (concurrentPrior.rows[0]) {
        return res.status(201).json({
          ok: true,
          reference: concurrentPrior.rows[0].id.slice(0, 8),
          duplicate: true,
          notificationQueued: true
        });
      }
      return res.status(429).json({ error: "This email has reached the enquiry limit. Please try again later." });
    }

    // The durable outbox remains queued if immediate dispatch is unavailable.
    try {
      await scheduler.now("/api/jobs/dispatch-notifications", { source: "contact" });
    } catch (_) {
      console.warn("contact.notification_dispatch_deferred");
    }

    return res.status(201).json({
      ok: true,
      reference: id.slice(0, 8),
      notificationQueued: true,
      notificationDelivery: "pending"
    });
  } catch (error) {
    try {
      const prior = await db.query(
        "SELECT id FROM contact_inquiries WHERE idempotency_key = $1 LIMIT 1",
        [idempotencyKey]
      );
      if (prior.rows[0]) {
        return res.status(201).json({
          ok: true,
          reference: prior.rows[0].id.slice(0, 8),
          duplicate: true,
          notificationQueued: true
        });
      }
    } catch (_) {}
    console.error("contact.inquiry.failed", { code: safeErrorCode(error) });
    return res.status(500).json({
      error: "We could not submit your enquiry right now. Your details have not been confirmed as received; please try again."
    });
  }
}

async function verifyOptionalTurnstile(rawToken, idempotencyKey, req, expectedAction) {
  let siteKey;
  let secret;
  try {
    [siteKey, secret] = await Promise.all([
      config.get("turnstile_site_key"),
      config.get("TURNSTILE_SECRET")
    ]);
  } catch (_) {
    return { ok: false, status: 503, error: "Form verification is temporarily unavailable. Please try again shortly." };
  }

  if (!siteKey && !secret) {
    return { ok: false, status: 503, error: "Form verification is not configured yet. Please contact the site owner." };
  }
  if (!siteKey || !secret) {
    return { ok: false, status: 503, error: "Form verification has not been fully configured. Please contact the site owner." };
  }

  const token = clean(rawToken, 2048);
  if (!token) return { ok: false, status: 400, error: "Complete the verification check before submitting." };

  try {
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({
        secret,
        response: token,
        idempotency_key: idempotencyKey
      })
    });
    if (!response.ok) return { ok: false, status: 503, error: "Form verification is temporarily unavailable. Please retry." };
    const result = await response.json();
    const expectedHost = String(req.headers?.host || "").split(":")[0].toLowerCase();
    if (!result.success || result.action !== expectedAction ||
        String(result.hostname || "").toLowerCase() !== expectedHost) {
      return { ok: false, status: 403, error: "The verification expired or could not be confirmed. Please complete it again." };
    }
    return { ok: true };
  } catch (_) {
    return { ok: false, status: 503, error: "Form verification is temporarily unavailable. Please retry." };
  }
}

function clean(value, max) {
  if (typeof value !== "string") return "";
  return value.normalize("NFKC").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, max);
}

function sameOrigin(req) {
  const fetchSite = String(req.headers?.["sec-fetch-site"] || "").toLowerCase();
  if (fetchSite && !["same-origin", "same-site", "none"].includes(fetchSite)) return false;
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

function safeErrorCode(error) {
  const message = String(error?.message || "");
  if (/duplicate|unique/i.test(message)) return "idempotency_conflict";
  return "database_or_queue_error";
}

function setApiHeaders(res) {
  res.setHeader("Cache-Control", "no-store");
}
