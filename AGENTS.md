# CEMLab Agent Guidelines

## Design standard

All visual and layout decisions must follow the [CEMLab Visual Design Standard](DESIGN.md). Key points:

- Institutional scientific minimalism — typography, alignment, proportion, whitespace and restrained branding
- Maximum content width: 1160 px (article prose 78 ch); banner maximum width: ~1440 px
- Desktop gutters: 32 px; mobile gutters: 20 px
- Typography scale: page title 36 px (4xl), section headings 24 px (2xl), body 16–17 px
- Link colour: CEMLab blue `#557a92` (mapped to `--color-primary-500` in `assets/css/schemes/cemlab.css`); hover a darker blue
- Native light/dark modes; identical composition and typography, only colours change
- No decorative cards, shadows, gradients, oversized buttons or unnecessary borders

## Architecture

- Hugo 0.172.0 (must match `[module.hugoVersion]` in `themes/blowfish/config.toml`) extended, Blowfish theme via Git submodule at `themes/blowfish`
- Site configuration in `config/_default/`: `hugo.toml`, `params.toml`, `languages.en.toml`, `menus.en.toml`, `markup.toml`
- Canonical data files in `data/`: `people.yml`, `publications.yml`, `resources.yml`, `affiliations.yml` (Hugo data, replacing the Jekyll `_data/`)
- Content in `content/`: `_index.md` (homepage), `research/` (section + three direction pages), `people.md`, `publications.md`, `resources.md`, `contact.md`
- Research pages keep their exact slugs: `cancer-cell-plasticity`, `cancer-ecosystems`, `systemic-immunity`
- Legacy redirects declared as front-matter `aliases` on the destination pages: `/teams/` on the research index, `/software/` on resources, old team slugs on their research pages
- Shared page sections rendered by site shortcodes in `layouts/shortcodes/`: `research-directions`, `research-associations`, `people`, `publications`, `resources`, `affiliations`
- `layouts/partials/favicons.html` overrides the theme's favicon links (SVG-first CEMLab icons)
- `layouts/partials/cemlab/group.html` — data-list grouping helper (Hugo has no `group_by`)
- `assets/css/schemes/cemlab.css` — colour scheme providing the CEMLab palette as CSS custom properties
- `assets/css/custom.css` — all CEMLab presentation overrides (loaded automatically by Blowfish)
- Animated contour background: `assets/js/contour-field.js` (WebGL shader, palette read from the scheme's CSS variables), markup and scripts in `layouts/partials/extend-footer.html` (theme-cached: one render site-wide), per-page switch in `layouts/partials/extend-head-uncached.html` — site default `[cemlab] contourBackground` in `params.toml`, front-matter `contour: false` to opt a page out
- `assets/img/` — logo (light/dark variants), H-U-B endorsement logo, favicon, social preview
- `assets/images/landscapes/` — original scientific artwork (SVG masters plus optimised 1920/3840px WebP); no longer used by any page since the contour background replaced it
- `static/` — favicon files and social preview served at the site root

## Before making changes

1. Read `DESIGN.md` for the complete visual standard
2. Read `config/_default/params.toml` for the current Blowfish configuration
3. Read `assets/css/custom.css` for the current presentation overrides
4. Never edit files inside `themes/blowfish/`; site-level overrides only
5. Verify changes at 1440, 1280, 768 and 390 px viewport widths in both light and dark appearances
6. Do not deploy until visual review is complete

## Content conventions

- One canonical source per information type (people, publications, resources, affiliations); research pages filter by slug via Hugo templates
- Core pages (People, Publications, Resources) are always shown and never left blank; the site is a work in progress, not a finished product
- Clearly labelled placeholders are allowed where real content is pending (e.g. unnamed team positions, a "being prepared" publications note); remove each one as soon as real content replaces it
- Placeholders must be obviously generic and verifiable as such: never a plausible fake name, title, journal, DOI or date
- Do not invent publications, identifiers, contact details, positions or active projects
- Metastatic progression is an overarching objective; Computational Cancer Biology is a cross-cutting approach