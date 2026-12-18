ALTER TABLE contact_inquiries
  ADD COLUMN status text NOT NULL DEFAULT 'new',
  ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN privacy_consent boolean NOT NULL DEFAULT false,
  ADD COLUMN privacy_notice_version text NOT NULL DEFAULT '2026-12-19',
  ADD COLUMN marketing_consent boolean NOT NULL DEFAULT false,
  ADD COLUMN marketing_consent_at timestamptz;

ALTER TABLE contact_inquiries
  ADD CONSTRAINT contact_inquiries_status_check
  CHECK (status IN ('new', 'in_progress', 'resolved'));

CREATE TABLE privacy_requests (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name text NOT NULL,
  email text NOT NULL,
  request_type text NOT NULL,
  details text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'new',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT privacy_requests_type_check CHECK (request_type IN ('access', 'correction', 'deletion', 'withdraw_consent')),
  CONSTRAINT privacy_requests_status_check CHECK (status IN ('new', 'verifying', 'in_progress', 'completed', 'rejected'))
);

CREATE INDEX privacy_requests_email_created_at_idx ON privacy_requests (email, created_at DESC);
CREATE INDEX privacy_requests_status_created_at_idx ON privacy_requests (status, created_at DESC);

CREATE TABLE admin_audit_logs (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  actor_id text NOT NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX admin_audit_logs_created_at_idx ON admin_audit_logs (created_at DESC);
CREATE INDEX admin_audit_logs_entity_idx ON admin_audit_logs (entity_type, entity_id);

CREATE TABLE page_analytics (
  page_path text NOT NULL,
  viewed_on date NOT NULL DEFAULT current_date,
  view_count bigint NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (page_path, viewed_on),
  CONSTRAINT page_analytics_count_check CHECK (view_count >= 0)
);

CREATE TABLE backup_runs (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  storage_key text NOT NULL,
  checksum_sha256 text NOT NULL,
  row_counts jsonb NOT NULL,
  status text NOT NULL DEFAULT 'complete',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT backup_runs_status_check CHECK (status IN ('complete', 'failed'))
);

CREATE INDEX backup_runs_created_at_idx ON backup_runs (created_at DESC);