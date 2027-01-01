# CEMLab design

A night microscope: one drawing made of characters, very large type, no cards or boxes. Dark is the default; light has the same layout.

## Type and colour

- Schibsted Grotesk for all text; JetBrains Mono 700 for the drawings only
- Colours, sizes and spacing are the tokens at the top of `astro/src/styles/site.css`. The paper colour equals the drawing's background in `src/ascii/piece.ts`: change both together.
- Text measure stays narrow; the page is at most 1280 px wide, with gutters of 20 px (phones) and 32 px

## Pages

- Home is one scroll story in five stops: tumour, plasticity, ecosystem, circulation, and the Institut Jules Bordet building, over a single fixed canvas, with a progress mark on wide screens
- Research pages open on their own drawing. A direction with `logo:` in its front matter shows that logo as its title.
- Phones and upright tablets put the words at the bottom and the drawing above

## ASCII engine

- `src/ascii/render.ts` renders lit shapes into six samples per character; `glyphs.ts` picks the glyph by shape
- `src/ascii/world/` holds one file per scene; `piece.ts` holds the palettes, the dissolve between scenes and the still shown without JavaScript
- `src/scripts/ascii-player.ts` draws at up to 30 frames a second, only while visible
- Words stay readable because the player clears the cells behind each line of text inside `[data-words]` and dims those around it. Do not add a veil or text boxes over the drawing.
- Coral marks the cell the story follows; it is never dimmed
- The pointer moves the scene; with reduced motion or the pause button nothing moves by itself, and scrolling still changes the scene
- Without JavaScript every scene shows a still and all text is present

## Accessibility

Visible focus on every link and button, a skip link, drawings hidden from screen readers, text contrast of at least 4.5:1 against the paper in both themes, no sideways scroll.
