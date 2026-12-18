# TRIPASCLE Engineering Memory

- Project ID: proj_nlXSPJNSzWXU; slug: tripascle-people; owner role.
- Public URL: https://tripascle-people.hatchable.site. Visibility is currently Personal/private; owner must change it in console Settings > Sharing for permanent public access.
- Product: static-first corporate and lead-generation site, not a customer-account SaaS.
- Platform: Hatchable V8 API isolates, static public HTML/CSS/JS, dynamic catch-all 404, PostgreSQL via Hatchable SDK, private object storage, scheduled daily export.
- Do not add npm package imports/build scripts/frameworks; the project has no npm install/build pipeline.
- Public endpoints: POST contact, privacy-request and analytics/pageview.
- Admin APIs require access=admin; backup route requires scheduler access.
- Admin identity is platform collaborator identity. No custom app login/password.
- Database tables: contact_inquiries, privacy_requests, page_analytics, admin_audit_logs, backup_runs.
- Backups run daily at 21:00 UTC / 02:30 IST; file retention target is 30 days; checksums were verified previously, restoration is not yet tested.
- Main frontend files: public/index.html, work.html, studio.html, contact.html, privacy.html, data-rights.html, cookies.html, terms.html, theme.css, legal.css, site.js and admin.js. APIs in api/; schema in migrations/.
- Keep portfolio maturity labels honest; do not add fabricated metrics or testimonials.
- Current blockers and verification status are in agents/TASKS.md. Update after each audit fix and retest.
