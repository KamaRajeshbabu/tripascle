CREATE TABLE IF NOT EXISTS notification_outbox (
  id text PRIMARY KEY DEFAULT (gen_random_uuid())::text,
  event_type text NOT NULL CHECK (event_type IN ('contact_inquiry', 'privacy_request')),
  event_id text NOT NULL,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'processing', 'retry', 'sent', 'failed', 'skipped')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  lease_until timestamptz,
  sent_at timestamptz,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (event_type, event_id)
);

CREATE INDEX IF NOT EXISTS notification_outbox_due_idx
  ON notification_outbox (status, next_attempt_at, created_at);

ALTER TABLE privacy_requests
  ADD COLUMN IF NOT EXISTS export_storage_key text,
  ADD COLUMN IF NOT EXISTS export_created_at timestamptz,
  ADD COLUMN IF NOT EXISTS export_checksum_sha256 text,
  ADD COLUMN IF NOT EXISTS identity_verification_method text,
  ADD COLUMN IF NOT EXISTS correction_applied_at timestamptz,
  ADD COLUMN IF NOT EXISTS correction_field text,
  ADD COLUMN IF NOT EXISTS fulfilled_contact_id text,
  ADD COLUMN IF NOT EXISTS response_delivered_at timestamptz,
  ADD COLUMN IF NOT EXISTS fulfillment_method text,
  ADD COLUMN IF NOT EXISTS fulfillment_note text,
  ADD COLUMN IF NOT EXISTS fulfilled_at timestamptz;


ALTER TABLE contact_inquiries
  ALTER COLUMN privacy_notice_version SET DEFAULT '2026-12-20';

CREATE INDEX IF NOT EXISTS privacy_requests_export_created_at_idx
  ON privacy_requests (export_created_at)
  WHERE export_storage_key IS NOT NULL;
