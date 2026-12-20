import { db, storage } from "hatchable";

export const access = "admin";
export const methods = ["PATCH", "PUT"];

export default async function (req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");

  const id = String(req.params?.id || "");
  const status = req.body?.status;
  const identityVerified = req.body?.identityVerified === true;
  const verificationMethod = clean(req.body?.verificationMethod, 160);
  const actorId = String(req.member.id);

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    return res.status(404).json({ error: "Privacy request not found." });
  }
  if (!["verifying", "in_progress", "completed", "rejected"].includes(status)) {
    return res.status(400).json({ error: "Choose a valid privacy request status." });
  }

  try {
    const current = await db.query(
      "SELECT id, email, request_type, status FROM privacy_requests WHERE id = $1",
      [id]
    );
    const request = current.rows[0];
    if (!request) return res.status(404).json({ error: "Privacy request not found." });
    if (request.status === "completed") return res.status(409).json({ error: "This privacy request has already been completed and cannot be reopened." });

    if (status === "completed" && ["access", "correction"].includes(request.request_type)) {
      return res.status(409).json({
        error: request.request_type === "access"
          ? "Prepare the private export and record delivery through the dedicated fulfilment workflow."
          : "Apply the correction and record response delivery through the dedicated fulfilment workflow."
      });
    }

    if (status === "completed" && ["deletion", "withdraw_consent"].includes(request.request_type)) {
      if (!identityVerified) return res.status(400).json({ error: "Independently verify the requester's identity before completing this action." });
      if (verificationMethod.length < 8) return res.status(400).json({ error: "Record how the identity was independently verified." });
    }

    if (request.request_type === "withdraw_consent" && status === "completed") {
      const tx = await db.transaction([
        {
          sql: "UPDATE contact_inquiries SET marketing_consent = false, marketing_consent_at = NULL, updated_at = now() WHERE lower(email) = lower($1)",
          params: [request.email]
        },
        {
          sql: "UPDATE privacy_requests SET status = 'completed', identity_verified_at = now(), identity_verification_method = $2, fulfillment_method = 'marketing_consent_withdrawal', fulfillment_note = 'Matching marketing consent flags withdrawn.', fulfilled_at = now(), updated_at = now() WHERE id = $1",
          params: [id, verificationMethod]
        },
        {
          sql: "INSERT INTO admin_audit_logs (actor_id, action, entity_type, entity_id) VALUES ($1, $2, $3, $4)",
          params: [actorId, "privacy.marketing_consent_withdrawn", "privacy_request", id]
        }
      ]);
      console.log("admin.privacy.marketing_consent_withdrawn", {
        actorId,
        requestId: id,
        updatedEnquiries: tx.results[0].rowCount
      });
      return res.json({ ok: true, status: "completed", updatedEnquiries: tx.results[0].rowCount, identityVerified: true });
    }

    if (request.request_type === "deletion" && status === "completed") {
      const exportRows = await db.query(
        "SELECT export_storage_key FROM privacy_requests WHERE lower(email) = lower($1) AND export_storage_key IS NOT NULL",
        [request.email]
      );
      // Remove private exports first. If storage deletion fails, do not claim the deletion workflow is complete.
      for (const row of exportRows.rows) await storage.del(row.export_storage_key);

      const tx = await db.transaction([
        {
          sql: "DELETE FROM notification_outbox WHERE (event_type = 'contact_inquiry' AND event_id IN (SELECT id FROM contact_inquiries WHERE lower(email) = lower($1))) OR (event_type = 'privacy_request' AND event_id IN (SELECT id FROM privacy_requests WHERE lower(email) = lower($1)))",
          params: [request.email]
        },
        {
          sql: "DELETE FROM contact_inquiries WHERE lower(email) = lower($1)",
          params: [request.email]
        },
        {
          sql: "UPDATE privacy_requests SET name = '[redacted]', email = 'redacted+' || id || '@invalid.local', details = '[redacted]', idempotency_key = NULL, export_storage_key = NULL, export_created_at = NULL, export_checksum_sha256 = NULL, identity_verification_method = NULL, correction_field = NULL, fulfilled_contact_id = NULL, fulfillment_note = '[redacted]', updated_at = now() WHERE lower(email) = lower($1) AND id <> $2",
          params: [request.email, id]
        },
        {
          sql: "UPDATE privacy_requests SET name = '[redacted]', email = 'redacted+' || id || '@invalid.local', details = '[redacted]', idempotency_key = NULL, export_storage_key = NULL, export_created_at = NULL, export_checksum_sha256 = NULL, identity_verified_at = now(), identity_verification_method = $2, correction_field = NULL, fulfilled_contact_id = NULL, status = 'completed', fulfillment_method = 'verified_data_deletion', fulfillment_note = 'Matching live contact data and private exports removed; backups retained under their published expiry schedule.', fulfilled_at = now(), updated_at = now() WHERE id = $1",
          params: [id, verificationMethod]
        },
        {
          sql: "INSERT INTO admin_audit_logs (actor_id, action, entity_type, entity_id) VALUES ($1, $2, $3, $4)",
          params: [actorId, "privacy.deletion_completed", "privacy_request", id]
        }
      ]);
      console.log("admin.privacy.deletion_completed", {
        actorId,
        requestId: id,
        deletedEnquiries: tx.results[1].rowCount,
        removedExports: exportRows.rows.length
      });
      return res.json({
        ok: true,
        status: "completed",
        deletedEnquiries: tx.results[1].rowCount,
        removedExports: exportRows.rows.length,
        redacted: true,
        backupCopiesExpireSeparately: true
      });
    }

    await db.transaction([
      {
        sql: "UPDATE privacy_requests SET status = $1, updated_at = now() WHERE id = $2",
        params: [status, id]
      },
      {
        sql: "INSERT INTO admin_audit_logs (actor_id, action, entity_type, entity_id) VALUES ($1, $2, $3, $4)",
        params: [actorId, "privacy_request.status_changed", "privacy_request", id]
      }
    ]);
    console.log("admin.privacy_request.status_changed", { actorId, requestId: id, status });
    return res.json({ ok: true, status });
  } catch (error) {
    console.error("admin.privacy_request.mutation.failed", {
      message: String(error?.message || "unknown").slice(0, 160)
    });
    return res.status(500).json({ error: "The privacy request could not be updated. Try again." });
  }
}

function clean(value, max) {
  if (typeof value !== "string") return "";
  return value.normalize("NFKC").replace(/[\\u0000-\\u0008\\u000B\\u000C\\u000E-\\u001F]/g, "").trim().slice(0, max);
}
