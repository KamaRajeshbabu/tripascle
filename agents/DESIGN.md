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