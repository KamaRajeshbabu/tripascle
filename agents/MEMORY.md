# TRIPASCLE Engineering Memory

- Project ID: proj_nlXSPJNSzWXU; slug: tripascle-people; owner role.
- Code-bearing audit repairs were verified in v14; later deployments may only synchronize documentation. Check Hatchable deployment history for the current version.
- Public URL: https://tripascle-people.hatchable.site. Visibility remains Personal/private. Owner must change it in Hatchable project Settings > Sharing to permit permanent anonymous access.
- Product: static-first corporate and lead-generation website; not a customer-account SaaS.
- Platform: Hatchable V8 API isolates, static public HTML/CSS/JS, catch-all 404, PostgreSQL via Hatchable SDK, private object storage and scheduled daily export.
- Do not add npm imports/build scripts/frameworks; project has no npm install/build pipeline.
- Public endpoints: POST /api/contact, /api/privacy-request and /api/analytics/pageview.
- Admin APIs require access=admin; backup job requires scheduler access.
- Admin identity comes from Hatchable collaborator identity. No custom app login/password.
- Database tables: contact_inquiries, privacy_requests, page_analytics, admin_audit_logs, backup_runs.
- Backups scheduled at 21:00 UTC / 02:30 IST. Backup file retention is 30 days; SHA-256 files checked previously, restore drill is unverified.
- Main frontend files: public/index.html, work.html, studio.html, contact.html, privacy.html, data-rights.html, cookies.html, terms.html, theme.css, legal.css, site.js and admin.js. APIs in api/; migrations in migrations/.
- Current audit documentation: agents/PRD.md, ARCHITECTURE.md, RULES.md, DESIGN.md and TASKS.md.
- Keep portfolio maturity labels honest; do not add fabricated metrics/testimonials.
- Release readiness is NOT READY until private visibility is resolved, restore recovery is proven, privacy data access/correction workflow is defined, anti-abuse protection/monitoring is strengthened, retention is approved, and legal/licence/vendor review is complete.
