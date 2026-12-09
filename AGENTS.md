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

## Architecture

- Jekyll + Minimal Mistakes v4.28.1, native light/dark skins
- `_research` collection — research directions at `/research/<slug>/`, `layout: single`
- Canonical data files in `_data/`: `people.yml`, `publications.yml`, `resources.yml`, `affiliations.yml`, `navigation.yml`
- Research associations use exact slugs: `cancer-cell-plasticity`, `cancer-ecosystems`, `systemic-immunity`
- Legacy redirects: `/teams/` → `/research/`, `/teams/cancer-ecosystems/` → `/research/cancer-ecosystems/`, `/teams/systemic-immunity/` → `/research/systemic-immunity/`, `/software/` → `/resources/`
- `_sass/_cemlab.scss` — all visual refinements (single source of styling)
- Shared include `_includes/cemlab/research-associations.html` — renders Associated Researchers, Relevant Publications, Relevant Resources keyed by `include.slug`
- Navigation logo size: 56px desktop / 40px mobile (per DESIGN.md)
- Custom `_includes/masthead.html` and `_includes/head.html` preserved for GitHub button and no-flash theme bootstrap; `assets/js/theme.js` owns theme state
- `_includes/footer.html` simplified to copyright only; feed/social-icons removed

## Files

- `_config.yml` — site settings, collection, defaults, plugins
- `index.md` — homepage: lab name/tagline → banner → mission → research directions (from collection) → affiliations
- `research.md` — research overview page
- `people.md` — canonical people page (dataset-driven, grouped by position)
- `publications.md` — bibliography grouped by year (dataset-driven)
- `resources.md` — resources by populated category (`redirect_from: /software/`)
- `contact.md` — consolidated contact/recruitment
- `_research/cancer-cell-plasticity.md`, `_research/cancer-ecosystems.md`, `_research/systemic-immunity.md` — research direction pages
- `_data/navigation.yml` — masthead navigation: Research, People, Publications, Resources, Contact
- `DESIGN.md` — full visual design standard

## Before making changes

1. Read `DESIGN.md` for the complete visual standard
2. Read `_sass/_cemlab.scss` for current implementation
3. Verify changes at 1440, 1280, 768 and 390 px viewport widths in both light and dark appearances
4. Do not deploy until visual review is complete

## Content conventions

- One canonical source per information type (people, publications, resources, affiliations); research pages filter by slug via Liquid
- Render only populated sections — no empty headings, placeholder cards, or coming-soon content
- Do not invent publications, identifiers, contact details, positions, or active projects
- Metastatic progression is an overarching objective; Computational Cancer Biology is a cross-cutting approach
