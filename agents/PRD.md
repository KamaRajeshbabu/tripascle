# TRIPASCLE Website — Product Requirements

## Purpose
Present TRIPASCLE as a founder-led technology studio that combines client-facing engineering capabilities with a distinct portfolio of internal products and venture experiments. Explain what the company can help with, show work honestly, introduce the people responsible and provide a secure enquiry channel.

## Positioning model
The site separates two related but different activities:

1. Client engineering: software and product engineering, applied AI and agentic workflows, GIS/data/operational intelligence, and automation/system integration.
2. Venture building: internal products and experiments with their own users, validation path, evidence and maturity status.

Do not imply that every venture is a launched product or that every capability has been delivered for a paying client.

## Audiences
Prospective clients, technology and delivery partners, founders, product collaborators, early venture partners and people evaluating the company's credibility.

## Current product surface
- Home: differentiated company positioning, client engineering capabilities, venture-building model and selected work.
- Portfolio: internal products and experiments, clear maturity labels and an engineering-practice overview.
- Studio: founder information, current leadership structure and working principles.
- Contact: lead form with required privacy acknowledgement and separate optional marketing opt-in.
- Privacy, Terms, Cookie Notice and Data Rights pages.
- Owner inbox: protected operations view for enquiries, privacy requests, aggregate daily page views and private database snapshots.

## Data collected
Contact enquiries collect name, email, optional organisation, interest, message, privacy acknowledgement/version and optional marketing consent/timestamp. Privacy requests collect name, email, request category and optional details. Analytics records aggregate page counts by path/day without intentionally storing visitor identities.

## Functional requirements
- Visitors can browse company information and submit a valid enquiry.
- Enquiries require valid email, relevant message and privacy acknowledgement; marketing consent remains optional.
- Privacy requests can be submitted for access, correction, deletion and marketing-consent withdrawal.
- Owner/admin API routes enforce the platform's administrative access tier.
- Admin mutations are audit logged.
- Scheduled private PostgreSQL exports maintain a 30-day backup file lifecycle.
- Mobile navigation, layouts and forms work at narrow viewports.
- Product stages are explicit and claims are evidence-led.

## Non-functional requirements
Security: server-side validation, parameterized SQL, edge-gated admin routes, origin checks, rate limits, private backups and safe DOM rendering.
Privacy: data minimization, separate marketing opt-in, aggregate analytics and data-rights workflow.
Accessibility: semantic HTML, one primary heading per page, keyboard navigation, labelled controls, visible focus and reduced-motion support.
Reliability: useful failure messages, scheduled backups, checksum manifests and no-store admin responses.
Brand integrity: original art direction, approved assets, founder-approved copy and documented provenance.

## Acceptance criteria
The owner must change project visibility to Public before external visitors can access the permanent URL. After that change, anonymous visitors must be retested against all public pages, contact and privacy forms, and the 404 route. Backup restoration, infrastructure-level abuse protection, monitoring and legal/vendor reviews remain launch gates.

## Out of scope for this corporate site
End-user registration, customer login/logout, password reset, email verification, customer account deletion and per-user RLS are not current product requirements. Owner inbox authentication uses Hatchable collaborator identity and server-side admin route gating. Reassess if customer accounts are introduced.

## Content integrity
No invented testimonials, client names, outcomes, performance metrics, certifications, awards or team biographies. Use only facts with an evidence source and approval owner. Any first-person founder statement or leadership biography must be reviewed by the person named.