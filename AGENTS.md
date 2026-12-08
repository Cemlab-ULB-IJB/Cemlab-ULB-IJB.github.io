# CEMLab Agent Guidelines

## Design standard

All visual and layout decisions must follow the [CEMLab Visual Design Standard](DESIGN.md). Key points:

- Institutional scientific minimalism — typography, alignment, proportion, whitespace and restrained branding
- Maximum content width: 1160 px; banner maximum width: ~1440 px
- Desktop gutters: 32 px; mobile gutters: 20 px
- Typography scale: homepage title 32/26 px, page title 28 px, section headings 22 px, editorial headings 20 px, body 16 px, lead 17 px, navigation 14–15 px, editorial links 14 px, institutional links 13–14 px
- Link colour: CEMLab blue #557a92; hover #3f5d75; focus-visible 2px outline #557a92
- CSS Grid and Flexbox for structural alignment; no manual line breaks or fixed heights
- Light/dark modes maintain identical composition and typography; only colours change
- No decorative cards, shadows, gradients, oversized buttons, or unnecessary borders

## Files

- `_sass/_cemlab.scss` — all visual refinements (single source of styling)
- `index.md` — homepage with semantic editorial columns (no feature_row dependency)
- `people.md` — people page with semantic editorial columns
- `contact.md` — contact page with semantic HTML
- `DESIGN.md` — full visual design standard

## Before making changes

1. Read `DESIGN.md` for the complete visual standard
2. Read `_sass/_cemlab.scss` for current implementation
3. Verify changes at 1440, 1280, 768 and 390 px viewport widths in both light and dark appearances
4. Do not deploy until visual review is complete
