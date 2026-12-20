import { db, storage } from "hatchable";
import crypto from "node:crypto";

export const access = "admin";
export const methods = ["POST"];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CORRECTABLE_FIELDS = new Set(["name", "email", "organization", "interest", "message"]);

export default async function (req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");

  const id = String(req.params?.id || "");
  if (!UUID.test(id)) return res.status(404).json({ error: "Privacy request not found." });

  const body = req.body && typeof req.body === "object" ? req.body : {};
  const action = clean(body.action, 40);
  const actorId = String(req.member.id);
  let request;
  try {
    const requestResult = await db.query(
      "SELECT id, email, request_type, status, identity_verified_at, identity_verification_method, export_storage_key, export_created_at, correction_applied_at FROM privacy_requests WHERE id = $1 LIMIT 1",
      [id]
    );
    request = requestResult.rows[0];
  } catch (error) {
    console.error("admin.privacy.lookup.failed", { requestId: id });
    return res.status(500).json({ error: "The privacy request could not be loaded. Refresh and try again." });
  }
  if (!request) return res.status(404).json({ error: "Privacy request not found." });
  if (request.status === "completed") return res.status(409).json({ error: "This request is already marked completed and cannot be changed through this workflow." });

  try {
    if (action === "prepare_access_export") {
      if (request.request_type !== "access") return res.status(409).json({ error: "This action is only available for access requests." });
      const verification = verificationInput(body);
      if (!verification.ok) return res.status(400).json({ error: verification.error });

      const [enquiries, privacyRequests] = await Promise.all([
        db.query(
          "SELECT id, name, email, organization, interest, message, created_at, status, privacy_consent, privacy_notice_version, privacy_consent_at, privacy_consent_purpose_hash, marketing_consent, marketing_consent_at FROM contact_inquiries WHERE lower(email) = lower($1) ORDER BY created_at ASC",
          [request.email]
        ),
        db.query(
          "SELECT id, name, email, request_type, details, status, created_at, updated_at FROM privacy_requests WHERE lower(email) = lower($1) ORDER BY created_at ASC",
          [request.email]
        )
      ]);

      const exported = {
        exportVersion: 1,
        generatedAt: new Date().toISOString(),
        subjectEmail: request.email,
        dataCategories: ["contact enquiries", "privacy requests submitted through this website"],
        contactEnquiries: enquiries.rows,
        privacyRequests: privacyRequests.rows
      };
      const payload = JSON.stringify(exported, null, 2);
      const checksum = crypto.createHash("sha256").update(payload, "utf8").digest("hex");
      const key = "privacy-exports/" + id + "/" + crypto.randomUUID() + ".json";
      await storage.put(key, Buffer.from(payload, "utf8"), "application/json");
      let url;
      try {
        url = await storage.url(key, { ttl: 30 });
      } catch (error) {
        await storage.del(key).catch(() => {});
        throw error;
      }

      let tx;
      try {
        tx = await db.transaction([
          {
            sql: "UPDATE privacy_requests SET status = 'in_progress', identity_verified_at = now(), identity_verification_method = $1, export_storage_key = $2, export_created_at = now(), export_checksum_sha256 = $3, fulfillment_method = 'secure_json_export_prepared', fulfillment_note = 'Private export prepared; operator delivery confirmation still required.', updated_at = now() WHERE id = $4 AND request_type = 'access' AND status <> 'completed'",
            params: [verification.method, key, checksum, id]
          },
          {
            sql: "INSERT INTO admin_audit_logs (actor_id, action, entity_type, entity_id) SELECT $1, 'privacy.access_export_prepared', 'privacy_request', $2 WHERE EXISTS (SELECT 1 FROM privacy_requests WHERE id = $2 AND export_storage_key = $3)",
            params: [actorId, id, key]
          }
        ]);
      } catch (error) {
        await storage.del(key).catch(() => {});
        throw error;
      }

      if (!tx.results[0].rowCount) {
        await storage.del(key).catch(() => {});
        return res.status(409).json({ error: "The request changed while the export was being prepared. Refresh the inbox and try again." });
      }

      if (request.export_storage_key && request.export_storage_key !== key) {
        await storage.del(request.export_storage_key).catch(() => {});
      }
      return res.json({
        ok: true,
        action,
        url,
        expiresInSeconds: 30,
        exportExpiresInHours: 24,
        checksumSha256: checksum,
        contactEnquiryCount: enquiries.rows.length,
        privacyRequestCount: privacyRequests.rows.length,
        status: "in_progress",
        message: "The private export is ready. Download it now, deliver it only through a channel independently verified for the requester, then record delivery."
      });
    }

    if (action === "apply_correction") {
      if (request.request_type !== "correction") return res.status(409).json({ error: "This action is only available for correction requests." });
      const verification = verificationInput(body);
      if (!verification.ok) return res.status(400).json({ error: verification.error });

      const contactId = String(body.contactId || "");
      if (!UUID.test(contactId)) return res.status(400).json({ error: "Select a valid contact enquiry record." });
      const field = clean(body.field, 30);
      if (!CORRECTABLE_FIELDS.has(field)) return res.status(400).json({ error: "Choose an allowed correction field." });
      const value = clean(body.newValue, field === "message" ? 5000 : 254);
      if (!value && !["organization", "interest", "message"].includes(field)) {
        return res.status(400).json({ error: "This field cannot be left blank." });
      }
      if (field === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        return res.status(400).json({ error: "Enter a valid replacement email address." });
      }

      const existing = await db.query(
        "SELECT id FROM contact_inquiries WHERE id = $1 AND (lower(email) = lower($2) OR EXISTS (SELECT 1 FROM privacy_requests WHERE id = $3 AND fulfilled_contact_id = contact_inquiries.id)) LIMIT 1",
        [contactId, request.email, id]
      );
      if (!existing.rows[0]) return res.status(404).json({ error: "The selected enquiry does not belong to this privacy request." });

      const column = field;
      const tx = await db.transaction([
        {
          sql: "WITH locked_privacy AS MATERIALIZED (SELECT id FROM privacy_requests WHERE id = $1 AND request_type = 'correction' AND status <> 'completed' FOR UPDATE), locked_contact AS MATERIALIZED (SELECT ci.id FROM contact_inquiries ci WHERE ci.id = $2 AND (lower(ci.email) = lower($3) OR EXISTS (SELECT 1 FROM privacy_requests pr WHERE pr.id = $1 AND pr.fulfilled_contact_id = ci.id)) FOR UPDATE) SELECT CASE WHEN EXISTS (SELECT 1 FROM locked_privacy) AND EXISTS (SELECT 1 FROM locked_contact) THEN 1 ELSE 1 / 0 END AS guard",
          params: [id, contactId, request.email]
        },
        {
          sql: "UPDATE contact_inquiries SET " + column + " = $1, updated_at = now() WHERE id = $2 AND (lower(email) = lower($3) OR EXISTS (SELECT 1 FROM privacy_requests WHERE id = $4 AND fulfilled_contact_id = contact_inquiries.id)) AND EXISTS (SELECT 1 FROM privacy_requests WHERE id = $4 AND request_type = 'correction' AND status <> 'completed') RETURNING id",
          params: [value, contactId, request.email, id]
        },
        {
          sql: "UPDATE privacy_requests SET status = 'in_progress', identity_verified_at = COALESCE(identity_verified_at, now()), identity_verification_method = COALESCE(identity_verification_method, $1), correction_applied_at = now(), correction_field = $6, fulfilled_contact_id = $2, email = CASE WHEN $6 = 'email' THEN $7 ELSE email END, name = CASE WHEN $6 = 'name' THEN $7 ELSE name END, fulfillment_method = 'field_correction_applied', fulfillment_note = $3, updated_at = now() WHERE id = $4 AND request_type = 'correction' AND status <> 'completed' AND (lower(email) = lower($5) OR fulfilled_contact_id = $2) AND EXISTS (SELECT 1 FROM contact_inquiries WHERE id = $2) RETURNING id",
          params: [verification.method, contactId, "Corrected field: " + field, id, request.email, field, value]
        },
        {
          sql: "INSERT INTO admin_audit_logs (actor_id, action, entity_type, entity_id) SELECT $1, 'privacy.correction_applied:' || $4, 'privacy_request', $2 WHERE EXISTS (SELECT 1 FROM privacy_requests WHERE id = $2 AND correction_applied_at IS NOT NULL AND fulfilled_contact_id = $3)",
          params: [actorId, id, contactId, field]
        }
      ]);

      if (!tx.results[1].rowCount || !tx.results[2].rowCount) {
        return res.status(409).json({ error: "The correction could not be applied because the enquiry or request changed. Refresh and review the record." });
      }
      return res.json({ ok: true, action, status: "in_progress", correctedField: field, contactId, responseDeliveryRequired: true });
    }

    if (action === "mark_response_delivered") {
      if (!["access", "correction"].includes(request.request_type)) {
        return res.status(409).json({ error: "This delivery action is only used for access and correction requests." });
      }
      if (!request.identity_verified_at) {
        return res.status(409).json({ error: "Identity verification must be recorded before delivery." });
      }
      const method = clean(body.deliveryMethod, 120);
      const note = clean(body.deliveryNote, 500);
      if (method.length < 5 || note.length < 8) {
        return res.status(400).json({ error: "Record the delivery channel and a brief delivery reference before completing the request." });
      }
      if (request.request_type === "access" && (!request.export_storage_key || !request.export_created_at ||
          Date.now() - new Date(request.export_created_at).getTime() > 24 * 60 * 60 * 1000)) {
        return res.status(409).json({ error: "Prepare a fresh access export before recording delivery." });
      }
      if (request.request_type === "correction" && !request.correction_applied_at) {
        return res.status(409).json({ error: "Apply the requested correction before recording delivery." });
      }

      const tx = await db.transaction([
        {
          sql: "UPDATE privacy_requests SET status = 'completed', response_delivered_at = now(), fulfilled_at = now(), fulfillment_method = $1, fulfillment_note = $2, updated_at = now() WHERE id = $3 AND identity_verified_at IS NOT NULL AND status <> 'completed' AND ((request_type = 'access' AND export_storage_key IS NOT NULL AND export_created_at > now() - interval '1 day') OR (request_type = 'correction' AND correction_applied_at IS NOT NULL)) RETURNING id",
          params: [method, note, id]
        },
        {
          sql: "INSERT INTO admin_audit_logs (actor_id, action, entity_type, entity_id) SELECT $1, 'privacy.response_delivery_recorded', 'privacy_request', $2 WHERE EXISTS (SELECT 1 FROM privacy_requests WHERE id = $2 AND response_delivered_at IS NOT NULL)",
          params: [actorId, id]
        }
      ]);
      if (!tx.results[0].rowCount) return res.status(409).json({ error: "The fulfilment prerequisites were not met. Refresh the request and review its evidence." });
      return res.json({ ok: true, action, status: "completed", fulfilledAt: new Date().toISOString() });
    }

    return res.status(400).json({ error: "Unknown fulfilment action." });
  } catch (error) {
    console.error("admin.privacy.fulfilment.failed", {
      requestId: id,
      action,
      code: /storage|s3/i.test(String(error?.message || "")) ? "storage_operation_failed" : "fulfilment_operation_failed"
    });
    return res.status(500).json({ error: "The privacy fulfilment action could not be completed. No success has been recorded; refresh and try again." });
  }
}

function verificationInput(body) {
  if (body.identityVerified !== true) return { ok: false, error: "Confirm that you independently verified the requester's identity before proceeding." };
  const method = clean(body.verificationMethod, 160);
  if (method.length < 8) return { ok: false, error: "Record how the identity was independently verified." };
  return { ok: true, method };
}

function clean(value, max) {
  if (typeof value !== "string") return "";
  return value.normalize("NFKC").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, max);
}
