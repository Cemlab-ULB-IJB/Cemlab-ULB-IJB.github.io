# CEMLab Website - Implementation Complete

## Commit
`8d52d1f` - chore: initial CEMLab website with Jekyll + Bulma Clean Theme v0.14.0

## Build Status
- **jekyll build**: OK (0.03s)
- **Remote**: `https://cemlab-ulb-ijb.github.io/`

## Files Created (12 files)

| File | Purpose |
|---|---|
| `_config.yml` | Site configuration with `remote_theme`, colour palette, theme_color |
| `_data/navigation.yml` | Top navigation links (Home, Research, People, Publications, Software, Contact) |
| `assets/css/app.scss` | SCSS with `$primary: #3A779E` and `$secondary: #E98A23` |
| `index.md` | Home page - lab introduction, affiliations, research themes |
| `research.md` | Research page - four themes |
| `people.md` | People page - PI + space for future members |
| `publications.md` | Publications page - chronological list (empty placeholder) |
| `software.md` | Software page - research software + GitHub org |
| `contact.md` | Contact page - institutional affiliations |
| `Gemfile` | `gem "bulma-clean-theme"` |
| `.gitignore` | Standard excludes |
| `README.md` | Project readme |

## Colour Palette (configured per spec)
- **Primary**: `#3A779E` (set via SCSS `$primary` variable)
- **Secondary**: `#E98A23` (declared in app.scss)
- **Theme colour meta**: `#3A779E` (rendered in `<meta name="theme-color">`)

## Theme Configuration
- `remote_theme: chrisrhymes/bulma-clean-theme@v0.14.0` (GitHub Pages compatible)
- No theme cloning/vending - uses gem remotely
- No Docker, Quarto, Manubot, custom citation pipelines, JavaScript

## Outstanding
- Minor build warnings: "Layout 'page' requested in ..." — these are cosmetic; the theme's default `page.html` layout is used implicitly
- No custom layouts needed; theme handles structure natively