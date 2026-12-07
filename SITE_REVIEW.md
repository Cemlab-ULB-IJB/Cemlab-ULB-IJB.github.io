CEMLab Website - Visual Review

Current deployed state at: https://cemlab-ulb-ijb.github.io/

Key structural elements observed:

1. NAVBAR:
   - class: "navbar is-primary is-fixed-top"
   - Brand: "CEMLab" as navbar-item
   - Burger menu for mobile (Alpine.js x-data)
   - No SVG logo present (assets/images/ empty)

2. HERO/HEADING:
   - h1.id="cemlab": "CEMLab"
   - h2: "Cancer Ecosystems and Metastasis Lab"
   - Institutional affiliations: Institut Jules Bordet, Université libre de Bruxelles
   - Location: Brussels, Belgium
   - PI: Panagiotis Karras

3. CONTENT LAYOUT:
   - columns is-multiline with column is-12 (full width on all sizes)
   - No sidebar, no grid variation

3. RESEARCH THEMES:
   - List format with bullet points
   - Cancer ecosystems, cellular heterogeneity, metastatic progression, computational biology

4. FOOTER:
   - Theme built by C.S. Rhymes attribution
   - No institutional info in footer

5. COLOUR PALETTE:
   - $primary: #3A779E (applied via navbar is-primary class)
   - $secondary: #E98A23 (declared but not used in visible styling)
   - theme_color: '#3A779E' (meta tag)

6. TYPOGRAPHY:
   - h1.id="cemlab" (large heading)
   - h2 (subheading)
   - Body text for descriptions
   - No explicit typography hierarchy beyond default Bulma

7. SPACING:
   - Default Bulma spacing
   - No custom spacing variables

8. IMAGES:
   - No images present
   - assets/images/ directory empty
   - No SVG logo available locally

9. TYPOGRAPHY HIERARCHY:
   - No explicit font-size scaling
   - No line-height control
   - No font-weight variation

10. MOBILE vs DESKTOP:
    - Currently column is-12 on all sizes
    - No responsive grid variation

10. NAVIGATION ACTIVE INDICATOR:
    - All navbar items lack active state styling
    - No active page highlighting

Key visual issues:
- No logo/image (spec allows text until logo supplied)
- Full-width columns on all sizes (no responsive grid)
- No typography hierarchy (h1/h2 both similar size)
- Secondary colour #E98A23 not used anywhere
- No active navigation state
- Footer is minimal (theme attribution only)
- Institutional affiliations presented as body text, not styled callout
- No consistent spacing system

Visual improvement opportunities using native Bulma:
- Use Bulma's hero component with proper background colour
- Implement responsive grid (is-8 is-6 is-4 etc.)
- Add proper heading hierarchy with font-size classes
- Use secondary colour accent elements
- Add proper spacing with Bulma's spacing utilities
- Style active navigation item
- Create branded footer with institutional info
- Add proper line-height and font-weight