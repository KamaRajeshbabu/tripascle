# TRIPASCLE Website — Architecture

## Overview
Static-first, serverless corporate website deployed on Hatchable. This is not a compiled Next.js application or a conventional Node service. The site has three separate content horizons: commercial engineering services delivered to clients, a stage-honest venture portfolio, and TRIPASCLE OS as an internal R&D roadmap only.

## Runtime and delivery
- Static HTML/CSS/JavaScript in `public/`.
- Dynamic catch-all 404 in `pages/[...path].js`.
- API handlers in `api/`, running in Hatchable V8 isolates.
- PostgreSQL via the Hatchable SDK and parameterized `db.query` calls.
- Private object storage for database export files.
- Daily scheduled backup route declared in `hatchable.toml`.
- No `package.json`, package-manager install, bundler, TypeScript compile step or npm dependency graph is present. Do not introduce a non-supported build pipeline.
- Shared client behavior in `public/site.js`: responsive navigation, reduced-motion-aware reveal, aggregate page events, contact submission, portfolio stage filtering and command palette.

## API boundaries
Public:
- POST `/api/contact`
- POST `/api/privacy-request`
- POST `/api/analytics/pageview`

Admin:
- GET `/api/admin/overview`
- GET `/api/admin/inquiries`
- PATCH/PUT/DELETE `/api/admin/inquiries/:id`
- GET `/api/admin/privacy-requests`
- PATCH/PUT `/api/admin/privacy-requests/:id`
- GET `/api/admin/backup-history`
- GET `/api/admin/backups/:id`

Scheduler only:
- POST `/api/jobs/daily-backup`

Each routed handler declares an access tier and accepted methods. Hatchable's edge enforces admin and scheduler restrictions before handler execution.

## Data model
- `contact_inquiries`: lead data, privacy acknowledgement/version, consent timestamp, consent-purpose SHA-256 hash, optional marketing preference/timestamp, idempotency key and workflow status.
- `privacy_requests`: access, correction, deletion or marketing-consent withdrawal requests, idempotency key and optional operator identity-verification attestation timestamp.
- `page_analytics`: aggregate page views keyed by path and date.
- `admin_audit_logs`: actor/action/entity metadata without enquiry message content or email.
- `backup_runs`: backup object key, checksum, row counts, status and timestamp.

Indexes cover enquiry email/created time, privacy email/created time and status/created time, unique idempotency keys, admin audit date/entity and backup run date. Page analytics uses page_path and viewed_on as its primary key.

## Authentication and authorization
No app end-user auth is enabled. Admin operations use Hatchable collaborator identity and `access='admin'`. Public form and analytics routes are anonymous but validate inputs and same-origin browser requests. Email-based rate limits are present; they do not replace edge IP abuse controls, CAPTCHA or WAF protection.

## Data flows
Browser -> public API -> server-side validation -> parameterized PostgreSQL writes.
Owner browser -> edge admin role gate -> admin API -> database/private storage.
Platform scheduler -> scheduler-only backup handler -> paginated table export -> private storage -> manifest/checksum -> backup_runs.
Contact/privacy writes -> best-effort platform email notification when the owner configures a permitted `owner_notification_email`; database receipt remains the source of truth. Notification delivery is not confirmed until the owner sets and tests that value.

## Privacy workflow boundaries
- Contact consent stores a notice version, timestamp and purpose hash; optional marketing consent is independent.
- Client retries carry idempotency keys and corresponding unique indexes prevent duplicate writes.
- Access and correction requests cannot be marked completed because a secure export and correction/response delivery workflow is not implemented.
- Deletion currently removes matching contact enquiry records and redacts the current privacy request. It is not a proven full erasure across provider logs, prior privacy requests, backups or third-party processors.
- Marketing-consent withdrawal updates matching enquiry records and is audit logged.
- Identity verification is an operator attestation captured by the authenticated inbox; it is not an external identity-proofing service.

## Security boundaries
- No application API secrets are configured in project environment variables.
- No wildcard CORS response.
- Visitor text is rendered with DOM textContent in the owner UI.
- Backup objects are private; download links are short-lived and admin-gated.
- Public pages include restrictive CSP meta policies; the unknown-route response has a platform response policy. Prior response checks observed HSTS, nosniff and Referrer-Policy. Global anti-framing policy remains platform-dependent.
- Contact and privacy notification email uses Hatchable's platform email infrastructure. No custom sending domain or recipient delivery has been verified.

## Architecture trade-offs
Hatchable does not run npm install or build commands and does not compile TypeScript. Avoid introducing an unsupported framework/bundler. A single serverless project suits a mostly static marketing site with a small number of database-backed workflows; microservices, queues, caches and load balancers are not justified by current complexity.

## Limitations and release gates
- No formal staging environment, test runner, dependency graph, CI/CD pipeline or infrastructure-as-code configuration was found.
- Backups have checksummed manifests but restoration is not yet tested; cross-table transactional consistency is not demonstrated.
- No dedicated CAPTCHA, verified WAF/IP rate limiter, external error/uptime monitoring or load test is configured.
- Owner must set the notification recipient in the Configure tab and test actual delivery.
- Project visibility is still Personal/private; public release requires owner action and anonymous retesting of the canonical URL.
- Contracting entity, registered address, privacy contact, provider/subprocessor list, DPAs, cross-border processing and asset provenance require evidence and legal review.
- Customer accounts and tenant isolation are out of scope.
