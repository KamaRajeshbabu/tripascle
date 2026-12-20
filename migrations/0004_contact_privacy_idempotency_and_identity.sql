ALTER TABLE contact_inquiries ADD COLUMN IF NOT EXISTS idempotency_key text;
CREATE UNIQUE INDEX IF NOT EXISTS contact_inquiries_idempotency_key_uq ON contact_inquiries (idempotency_key) WHERE idempotency_key IS NOT NULL;
ALTER TABLE privacy_requests ADD COLUMN IF NOT EXISTS idempotency_key text;
CREATE UNIQUE INDEX IF NOT EXISTS privacy_requests_idempotency_key_uq ON privacy_requests (idempotency_key) WHERE idempotency_key IS NOT NULL;
ALTER TABLE contact_inquiries ADD COLUMN IF NOT EXISTS privacy_consent_at timestamptz;
ALTER TABLE contact_inquiries ADD COLUMN IF NOT EXISTS privacy_consent_purpose_hash text;
ALTER TABLE privacy_requests ADD COLUMN IF NOT EXISTS identity_verified_at timestamptz;