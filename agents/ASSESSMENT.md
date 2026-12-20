# TRIPASCLE — Principal Engineering Assessment

Assessment baseline: deployment v24, project `proj_nlXSPJNSzWXU`, reviewed 20 December 2026.
Scope: existing corporate website, public enquiry/privacy workflows, owner inbox, scheduled backup/notification/retention jobs. This assessment does not authorize a replacement application or a customer-account SaaS.

## Executive architecture decision

**Retain the current static-first Hatchable architecture.** The existing product is a corporate and venture-studio website with a small owner-operated CRM/privacy workflow. It is not currently a customer-facing transactional SaaS. Its current complexity does not justify a Next.js migration, React SPA, Three.js/WebGL scene, microservices, a message broker, a separate authentication system or a large dependency graph.

Hatchable is the execution platform, not a conventional Node host:
- Frontend: static HTML in `public/`, CSS in `public/theme.css` and `public/legal.css`, browser JavaScript in `public/site.js`, `public/admin.js`, `public/privacy.js`, `public/antiabuse.js`.
- Routing: Hatchable static file serving plus `pages/[...path].js` for the dynamic 404.
- Backend: 16 project API handler files deployed as 17 active runtime functions including the catch-all page route.
- Database: project-isolated PostgreSQL, raw parameterized SQL through the Hatchable SDK; no ORM.
- Storage: private object storage for backup parts/manifests and short-lived privacy exports.
- Operations: Hatchable cron and one-shot scheduler, Hatchable email, owner/admin collaborator identity.
- Delivery: Hatchable's atomic deploy snapshots files and API functions. There is no npm install, bundler, TypeScript compile, package manifest, CI runner or independent staging environment.

Do not introduce React/Next.js/Three.js, AI providers, payments, uploads or customer accounts unless a future product requirement establishes a real user journey and a platform-compatible design.

## Repository and runtime inventory

Deployment v24 was active at assessment start. Repository inventory: 53 entries including generated AGENTS.md, seven agent documents and Hatchable config; dry-run release payload: 22 public files, 16 API handler files, 1 page route and 5 migrations. The project exposes 17 active runtime functions including the page route, and 7 application tables plus the Hatchable migration ledger. There is no `package.json`, package lock, node_modules, build script or dependency graph.

### Routes and handlers

Public:
- `POST /api/contact`
- `POST /api/privacy-request`
- `POST /api/analytics/pageview`
- `GET /api/public-config`
- `GET /api/health`

Admin-gated:
- `GET /api/admin/overview`
- `GET /api/admin/inquiries`
- `PATCH|PUT|DELETE /api/admin/inquiries/:id`
- `GET /api/admin/privacy-requests`
- `PATCH|PUT /api/admin/privacy-requests/:id`
- `POST /api/admin/privacy-requests/:id/fulfillment`
- `GET /api/admin/backup-history`
- `GET /api/admin/backups/:id`

Scheduler-only:
- `POST /api/jobs/daily-backup`
- `POST /api/jobs/dispatch-notifications`
- `POST /api/jobs/retention-cleanup`

The platform edge enforces `access = 'admin'` and `access = 'scheduler'` before handler execution. No application end-user authentication is enabled or needed for this product. Admin identity comes from the Hatchable owner/admin collaborator session; there is no local password table, login form, customer session or RLS tenancy model.

### Database

Tables:
- `contact_inquiries`: enquiry details, workflow status, privacy acknowledgement/version/time/purpose hash, optional marketing consent/time, idempotency key.
- `privacy_requests`: access/correction/deletion/marketing-withdrawal requests, identity attestation, export/correction/delivery evidence.
- `notification_outbox`: durable notification event queue, leases, retry counters and provider outcome.
- `page_analytics`: aggregate daily page counts by allowlisted route; no visitor identifier.
- `admin_audit_logs`: actor/action/entity metadata.
- `backup_runs`: private backup manifest key, SHA-256 checksum, table row counts, status and timestamp.
- `__hatchable_migrations`: platform migration ledger.

Constraints include primary keys, unique idempotency/outbox keys, status/type checks and non-negative aggregate page counts. The schema has no application foreign keys. The owner/admin edge gate is the security boundary; database RLS is not currently a product requirement because there are no customer accounts or tenant-owned rows.

Latest observed aggregate state: 1 contact enquiry, 0 privacy requests, 0 outbox events, 20 daily analytics rows, 7 complete backup records and 0 failed backup records. No row-level personal information was included in this assessment output.

### Scheduled jobs

- Daily database export at 21:00 UTC.
- Hourly notification-outbox dispatch.
- Hourly retention cleanup and private privacy-export expiry.

All three jobs are active. Their latest scheduler metadata showed no recorded scheduler error. Owner notification recipient, Turnstile site/secret keys, and record-retention periods are not configured.

### External dependencies and secrets

- Google Fonts is requested by CSS/page styles.
- Cloudflare Turnstile is implemented as an optional integration but disabled because its site key and secret are absent.
- Hatchable SDK services provide DB, private storage, scheduler and transactional email.
- No AI, payment, analytics-vendor, OAuth, external customer identity, file-upload or 3D/WebGL integration exists.
- Project application environment has no configured application secrets. Runtime process environment exposes platform-injected Hatchable gateway/browser tokens only; these are not used in browser code.
- No custom domain, external error-monitoring provider, uptime alert integration or WAF/IP throttling configuration is evidenced.

## Dependency map

```text
Static public pages
  ├── theme.css + legal.css
  ├── site.js
  │    ├── responsive nav / sticky header
  │    ├── reveal + reduced-motion handling
  │    ├── aggregate page-view POST ───────────────> api/analytics/pageview
  │    ├── contact form + idempotency ─────────────> api/contact
  │    ├── portfolio stage filter
  │    └── quick-navigation command palette
  ├── privacy.js ──────────────────────────────────> api/privacy-request
  └── antiabuse.js ──> api/public-config ──────────> Cloudflare Turnstile (optional)

Owner inbox (static HTML + admin.js)
  ├── Hatchable collaborator session
  └── admin APIs (edge access=admin)
       ├── contact_inquiries / privacy_requests
       ├── admin_audit_logs
       ├── page_analytics
       └── private backup storage

Public form handlers
  ├── server validation / same-origin check / honeypot
  ├── email-based rate caps / idempotency
  ├── optional Turnstile Siteverify
  ├── PostgreSQL write + notification_outbox insert
  └── scheduler.now ──> notification dispatcher ──> Hatchable email

Cron scheduler
  ├── daily-backup ──> private storage manifest + SHA-256
  ├── dispatch-notifications ──> durable retry worker
  └── retention-cleanup ──> optional record purge/redaction + export expiry
```

Shared UI dependencies are global stylesheet tokens and selectors/data attributes. API handlers are independent route modules; common patterns are currently duplicated between public form handlers. Do not change selector contracts, request payload shapes, SQL schema or the edge access tier without reviewing every caller.

## Feature inventory

| Area | State | Evidence / boundary |
|---|---|---|
| Corporate home, work/venture portfolio, Studio, legal and data-rights pages | Functional | Browser routes render; one H1 each; no horizontal overflow at 375/768/1440px. |
| Sticky header and scroll state | Partially functional | JS toggles `.scrolled`, but later CSS applies the same height to both states, defeating the intended shrink. |
| Mobile navigation | Functional | Toggle, aria-expanded state and Escape close work. It is a compact dropdown, not a full push-over drawer. |
| Reveal animation | Functional | IntersectionObserver progressive enhancement and reduced-motion override exist. |
| Portfolio stage filters | Functional | Native buttons with aria-pressed and live status. Target height is currently below 44px. |
| Quick navigation | Functional | Accessible dialog-based navigation with Ctrl/Cmd+K; not full-text site search. Trigger target is undersized. |
| Contact form | Functional with owner setup gaps | Server validation, honeypot, same-origin, crypto idempotency, email caps and outbox. Turnstile disabled; email recipient unset. |
| Privacy request form | Functional with owner setup gaps | Four request types, idempotency, same-origin, email caps and outbox. |
| Owner inbox | Functional behind platform auth | API data is edge-gated; DOM text is created via textContent. Uses browser confirm/prompt for sensitive operator attestations. |
| Access export and correction fulfilment | Implemented | Admin-only workflow; private 30-second download link, 24-hour object expiry, field allowlist and delivery evidence. |
| Deletion and marketing-consent withdrawal | Implemented | Identity attestation, database transaction and audit record. Backup copies remain until backup retention expiry. |
| Aggregate analytics | Functional | Daily path-level counts; no visitor ID or analytics cookie. |
| Notification outbox | Implemented | Queued, leased, retried, failed/skipped states; delivery is at-least-once, not guaranteed exactly-once. |
| Backups | Implemented; recovery unproven | Daily private export, per-part SHA-256 and manifest SHA-256. Latest manifest and all 3 stored chunks verified. No isolated restore drill performed. |
| Retention | Partially configured | Export cleanup after 24 hours is active. Contact/privacy record retention is disabled until owner selects periods. |
| Health endpoint | Functional | DB reachable and latest completed backup age reported. No external alerting integration. |
| Customer login/accounts, password reset, MFA, customer RLS | Not applicable | No customer-account product scope. |
| Payments, coupons, uploads, AI agents, Earth/3D experience | Not present / not applicable | No corresponding feature or backend contract exists. |
| CI, unit/integration/E2E test runner | Missing | No package manager, build pipeline, test runner or CI config found. Managed browser and Hatchable validators are available. |
| Monitoring / alerting | Missing | Platform logs and health endpoint exist; no external alert receiver/uptime monitor configured. |
| Staging | Missing | Draft host is a preview surface, not an independent staging environment or isolated database. |

## Interaction decision register

| Requested pattern | Decision | Rationale / implementation |
|---|---|---|
| Shrinks on scroll | INCLUDE / FIX | Existing scroll listener and state are meaningful; CSS currently overrides the height delta. Preserve subtle 76px → 68px desktop and 68px → 64px mobile behaviour after visual validation. |
| Floating pill | OMIT | No persistent action or bottom navigation need; risks obscuring content. |
| Grows into a menu | ADAPT | Keep the existing single mobile menu. Do not add a second floating navigation system. |
| Swipe between tabs | OMIT | Portfolio filters are small mutually exclusive filters; keyboard-operable buttons are more predictable and sufficient. |
| Animated icons | ADAPT | Keep restrained directional arrow feedback; no continuous icon motion. |
| Bottom search | OMIT | Quick navigation already serves low-frequency navigation. No evidence supports a floating search control. |
| Push-over drawer | ADAPT | Existing mobile nav is a compact dropdown; retain it unless future content density justifies a drawer. Escape dismissal and expanded state remain required. |
| Hold for shortcuts | OMIT | Hidden long-press actions add discoverability and accessibility costs without repeated advanced tasks. |
| Collapsing title | OMIT | Current pages are short marketing/legal pages, not long-form product documentation. |
| Swipe back anywhere | OMIT | Preserve browser/OS navigation and native text-selection/scroll gestures. |

## Motion and UX principle register

| Principle | Decision | Rule |
|---|---|---|
| 1 Squash/stretch | OMIT | No distortion of brand assets, type or business controls. |
| 2 Anticipation | ADAPT | Focus/hover affordance may preview the next state; never delay navigation. |
| 3 Staging | INCLUDE | Clear section hierarchy and one primary action per section. |
| 4 Pose-to-pose | N/A | No complex character/scene animation exists. |
| 5 Follow-through | OMIT | No decorative settling/bouncing required. |
| 6 Slow in/out | INCLUDE | Centralized standard easing for purposeful transitions. |
| 7 Arcs | OMIT | No 3D scene or spatial motion path exists. |
| 8 Secondary action | ADAPT | Arrow movement only supports the parent link action. |
| 9 Snappy timing | INCLUDE | Micro-interactions target 120–220ms; page reveals remain slower and restrained. |
| 10 Exaggeration | OMIT | Success/error feedback remains text-led and credible. |
| 11 Solid 3D drawing | N/A | No 3D scene; do not add Three.js for decoration. |
| 12 Overall appeal | INCLUDE | Preserve editorial typography, dark/stone/terracotta identity and controlled whitespace. |
| 13 Fitts | INCLUDE | Keep primary CTA in the hero and improve frequent controls' reach. |
| 14 Bigger hit areas | INCLUDE / FIX | Aim for 44px for navigation, filters, command trigger and admin actions where practical; retain 24px WCAG 2.2 minimum-size/spacing assessment for remaining inline links. |
| 15 Hick | INCLUDE | Keep four primary navigation destinations and two clear hero CTAs; avoid more floating choices. |
| 16 Miller | INCLUDE | Group capabilities, product stages, operating principles and legal sections by meaning. |
| 17 Doherty | INCLUDE | Disable submit controls immediately and report actual server states; do not claim background delivery before provider confirmation. |
| 18 Postel | INCLUDE | Normalize Unicode and trim input, but enforce explicit server limits and enums. |
| 19 Jakob | INCLUDE | Native links, buttons, forms, dialog and browser navigation. |
| 20 Frequency | INCLUDE | Minimal movement on frequent nav/filter/admin actions; expressive motion only for section transitions. |

## Defensive security test register

Testing was restricted to the owner's authorized Hatchable project. No destructive production writes, real customer record mutations, payment tests or external-system scans were performed.

| Threat | Test / inspection | Result | Severity / action |
|---|---|---|---|
| Direct admin route access | Anonymous requests to all 8 admin routes | 401 at edge, `gated_by=declared_access`; handler not executed | PASS |
| Scheduler route access | Anonymous requests to all 3 job routes | 404 at edge, `gated_by=declared_access` | PASS |
| Privileged signup / role escalation | Inspected app auth config, schema and public routes | No end-user signup or role assignment exists | N/A |
| URL ID manipulation / IDOR | Inspected resource handlers and UUID checks | Admin routes edge-gated; record ID queries scoped in SQL. No customer tenant model exists. | PASS at code-review level; no cross-tenant surface |
| Browser secret exposure | Inspected public source, config endpoint, env declarations and runtime variable names | No application secret delivered to browser; only Turnstile public site key is designed to be public when configured | PASS by inspection |
| Price / negative quantity / payment spoofing | Inspected all routes and schema | No commerce, pricing, payment or quantity workflow exists | N/A |
| Coupon / redemption abuse | Inspected all routes and schema | No redemption system exists | N/A |
| OTP brute force / account recovery | Inspected auth config and schema | No customer OTP or account login exists; owner auth is platform-managed | N/A |
| AI prompt injection / tool escalation | Inspected source and dependencies | No AI calls, tools or retrieval subsystem exists | N/A |
| XSS | Searched JS/HTML/API for innerHTML, outerHTML, eval, dynamic Function and inline event handlers; reviewed admin DOM construction | No unsafe sink found in reviewed files; admin output uses textContent | PASS by source inspection; no full dynamic fuzzing |
| Unsafe file upload | Inspected routes/storage usage | No user upload endpoint exists | N/A |
| Secret leakage | Inspected config and source declarations | No app secrets configured; no secret-looking literal in browser source found | PASS by inspection; Git history not independently available through Hatchable |
| SQL injection | Inspected SQL in API handlers | Parameterized values; correction column is selected from a strict allowlist before SQL identifier interpolation | PASS by source inspection |
| Same-origin / CSRF | Inspected public form handlers and exercised same-origin requests in stranger preview | Contact, privacy and analytics require HTTPS host-matched Origin; if Origin is omitted, only `Sec-Fetch-Site: same-origin` is accepted. Same-site sibling subdomains without Origin are rejected; no wildcard CORS | PASS for same-origin request path; invalid analytics route returned 400 after origin guard. Direct harness cannot faithfully spoof browser Origin/Host. |
| Rate-limit bypass | Inspected contact/privacy rate logic; validated PostgreSQL transaction and both CTE plans | Per-email quotas are now serialized by a transaction-scoped advisory lock, so concurrent same-email requests cannot all pass the same quota. Changing email still bypasses email-only limits; no trusted client-IP header is documented. | P1 before public launch; add trusted edge/WAF protection or a documented trusted client-IP signal. Do not trust arbitrary X-Forwarded-For. Concurrency logic is SQL-plan validated; live concurrent writes were not run against production. |
| CAPTCHA/automation abuse | Public config and runtime config flags | Turnstile is implemented but disabled because keys are absent | P1 owner setup gate |
| Notification queue | Aggregate database inspection and cron metadata | Queue currently empty; recipient unconfigured; no customer data sent to email in this audit | P1 owner setup gate |
| Backup integrity | Downloaded latest private manifest and each of 3 referenced chunks; recomputed SHA-256 | Manifest checksum and all chunk checksums match | PASS for integrity only; restore remains untested |
| Backup consistency / recovery | Inspected export implementation | Rows are paginated across separate DB queries, not a demonstrated single consistent transaction snapshot; no restore drill | P1 operational recovery gap |
| Deletion completeness | Inspected deletion and retention code | Live matching enquiry data and private exports are removed/redacted; backup copies remain up to 30 days, provider mail/log retention is not established | P1 policy/process evidence needed |
| Monitoring | Health endpoint and logs inspected | DB reachable, recent backup, zero errors in last 15 minutes; one historical 500 from the earlier synthetic fulfilment test; no external alerting | P2 setup gap |
| Public release | Project metadata and stranger-view checks | Project tier is Personal/private; canonical URL shows Hatchable sign-in wall | P0 owner action: Settings → Sharing → Public |
| Legal/vendor/asset rights | Source/docs inspected | Entity/contact details, processor inventory/DPAs, cross-border processing and asset provenance lack supporting evidence | P1 owner/legal review |

## Visual, accessibility and performance baseline

- All nine key routes (home, work, studio, contact, privacy, terms, cookies, data rights, owner inbox) were rendered at 375px, 768px and 1440px using a fresh stranger-view preview. Unknown-route 404 was verified separately on the canonical stranger-view preview; the draft host does not reproduce the catch-all page route exactly.
- No horizontal overflow; each page has one H1; no duplicate IDs; no image without alt; no unsafe `target=_blank` rel configuration; all visible form controls have associated labels. The hidden Turnstile token input is intentionally not user-labelled.
- Main cards use the responsive 24–36px radius system. The contact and data-rights fields use 16px. Brand, primary nav, stage filters, mobile menu and command trigger use 44px minimum targets; consent labels are at least 44px with 20px checkboxes; inline legal links meet a 24px target minimum.
- Some nav, command, filter and owner-inbox controls have a 33–42px hit area; improve frequent controls to 44px where layout permits.
- The v24 sticky-header override was fixed in v25: desktop 76px → 68px, mobile 68px → 64px. Browser checks confirmed the transition after scroll.
- Reveal transitions are 650ms while micro-interactions vary between 140–250ms. Reduced-motion CSS exists in both base and dark-theme sections. Centralize the timing/easing tokens; keep reveal motion slow and micro-interactions short.
- A fresh managed-Chromium 1440px preview sample measured FCP at 332ms and HTML transfer at 5.5KB; CSS, JS, wordmark and brand mark transferred at approximately 9.8KB, 3.6KB, 12.2KB and 0.7KB respectively (Google Fonts CSS was ~1.25KB; font binaries are external). This is one lab sample, not field Core Web Vitals. LCP and INP were not reliably exposed by the harness; no field CLS/INP/LCP measurement has been collected.
- Core deployed token contrast pairs calculated above WCAG AA: primary 17.89:1, secondary 7.80:1, muted 5.74:1, terracotta button text 6.04:1, sage 6.40:1 and stone 15.10:1 on the canvas; muted on the raised hover surface is 4.55:1. This is a token-pair check, not an exhaustive audit of every rendered state.
- Google Fonts is an external render dependency. No video or 3D scene is shipped. Local brand assets are small.
- A previous broad browser audit exceeded the 30-second managed-browser execution budget; the route matrix was rerun in six bounded batches and completed.

## Prioritized remediation plan

### P0 — public availability (owner action)
1. Owner changes Settings → Sharing → Public.
2. Re-run anonymous canonical URL tests for every page and public API. A temporary preview is not a substitute.

### P1 — before public launch
1. Configure Turnstile site key + server secret; verify Siteverify success/failure/action/hostname on both forms.
2. Configure an eligible owner notification recipient; submit a controlled test enquiry and verify delivery and outbox state.
3. Choose record-retention periods with a documented business/legal basis; do not invent arbitrary retention.
4. Add documented trusted edge/WAF rate limiting. No trusted client-IP header has been confirmed in Hatchable docs; do not use caller-supplied forwarding headers.
5. Perform a non-production restore drill and verify table-level counts/constraints before claiming recoverability.
6. Reconcile privacy notice, provider/subprocessor inventory, deletion/backups/mail retention, legal entity and contact details with evidence and qualified legal review.

### P2 — controlled in-scope engineering (implemented in v25 draft; awaiting final deploy)
1. Fixed the sticky-header override: 76px → 68px desktop and 68px → 64px mobile.
2. Centralized 140ms/220ms/650ms motion durations, easing and reveal stagger tokens.
3. Raised frequent navigation, command, stage-filter and owner inbox controls to 44px minimum where practical.
4. Removed duplicate `connect-src` directives from contact/data-rights CSP meta policies.
5. Made analytics page views require a strict HTTPS same-origin or same-origin/same-site Fetch Metadata check before path validation.
6. Permanently deleting an enquiry now also deletes its matching unsent outbox event in the same SQL statement as the inquiry delete and audit insert; this CTE change is source-reviewed but still requires deploy/runtime verification.
7. Serialized per-email contact/privacy quotas with transaction-scoped advisory locks; the lock API and SQL CTE plans were validated without executing production writes. Email rotation remains a bypass, so this does not replace a trusted WAF/IP control.
8. Synchronized architecture, PRD, design, memory and task-ledger documents with the verified product and v25 changes.
9. Removed duplicate API `X-Content-Type-Options` and ineffective per-handler `Referrer-Policy` overrides because Hatchable supplies these headers globally. Runtime checks confirmed one `nosniff`, one `strict-origin-when-cross-origin`, HSTS and frame-ancestors header on public API responses; cross-origin referrers omit path/query.
10. The managed-browser smoke matrix covers routes, viewport widths, header/menu/filter interactions, accessibility target sizes and negative public API cases. A formal test runner remains unavailable; do not claim unit/integration suite coverage.

### P3 — future, only when product scope justifies
- Add a dedicated staging project/database and a CI pipeline if the release cadence/complexity grows.
- Add customer authentication/RLS only when a defined customer-facing account workflow exists.
- Add AI, payments, file uploads, WebGL/Three.js or realtime only for a concrete product experience with explicit threat model and operating budget.
- Consider a custom domain and raster OG asset after public launch and asset-rights approval.

## Change governance

- Phase 0–4 discovery and threat assessment were completed read-only and recorded before implementation. No database schema, customer data, owner settings, external services or credentials were changed.
- The v25 draft contains only the assessed P2/P3 changes listed above; the per-email quota CTEs were additionally validated against the live partial unique indexes using EXPLAIN, and the advisory-lock transaction was exercised with read-only statements. v24 remains the live rollback checkpoint until v25 passes final validation and deploy.
- Run `dry_run_deploy`, browser regressions at mobile/tablet/desktop, route access tests and error-log review before each deployment.
- Do not report public availability, WAF/IP protection, restore readiness, Turnstile protection, notification delivery, legal compliance or Core Web Vitals as complete until the relevant external configuration or test evidence exists.
