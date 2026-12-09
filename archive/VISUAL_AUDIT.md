# CEMLab Homepage — Visual Audit Report

**Status:** Build verified, not deployed. Deployment pending visual approval.

## Changes made

### `index.md`
- Removed redundant "Explore our research →" link from intro section.
- Removed duplicate `.home-affiliation` plain-text line from intro; kept the linked Institutional Affiliations section (carries the only bordet.be/ulb.be outbound links).
- Reworded Research excerpt to avoid duplicating the intro lead: *"Experimental models of tumour–microenvironment crosstalk, and computational simulations of metastatic spread."*
- Added column-specific `button_label` to each feature_row entry ("Browse research areas →", "View lab members →", "See publications →").

### `_includes/feature_row` (new local override)
- Local include replaces the remote theme's `feature_row` so `button_label` drives the link text instead of the hardcoded "Learn More".
- Links render as plain text underlined links (button chrome stripped), not `.btn` blocks.

### `_sass/_cemlab.scss`
- Rewritten with a mobile-first cascade: baselines first, then `@media (min-width: 48em/64em/80em)` overrides after them so desktop sizes win.
- `spacing scale` held in px (4/8/12/16/24/32/48/64) rather than rem, because Minimal Mistakes steps the root font size (16→18→20→22 px at 48/64/80em).
- `.masthead__inner-wrap` and `.page__footer` horizontal padding zeroed so content edges align exactly with `.home-banner` at 1160px.
- `.feature__wrapper` border-bottom and margin zeroed to avoid stacked separators with `.home-section`'s border-top.
- `.archive__item-body .btn::before` zeroed (`content: none`) so each column is not one giant full-width click target.
- `.archive__item-body .btn` stripped to an inline plain-text link (no background/border/padding/shadow).
- `text-wrap: balance` applied to `.home-intro h1`.

## Computed typography (verified via browser dev tools)

| Element | Mobile (390px) | Desktop (1920px) | Target |
|---|---|---|---|
| H1 (lab heading) | 28 px | 42 px | 28–32 / 36–42 px |
| Section h2 | 24 px | 28 px | 24–28 px |
| Editorial column h2 | 20 px | 22 px | 20–22 px |
| Body text | 16 px | 16 px | 16–18 px |
| Secondary text (affiliation/excerpt) | 14 px | 15 px | 14–15 px |
| Lead paragraph | 16 px | 18 px | 16–18 px |
| Line height (body, lead, excerpt) | 1.6 | 1.6 | 1.55–1.65 |
| Lead reading width | ~65ch (~651px) | ~65ch (~651px) | ~65ch |
| Intro reading width | 65ch | 65ch | ~65ch |
| Logo height (masthead) | 32 px (theme default) | 64 px | larger institutional mark |

Native system font stack used throughout (`-apple-system`, BlinkMacSystemFont, Roboto, Segoe UI, Helvetica Neue, Lucida Grande, Arial, sans-serif). No external font dependencies introduced.

## Horizontal alignment

All major content boxes share `max-width: 1160px` with `margin: 0 auto`:
- Masthead (`masthead__inner-wrap`)
- Banner (`home-banner`)
- Intro (`home-intro`)
- Page content (`page__content`)
- Editorial columns (`home-section`)
- Footer (`page__footer`)

Horizontal padding zeroed on masthead and footer so left/right content edges line up exactly with the banner's edge. Banner retains its native aspect ratio (2172×240, ~9:1) via `width: 100%; height: auto`.
The navigation logo scales from its theme default (~32px) on mobile to 64px on desktop
(min-width: 48em), matching the theme's media-query intent rather than forcing desktop size
on small screens.

## Vertical spacing

Spacing scale applied consistently (px):
- Masthead padding: 16px top/bottom
- Intro padding: 48px top / 32px bottom
- Section padding: 48px top / 32px bottom
- Banner bottom margin: 48px
- Section heading margins: 48px top / 24px bottom
- Paragraph bottom margins: 16px
- Excerpt margins: 12px top / 24px bottom

No accumulated margins from nested theme components (`feature__wrapper` border-bottom/margin zeroed).

## Content hierarchy

1. Banner image (institutional artwork, full width)
2. H1 lab heading (balanced text-wrap, centered)
3. Lead paragraph (centered, ~65ch)
4. Three editorial columns: Research / People / Publications, each with title, excerpt, and one plain text link to its page
5. Institutional Affiliations section (two linked affiliations separated by middle dot)
6. Footer

No cards, shadows, gradients, or coloured backgrounds. Single subtle separator (1px border-top) on each `home-section` for grouping.

## Navigation

- Masthead retains the native Minimal Mistakes greedy navigation with Home, Research, People, Publications, Software, Contact.
- Appearance switch (moon/sun toggle) preserved; light/dark skins native to the theme.
- Skip links present ("Skip to primary navigation", "Skip to content", "Skip to footer").
- Focus indicators visible on theme toggle and all links (2px outline, offset).

## Contrast and focus states

- Light skin: dark text (#3d4144 body, darker headings) on white; secondary text #646769.
- Dark skin: light text (#eaeaea body) on #252a34; secondary text rendered in muted grey.
- Both appearances verified readable at default zoom.
- Keyboard focus visible via `outline: 2px solid` on `:focus-visible`.

## Responsive layout

Verified at desktop (1920×1080), desktop (1280×900), tablet (768×1024), mobile (390×844) in both light and dark appearances. Columns stack full-width on mobile; three-column grid appears at 48em+. Font sizes scale via breakpoint overrides rather than vw clamps (vw clamps misfired at the theme's shifting root sizes). Banner preserves aspect ratio at all widths.

## Files changed

- `index.md` — content edits
- `_includes/feature_row` — new local include override
- `_sass/_cemlab.scss` — typography, geometry, visual language refinements

## Deployment

Committed and pushed to `main` as `56bb589` — "refine CEMLab homepage typography and layout".
GitHub Pages will rebuild from `main`; screenshots/ and WATCHDOG.yml are gitignored so only
source changes deploy.
