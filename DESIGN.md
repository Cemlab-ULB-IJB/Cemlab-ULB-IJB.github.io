# CEMLab design

A night microscope: one drawing made of characters, very large type, no cards or boxes. Dark is the default; light has the same layout.

## Type and colour

- Schibsted Grotesk for all text; JetBrains Mono 700 for the drawings only
- Colours, sizes and spacing are the tokens at the top of `astro/src/styles/site.css`. The paper colour equals the drawing's background in `src/ascii/piece.ts`: change both together.
- Text measure stays narrow; the page is at most 80rem or 76% of the window wide, with gutters of 20 px (phones) and 32 px
- Beyond a laptop the root size grows with the window, held back by its height (20% + 0.89vw, at most 1.9svh: 20 px at 1920x1080, 27 px at 3440x1440, 37 px at 3840x2160), so sizes are in rem

## Pages

- Home is one scroll story in five stops: tumour, plasticity, ecosystem, circulation, and the Institut Jules Bordet building, over a single fixed canvas, with a progress mark on wide screens
- Publications has no drawing. From 1240 px up each paper is one row: year, then title, authors and journal, then the summary. The title is the link; the DOI beside the journal is plain text.
- People has one ruled section for each position, the Principal Investigator's larger. Without a photo, a person is a drawn head and shoulders with no face (`src/ascii/silhouette.ts`).
- Research pages open on their own drawing and close on the next direction, over its drawing. Each section between has a rule across the page and its name at the left. Each direction shows its logo as its title (`logo:` in its front matter).
- The logos are one family: a C of separate flat cells, one symbol within it, two lines of rounded lettering, in #02647C, #259D9F, #3CB1AD, #7291A8 and #F76B61, with no outlines or gradients. Plasticity: round cells lengthen into spindles, one cell changing shape. Ecosystems: fewer, larger cells of several kinds, one joined to three neighbours. Systemic Immunity: large cells, an antibody. Lettering of the first two: Urbanist 800 and 700 (SIL Open Font License 1.1), as outlines. They are shown at equal height.
- One gesture, one stop: each stop is one window of scroll and the page settles on it (CSS scroll snapping; the player handles wheel and arrow keys, which snapping alone sends back). The words fade out, the next fade in while the drawing dissolves, then the story of the stop plays by itself in 5 s and rests. The building rises from the ground. If any words are taller than the window, the stops scroll one after the other instead.
- Phones and upright tablets put the words at the bottom and the drawing above

## ASCII engine

- `src/ascii/render.ts` renders lit shapes into six samples per character; `glyphs.ts` picks the glyph by shape
- `src/ascii/world/` holds one file per scene; `piece.ts` holds the palettes, the dissolve between scenes and the still shown without JavaScript
- `src/scripts/ascii-player.ts` draws 30 frames a second, 60 while a stop changes, only while visible. A cell is 4 px wide on phones, 5 on tablets, 6 on desktop, and larger when the window would need more than about 26000
- Words stay readable because the player clears the cells behind each line of text inside `[data-words]` and dims those around it. Do not add a veil or text boxes over the drawing.
- Coral marks the cell the story follows; it is never dimmed
- The pointer moves the scene; with reduced motion or the footer's Pause animation button nothing moves by itself, and going to another stop still changes the scene
- Without JavaScript every scene shows a still and all text is present

## Accessibility

Visible focus on every link and button, a skip link, drawings hidden from screen readers, text contrast of at least 4.5:1 against the paper in both themes, no sideways scroll.
