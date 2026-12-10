# Cancer Ecosystems and Metastasis Lab (CEMLab)

**Institut Jules Bordet & Université libre de Bruxelles**

Website: https://cemlab-ulb-ijb.github.io/

## Repository Structure

```
├── config/_default/                # Hugo configuration
│   ├── hugo.toml                   # Site settings, theme, markup, outputs
│   ├── params.toml                 # Blowfish behaviour, layouts, artwork paths
│   ├── languages.en.toml           # Title, light/dark logos, author links
│   ├── menus.en.toml              # Masthead + footer navigation
│   └── markup.toml                 # Goldmark (unsafe HTML, required by Blowfish)
├── content/                        # Pages
│   ├── _index.md                   # Homepage (landing hero over artwork)
│   ├── research/
│   │   ├── _index.md               # Research overview (native list)
│   │   ├── cancer-cell-plasticity.md
│   │   ├── cancer-ecosystems.md
│   │   └── systemic-immunity.md
│   ├── people.md
│   ├── publications.md
│   ├── resources.md
│   └── contact.md
├── data/                           # Canonical YAML datasets
│   ├── people.yml                  # Lab members
│   ├── publications.yml            # Bibliography
│   ├── resources.yml               # Software, workflows, datasets
│   └── affiliations.yml            # Institutional partners
├── layouts/
│   ├── partials/
│   │   ├── cemlab/group.html       # Data-list grouping helper
│   │   └── favicons.html           # CEMLab favicon links
│   └── shortcodes/                 # Shared page sections
│       ├── research-directions.html
│       ├── research-associations.html
│       ├── people.html
│       ├── publications.html
│       ├── resources.html
│       └── affiliations.html
├── assets/
│   ├── css/
│   │   ├── custom.css              # Presentation overrides (auto-loaded)
│   │   └── schemes/cemlab.css      # CEMLab colour scheme
│   ├── img/                        # Logo (light/dark), H-U-B, favicon, social preview
│   └── images/
│       ├── banner/                 # Jekyll-era banner (retained)
│       ├── light/, dark/           # Legacy per-mode assets
│       └── landscapes/             # Original scientific artwork (SVG + WebP)
├── static/                         # Root-served favicons
├── themes/blowfish/                # Blowfish v3 (Git submodule)
├── .github/workflows/hugo.yml      # GitHub Pages build + deploy (prepared, not triggered)
├── AGENTS.md                       # Agent guidelines
└── DESIGN.md                       # Visual design standard
```

## Research Directions

1. **Cancer Cell Plasticity** — Cellular heterogeneity, state transitions, phenotype switching
2. **Cancer Ecosystems** — Tumour–microenvironment interactions, immune evasion, ECM remodelling
3. **Systemic Immunity** — Systemic immune responses, immune cell trafficking, immunotherapy resistance

*Metastatic progression is the overarching objective; computational biology is a cross-cutting approach.*

## Artwork

Original cellular landscape artworks live in `assets/images/landscapes/` as SVG design masters, with optimised 1920px and 3840px WebP renderings. Hugo publishes only the WebP files that pages reference through `heroImage`/`featureImage`; the SVG sources stay as editable masters. Each page uses a distinct artwork, faded into the page background by Blowfish's native hero machinery.

## Local Development

Requires Hugo **extended** within the version range declared in `themes/blowfish/config.toml`.

```bash
hugo server
```

Visit `http://localhost:1313`

## Building

```bash
hugo --minify --gc   # outputs to public/
```

## Deployment

Prepared but not enabled: `.github/workflows/hugo.yml` builds the site on pushes to `main` and deploys to GitHub Pages. GitHub Pages in repository settings must be set to "GitHub Actions" for it to run. Until then, the previous native Jekyll Pages build remains the production path.

## Design System

- **Colour**: CEMLab blue `#557a92` as `--color-primary-500` (`assets/css/schemes/cemlab.css`)
- **Logo**: SVG with light/dark variants, swapped by Blowfish's appearance script
- **Overrides**: `assets/css/custom.css` plus six site shortcodes and two site partials
- **Theme**: Blowfish v3 submodule — update with `git submodule update --remote --merge`

## Content Conventions

- **Canonical sources**: people, publications, resources, affiliations in `data/`
- **No empty sections**: templates render only populated data
- **No fabricated data**: empty states show informative messages
- **Legacy URLs**: preserved through front-matter `aliases`