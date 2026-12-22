# TRIPASCLE — Performance Engineering Baseline

**Project:** TRIPASCLE — People · Ideas · Impact  
**Runtime:** Hatchable static hosting + V8 API handlers + PostgreSQL  
**Baseline:** v40 is live; v41 adds the final keyboard-safe and owner-status feedback refinements. v35/v36 established the bounded list/query/index/RUM work.

## Product and workload profile

TRIPASCLE is a static-first corporate/venture-studio website. The public pages are authored as static HTML and CSS; the backend supports a small owner-operated enquiry/privacy inbox, aggregate analytics, notifications and backup/retention jobs. It is not a customer-account SaaS, a continuously interactive SPA or an AI chat application.

Optimise the real critical path: HTML/CSS delivery, hero and above-the-fold assets, lightweight navigation JavaScript, safe form handling, and bounded/paged owner data. Avoid adding Redis, a front-end framework, a bundler, microservices, a self-managed queue or a database pool dependency without measured need and a platform that can actually host them.

## Implemented in the v35 candidate

| Area | Implementation | Notes |
|---|---|---|
| Static delivery | Existing public HTML, CSS, images and JavaScript continue to deploy through Hatchable's static CDN. | No new proxy or second CDN. |
| Rendering | Public pages are already complete HTML documents served from static files. | Static/build-time rendering is the lowest-cost fit for these content pages. |
| Modern images | Existing wordmark and founder portrait are WebP; vector marks and the hero poster are SVG. | No new AVIF conversion: current files are already modern/lightweight, and conversion should be based on actual transfer-size wins. |
| Below-the-fold media | Founder portrait is lazy-loaded and asynchronously decoded. | Above-the-fold wordmark remains eager. |
| Third-party scripts | First-party scripts remain deferred; Cloudflare Turnstile is only injected asynchronously on forms when enabled. | No third-party player or analytics SDK added. |
| Owner loading UI | Skeleton blocks appear while secure dashboard data is loading. | Flat surface + opacity pulse; no decorative gradient; reduced-motion disables the pulse. |
| Duplicate GETs | Owner inbox GET requests are de-duplicated while in flight; concurrent dashboard refreshes share one load promise. | Non-GET mutations are never de-duplicated by this layer. |
| Search input | Local quick-find input is debounced by 90 ms. | Its destinations are a small local list; no server autocomplete API is needed. |
| API pagination | Enquiries and privacy requests use keyset cursors on (created_at, id), with bounded page sizes and a Load more control. | No OFFSET scans and no total-count query. |
| N+1 removal | Privacy-request enrichment pages parent requests first, joins related enquiries set-wise, then aggregates them. Notification dispatch fetches referenced source records in at most two bounded queries for a five-job batch. | Selected columns are explicit; per-event email delivery and outbox state updates remain per-job because each delivery has an independent outcome. Backup/checksum and export-retention loops perform per-object storage I/O, not parent/child SQL lookups. |
| Database indexes | Added composite indexes for admin sort cursors, case-insensitive email association, status-filtered privacy pages, date-first analytics and audit pagination. | Indexes correspond to actual predicates/orderings, not speculative columns. |
| Independent API reads | Overview/readiness/inbox initial reads are requested in parallel. | Existing Promise.all pattern retained. |
| Background work | Existing notification outbox and scheduler jobs remain the durable background-work path. | Hatchable exposes scheduler/cron rather than a general-purpose queue SDK. |
| External-call timeout | Turnstile Siteverify requests now have an 8-second abort timeout. | Failure remains fail-closed; no form bypass on timeout. |
| Real-user performance | A first-party PerformanceObserver script samples TTFB, LCP, CLS and an interaction-duration proxy. | Samples are reduced in the browser to daily page/metric/rating buckets; no visitor/session IDs, cookies, full IP or raw timing samples are stored. Do Not Track and preview traffic are excluded. |
| Retention and backup | New daily aggregate table is included in database backups and pruned after 90 days. | This is operational aggregate data, not contact content. |
| Low-change public config | `/api/public-config` returns only Turnstile enabled state and its public site key, cached for 60 seconds with 300 seconds stale-while-revalidate. | No secrets or private records are cacheable. Owner/admin APIs keep `no-store`. |

## Measurement semantics

The browser collector groups samples into the following thresholds:

- **LCP:** good ≤ 2.5 s; needs improvement ≤ 4.0 s; poor above 4.0 s.
- **CLS:** good ≤ 0.10; needs improvement ≤ 0.25; poor above 0.25.
- **TTFB:** good ≤ 0.8 s; needs improvement ≤ 1.8 s; poor above 1.8 s.
- **Interaction delay proxy:** maximum observed Event Timing duration bucketed at 200 ms and 500 ms boundaries.

The interaction delay proxy is deliberately labelled **INP proxy**, not official INP. It is not a replacement for the full web-vitals attribution algorithm. The seven-day panel is descriptive and should not be interpreted when sample counts are small. Initial telemetry will be empty until real visitors use the v35 site.

## Platform-managed / not exposed in this project

| Request | Current decision |
|---|---|
| Redis cache | Not available as a Hatchable project service/SDK. Do not substitute per-isolate memory caching and call it Redis. Static HTML/CSS/media already use the edge CDN; database aggregates are small. Revisit only with real database latency evidence and a supported persistent cache. |
| Brotli/Gzip | Compression negotiation is a hosting/CDN edge concern. No supported project-level setting was exposed in the source configuration. Verify actual `Content-Encoding` headers on the canonical host; never set `Content-Encoding` manually in application code. |
| Browser cache TTLs | Static asset CDN is provided by Hatchable; immutable long-lived TTLs remain platform-controlled and unconfirmed. `/api/public-config` uses a deliberate 60-second public cache and 300-second stale-while-revalidate window. Private admin/data APIs remain `Cache-Control: no-store`. |
| OpenTelemetry exporter | No OTLP endpoint, instrumentation package, collector or project trace configuration exists. Hatchable request/function logs remain the current diagnostic source. Do not claim distributed tracing until a real exporter/collector is configured. |
| Database connection pooling | The Hatchable `db` SDK owns database connectivity. No raw pool object or pool-size control is exposed in project code. Avoid introducing direct PostgreSQL drivers. |
| Server proximity / regions | Database and V8 placement are platform-managed; the project has no region-pinning control. Measure latency from real-user samples and raise placement needs with the hosting provider if evidence warrants it. |
| Load balancing / app replicas | Application instance count and edge load balancing are managed by Hatchable. No project-level replica or balancing knob is exposed. |
| External AI token streaming | No AI inference/chat API exists in this current product surface. Streaming belongs in a future user-facing AI feature using Hatchable's `ai.streamText`; adding an unused stream route now would be dead code. |
| Dependency pruning | No package.json, lockfile, npm install workflow or third-party runtime dependency set exists. There is no dependency graph to prune. |
| JS framework rendering/virtualization | Public pages are static and current lists are small. Cursor pagination bounds the inbox DOM; a React rewrite or virtual-list library would add more cost than value. |
| AVIF conversion | Current public imagery is mostly SVG/WebP. Convert only when representative images show a measurable smaller AVIF asset and fallback strategy is tested. |

## Verification still required

1. Inspect the canonical host's static asset `Cache-Control` and `Content-Encoding` headers for representative HTML, CSS, JS and WebP files.
2. Collect real-user samples across enough sessions/devices to form meaningful p75/p95 trends; do not infer a speed score from one desktop run.
3. Test at narrow viewport and low-end mobile emulation, throttled network/CPU and reduced-motion settings. The current Hatchable browser tools do not expose a confirmed reproducible mobile network profile, so do not label a throttled-device test as passed unless the test harness actually applied it.
4. Run a formal Lighthouse/WebPageTest and API load profile before public launch; platform deploy validation is not a load test.
5. Add OpenTelemetry only after choosing a supported collector, data-retention policy and exporter credentials.

## Guardrails

- Preserve the static-first architecture unless real traffic or product interaction requires an SPA.
- Do not add Redis, a custom pool, an app-instance farm or a managed-queue dependency that the hosting account cannot run.
- Never cache private enquiries, privacy requests, admin data or signed backup URLs in a shared cache.
- Maintain the existing no-store headers on owner APIs.
- Keep production form protection fail-closed while Turnstile credentials remain unconfigured.
- Micro-interactions must use existing CSS and browser-native validation; do not add animation libraries for one-off effects. Keep motion to opacity/transform, honour `prefers-reduced-motion`, and do not use timers to simulate progress when no work is occurring.
