## CEMLab Visual Design Standard

### Design direction

Institutional scientific minimalism. The website represents an academic cancer research laboratory. It communicates scientific credibility through typography, alignment, proportion, whitespace and restrained branding. It does not resemble a commercial landing page, personal blog or application dashboard.

### Architecture

- Hugo + Blowfish v3 theme (Git submodule, independently updateable)
- Native Blowfish light/dark appearances, switchable and system-aware
- CEMLab colour scheme `cemlab` in `assets/css/schemes/cemlab.css` (CSS custom properties consumed by the theme's Tailwind pipeline)
- Presentation overrides in `assets/css/custom.css` (auto-loaded by the theme)
- Original CEMLab artwork, logo and institutional assets
- Native Hugo, Blowfish shortcodes and Markdown; no custom JavaScript

### Immersive artwork

The original cellular landscape artworks provide full-width backgrounds that fade into the page content.

- Homepage: Blowfish `landing` layout with `heroImage`, giving the caption/title/lead hierarchy plus the native `hero-scroll-fade`
- Content pages: `featureImage` with `heroStyle = "background"` on both article and list scopes, producing the native fixed hero canvas and scroll fade
- Assignments: home `A-cemlab-flow`, research `B-ecosystem-streams`, cancer cell plasticity `02-dissemination`, cancer ecosystems `C-tumour-niche`, systemic immunity `D-systemic-immunity`, people `01-cellular-embrace`, publications `F-light-field`, resources and contact `E-metastatic-routes`
- Only the optimised 1920px WebP is published; the SVG masters remain in `assets/images/landscapes/` as design sources (Hugo emits only referenced resources)
- No colour overlays, blur or artificial effects are applied to the artwork beyond Blowfish's neutral scrim, which is required for text contrast

### Layout

- Homepage composition order: masthead → laboratory name/tagline over the artwork → scientific mission → research directions → institutional affiliations → footer
- Masthead: Blowfish `basic` header with the CEMLab logo linking home (the logo is the home link)
- Masthead navigation: Research | People | Publications | Resources | Contact (no explicit Home link)
- H-U-B institutional logo: 180 px, secondary endorsement, centred beneath the affiliation links
- Long-form reading width: 78 ch
- No horizontal overflow at any breakpoint

### Typography

Blowfish's native system font stack is used. Blowfish's type scale (4xl titles, 2xl headings, base body text) replaces the former bespoke sizes; the CEMLab hierarchy is expressed through spacing and weight rather than manual font sizes.

| Role | Blowfish class | Notes |
| Navigation | `text-sm` / `text-base` | 500 weight, CEMLab blue |
| Page title | `text-4xl font-extrabold` | native list/article heading |
| Section heading | `text-2xl font-bold` | native `h2` |
| Editorial link | prose `a` | CEMLab blue, underline |
| Navigation logo | SVG, `max-h-20` | light variant by default, dark variant in dark mode |
| Affiliation logo | 180 px width | constrained in `custom.css` |
| Secondary text | `text-neutral-500` | native muted tone |

### Alignment

- Elements serving equivalent roles share consistent alignment (Blowfish grid/flex wrappers)
- Editorial content is left-aligned; only the landing hero block is centred, as Blowfish's `landing` partial renders it
- No manual line breaks, empty paragraphs, arbitrary fixed heights or per-item offsets

### Links

- CEMLab blue `#557a92` everywhere via `--color-primary-500`
- Hover: darker blue `#3f5d75`
- Focus-visible: 2px outline, CEMLab blue (Blowfish focus rings are preserved)
- Equivalent links share typography, colour, decoration and interaction states
- Buttons are reserved for actions; ordinary navigation stays plain links

### Appearance

Light and dark appearances maintain identical composition, geometry and typography. Only colours change between them. The navigation logo swaps between the light and dark artwork variants through Blowfish's `logo`/`secondaryLogo` mechanism, driven by `assets/js/appearance.js` in the theme.

### Visual restrictions

Avoid:
- Decorative cards
- Drop shadows
- Gradients on content
- Unnecessary borders
- Oversized buttons
- Inconsistent link styles
- Excessive whitespace
- Repeated content
- Artificial alignment fixes
- Unnecessary animations

Blowfish's built-in card, `feature-grid` and `stats` components violate these rules and are not used.

### Implementation principles

- Prefer native Blowfish configuration and layouts first
- Native Hugo templates and shortcodes second
- Custom CSS only where a native component fights the design standard (`custom.css`)
- Never edit upstream theme files; the theme stays updateable via `git submodule update --remote --merge`
- Keep selectors scoped and reusable; remove obsolete overrides rather than stacking new ones

### Visual acceptance criteria

A successful build is not sufficient. Inspect the rendered website at 1440, 1280, 768 and 390 px viewport widths in both appearances.

Verify:
- Shared horizontal alignment
- Consistent typography hierarchy
- No horizontal overflow
- Consistent link interaction states
- Appropriate section spacing
- Accessible contrast and keyboard focus
- Masthead controls remain clickable above the landing hero (header stacking is raised in `custom.css`)
- Artwork fades into the page background without covering text

### Files

- `assets/css/schemes/cemlab.css` — CEMLab colour scheme
- `assets/css/custom.css` — presentation overrides (links, reading width, logo width, header stacking)
- `config/_default/params.toml` — Blowfish behaviour, layouts, artwork paths
- `config/_default/languages.en.toml` — title, logos, author links
- `config/_default/menus.en.toml` — masthead and footer navigation
- `content/_index.md` — homepage with `heroImage`
- `content/research/_index.md` — research overview
- `content/research/cancer-cell-plasticity.md`, `cancer-ecosystems.md`, `systemic-immunity.md`
- `content/people.md`, `publications.md`, `resources.md`, `contact.md`
- `data/people.yml`, `publications.yml`, `resources.yml`, `affiliations.yml`
- `layouts/shortcodes/` — shared page sections
- `layouts/partials/cemlab/group.html` — data grouping helper
- `layouts/partials/favicons.html` — favicon links
- `DESIGN.md` — this document