/** Scenes to characters: palettes, the painter the player uses, and the build-time still. */
import {
  createFrame,
  Hue,
  LEVELS,
  resolve,
  SX,
  SY,
  type Frame,
} from "./render.ts";
import { anchor, sm } from "./world/common.ts";
import { SCENES, type Scene, type View } from "./world/index.ts";

export type SceneName = keyof typeof SCENES;
export { SCENES };

const HEX = {
  // dim, deep, teal, slate, coral, pale, red, amber
  dark: {
    paper: "#061417",
    inks: [
      "#46737f",
      "#35b8d2",
      "#62ecda",
      "#a6ccea",
      "#ff958a",
      "#fff6e2",
      "#ee6258",
      "#ffc46b",
    ],
    from: 0.5,
  },
  light: {
    paper: "#f3f8f8",
    inks: [
      "#7d969e",
      "#0b5f73",
      "#0f756e",
      "#42607d",
      "#c23f36",
      "#14323c",
      "#8f4a44",
      "#9a6210",
    ],
    from: 0.62,
  },
};

/** Every ink at every light level, faded towards the paper. */
function shades({ paper, inks, from }: (typeof HEX)["dark"]): string[] {
  const rgb = (hex: string) =>
    [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const back = rgb(paper);
  return inks.flatMap((ink) =>
    Array.from({ length: LEVELS }, (_, l) => {
      const a = from + (1 - from) * (l / (LEVELS - 1)) ** 0.7;
      return (
        "#" +
        rgb(ink)
          .map((c, i) =>
            Math.round(back[i]! + (c - back[i]!) * a)
              .toString(16)
              .padStart(2, "0"),
          )
          .join("")
      );
    }),
  );
}
export const PALETTES = { dark: shades(HEX.dark), light: shades(HEX.light) };

export interface Shot {
  scene: Scene;
  view: View;
}

/**
 * Draws one scene, or two with the second growing out of the travelling cell or
 * raised from the ground, into a character code and a palette index per cell.
 */
export function createPainter(cols: number, rows: number) {
  const n = cols * rows,
    W = cols,
    H = rows * 2;
  const frame = createFrame(cols, rows);
  // only a dissolve needs a second frame
  let next: Frame;
  const chars = new Uint8Array(n),
    colors = new Uint8Array(n);
  const mid = anchor(W, H);
  const far =
    Math.hypot(Math.max(mid.x, W - mid.x), Math.max(mid.y, H - mid.y)) * 1.15;

  /** Copies `next` into `frame` inside a soft-edged, living outline. */
  function engulf(time: number, k: number): void {
    const R = far * k ** 1.5,
      rim = 0.8 + 0.008 * R,
      // the outline stays within 14% of R: only samples near it need their angle
      inner = R * 0.85,
      outer = R * 1.15 + rim;
    for (let j = 0, at = 0; j < frame.h; j++) {
      const y = ((j + 0.5) * 2) / SY - mid.y;
      for (let i = 0; i < frame.w; i++, at++) {
        const x = (i + 0.5) / SX - mid.x,
          dist = Math.sqrt(x * x + y * y);
        if (dist > outer) continue;
        let d = -1;
        if (dist >= inner) {
          const a = Math.atan2(y, x);
          d =
            dist -
            R *
              (1 +
                0.07 * Math.sin(3 * a + time * 0.6) +
                0.05 * Math.sin(5 * a - time * 0.9) +
                0.02 * Math.sin(11 * a + time));
          if (d > rim) continue;
        }
        const cell = Math.floor(j / SY) * cols + Math.floor(i / SX);
        if (d > 0) {
          // a dark gap, as between any two bodies; the travelling cell runs across it
          if (frame.hue[at] !== Hue.coral) frame.cov[at] = 0;
          frame.stamp[cell] = 0;
          continue;
        }
        frame.lum[at] = next.lum[at]!;
        frame.cov[at] = next.cov[at]!;
        frame.hue[at] = next.hue[at]!;
        frame.id[at] = next.id[at]!;
        frame.stamp[cell] = next.stamp[cell]!;
      }
    }
  }

  /** Puts `next` in front of `frame`, which thins out around it. */
  function raise(light: boolean, k: number): void {
    const left = 1 - sm(0, 0.75, k);
    for (let at = 0; at < frame.lum.length; at++) {
      if (next.z[at]! < 1e8) {
        frame.lum[at] = next.lum[at]!;
        frame.cov[at] = next.cov[at]!;
        frame.hue[at] = next.hue[at]!;
        frame.id[at] = next.id[at]!;
      } else if (light && frame.id[at]! >= 0) frame.cov[at]! *= left;
      else frame.lum[at]! *= left;
    }
    for (let cell = 0; cell < n; cell++)
      if (next.stamp[cell]) frame.stamp[cell] = next.stamp[cell]!;
  }
  return {
    cols,
    rows,
    chars,
    colors,
    paint(light: boolean, time: number, from: Shot, to?: Shot, k = 0): void {
      from.scene(frame, time, from.view);
      if (to && k > 0) {
        to.scene((next ??= createFrame(cols, rows)), time, to.view);
        if (to.view.rise === undefined) engulf(time, k);
        else raise(light, k);
      }
      resolve(frame, light, chars, colors);
    },
  };
}

/**
 * A scene at time 0 as the inside of a <pre>, dark theme (the only one without
 * scripting). Runs of one colour share an element; three light levels are enough.
 */
export function stillHtml(
  name: SceneName,
  cols: number,
  rows: number,
  progress = 0.5,
): string {
  const painter = createPainter(cols, rows);
  painter.paint(false, 0, {
    scene: SCENES[name](),
    view: { progress, pointer: null },
  });
  let html = "",
    open = -1;
  for (let y = 0; y < rows; y++) {
    const line = String.fromCharCode(
      ...painter.chars.subarray(y * cols, (y + 1) * cols),
    ).trimEnd();
    for (let x = 0; x < line.length; x++) {
      const c = line[x]!;
      if (c !== " ") {
        const colour = painter.colors[y * cols + x]!;
        const level = colour % LEVELS;
        const short = colour - level + (level < 2 ? 1 : level < 5 ? 4 : 7);
        if (short !== open) {
          html +=
            (open < 0 ? "" : "</b>") +
            `<b style="color:${PALETTES.dark[short]}">`;
          open = short;
        }
      }
      html += c === "<" ? "&lt;" : c === "&" ? "&amp;" : c;
    }
    html += "\n";
  }
  return html + (open < 0 ? "" : "</b>");
}
