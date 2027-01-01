/** Ink names by colour index; the CSS classes are "a-" plus the name. */
export const INKS = ["dim", "deep", "teal", "slate", "coral", "pale"] as const;

/** Colour index of each ink. The four cell colours are the logo's. */
export const Ink = {
  /** Vessel walls, matrix fibres, plasma. */
  dim: 0,
  deep: 1,
  teal: 2,
  slate: 3,
  coral: 4,
  /** Immune cells. */
  pale: 5,
} as const;

/** One colour per ink: the kit drops inks past the palette's length. CSS colours the page. */
export const PALETTE = [
  "#35606c",
  "#17879b",
  "#35b3a8",
  "#6f97b3",
  "#ef7f7d",
  "#f2ead9",
];

/** Splits a frame into one text per ink, so CSS can colour each by theme. */
export function splitByInk(text: string, colours: ArrayLike<number>): string[] {
  const layers = INKS.map(() => "");
  let cell = 0;
  for (const character of text) {
    if (character === "\n") {
      for (const i of layers.keys()) layers[i] += "\n";
      continue;
    }
    const ink = character === " " ? -1 : (colours[cell] ?? 0) % INKS.length;
    for (const i of layers.keys()) layers[i] += i === ink ? character : " ";
    cell += 1;
  }
  return layers;
}
