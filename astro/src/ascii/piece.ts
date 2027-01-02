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
  // one mask for each frame, made when first needed
  const masks: Uint8Array[] = [];
  // the hidden cells that each mask stands for, if nothing else is in it
  const masked: (Uint8Array | undefined)[] = [];
  const chars = new Uint8Array(n),
    colors = new Uint8Array(n);
  const mid = anchor(W, H);
  const far =
    Math.hypot(Math.max(mid.x, W - mid.x), Math.max(mid.y, H - mid.y)) * 1.15;

  /** Radius of the dissolve's outline, which wavers by up to 14% of it. */
  const outline = (k: number) => {
    const R = far * k ** 1.5,
      rim = 0.8 + 0.008 * R;
    return { R, rim, inner: R * 0.85, outer: R * 1.15 + rim };
  };

  /**
   * Marks the samples of `f` that cannot show: those of `hidden` cells, and those
   * nearer than `from` or farther than `to` from the heart of the dissolve.
   */
  function mask(
    f: Frame,
    hidden: Uint8Array | undefined,
    from: number,
    to: number,
  ): void {
    const i0 = f === frame ? 0 : 1,
      skip = (f.skip = masks[i0] ??= new Uint8Array(f.w * f.h)),
      plain = from === 0 && to === Infinity ? hidden : undefined;
    if (plain && plain === masked[i0]) return;
    masked[i0] = plain;
    for (let j = 0, at = 0; j < f.h; j++) {
      const cell = Math.floor(j / SY) * cols,
        y = ((j + 0.5) * 2) / SY - mid.y;
      for (let i = 0; i < f.w; i++, at++) {
        const x = (i + 0.5) / SX - mid.x,
          d = x * x + y * y;
        skip[at] =
          hidden?.[cell + Math.floor(i / SX)] ||
          (from > 0 && d < from * from) ||
          d > to * to
            ? 1
            : 0;
      }
    }
  }

  /** Copies `next` into `frame` inside a soft-edged, living outline. */
  function engulf(time: number, k: number): void {
    // only samples near the outline need their angle
    const { R, rim, inner, outer } = outline(k);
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
  const warmed = new WeakSet<Scene>();

  return {
    cols,
    rows,
    chars,
    colors,
    /** Runs a scene out of sight, a part at each call, so that what it builds is ready. */
    warm({ scene, view }: Shot): void {
      if (warmed.has(scene)) return;
      next ??= createFrame(cols, rows);
      next.skip = undefined;
      if (scene(next, 0, { ...view, ahead: true }) !== false) warmed.add(scene);
    },
    paint(
      light: boolean,
      time: number,
      from: Shot,
      to?: Shot,
      k = 0,
      /** One per cell: 1 where words leave nothing to see. */
      hidden?: Uint8Array,
    ): void {
      const dissolve = to && k > 0 ? to : undefined,
        grows = dissolve && dissolve.view.rise === undefined;
      if (dissolve) next ??= createFrame(cols, rows);
      // a margin of 3: a lit surface takes its slope from the samples around
      const edge = grows ? outline(k) : undefined;
      if (hidden || edge) {
        mask(frame, hidden, edge ? edge.inner - 3 : 0, Infinity);
        if (dissolve) mask(next, hidden, 0, edge ? edge.outer + 3 : Infinity);
      } else {
        frame.skip = undefined;
        if (dissolve) next.skip = undefined;
      }
      from.scene(frame, time, from.view);
      if (dissolve) {
        dissolve.scene(next, time, dissolve.view);
        if (grows) engulf(time, k);
        else raise(light, k);
      }
      resolve(frame, light, chars, colors);
    },
  };
}

/**
 * Drawn cells as the inside of a <pre>. Runs of one colour share an element;
 * three light levels are enough.
 */
export function toHtml(
  { chars, colors }: { chars: Uint8Array; colors: Uint8Array },
  cols: number,
  palette: string[],
): string {
  let html = "",
    open = -1;
  for (let from = 0; from < chars.length; from += cols) {
    const line = String.fromCharCode(
      ...chars.subarray(from, from + cols),
    ).trimEnd();
    for (let x = 0; x < line.length; x++) {
      const c = line[x]!;
      if (c !== " ") {
        const colour = colors[from + x]!;
        const level = colour % LEVELS;
        const short = colour - level + (level < 2 ? 1 : level < 5 ? 4 : 7);
        if (short !== open) {
          html +=
            (open < 0 ? "" : "</b>") + `<b style="color:${palette[short]}">`;
          open = short;
        }
      }
      html += c === "<" ? "&lt;" : c === "&" ? "&amp;" : c;
    }
    html += "\n";
  }
  return html + (open < 0 ? "" : "</b>");
}

/** A scene at time 0, dark theme (the only one without scripting). */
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
  return toHtml(painter, cols, PALETTES.dark);
}
