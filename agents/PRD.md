# TRIPASCLE Website — Product Requirements

## Purpose
Present TRIPASCLE as a technology and innovation company, communicate capabilities and portfolio stages accurately, and provide a secure enquiry channel for prospective clients and partners.

## Audiences
Prospective clients, delivery partners, product and venture collaborators, and people evaluating the company and its work.

## Current product surface
- Home: company positioning, capabilities and approach.
- Portfolio: products and initiatives with explicit maturity stages.
- Studio: company, founder, current team and working principles.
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

## Non-functional requirements
Security: server-side validation, parameterized SQL, edge-gated admin routes, origin checks, rate limits, private backups and safe DOM rendering.
Privacy: data minimization, separate marketing opt-in, aggregate analytics and data-rights workflow.
Accessibility: semantic HTML, one primary heading per page, keyboard navigation, labelled controls, visible focus and reduced-motion support.
Reliability: useful failure messages, scheduled backups, checksum manifests and no-store admin responses.

## Acceptance criteria
The owner must change project visibility to Public before external visitors can access the permanent URL. After that change, anonymous visitors must be retested against all public pages, contact and privacy forms, and the 404 route. Backup restoration, infrastructure-level abuse protection, monitoring and legal/vendor reviews remain launch gates.

## Out of scope for this corporate site
End-user registration, customer login/logout, password reset, email verification, customer account deletion and per-user RLS are not current product requirements. Owner inbox authentication uses Hatchable collaborator identity and server-side admin route gating. Reassess if customer accounts are introduced.
