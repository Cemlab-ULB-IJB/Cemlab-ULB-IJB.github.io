# CEMLab design

A night microscope: one drawing made of characters, very large type, no cards or boxes. Dark is the default; light has the same layout.

## Type and colour

- Schibsted Grotesk for all text; JetBrains Mono 700 for the drawings only
- Colours, sizes and spacing are the tokens at the top of `astro/src/styles/site.css`. The paper colour equals the drawing's background in `src/ascii/piece.ts`: change both together.
- Text measure stays narrow; the page is at most 80rem wide, with gutters of 20 px (phones) and 32 px
- From 1440 px up the root size grows with the window, to 25 px at 2560, so sizes are in rem

## Pages

- Home is one scroll story in five stops: tumour, plasticity, ecosystem, circulation, and the Institut Jules Bordet building, over a single fixed canvas, with a progress mark on wide screens
- The words of a stop stand still; between two stops they fade out, then the next fade in, while the drawing dissolves. The building rises from the ground. If any words are taller than the window, the stops scroll one after the other instead.
- Publications has no drawing. From 1240 px up each paper is one row: year, then title, authors and journal, then the summary. The title is the link; the DOI beside the journal is plain text.
- People has one ruled section for each position, the Principal Investigator's larger. Without a photo, a person is a drawn head and shoulders with no face (`src/ascii/silhouette.ts`).
- Research pages open on their own drawing and close on the next direction, over its drawing. Each section between has a rule across the page and its name at the left. A direction with `logo:` in its front matter shows that logo as its title.
- Phones and upright tablets put the words at the bottom and the drawing above

## ASCII engine

- `src/ascii/render.ts` renders lit shapes into six samples per character; `glyphs.ts` picks the glyph by shape
- `src/ascii/world/` holds one file per scene; `piece.ts` holds the palettes, the dissolve between scenes and the still shown without JavaScript
- `src/scripts/ascii-player.ts` draws 30 frames a second, 60 while the page scrolls, only while visible
- Words stay readable because the player clears the cells behind each line of text inside `[data-words]` and dims those around it. Do not add a veil or text boxes over the drawing.
- Coral marks the cell the story follows; it is never dimmed
- The pointer moves the scene; with reduced motion or the pause button nothing moves by itself, and scrolling still changes the scene
- Without JavaScript every scene shows a still and all text is present

## Accessibility

Visible focus on every link and button, a skip link, drawings hidden from screen readers, text contrast of at least 4.5:1 against the paper in both themes, no sideways scroll.
