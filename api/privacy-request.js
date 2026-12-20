import { db, email as mailer, config } from "hatchable";

export const access = "public";
export const methods = ["POST"];

const KEY_PATTERN = /^[a-f0-9-]{32,36}$/i;
const REQUEST_TYPES = new Set(["access", "correction", "deletion", "withdraw_consent"]);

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
  const idempotencyKey = clean(body.idempotencyKey, 36);
  const acknowledged = body.requestAcknowledgement === true || body.requestAcknowledgement === "on";

  if (!name || !email || !REQUEST_TYPES.has(requestType) || !acknowledged) {
    return res.status(400).json({ error: "Provide your name, a valid email address, a request type and confirm that you are authorised to make this request." });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: "Enter a valid email address." });
  }
  if (idempotencyKey && !KEY_PATTERN.test(idempotencyKey)) {
    return res.status(400).json({ error: "The request retry key is invalid. Refresh the page and try again." });
  }

  try {
    if (idempotencyKey) {
      const prior = await db.query("SELECT id FROM privacy_requests WHERE idempotency_key = $1 LIMIT 1", [idempotencyKey]);
      if (prior.rows[0]) return res.status(201).json({ ok: true, reference: prior.rows[0].id.slice(0, 8), duplicate: true });
    }

    const recent = await db.query(
      "SELECT count(*)::int AS total FROM privacy_requests WHERE email = $1 AND created_at > now() - interval '24 hours'",
      [email]
    );
    if ((recent.rows[0]?.total || 0) >= 2) {
      return res.status(429).json({ error: "Too many privacy requests from this email today. Please try again later." });
    }

    const result = await db.query(
      "INSERT INTO privacy_requests (name, email, request_type, details, idempotency_key) VALUES ($1, $2, $3, $4, $5) RETURNING id",
      [name, email, requestType, details, idempotencyKey || null]
    );
    const id = result.rows[0].id;
    console.log("privacy.request.received", { id, requestType });

    let notificationConfigured = false;
    let notificationSent = false;
    try {
      const recipient = await config.get("owner_notification_email");
      notificationConfigured = Boolean(recipient);
      if (recipient) {
        await mailer.send({
          to: recipient,
          subject: "New TRIPASCLE privacy request · " + id.slice(0, 8),
          text: [
            "A privacy request has been recorded.",
            "Reference: " + id.slice(0, 8),
            "Requester: " + name,
            "Email: " + email,
            "Request type: " + requestType,
            "",
            "Review this request in the authenticated TRIPASCLE owner inbox. Verify the requester's identity through an appropriate channel before completing an action."
          ].join("\n"),
          html: "<h2>New TRIPASCLE privacy request</h2><p><strong>Reference:</strong> " + escapeHtml(id.slice(0, 8)) +
            "</p><p><strong>Requester:</strong> " + escapeHtml(name) +
            "<br><strong>Email:</strong> " + escapeHtml(email) +
            "<br><strong>Request type:</strong> " + escapeHtml(requestType) +
            "</p><p>Review this request in the authenticated owner inbox. Verify identity before completing an action.</p>"
        });
        notificationSent = true;
      }
    } catch (notificationError) {
      console.warn("privacy.notification.failed", { reference: id.slice(0, 8), message: String(notificationError?.message || "unknown").slice(0, 120) });
    }

    return res.status(201).json({ ok: true, reference: id.slice(0, 8), notificationConfigured, notificationSent });
  } catch (error) {
    if (idempotencyKey) {
      try {
        const prior = await db.query("SELECT id FROM privacy_requests WHERE idempotency_key = $1 LIMIT 1", [idempotencyKey]);
        if (prior.rows[0]) return res.status(201).json({ ok: true, reference: prior.rows[0].id.slice(0, 8), duplicate: true });
      } catch (_) {}
    }
    console.error("privacy.request.failed", { message: String(error?.message || "unknown").slice(0, 180) });
    return res.status(500).json({ error: "We could not record your request right now. Please try again." });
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