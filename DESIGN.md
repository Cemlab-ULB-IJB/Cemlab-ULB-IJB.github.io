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

- Homepage: a site-level Blowfish `landing` override keeps `heroImage`, the native neutral scrim and `hero-scroll-fade`; only the foreground composition is replaced.
- Content pages: `featureImage` with `heroStyle = "background"` on both article and list scopes, producing the native fixed hero canvas and scroll fade
- Assignments: home `A-cemlab-flow`, research `B-ecosystem-streams`, cancer cell plasticity `02-dissemination`, cancer ecosystems `C-tumour-niche`, systemic immunity `D-systemic-immunity`, people `01-cellular-embrace`, publications `F-light-field`, resources and contact `E-metastatic-routes`
- Only the optimised 1920px WebP is published; the SVG masters remain in `assets/images/landscapes/` as design sources (Hugo emits only referenced resources)
- No colour overlays, blur or artificial effects are applied to the artwork beyond Blowfish's neutral scrim, which is required for text contrast

### Layout

- Homepage composition: masthead → institutional caption → complete SVG logo → scientific mission → Research and Publications buttons → research directions → affiliations → footer
- Masthead: Blowfish `basic` header as on `main`, with the CEMLab logo linking home. The inline SVG is width-constrained to keep navigation usable on small screens.
- Masthead navigation: Research | People | Publications | Resources | Contact (no explicit Home link)
- Research overview: text-only direction summaries in the same order as the homepage; cellular artwork remains in the page backgrounds.
- H-U-B institutional logo: up to 260 px, centred beneath the affiliation links
- People: a separate lead section gives the principal investigator emphasis. The Lab section lists postdoctoral researchers, PhD students and technical staff in that order, using responsive grids with neutral portrait placeholders.
- Long-form reading width: 78 ch
- No horizontal overflow at any breakpoint

### Typography

Blowfish's native system font stack is used. Section headings and editorial prose retain the native hierarchy; the masthead and homepage logo have their own restrained scale.

| Role | Scale | Notes |
| --- | --- | --- |
| Navigation | Native Blowfish | default link spacing, type and icon alignment |
| Page title | `text-4xl font-extrabold` | native list/article heading |
| Section heading | `text-2xl font-bold` | native `h2` |
| Editorial link | prose `a` | CEMLab blue, underline |
| Home brand | 120 px SVG | native light and dark variants |
| Homepage logo | Up to 544 px wide | proportional SVG; alternative text supplies the single H1's full laboratory name |
| Affiliation logo | Up to 260 px wide | scales down to fit narrow screens |
| Institutional caption | 15 px, semibold | deeper CEMLab blue in light mode, lighter blue in dark mode |
| Secondary text | `text-neutral-500` | native muted tone |

### Alignment

- Elements serving equivalent roles share consistent alignment (Blowfish grid/flex wrappers)
- Editorial content is left-aligned; the homepage logo, mission and entry links are centred
- No manual line breaks, empty paragraphs, arbitrary fixed heights or per-item offsets

### Links

- CEMLab blue `#557a92` everywhere via `--color-primary-500`
- Hover: darker blue `#3f5d75`
- Focus-visible: 2px outline, CEMLab blue (Blowfish focus rings are preserved)
- Equivalent links share typography, colour, decoration and interaction states
- The homepage uses filled Blowfish calls to action for Research and Publications; ordinary navigation stays plain links.

### Appearance

Light and dark appearances maintain identical composition, geometry and typography. Blowfish’s native appearance switcher controls which homepage logo variant is visible. The full laboratory name also stays in the homepage SEO description.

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

Blowfish's `feature-grid` and `stats` components violate these rules and are not used. The one sanctioned exception is the research-directions index, which uses the theme's plain bordered card (no shadow, no gradient, no icon) because it is a set of three parallel destinations.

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
- `config/_default/languages.en.toml` — site brand, description and author links
- `config/_default/menus.en.toml` — masthead and footer navigation
- `content/_index.md` — homepage with `heroImage`
- `layouts/partials/home/landing.html` — homepage foreground and native artwork fade
- `content/research/_index.md` — research overview
- `content/research/cancer-cell-plasticity.md`, `cancer-ecosystems.md`, `systemic-immunity.md`
- `content/people.md`, `publications.md`, `resources.md`, `contact.md`
- `data/people.yml`, `publications.yml`, `resources.yml`, `affiliations.yml`
- `layouts/shortcodes/` — shared page sections
- `layouts/partials/cemlab/group.html` — data grouping helper
- `layouts/partials/favicons.html` — favicon links
- `DESIGN.md` — this document