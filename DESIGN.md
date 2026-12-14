## CEMLab Visual Design Standard

### Design direction

Institutional scientific minimalism. The website represents an academic cancer research laboratory. It communicates scientific credibility through typography, alignment, proportion, whitespace and restrained branding. It does not resemble a commercial landing page, personal blog or application dashboard.

### Architecture

- Hugo + Blowfish v3 theme (Git submodule, independently updateable)
- Native Blowfish light/dark appearances, switchable and system-aware
- CEMLab colour scheme `cemlab` in `assets/css/schemes/cemlab.css` (CSS custom properties consumed by the theme's Tailwind pipeline)
- Presentation overrides in `assets/css/custom.css` (auto-loaded by the theme)
- Original CEMLab logo and institutional assets
- Native Hugo, Blowfish shortcodes and Markdown; one custom script, the contour background (`assets/js/contour-field.js`)

### Contour background

A single animated topographic-contour background sits behind every page. It replaces the earlier cellular landscape artwork, which clashed with it.

- Rendering: an original WebGL fragment shader draws iso-lines of a slowly drifting height field in the CEMLab blue and teal. Colours are read from the scheme's CSS variables, so light and dark follow the palette; no literal colours live in the script.
- Under it, a soft palette wash (blue to teal, a dark variant in dark mode) fades to the page background. This wash is background only; content never sits on a gradient of its own.
- Extent: a fixed 640px band at the top of the viewport, masked to fade at its lower edge and faded out by scroll (full at the top, gone by about 1300px). Drawing stops when it is out of view or the tab is hidden.
- Interaction: the cursor raises a hill in the height field, so nearby lines bend; easing only, no clicks or hover states.
- Strength: calm by default (about 5 lines per height unit, 1.6px lines, low opacity). The lines must never reduce body-text contrast; if they do, lower the opacity, not the text weight.
- Accessibility and fallbacks: the layer is decorative (`aria-hidden`, no pointer events). With `prefers-reduced-motion` it draws one static frame and ignores the cursor. Without WebGL the wash alone remains.
- Control: site default `[cemlab] contourBackground` in `params.toml`; set `contour: false` in a page's front matter to opt out (see `layouts/partials/extend-head-uncached.html`).
- The pages carry no `featureImage` or `heroImage`. The artwork in `assets/images/landscapes/` is kept only as a design source and is not published.

### Layout

- Homepage composition: masthead → institutional caption → complete SVG logo → scientific mission → Research and Publications buttons → research directions → affiliations → footer
- Masthead: Blowfish `basic` header as on `main`, with the CEMLab logo linking home. The inline SVG is width-constrained to keep navigation usable on small screens.
- Masthead navigation: Research | People | Publications | Resources | Contact (no explicit Home link)
- Research overview: bordered cards, one per direction, in the same order as the homepage (weight order).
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
- Gradients on content (the background wash is the only gradient)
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
- Contour lines fade into the page background without reducing text contrast, in both appearances, and are static under reduced motion

### Files

- `assets/css/schemes/cemlab.css` — CEMLab colour scheme
- `assets/css/custom.css` — presentation overrides (links, reading width, logo width, header stacking, contour layer and wash)
- `assets/js/contour-field.js` — contour background shader
- `layouts/partials/extend-footer.html` — contour canvas and scripts (theme-cached, site-wide)
- `layouts/partials/extend-head-uncached.html` — per-page contour opt-out
- `config/_default/params.toml` — Blowfish behaviour, layouts, `[cemlab] contourBackground`
- `config/_default/languages.en.toml` — site brand, description and author links
- `config/_default/menus.en.toml` — masthead and footer navigation
- `content/_index.md` — homepage front matter
- `layouts/partials/home/landing.html` — homepage foreground
- `content/research/_index.md` — research overview
- `content/research/cancer-cell-plasticity.md`, `cancer-ecosystems.md`, `systemic-immunity.md`
- `content/people.md`, `publications.md`, `resources.md`, `contact.md`
- `data/people.yml`, `publications.yml`, `resources.yml`, `affiliations.yml`
- `layouts/shortcodes/` — shared page sections
- `layouts/partials/cemlab/group.html` — data grouping helper
- `layouts/partials/favicons.html` — favicon links
- `DESIGN.md` — this document