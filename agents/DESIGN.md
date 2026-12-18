# TRIPASCLE Design System

## Brand direction
Restrained editorial/engineering identity: warm paper, near-black surfaces, burnt-orange accent, deliberate geometry and explicit product maturity signals. Preserve TRIPASCLE and PEOPLE · IDEAS · IMPACT.

## Typography
- Archivo: primary sans-serif.
- Instrument Serif: editorial accent and italic emphasis.
- IBM Plex Mono: metadata, navigation labels and microcopy.
- Fonts currently load through Google Fonts; this external request is disclosed in the privacy notice. A self-hosted strategy needs licence and deployment review.

## Core colour tokens
Ink #0a0a09; ink secondary #121210; ink tertiary #1c1b18; paper #f1eee7; paper secondary #e8e3d9; white #fffdf8; muted #a8a49a; accent #f36c27; accent dark #c94c16; line rgba(241,238,231,.14); dark line rgba(10,10,9,.15).

## Layout and spacing
- Maximum content width: 1320px.
- Gutter: clamp(22px, 5.2vw, 84px), reduced to 22px on mobile.
- Editorial grid layouts collapse at 760px; dense layouts adapt at 1000px and 440px.
- Shared tokens and components live in public/theme.css; legal content styles live in public/legal.css.

## Components and behaviour
- Fixed navigation with desktop links and accessible mobile toggle.
- Orange primary action and outlined quiet action.
- Capability rows, portfolio cards and explicit maturity labels.
- Contact and privacy forms with labels, native validation and live feedback.
- Owner inbox uses restrained operations styling.
- Reveal transitions are JavaScript-enhanced only; content remains visible without JS.
- Reduced-motion preference disables reveal movement and transitions.

## Accessibility conventions
- Semantic landmarks and one h1 per page.
- Inputs have associated labels.
- Focus-visible outline uses orange accent.
- Mobile menu state is reflected with aria-expanded; Escape closes it.
- Do not communicate product maturity through colour alone; retain text labels.
- Maintain contrast when changing text colours. Formal WCAG contrast measurement remains outstanding.

## Asset provenance
The repository contains a brand mark, wordmark and founder portrait. Original source files and licence/assignment provenance are not included. Confirm ownership, font licence requirements and asset releases before commercial launch.
