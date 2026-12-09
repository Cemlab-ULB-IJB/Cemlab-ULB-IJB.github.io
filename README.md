# Cancer Ecosystems and Metastasis Lab (CEMLab)

**Institut Jules Bordet & Université libre de Bruxelles**

Website: https://cemlab-ulb-ijb.github.io/

## Repository Structure

```
├── _config.yml                    # Jekyll site configuration
├── _data/                         # Canonical YAML datasets
│   ├── navigation.yml             # Main navigation (Research, People, Publications, Resources, Contact)
│   ├── people.yml                 # Lab members (id, name, position, affiliations, location, research, photo, interests, links)
│   ├── publications.yml           # Bibliography (title, authors, venue, year, doi, links, research, resources)
│   ├── resources.yml              # Software, workflows, datasets, cell atlases
│   └── affiliations.yml           # Institutional partners (name, url, location, logo, logo_alt)
├── _includes/
│   ├── cemlab/
│   │   └── research-associations.html   # Shared include: researchers/publications/resources by slug
│   ├── footer.html                # Copyright only (feed/social-icons removed)
│   ├── head.html                  # Theme-aware stylesheets, no-flash bootstrap, FontAwesome
│   ├── head/custom.html           # Favicons + deferred theme.js loader
│   └── masthead.html              # Logo, nav (Research|People|Publications|Resources|Contact), theme toggle, GitHub button
├── _sass/
│   └── _cemlab.scss               # All custom styling (logo size, typography, layout, GitHub button, person photo)
├── _research/                     # Research directions (Jekyll collection)
│   ├── cancer-cell-plasticity.md
│   ├── cancer-ecosystems.md
│   └── systemic-immunity.md
├── _config.yml                    # Site settings, plugins, collections, defaults, exclude
├── index.md                       # Homepage: name/tagline → banner → mission → research directions → affiliations
├── research.md                    # Research overview + complementary approaches
├── people.md                      # Dataset-driven, grouped by position
├── publications.md                # Year-grouped bibliography (empty state handled)
├── resources.md                   # Resources by populated category (redirect from /software/)
├── contact.md                     # PI, location, affiliations, recruitment conditional
├── teams.md                       # Redirect /teams/ → /research/
├── Gemfile / Gemfile.lock         # Ruby dependencies
└── README.md                      # This file
```

## Research Directions

1. **Cancer Cell Plasticity** — Cellular heterogeneity, state transitions, phenotype switching
2. **Cancer Ecosystems** — Tumour–microenvironment interactions, immune evasion, ECM remodelling
3. **Systemic Immunity** — Systemic immune responses, immune cell trafficking, immunotherapy resistance

*Metastatic progression is the overarching objective; computational biology is a cross-cutting approach.*

## Local Development

```bash
bundle install
bundle exec jekyll serve
```

Visit `http://localhost:4000`

## Deployment

- **Production**: GitHub Pages from `main` branch (native GitHub Pages, no Actions workflow required)
- **Dependencies**: Ruby, Bundler, `Gemfile.lock` committed
- **Build**: `bundle exec jekyll build` → `_site/`

## Design System

- **Typography**: System font stack, CEMLab blue `#557a92`
- **Logo**: 56px desktop / 40px mobile
- **Light/Dark**: Native Minimal Mistakes skins + dual stylesheet switcher (`theme.js`)
- **Overrides**: Only 4 custom includes (`masthead.html`, `head/custom.html`, `footer.html`, `cemlab/research-associations.html`) and `_sass/_cemlab.scss`

## Content Conventions

- **Canonical sources**: People, publications, resources, affiliations in `_data/`
- **Research associations**: Filtered by exact slug (`cancer-cell-plasticity`, `cancer-ecosystems`, `systemic-immunity`)
- **No empty sections**: Conditional rendering only when data exists
- **No fabricated data**: Empty states show informative messages
- **Legacy URLs**: `/teams/` → `/research/`, `/software/` → `/resources/`, `/teams/*/` → `/research/*/`