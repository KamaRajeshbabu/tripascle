import { db, scheduler, config } from "hatchable";

export const access = "public";
export const methods = ["POST"];

const KEY_PATTERN = /^[a-f0-9-]{32,36}$/i;
const REQUEST_TYPES = new Set(["access", "correction", "deletion", "withdraw_consent"]);

export default async function (req, res) {
  setApiHeaders(res);
  if (!sameOrigin(req)) return res.status(403).json({ error: "This request can only be submitted from the TRIPASCLE website." });

  const body = req.body && typeof req.body === "object" ? req.body : {};
  if (clean(body.website, 200)) return res.status(201).json({ ok: true });

  const name = clean(body.name, 120);
  const email = clean(body.email, 254).toLowerCase();
  const requestType = clean(body.requestType, 30);
  const details = clean(body.details, 3000);
  const idempotencyKey = clean(body.idempotencyKey, 36);
  const acknowledged = body.requestAcknowledgement === true || body.requestAcknowledgement === "on";

  if (!name || !email || !REQUEST_TYPES.has(requestType) || !acknowledged) {
    return res.status(400).json({ error: "Provide your name, a valid email address, a request type and confirm that you are authorised to make this request." });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: "Enter a valid email address." });
  }
  if (!KEY_PATTERN.test(idempotencyKey)) {
    return res.status(400).json({ error: "The secure retry key is missing or invalid. Refresh the page and try again." });
  }

  try {
    const captcha = await verifyOptionalTurnstile(body.turnstileToken, idempotencyKey, req, "privacy_request");
    if (!captcha.ok) return res.status(captcha.status).json({ error: captcha.error });

    const prior = await db.query(
      "SELECT id FROM privacy_requests WHERE idempotency_key = $1 LIMIT 1",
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

    // Serialize quota check + insert per normalized email to prevent concurrent
    // requests from exceeding the daily privacy-request cap.
    const transaction = await db.transaction([
      {
        sql: "SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",
        params: [email]
      },
      {
        sql: `WITH quota AS (
          SELECT count(*)::int AS recent_total
          FROM privacy_requests
          WHERE email = $2 AND created_at > now() - interval '24 hours'
        ), new_request AS (
          INSERT INTO privacy_requests (name, email, request_type, details, idempotency_key)
          SELECT $1, $2, $3, $4, $5
          FROM quota
          WHERE recent_total < 2
          ON CONFLICT (idempotency_key) WHERE idempotency_key IS NOT NULL DO NOTHING
          RETURNING id
        ), queued AS (
          INSERT INTO notification_outbox (event_type, event_id)
          SELECT 'privacy_request', id FROM new_request
          ON CONFLICT (event_type, event_id) DO NOTHING
          RETURNING id
        )
        SELECT new_request.id FROM new_request LEFT JOIN queued ON true`,
        params: [name, email, requestType, details, idempotencyKey]
      }
    ]);
    let id = transaction.results[1]?.rows?.[0]?.id;
    if (!id) {
      const concurrentPrior = await db.query(
        "SELECT id FROM privacy_requests WHERE idempotency_key = $1 LIMIT 1",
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
      return res.status(429).json({ error: "This email has reached the daily privacy-request limit. Please try again later." });
    }

    try {
      await scheduler.now("/api/jobs/dispatch-notifications", { source: "privacy" });
    } catch (_) {
      console.warn("privacy.notification_dispatch_deferred");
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
        "SELECT id FROM privacy_requests WHERE idempotency_key = $1 LIMIT 1",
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
    console.error("privacy.request.failed", { code: safeErrorCode(error) });
    return res.status(500).json({ error: "We could not record your request right now. Please try again." });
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

function setApiHeaders(res) {
  res.setHeader("Cache-Control", "no-store");
}

function safeErrorCode(error) {
  const message = String(error?.message || "");
  if (/duplicate|unique/i.test(message)) return "idempotency_conflict";
  return "database_or_queue_error";
}
