import { db } from "hatchable";

export const access = "public";
export const methods = ["POST"];

export default async function (req, res) {
  const body = req.body || {};

  // Bots that fill the hidden field receive a generic success response.
  const honeypot = clean(body.website, 200);
  if (honeypot) return res.status(201).json({ ok: true });

  const name = clean(body.name, 120);
  const email = clean(body.email, 254).toLowerCase();
  const organization = clean(body.organization, 160);
  const interest = clean(body.interest, 120);
  const message = clean(body.message, 5000);

  if (!name || !email || !interest || !message) {
    return res.status(400).json({ error: "Please complete your name, email, area and message." });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: "Please enter a valid email address." });
  }
  if (message.length < 12) {
    return res.status(400).json({ error: "Please add a little more detail so we can understand your enquiry." });
  }

  const recent = await db.query(
    "SELECT count(*)::int AS total FROM contact_inquiries WHERE email = $1 AND created_at > now() - interval '15 minutes'",
    [email]
  );
  if ((recent.rows[0]?.total || 0) >= 3) {
    return res.status(429).json({ error: "A few enquiries from this address have already arrived. Please try again later." });
  }

  const inserted = await db.query(
    "INSERT INTO contact_inquiries (name, email, organization, interest, message) VALUES ($1, $2, $3, $4, $5) RETURNING id",
    [name, email, organization, interest, message]
  );

  return res.status(201).json({ ok: true, reference: inserted.rows[0].id.slice(0, 8) });
}

function clean(value, max) {
  if (typeof value !== "string") return "";
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .trim()
    .slice(0, max);
}