-- Performance indexes for admin keyset pagination, join predicates and aggregate analytics.
CREATE INDEX IF NOT EXISTS contact_inquiries_created_id_idx
  ON contact_inquiries (created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS contact_inquiries_email_lower_created_idx
  ON contact_inquiries (lower(email), created_at ASC, id ASC);

CREATE INDEX IF NOT EXISTS privacy_requests_created_id_idx
  ON privacy_requests (created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS privacy_requests_status_created_id_idx
  ON privacy_requests (status, created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS page_analytics_viewed_on_path_idx
  ON page_analytics (viewed_on DESC, page_path);

CREATE INDEX IF NOT EXISTS admin_audit_logs_created_id_idx
  ON admin_audit_logs (created_at DESC, id DESC);

-- Privacy-preserving first-party RUM: store only daily metric buckets and counts.
CREATE TABLE IF NOT EXISTS web_vitals_daily (
  page_path text NOT NULL,
  viewed_on date NOT NULL DEFAULT CURRENT_DATE,
  metric_name text NOT NULL CHECK (metric_name IN ('LCP', 'CLS', 'INP_PROXY', 'TTFB')),
  bucket text NOT NULL CHECK (bucket IN ('good', 'needs_improvement', 'poor')),
  sample_count integer NOT NULL DEFAULT 0 CHECK (sample_count >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (page_path, viewed_on, metric_name, bucket)
);

CREATE INDEX IF NOT EXISTS web_vitals_daily_viewed_on_idx
  ON web_vitals_daily (viewed_on DESC, metric_name, page_path);
