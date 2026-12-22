# TRIPASCLE — System Architecture

## Product boundary

TRIPASCLE is a static-first corporate website and venture-studio presentation with a small owner-operated enquiry inbox and privacy-request workflow. It is not a customer-account SaaS. TRIPASCLE OS on the public site is an internal R&D roadmap, not a deployed operating system.

Retain the current architecture until product scope or measured scale justifies a change. Do not migrate to Next.js/React, introduce a build tool, microservices, queues, AI agents, payments, uploads or Three.js merely to follow a technology trend.

## Runtime and delivery

- Hosting/runtime: Hatchable project `tripascle-people`; Hatchable V8 isolates, not a conventional Node server.
- Frontend: static HTML in `public/`, shared CSS in `public/theme.css` and `public/legal.css`, client JS in `public/site.js`, `public/admin.js`, `public/privacy.js`, `public/antiabuse.js`.
- Routing: static files plus `pages/[...path].js` for dynamic 404 handling.
- Backend: 16 API handler files; 17 active deployed functions including the page route.
- Database: project-isolated PostgreSQL via Hatchable SDK and parameterized `db.query`.
- Storage: private object storage for backup manifests/parts and temporary privacy exports.
- Operations: Hatchable cron, one-shot scheduler, transactional email and admin collaborator identity.
- No `package.json`, package lock, npm install, bundler, TypeScript compile, test runner or independent CI build exists. The deployed source is the source executed by the platform.

## Route and access boundaries

Public:
- `POST /api/contact`
- `POST /api/privacy-request`
- `POST /api/analytics/pageview`
- `GET /api/public-config`
- `GET /api/health`

Admin-only (edge-enforced `access = 'admin'`):
- `GET /api/admin/overview`
- `GET /api/admin/inquiries`
- `PATCH|PUT|DELETE /api/admin/inquiries/:id`
- `GET /api/admin/privacy-requests`
- `PATCH|PUT /api/admin/privacy-requests/:id`
- `POST /api/admin/privacy-requests/:id/fulfillment`
- `GET /api/admin/backup-history`
- `GET /api/admin/backups/:id`

Scheduler-only (edge-enforced `access = 'scheduler'`; external requests return 404):
- `POST /api/jobs/daily-backup`
- `POST /api/jobs/dispatch-notifications`
- `POST /api/jobs/retention-cleanup`

No app end-user auth is enabled. The owner inbox uses Hatchable owner/admin collaborator sessions; there is no local password, OTP or customer-user table. Edge authorization is the control boundary; hiding an admin link is not a security control.

## Data model

Application tables:
- `contact_inquiries`: enquiry data, status, privacy notice version/time/purpose hash, independent optional marketing consent and idempotency key.
- `privacy_requests`: access/correction/deletion/withdrawal requests, operator identity attestation, private-export metadata, correction field and response-delivery evidence.
- `notification_outbox`: durable contact/privacy notification events, leases, retry state and provider outcomes. Delivery is at-least-once; a send followed by a failed state update can produce a duplicate email.
- `page_analytics`: aggregate page path/day counts, no visitor identifier.
- `admin_audit_logs`: actor/action/entity metadata, without enquiry message content or email.
- `backup_runs`: private manifest key, checksum, row counts and status.
- `__hatchable_migrations`: platform migration ledger.

Constraints include primary keys, unique idempotency/outbox event keys, type/status checks and non-negative aggregate counts. There are no application foreign keys. No RLS is configured because there are no customer-owned/tenant rows; all operational data is centrally managed through admin-only APIs.

## Core data flows

### Contact and privacy submissions

Browser form -> same-origin / Fetch Metadata validation -> input normalization and validation -> honeypot -> idempotency check -> transaction-scoped advisory lock keyed by normalized email -> atomic email quota check + PostgreSQL record and outbox event -> optional Cloudflare Turnstile Siteverify -> immediate scheduler request -> hourly retry worker -> Hatchable email if the owner recipient is configured.

The database remains authoritative for the enquiry. The outbox retries failed delivery, but the owner recipient is currently unset. Turnstile code is implemented but disabled until both site and secret keys are configured. Email-only limits are not a reliable IP/WAF abuse boundary.

### Owner inbox

Hatchable admin collaborator -> edge `access='admin'` -> admin APIs -> PostgreSQL/private storage. Visitor-controlled values are inserted into DOM using textContent, not HTML string sinks. Mutations are audit logged.

### Privacy fulfilment

- Access: operator attests independent identity verification, creates a JSON export limited to the requester's matching enquiry/privacy rows, downloads it through a 30-second signed URL, then records delivery through a verified channel. The private object is eligible for deletion after 24 hours.
- Correction: operator attests identity, selects a matching enquiry and a field from a server-side allowlist, applies the update and records response delivery.
- Deletion: operator attests identity, deletes matching primary enquiry rows, removes temporary exports and redacts the request. Backup copies remain until their separate 30-day lifecycle expires; provider email/log retention is not established here.
- Marketing withdrawal: operator attests identity and clears marketing consent for matching records.
- Identity verification is an operator attestation, not an external identity-proofing service.

### Backups and retention

- Daily database export at 21:00 UTC.
- Page size 300, private JSON parts, per-part SHA-256 and manifest SHA-256.
- Backup files are pruned after 30 days.
- Latest observed manifest and all three referenced chunks passed checksum verification.
- Export integrity is not proof of a transactionally consistent cross-table snapshot or successful restore. The current export queries are paginated across separate DB calls; no isolated restore drill has been completed.
- Contact/privacy record purging remains disabled until owner-selected retention periods are configured with a documented business/legal basis.

### Health and monitoring

`GET /api/health` checks database reachability and whether the latest completed backup is recent. Hatchable logs are available. No external uptime monitor, alert receiver, error-tracking provider, load test or WAF/IP throttle is configured.

## Performance and measurement

See `agents/PERFORMANCE.md` for the full performance decision matrix and platform constraints.

- Public pages are static HTML served through Hatchable's built-in static CDN; no SPA or build-time renderer is required for the current information architecture.
- Existing assets already use WebP for raster wordmark/portrait and SVG for vector marks/poster. Below-fold founder imagery is lazy-loaded with async decoding; above-fold identity remains eager.
- The owner inbox uses request de-duplication, parallel independent data reads, bounded keyset pagination and set-based privacy-request joins. The UI uses native DOM updates and page-specific scripts; it does not carry a React reconciliation/runtime cost.
- A first-party, privacy-reduced Web Vitals collector aggregates daily LCP/CLS/TTFB and an explicitly labelled interaction-duration proxy. Do Not Track and preview traffic are excluded. Aggregate metrics are backed up and pruned after 90 days.
- The existing notification outbox + scheduler remains the durable async-work pattern. Each five-job dispatch batch reads contact and privacy source records with at most two set-based queries; delivery and state transitions remain isolated per job. Turnstile Siteverify is bounded by an 8-second request timeout.
- The public Turnstile configuration response caches only its enabled flag and public site key for 60 seconds, with a 300-second stale-while-revalidate window. Owner and personal-data APIs remain non-cacheable.
- Brotli/Gzip negotiation, immutable CDN TTLs, Redis, OpenTelemetry exporters, DB pool sizes, region placement and app replica counts are hosting/provider-managed or not exposed by this project. Do not claim they are enabled without response-header/provider evidence.

## UI system and interactions

- Current deployed visual system: Obsidian/Stone/Terracotta, using #0A0B0D, #111317, #181B20, #F5F4F0, #A0A3AB, #E06D44, #7A9A8B and #E6E1D6. This is the production source of truth.
- Shared corner tokens: responsive 24–36px cards, 20–30px panels, 18px subpanels, 16px fields, 999px pills, responsive 24–32px dialogs.
- Shared motion tokens: 140ms fast, 220ms base, 650ms section reveal; consistent easing and stagger tokens; reduced-motion rules disable transitions and smooth scrolling.
- Desktop header shrinks 76px to 68px; mobile 68px to 64px. Existing mobile navigation, portfolio stage filters and quick-navigation dialog remain native/keyboard-operable.
- Frequent controls aim for 44px targets where practical. Quick-find uses the dynamic viewport and safe-area padding so its results remain usable when a mobile keyboard is open. SVG brand-mark favicon and theme-color metadata are used consistently, including the admin shell and 404 page. No floating search pill, long-press shortcuts, swipe-back interception, swipe-only tabs or 3D/WebGL are justified by current journeys.

## Security controls and limitations

- Parameterized SQL for user values; correction SQL identifiers are allowlisted before interpolation.
- Hatchable supplies global HSTS, nosniff, strict-origin-when-cross-origin referrer policy and frame-ancestors response headers. API handlers do not re-emit duplicate platform headers. Runtime verification showed handler-level Referrer-Policy overrides are superseded by the platform policy; cross-origin requests therefore receive only the origin, not the signed URL path/query.
- Public forms validate same-origin/Fetch Metadata, honeypot, input lengths and idempotency. Per-email quotas are serialized with transaction-scoped advisory locks to prevent concurrent requests from exceeding the configured limits.
- Analytics pageview requires same-origin/Fetch Metadata and an allowlisted path. Draft-host and `_preview` visits are excluded from the production aggregate counter.
- Admin and scheduler tiers are enforced by Hatchable edge. Anonymous route probes returned 401 for all 8 admin APIs and 404 for all 3 scheduler APIs.
- No wildcard CORS, app secret or browser-exposed private credential was found in the reviewed source.
- No unsafe DOM HTML sink, eval or dynamic Function was found in the reviewed browser code.
- Turnstile is disabled until owner keys are configured. No trusted client IP signal has been confirmed in platform docs; do not trust arbitrary forwarded headers.
- No payments, uploads, customer signup, OTP, AI tool calls or multi-tenant APIs exist, so corresponding red-team cases are not applicable to this product surface.
- CSP meta policies exist on static pages. Contact/Data Rights duplicate `connect-src` directives were removed. Global anti-framing policy remains platform-dependent.
- Google Fonts is an external render dependency and is disclosed in the privacy notice.

## Platform trade-offs and release gates

Hatchable does not run npm install/build commands or compile TypeScript. A single serverless project suits the current mostly static site and small data workflows. No independent staging database, formal test runner, dependency graph, CI/CD pipeline or infrastructure-as-code exists. Draft preview is not staging.

Not ready for public release until the owner:
1. Changes project visibility from Personal to Public and anonymous canonical URL checks are repeated.
2. Configures and tests Turnstile.
3. Configures a permitted owner notification recipient and verifies delivery.
4. Selects data retention periods after legal/business review.
5. Arranges trusted edge/WAF abuse protection or a documented trusted client-IP rate limiter.
6. Completes an isolated restore drill.
7. Confirms legal entity, registered/contact details, processors/subprocessors, DPAs, cross-border handling and asset provenance with evidence and qualified review.

Customer accounts, per-user RLS, AI agents, payments, file uploads, external monitoring and 3D/WebGL remain future scope only when supported by a defined user journey and threat model.

## Design reference integration

The external design knowledge set and adoption decisions are recorded in `agents/DESIGN.md`. The implementation is intentionally native HTML/CSS/JavaScript on the existing Hatchable static-first architecture. Multi-pass review means distinct design, accessibility, motion/performance and architecture checks; do not create unbounded agent processes or introduce dependencies just to simulate an agent swarm. All edits remain subject to source review, dry-run validation and deployed regression checks.
