# TRIPASCLE Design System

## Art direction
Name: Fieldwork / Engineered Humanism.

The visual identity should feel like a serious independent technology studio grounded in real work: considered, tactile, precise and warm. It must not rely on generic AI-site conventions such as interchangeable black/purple gradients, oversized centred slogans, identical card grids, random glows, decorative dashboards or stock "AI brain" imagery.

## Brand idea
TRIPASCLE stands for PEOPLE · IDEAS · IMPACT. Its three-part geometric mark is a structural motif: three connected perspectives, not a decorative tech symbol. Use the motif sparingly in diagrams, section dividers, print assets and motion. Do not distort or reconstruct the approved wordmark.

## Colour tokens — current deployed source of truth
- Obsidian canvas: #0A0B0D
- Surface 1: #111317
- Surface 2: #181B20
- Hover surface: #20242A
- Primary text: #F5F4F0
- Secondary text: #A0A3AB
- Muted text: #858B95
- Terracotta accent: #E06D44
- Sage accent: #7A9A8B
- Stone highlight: #E6E1D6

Preserve the deployed Obsidian/Stone/Terracotta direction. The older Evergreen/Mineral palette is historical, not the active token set. Use terracotta as a deliberate accent, preserve accessible contrast and do not introduce generic gradients/glows.

## Typography
- Albert Sans: primary interface and body sans.
- Newsreader: editorial emphasis, selected headings and short quotations.
- IBM Plex Mono: metadata, status, technical labels and utility navigation.

Use hierarchy and line length before font size. Avoid making every heading oversized or every sentence an italic serif phrase. Do not use system fonts as the intended primary face. Fonts are currently requested from Google Fonts; this external request is disclosed in the Privacy Notice. Reconsider self-hosting after licence and source files are verified.

## Layout and composition
- Maximum content width: 1360px.
- Desktop gutter: clamp(22px, 5vw, 78px); mobile gutter: 22px.
- Use asymmetry, editorial columns, long-form text, open space and varied image ratios.
- Vary page rhythm; do not repeat a hero + slogan + four-card grid on every page.
- Use cards only when comparing distinct work items. Prefer structured lists, case-study narratives and diagrams when they communicate better.
- Mobile layouts must be deliberately recomposed, not merely stacked.

## Components and behaviour
- Obsidian sticky, translucent header with the approved wordmark. On wide screens, Find is a clearly labelled utility action; on tablet and mobile, it lives as the first row in the navigation drawer so it does not compete with the menu control.
- Obsidian hero and content canvas, with raised charcoal surfaces for grouped content and deliberate section contrast.
- Terracotta primary actions and restrained outlined secondary actions, using the shared control-radius token consistently.
- Product maturity always appears as readable text, not colour alone.
- Shared responsive corner system: `--radius-card: clamp(24px, 2.5vw, 36px)`, `--radius-panel: clamp(20px, 2vw, 30px)`, `--radius-subpanel: 18px`, `--radius-field: 16px`, pill controls/chips at `999px`, and `--radius-dialog: clamp(24px, 2.2vw, 32px)`. Do not introduce arbitrary hard-coded radii for component surfaces; circles remain intentional 50% geometry.
- The homepage is intentionally portrait-free; the approved founder portrait remains on the Studio profile only. Replace it only with a newly supplied, approved source asset; do not generate synthetic founder or team photography.
- Reveal transitions remain progressive enhancement; content is visible if JavaScript fails.
- Motion tokens are centralized in `public/theme.css`: 140ms fast, 220ms base, 650ms section reveal, shared easing and stagger values. Keep micro-interactions restrained and frequent controls predictable.
- Respect prefers-reduced-motion; no essential information depends on animation.
- Contact and data-rights form names, consent semantics and API contracts are stable; visual changes must not rename them.

## Human authorship and originality
- Copy must be grounded in founder-approved facts, actual project artefacts and verifiable capabilities.
- Never invent customers, testimonials, client logos, awards, certifications, performance metrics, employee biographies or production outcomes.
- Mark work as concept, prototype, active development, demo or production only when the status is evidenced.
- Do not copy another site's layout, illustrations, copy or brand assets. Use references for design principles, then produce original work.
- Keep an asset register with source, creator, licence/permission, allowed use and attribution requirements for logos, portraits, photography, illustrations, fonts and video.
- The founder and relevant content owner approve first-person copy, team profiles and public claims before release.

## Accessibility and quality floor
- Semantic landmarks, one primary h1 per page, useful heading order and descriptive link labels.
- Associated form labels, visible focus, keyboard-operable navigation, sufficient contrast and reduced-motion support.
- Images require meaningful alt text or empty alt for decorative imagery.
- No horizontal overflow at narrow widths.
- Validate keyboard navigation, reduced motion, image loading, internal links, page metadata and form states before deploy.
- Formal WCAG contrast and independent assistive-technology review remain required before claiming conformance.

## Asset provenance
Current project assets include public/brand-mark.svg, public/brand-wordmark.webp and public/founder-rajeshbabu.webp (Studio profile use only; intentionally absent from the homepage). Original source files, assignment/consent records and some licence evidence are not included. Confirm provenance and rights before commercial launch.

## Design intelligence and external references

These repositories are a reviewed knowledge set, not a package list. Use their principles where they strengthen a real TRIPASCLE journey; do not copy their layouts, artwork, sample content or distinctive visual language. No third-party code, fonts, imagery or runtime packages were imported during this design pass.

### Highest-value methods
- [heydamir/unslop](https://github.com/heydamir/unslop): use its audit → art direction → focused passes sequence. Call out generic styling and fix hierarchy, spacing, type, copy and details before decorating.
- [pbakaus/impeccable](https://github.com/pbakaus/impeccable): use targeted critique, accessibility/performance review, responsive adaptation and hardening as quality gates. Prefer one component or journey per iteration over unbounded redesign.
- [enesozturk/dimensional-drawing](https://github.com/enesozturk/dimensional-drawing): document important components with measured anatomy, spacing, layers and tokens. Unknown values stay TBD; never invent dimensions.
- [shadcn-ui/ui](https://github.com/shadcn-ui/ui): reuse the principles of semantic primitives, explicit states and composable components, not the React/Tailwind implementation.
- [kevintngo/looseleaf](https://github.com/kevintngo/looseleaf): keep decoration separate from real DOM labels and controls; retain keyboard, focus, contrast, touch-target and reduced-motion behaviour.

### Selective interaction and visual references
- [greensock/GSAP](https://github.com/greensock/GSAP): reference for precise sequencing and responsive/reduced-motion-aware movement. The current site needs only native CSS transitions; do not add GSAP solely for micro-interactions.
- [bilalgursen/liquid-glass](https://github.com/bilalgursen/liquid-glass): study explicit action states such as Press, Travel and Sending → Sent. Do not introduce glass materials or React/WebGL dependencies as a site-wide treatment.
- [DavidHDev/canvas-ui](https://github.com/DavidHDev/canvas-ui), [mrdoob/three.js](https://github.com/mrdoob/three.js), [gokayfem/glsl-studies](https://github.com/gokayfem/glsl-studies), [xikhar/pixelcore](https://github.com/xikhar/pixelcore): reserve GPU/3D/shader work for a demonstrably useful interactive product or standalone visual. It is not justified on the current corporate pages.
- [bas3line/ascii](https://github.com/bas3line/ascii), [lucasmarkes/hairline](https://github.com/lucasmarkes/hairline), [css-doodle/css-doodle](https://github.com/css-doodle/css-doodle): useful creative-art and pointer-response references, not default decorations for the current brand.
- [rvanwijnen/spectral.js](https://github.com/rvanwijnen/spectral.js): relevant to a future pigment/color-mixing tool, not the present marketing site.
- [originalankur/maptoposter](https://github.com/originalankur/maptoposter): relevant to a future GIS/map-poster generator or portfolio artefact; do not bundle its Python workflow into this static site.
- [wheresryan22/anatomy](https://github.com/wheresryan22/anatomy): reference for explaining complex engineering concepts with precise, inspectable diagrams. Prefer custom SVG/HTML diagrams first.
- [gkurt/tegak](https://github.com/gkurt/tegak): repository README was unavailable (GitHub returned 404 during this review); no implementation or design assumptions are made from its name.

### Practical interface rules
- Align reading content and control labels to the left; preserve intentional editorial alignment only when it serves hierarchy.
- Use one restrained icon grammar: the site's existing inline outline SVGs. Keep arrows as typographic direction cues, not a second icon pack; never substitute emoji for interface icons.
- Real approved people, project names and evidence only. Do not invent testimonials, metrics, badges or photography.
- Establish structure and spacing before selecting accent colors. Keep Obsidian/Stone/Terracotta as the system; semantic success/error states may use existing sage/terracotta tokens.
- Prefer concise labels and short supporting copy. Let real names wrap; do not truncate identity-bearing content to force a one-line card title.
- Use one primary surface treatment for comparable cards. Avoid nested-card stacks, ornamental status panels and repeated four-card grids where a list or editorial layout is clearer.
- Avoid decorative gradients, glows, pointer rings and 3D tilt. Retain contrast overlays only when they make real photography/video captions legible.
- Keep page theme-color/favicon metadata, keyboard-operable dialogs, visible focus, touch-sized controls and layouts that remain usable with the on-screen keyboard.
- Format dates for people with readable locale-aware date/time formatting. Keep ISO timestamps for machine interchange and audit records.
- Group controls only when their actions belong together. The public site has no customer settings area, so do not invent one.
- Every interactive control needs hover, focus-visible, pressed, disabled, pending, success and error states as appropriate; state must never rely on color alone.

### Micro-interaction policy
- **Adopted:** arrow relay on action links; a drawn underline on navigation/text links; a plus-to-cross menu glyph driven by the existing `aria-expanded` state; a subtle selection lift on portfolio filters; a short `Sending… → Sent ✓` contact-submit confirmation; existing square-fill hover and card lift are retained.
- **Already present:** sticky-header compression, menu open/close, quick-find keyboard navigation, portfolio pressed states, skeleton loading, pending/error/success feedback and reduced-motion support.
- **Deliberately omitted:** letter-roll titles, cursor-following rings, hover tilt, swipe-only navigation and continuous decorative motion. They add distraction, pointer dependence or performance cost without helping the current user tasks.
- Motion is progressive enhancement, uses the shared motion tokens, and must not block content, forms, keyboard operation or the reduced-motion experience.

### Review sequence
For each meaningful UI change: (1) identify the user task and existing contract; (2) inspect actual content and mobile layout; (3) define the visual change with tokens; (4) implement semantic HTML/CSS first; (5) review accessibility, keyboard, reduced motion and error/pending states; (6) check performance and responsive overflow; (7) run Hatchable validation and inspect the deployed result. A reviewer may reject an effect even when it is technically possible.

### Quality workstreams and acceptance gates
Treat the following as specialist review roles, not claims that independent persistent employees or external Claude/Cursor agents have been provisioned:
- **Design systems lead:** left alignment, concise copy, consistent spacing, one card treatment, restrained colour, short titles where they fit and natural wrapping for proper names.
- **Frontend interaction engineer:** one SVG icon grammar, real accessible labels, pressed/pending/success/error states, safe optimistic updates with rollback, no pointer-only affordances.
- **Responsive/accessibility engineer:** dynamic viewport sizing, safe-area padding, keyboard-safe dialogs/menus, focus visibility, reduced motion and usable mobile layouts.
- **Content/brand steward:** only verified people, product names and approved photography; consistent image crop; existing brand-mark SVG for favicon; never invent team members or testimonials.
- **Data/performance engineer:** cache only low-volatility public data; never cache admin or personal data; inspect query plans and indexes against real predicates/order; eliminate per-row relational lookups and select only needed columns.
- **QA/release engineer:** validate source diffs, dry-run, test positive and negative API access, confirm rollback paths, inspect logs and record what was not tested.

**Current implementation evidence:** the public site uses the same SVG brand-mark favicon and inline outline SVG icon language; the founder portrait is the only content photo and is already lazy-loaded; theme-color metadata exists on the main pages; admin timestamps use locale-aware human formatting; public config now has a short 60-second cache with 5-minute stale-while-revalidate; admin enquiry status has optimistic feedback and rollback; portfolio work cards share one surface treatment; mobile menu and command dialog use dynamic viewport limits and safe-area padding. Database indexes are recorded in migration 0006. The privacy-request list uses page-first set-based joins, not a per-parent enquiry query. The telemetry endpoint batches its metric upserts into one SQL statement.

**Applicability decisions:** the marketing site has no customer settings screen, so “group settings” is not a current task; do not invent one. There are no staff portraits or team biographies to add beyond verified approved assets. Keep short headings concise, but do not force proper names into one line or clip them; names must wrap naturally. The “status bar” requirement is covered by browser theme-colour metadata and the platform status area; do not imitate a mobile OS status bar inside a website.

**v43 interaction pass:** the Contact form now validates the required name, email, interest and message fields as users edit them, announces field context through `aria-describedby`, clears stale validation state after a successful reset and catches whitespace-only names/messages before sending. Its submit button shows a restrained pending spinner only while the request is actually in flight. The owner inbox now fades from its existing skeleton into the data view, animates empty-state entry, and retains a visible retry action when its first data load fails. All motion remains short, opacity/transform-based and reduced-motion aware.

**Deferred by product shape and safety:** no animated theme switcher is added because the public brand has one approved theme and a toggle would introduce a second visual mode; no connected multi-step progress rail is added because the contact flow has no sequential steps (the submit spinner reflects real network work instead). Native elastic scrolling is preserved and existing menu/dialog scroll containment is retained. Swipe actions and hold-to-confirm are not added to records containing personal data or destructive operations; keyboard-accessible explicit confirmations remain safer. No floating selection toolbar or stacked multi-select treatment is added because the inbox has no bulk-selection model. Particle bursts remain excluded from the restrained brand language.