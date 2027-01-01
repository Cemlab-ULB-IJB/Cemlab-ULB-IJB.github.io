/** Head and shoulders with no face: stands in for a photograph. */
import { PALETTES, toHtml } from "./piece.ts";
import { createFrame, Hue, resolve, type Frame } from "./render.ts";
import { clamp, relief, sm } from "./world/common.ts";

export const COLS = 44,
  ROWS = 22;

/** Signed distance to an ellipse, near enough; negative inside. */
const oval = (x: number, y: number, rx: number, ry: number) =>
  (Math.hypot(x / rx, y / ry) - 1) * Math.min(rx, ry);
/** Joins two shapes with a fillet of about `k`. */
const join = (a: number, b: number, k: number) => {
  const h = Math.max(0, k - Math.abs(a - b));
  return Math.min(a, b) - (h * h) / (4 * k);
};
/** A rounded rim of width `r` on a flat face. */
const puff = (d: number, r: number) =>
  Math.sqrt(1 - (1 - clamp(-d / r)) ** 2) * r;

/** `n` varies the turn of the head, the shoulders, the hair's outline and the hue. */
export function silhouette(n: number, light = false): Frame {
  const f = createFrame(COLS, ROWS);
  const turn = [-1, 0.7, -0.4, 1, 0][n % 5]!,
    drop = [0, 1.2, 0.6][n % 3]!,
    hair = [0, 1.2, 0.7, 1][n % 4]!,
    hue = [Hue.slate, Hue.deep, Hue.teal][n % 3]!;
  const skull = (x: number, y: number) => {
    x -= COLS / 2 + turn * 0.8;
    y -= 16.5;
    let d = join(
      oval(x + turn * 0.5, y + 1.2, 8.6 + hair * 0.3, 8.6 + hair),
      oval(x - turn * 0.5, y - 3, 6.6, 7.4),
      3,
    );
    // the ear the head turns away from stays in view
    for (const side of [-1, 1])
      if (side * turn < 0.5)
        d = Math.min(d, oval(x - side * 8.4 + turn, y - 1.5, 1.4, 2.4));
    return d;
  };
  relief(f, (x, y, m) => {
    const d = skull(x, y);
    if (d >= 0) return;
    const X = x - COLS / 2 - turn * 3;
    m.h = 20 + puff(d, 7);
    // the hair is darker than the face
    m.a = 0.45 + 0.55 * sm(-0.7, 0.7, y - 13.5 + 0.07 * X * X);
    m.hue = hue;
    m.cov = 1;
  });
  relief(f, (x, y, m) => {
    const X = Math.abs(x - COLS / 2),
      neck = Math.hypot(Math.max(0, X - 3.8), Math.max(0, y - 29)) - 1.8,
      chest = oval(X, y - 44 - drop, 19, 15.5);
    const d = join(y > 19 ? neck : 9, chest, 6);
    if (d >= 0) return;
    m.h = puff(d, 13);
    // under the chin lies the head's shadow
    m.a = 0.35 + 0.35 * sm(0, 6, skull(x - 1, y - 1));
    m.hue = hue;
    m.cov = 1;
  });
  // on dark the shadows are lifted, on paper the lit side is toned down: both keep their outline
  for (let at = 0; at < f.lum.length; at++)
    if (f.cov[at]) {
      f.id[at] = 0;
      f.lum[at] = light ? 0.78 * f.lum[at]! : 0.14 + 0.86 * f.lum[at]! ** 0.75;
    }
  return f;
}

export function silhouetteHtml(n: number, light: boolean): string {
  const chars = new Uint8Array(COLS * ROWS),
    colors = new Uint8Array(COLS * ROWS);
  resolve(silhouette(n, light), light, chars, colors);
  return toHtml({ chars, colors }, COLS, PALETTES[light ? "light" : "dark"]);
}
