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
