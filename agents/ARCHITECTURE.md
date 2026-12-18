# TRIPASCLE Website — Architecture

## Overview
Static-first serverless corporate website deployed on Hatchable. This is not a conventional Node service or compiled single-page application.

## Runtime and delivery
- Static HTML/CSS/JavaScript in public/.
- Dynamic catch-all 404 in pages/[...path].js.
- API handlers in api/, running in Hatchable V8 isolates.
- PostgreSQL via the Hatchable SDK and parameterized db.query calls.
- Private object storage for database export files.
- Daily scheduled backup route declared in hatchable.toml.
- No package.json, package manager install, bundler, TypeScript compile step or npm dependency graph is present. Hatchable does not provide a traditional build pipeline.

## API boundaries
Public:
- POST /api/contact
- POST /api/privacy-request
- POST /api/analytics/pageview

Admin:
- GET /api/admin/overview
- GET /api/admin/inquiries
- PATCH/PUT/DELETE /api/admin/inquiries/:id
- GET /api/admin/privacy-requests
- PATCH/PUT /api/admin/privacy-requests/:id
- GET /api/admin/backup-history
- GET /api/admin/backups/:id

Scheduler only:
- POST /api/jobs/daily-backup

Each routed handler declares access tier and accepted methods. The platform edge enforces admin and scheduler restrictions before handler execution.

## Data model
- contact_inquiries: lead data, privacy acknowledgement/version, optional marketing preference and workflow status.
- privacy_requests: access, correction, deletion or marketing consent withdrawal requests.
- page_analytics: aggregate page views keyed by path and date.
- admin_audit_logs: actor/action/entity metadata without message content or email.
- backup_runs: backup object key, checksum, row counts, status and timestamp.

Indexes cover enquiry email/created time, privacy email/created time and status/created time, admin audit date/entity and backup run date. Page analytics uses page_path and viewed_on as its primary key.

## Authentication and authorization
No app end-user auth is enabled. Admin operations use Hatchable collaborator identity and access=admin. Public form and analytics routes are anonymous but validate inputs, same-origin browser requests and rate limits. Do not add custom password handling without a product requirement.

## Data flows
Browser -> public API -> server-side validation -> parameterized PostgreSQL writes.
Owner browser -> edge admin role gate -> admin API -> database/private storage.
Platform scheduler -> scheduler-only backup handler -> paginated table export -> private storage -> manifest/checksum -> backup_runs.

## Security boundaries
- No application API secrets configured in project environment variables.
- No wildcard CORS response.
- Visitor text is rendered with DOM textContent in owner UI.
- Backup objects are private; download links are short-lived and admin-gated.
- Static HTML includes CSP meta policies. The dynamic 404 is being updated to emit an HTTP CSP header with frame protection.
- HSTS and global response header policies are not yet independently verified.

## Architecture trade-offs
Hatchable does not run npm install or build commands and rejects conventional framework/bundler approaches. Avoid introducing those. A single serverless project suits a mostly static marketing site with several database-backed workflows; microservices, queues, caches and load balancers are not justified by current complexity.

## Limitations
No formal staging environment, test runner, dependency graph, CI/CD pipeline or infrastructure-as-code configuration was found. Backups have checksummed manifests but restoration is not yet tested. A cross-table transactionally consistent snapshot has not been demonstrated. Customer accounts and tenant isolation are out of scope.
