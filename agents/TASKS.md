# Engineering Audit Task Ledger

Audit target: TRIPASCLE — People · Ideas · Impact, Hatchable project proj_nlXSPJNSzWXU.
Baseline deployment: v11. Code repairs are queued for v12 until deployed and retested.
Legend: VERIFIED = tested directly; INSPECTED = source reviewed; BLOCKED = requires external access/authorization; N/A = not applicable.

| ID | Severity | Issue / evidence | Root cause | Repair | Verification |
|---|---|---|---|---|---|
| AUD-001 | P2 | Reveal sections were hidden by default; if site.js failed, content could stay invisible. | Animation CSS was the default state. | Make content visible by default; activate animation only after .js class is applied. | Pending deploy/browser regression. |
| AUD-002 | P2 | Anonymous browser inspection of unknown URL showed dynamic 404 without CSP meta. | Catch-all handler did not set CSP response header. | Add HTTP CSP and frame-ancestors none. | Pending deploy/header verification. |
| AUD-003 | P3 | Unused legacy data-rights script targeted selectors absent from current HTML and was not loaded. | Stale form implementation left behind. | Remove orphan script. | No references found; pending deploy. |
| AUD-004 | P1 | Project remains Personal/private, so anonymous production URL has a sign-in wall. | Owner-only sharing setting is private. | Owner must set Public in Hatchable Settings > Sharing. | BLOCKED on owner action; temporary preview is not public access. |
| AUD-005 | P1 | Access/correction requests are recorded and can be status-updated, but no secure access export or correction delivery workflow exists. | State model is broader than implemented processing. | Approve identity verification, response and delivery procedure before implementation. | INSPECTED; no real data changed. |
| AUD-006 | P1 | Backup checksums exist but restore is not tested; point-in-time consistency is not demonstrated. | Sequential paged exports do not prove one consistent DB snapshot. | Restore to isolated DB and validate all tables; agree consistency design. | BLOCKED on isolated restore environment/authorization. |
| AUD-007 | P1 | Form quota is keyed to submitted email and can be bypassed by changing email. No CAPTCHA/WAF/IP cap verified. | No edge-level anti-abuse integration. | Add server-verified Turnstile or platform/IP limiter after credentials/capability review. | INSPECTED; current honeypot/origin checks/email cap are partial controls. |
| AUD-008 | P1 | No external error tracking, operational alerting or verified WAF/DDoS policy. | Not configured/exposed in current project. | Select monitoring/WAF provider and configure with owner approval. | BLOCKED on provider/credentials. |
| AUD-009 | P2 | Privacy text calls for retention schedule, but inquiry/privacy DB rows are not automatically purged. | No scheduled record retention policy. | Approve retention periods/legal holds, then implement reversible-reviewed cleanup. | BLOCKED; no destructive purge run. |
| AUD-010 | P2 | No package manifest, dependency graph, framework build, test runner or CI config. | Native Hatchable static/serverless architecture. | Keep platform-native validation and add regression coverage compatible with runtime. | npm/build checks N/A; formal automation outstanding. |
| AUD-011 | P2 | Customer registration, login, logout, password reset, email verification and account deletion are absent. | No customer account model. | Keep N/A until user accounts are part of product scope. | N/A. |
| AUD-012 | P2 | RLS / tenant isolation not configured. | Central admin-operated records; no end-user auth or user-owned rows. | Keep edge admin gating. Add row ownership only if multi-tenant user records are introduced. | N/A for current product; no row-scope config present. |
| AUD-013 | P2 | HSTS/global security headers are not verified for static pages. | Host-level header configuration is not represented in source. | Obtain host-level header confirmation and verify from anonymous HTTP responses. | BLOCKED on hosting config access. |
| AUD-014 | P2 | Contracting legal entity, registered address, privacy contact, DPAs and vendor transfer details need evidence. | Site currently identifies operating brand, not legal contracting party. | Owner/legal review and update policy/vendor inventory. | BLOCKED on factual/legal confirmation. |
| AUD-015 | P2 | Font, icon, founder portrait and brand asset provenance not evidenced in repo. | Licence/assignment files absent. | Confirm rights and record provenance. | BLOCKED on source/licence evidence. |
| AUD-016 | P2 | External portfolio demos not all functionally verified; AI Studio redirected to Google sign-in, Render showed a loading shell. | External session/runtime state. | Validate in authorized accounts; keep status labels accurate. | Partially inspected; no auth bypass. |
| AUD-017 | P3 | Lighthouse, WCAG contrast, aXe, performance/load scanners not run. | Dedicated scanners not available in current environment. | Run independent accessibility/performance QA before launch. | BLOCKED on tooling. |
| AUD-018 | P2 | Full constraints and row-count introspection queries were blocked/timed out; direct pg catalog access is restricted. | Platform SQL gateway restrictions. | Use dedicated provider export/schema tooling or support. | BLOCKED. |

## Verified baseline
- v11 active; deployment validator returned 0 errors and 0 warnings.
- Anonymous preview pages loaded: /, /work, /studio, /contact, /privacy, /terms, /cookies, /data-rights, /admin/inbox.html.
- Unknown path returned custom dynamic 404.
- At 375px, nine pages had no horizontal overflow, missing image-alt, unnamed buttons/links or unlabeled form fields; one h1 per page.
- Mobile menu open state and Escape close passed.
- Public API validation: contact/privacy invalid -> 400; wrong Origin -> 403; contact GET -> 405; invalid analytics path -> 400.
- Admin APIs: public -> 401; member -> 403; external public backup job -> 404.
- Prior test run: valid contact/privacy submissions -> 201; contact cap's fourth same-email request -> 429; owner admin access -> 200; backup invocation -> 200; backup SHA-256 hashes passed. This audit run did not create live test submissions.
- No restore drill is verified.
