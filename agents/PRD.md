# TRIPASCLE Website — Product Requirements

## Purpose
Present TRIPASCLE as an independent technology engineering company and venture studio. The public site distinguishes what the company can deliver to clients today, what it is building, and what remains a future internal architecture vision.

## Positioning model
1. **Commercial delivery today — Technology Engineering & Services:** Software Engineering, Applied AI, GIS & Data Intelligence, and Automation & Consulting.
2. **Developing now — Product & Venture Studio:** a focused portfolio carrying explicit ACTIVE BUILD, PROTOTYPE, PILOT / FIELD VALIDATION or EXPLORATION LEDGER maturity labels. A stage label is not a launch, customer or revenue claim.
3. **Future internal architecture — TRIPASCLE OS:** a ten-department, AI-assisted operating-system roadmap with founder authority, permission scopes, approval gates and auditability. It is not a live commercial SaaS product.

## Audiences
Prospective clients, technology and delivery partners, founders, product collaborators, early venture partners and people evaluating the company's credibility.

## Current product surface
- Home: company thesis, commercial engineering capabilities, stage-honest venture preview and internal-only OS schematic.
- Portfolio: venture descriptions, coded illustrative micro-interfaces, stage filters and a compact exploration ledger.
- Studio: founder portrait, approved founder information and working principles. No unapproved co-founder titles, biographies or portraits are published.
- Contact: enquiry form with required privacy acknowledgement, separate optional marketing opt-in, idempotency key and returned enquiry reference.
- Privacy, Terms, Cookie Notice and Data Rights pages.
- Owner inbox: protected operations view for enquiries, privacy requests, aggregate daily page views and private database snapshots.

## Data collected
Contact enquiries collect name, email, optional organisation, interest, message, privacy acknowledgement/version, consent timestamp, consent-purpose hash and optional marketing consent/timestamp. Browser retries carry idempotency keys. Privacy requests collect name, email, request category and optional details, with an idempotency key and an operator identity-verification attestation timestamp when applicable. Analytics records aggregate page counts by path/day without intentionally storing visitor identities.

## Functional requirements
- Visitors can browse the company site and submit a valid enquiry.
- Enquiries require valid email, relevant message and privacy acknowledgement; marketing consent remains optional.
- Contact/privacy notifications are queued durably and retried by the scheduled dispatcher; they are sent only when an owner-configured recipient is set and eligible under the platform email plan. The database inbox remains authoritative. Delivery is at-least-once, not exactly-once.
- Optional Cloudflare Turnstile is server-verified when both site and secret keys are configured; it remains disabled until the owner supplies both.
- Privacy requests can be submitted for access, correction, deletion and marketing-consent withdrawal.
- Access requests require independent identity verification, a private short-lived export and recorded delivery. Correction requests require an allowlisted field-level update and recorded response delivery. Neither may be marked completed without its fulfilment evidence.
- Deletion and consent withdrawal require an operator attestation of identity verification and an audit log.
- Owner/admin API routes enforce the platform's administrative access tier.
- Admin mutations are audit logged.
- Scheduled private PostgreSQL exports maintain a 30-day backup file lifecycle.
- Mobile navigation, layouts and forms work at narrow viewports; reduced motion is respected.
- Product stages are explicit and claims are evidence-led.

## Non-functional requirements
Security: server-side validation, parameterized SQL, edge-gated admin routes, same-origin checks, idempotency, private backups and safe DOM rendering. Per-email quotas are transaction-serialized, but remain a partial abuse control—not an IP/WAF boundary.
Privacy: data minimization, separate marketing opt-in, versioned consent, aggregate analytics and truthful data-rights status.
Accessibility: semantic HTML, one primary heading per page, keyboard navigation, labelled controls, visible focus, reduced-motion support and 44px targets for frequent controls where practical.
Reliability: useful failure messages, scheduled backups, checksum manifests and no-store admin responses.
Brand integrity: original art direction, supplied brand assets, founder-approved copy and documented asset provenance.

## Acceptance criteria
The owner must change project visibility to Public before external visitors can access the permanent URL. After that change, anonymous visitors must be retested against all public pages, contact and privacy forms, and the 404 route. Actual email notification delivery must be tested after recipient configuration. Backup restoration, infrastructure-level abuse protection, monitoring, accessibility scanning and legal/vendor reviews remain release gates.

## Out of scope for this corporate site
End-user registration, customer login/logout, password reset, email verification, customer account deletion and per-user RLS are not current product requirements. Owner inbox authentication uses Hatchable collaborator identity and server-side admin route gating. Reassess if customer accounts are introduced.

## Content integrity
No invented testimonials, client names, outcomes, performance metrics, certifications, awards or team biographies. Use only facts with an evidence source and approval owner. Any first-person founder statement or leadership biography must be reviewed by the person named.
