# CEMLab Visual Design Standard

## Design direction

Institutional scientific minimalism. The website represents an academic cancer research laboratory. It communicates scientific credibility through typography, alignment, proportion, whitespace and restrained branding. It does not resemble a commercial landing page, personal blog or application dashboard.

## Architecture

- Minimal Mistakes v4.28.1
- Native light and dark skins
- Shared styling in `_sass/_cemlab.scss`
- Existing CEMLab branding assets
- Native HTML, CSS, Liquid and Markdown
- No unnecessary dependencies

## Layout

- Homepage composition order: masthead → laboratory name/tagline → scientific banner → scientific mission → research directions (from `_research` collection) → institutional affiliations → footer
- Masthead: Minimal Mistakes native defaults (logo within navigation bar, links to homepage)
- Masthead navigation: Research | People | Publications | Resources | Contact (no explicit Home link; CEMLab logo is home)
- H-U-B institutional logo: ~180 px wide, secondary endorsement, centred beneath affiliation links
- Institutional links: 14–15 px
- Desktop horizontal gutters: 32 px
- Mobile horizontal gutters: 20 px
- Long-form reading width: approximately 65 ch
- Common horizontal alignment across masthead, banner, content sections and footer
- Responsive layouts rather than fixed positioning

## Typography

Use the existing system font family (`-apple-system`, BlinkMacSystemFont, "Roboto", "Segoe UI", "Helvetica Neue", "Lucida Grande", Arial, sans-serif).

| Role | Size | Weight |
| Navigation | 14–15 px | 500 |
| Editorial link | 14 px | 500 |
| Institutional link | 14–15 px | 500 |
| Navigation logo | 56 px height (desktop), 40 px (mobile) | — |
| Affiliation logo | 180 px width | — |
| Secondary text | 14 px | 400 |

- Reduce heading sizes appropriately on mobile
- Body line height: approximately 1.6
- Use semantic heading levels; do not select heading elements according to their default visual size

## Spacing

Use a consistent spacing scale: 4, 8, 12, 16, 24, 32, 48, 64 px.

- Avoid compounded margins between nested components
- Related elements should be visually closer than unrelated elements
- Whitespace must establish hierarchy rather than create empty areas

## Alignment

Elements serving equivalent roles must share consistent alignment.

For editorial columns:
- Equal column widths
- Aligned headings
- Aligned description starts
- Aligned bottom links
- Consistent typography and spacing

Use CSS Grid and Flexbox for structural alignment. Do not use manual line breaks, empty paragraphs, arbitrary fixed heights or per-item offsets.

## Links

Define consistent styles according to semantic purpose:
- Navigation links
- Editorial navigation links
- Inline content links
- Institutional links
- Footer links

Equivalent links must share typography, colour, decoration and interaction states.

- Navigation: 14–15 px / 500, CEMLab blue (#557a92)
- Editorial links: 14 px / 500, CEMLab blue (#557a92)
- Institutional links: 14–15 px / 500, CEMLab blue (#557a92)
- Hover: darker CEMLab blue (#3f5d75)
- Focus-visible: 2px outline, CEMLab blue (#557a92)

Use descriptive labels. Avoid redundant navigation actions.

Buttons are reserved for actions rather than ordinary page navigation.

Preserve accessible keyboard focus indicators.

## Branding

- Use the original CEMLab artwork
- Preserve image aspect ratios
- Do not apply colour overlays, gradients, shadows or unnecessary cropping
- Use CEMLab blue as the primary accent (#557a92), adjusted where necessary for accessible contrast
- Use orange sparingly

## Appearance

Light and dark modes must maintain identical composition, geometry and typography. Only colours and theme-dependent branding assets should change. Do not introduce independent layout rules for the two appearances.

## Visual restrictions

Avoid:
- Decorative cards
- Drop shadows
- Gradients
- Unnecessary borders
- Oversized buttons
- Inconsistent link styles
- Excessive whitespace
- Repeated content
- Artificial alignment fixes
- Unnecessary animations

## Implementation principles

- Prefer native theme functionality when appropriate
- When a native component requires extensive overrides, replace that specific component with simpler semantic HTML and minimal CSS
- Do not introduce a new framework
- Keep selectors scoped and reusable
- Remove obsolete styles rather than stacking new overrides

## Visual acceptance criteria

A successful build is not sufficient. Inspect the rendered website at 1440, 1280, 768 and 390 px viewport widths in both appearances.

Verify:
- Shared horizontal alignment
- Consistent typography hierarchy
- Equal editorial column widths
- Aligned editorial link baselines
- Consistent link interaction states
- Appropriate section spacing
- No horizontal overflow
- Accessible contrast and keyboard focus
- Preserved banner proportions

Use browser-computed styles and element bounding rectangles where appropriate.

## Files

- `_sass/_cemlab.scss` — all visual refinements
- `index.md` — homepage: lab name/tagline → banner → mission → research directions → affiliations
- `research.md` — research overview page
- `people.md` — people page (dataset-driven, grouped by position)
- `publications.md` — publications bibliography (dataset-driven)
- `resources.md` — resources by populated category
- `contact.md` — contact page
- `_research/cancer-cell-plasticity.md`, `_research/cancer-ecosystems.md`, `_research/systemic-immunity.md`
- `_data/people.yml`, `_data/publications.yml`, `_data/resources.yml`, `_data/affiliations.yml`, `_data/navigation.yml`
- `_includes/cemlab/research-associations.html` — shared include for research page associations (researchers, publications, resources)
- `_includes/footer.html` — overrides native theme footer to copyright only; feed/social-icons removed. Future theme footer changes will not flow through automatically.
- `DESIGN.md` — this document
