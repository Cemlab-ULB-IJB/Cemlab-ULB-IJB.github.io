/**
 * A solid cell of any star-shaped outline, lit like `body`: a radius for every
 * direction, so one shape flows into another by mixing two tables.
 */
import { SX, SY, type Frame } from "../render.ts";
import { clamp, put, rng } from "./common.ts";

/** Directions in an outline, from -PI round to PI. */
export const N = 128;
const TAU = 2 * Math.PI;
export type Outline = Float32Array;
const edges = new Float32Array(N);

/** `out` = shape `a` on its way to shape `b`. */
export function between(
  out: Outline,
  a: Outline,
  b: Outline,
  k: number,
): Outline {
  for (let i = 0; i < N; i++) out[i] = a[i]! + (b[i]! - a[i]!) * k;
  return out;
}

export interface Cell {
  x: number;
  y: number;
  /** Depth in screen units; smaller is nearer. */
  z: number;
  r: number;
  ang: number;
  /** How far the processes curve: turn per radius beyond the body. */
  bend: number;
  shape: Outline;
  hue: number;
  gain: number;
  id: number;
  seed: number;
  /**
   * Set for a small cell of a crowd: its coverage, under 0.5 for one far back.
   * It gets a plain light and a pale nucleus, so that it reads as one body.
   */
  cov?: number;
}

const q = rng(5);
/** Grain of the surface, looked up by place: cheap, and it turns with the cell. */
const GRAIN = Float32Array.from({ length: 64 * 64 }, (_, i) => {
  const x = ((i % 64) / 64) * TAU,
    y = (Math.floor(i / 64) / 64) * TAU;
  return (
    Math.sin(3 * x + Math.sin(2 * y) * 2) * Math.cos(4 * y) * 0.7 +
    (q() - 0.5) * 0.5
  );
});

export function draw(f: Frame, c: Cell, t: number): void {
  const { x: cx, y: cy, r, shape, cov } = c;
  if (r < 0.5) return;
  // the membrane ripples, each cell in its own time
  let far = 0;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU;
    edges[i] =
      shape[i]! *
      (1 +
        0.025 * Math.sin(3 * a + t * 1.57 + c.seed * 5) +
        0.012 * Math.sin(5 * a - t * 2.09 + c.seed * 9));
    far = Math.max(far, edges[i]!);
  }
  const R = far * r,
    x0 = Math.max(0, Math.floor((cx - R) * SX)),
    x1 = Math.min(f.w - 1, Math.ceil((cx + R) * SX)),
    y0 = Math.max(0, Math.floor(((cy - R) * SY) / 2)),
    y1 = Math.min(f.h - 1, Math.ceil(((cy + R) * SY) / 2)),
    ca = Math.cos(c.ang),
    sa = Math.sin(c.ang),
    thick = r * 0.9,
    band = r * 0.2,
    // nucleus: a little off the middle, longer in a long cell
    long = clamp((shape[N / 2]! + shape[0]!) / 2, 1, 1.7),
    nx0 = Math.cos(c.seed) * 0.12,
    ny0 = Math.sin(c.seed) * 0.12,
    g0 = Math.floor(c.seed * 97 + t * 1.5);
  for (let j = y0; j <= y1; j++) {
    const dy = ((j + 0.5) * 2) / SY - cy;
    for (let i = x0, at = j * f.w + x0; i <= x1; i++, at++) {
      if (f.z[at]! <= c.z - thick - band) continue;
      const dx = (i + 0.5) / SX - cx,
        u = (dx * ca + dy * sa) / r,
        v = (dy * ca - dx * sa) / r,
        r2 = u * u + v * v;
      // most of a long cell's box is empty
      if (r2 >= far * far) continue;
      const rho = Math.sqrt(r2),
        turned =
          Math.atan2(v, u) + (rho > 0.6 ? c.bend * (rho - 0.6) : 0) + Math.PI,
        a = (turned / TAU + 1) * N,
        k = a | 0,
        r0 = edges[k % N]!,
        r1 = edges[(k + 1) % N]!,
        edge = r0 + (r1 - r0) * (a - k),
        p = rho / edge;
      if (p >= 1) continue;
      const up = Math.sqrt(1 - p * p),
        // arms are thinner than the body they come from
        depth = c.z - up * thick * Math.min(1, 0.45 + 0.55 * edge),
        zat = f.z[at]!;
      if (depth >= zat) {
        if (f.id[at] !== c.id && depth - zat < band)
          f.lum[at] = f.lum[at]! * (0.3 + (0.7 * (depth - zat)) / band);
        continue;
      }
      const crease =
        f.id[at]! >= 0 && f.id[at] !== c.id && zat - depth < band
          ? 0.3 + (0.7 * (zat - depth)) / band
          : 1;
      // the outline's normal leans with the change of radius
      const slope = clamp((((r1 - r0) * N) / TAU / edge) * p, -1.6, 1.6),
        inv = rho > 1e-4 ? 1 / rho : 0,
        eu = u * inv,
        ev = v * inv,
        len = Math.sqrt(1 + slope * slope);
      const lu = ((eu + ev * slope) / len) * p,
        lv = ((ev - eu * slope) / len) * p;
      const gi =
          ((((u * 19 + g0 * 0.13) | 0) & 63) << 6) | (((v * 19) | 0) & 63),
        grain = cov === undefined ? GRAIN[gi]! * 0.09 : 0;
      let nx = lu * ca - lv * sa + grain,
        ny = lu * sa + lv * ca - grain * 0.7,
        nz = -up;
      const l = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
      nx *= l;
      ny *= l;
      nz *= l;
      const dif = Math.max(0, -0.535 * nx - 0.603 * ny - 0.545 * nz),
        rim = Math.max(0, 0.815 * nx + 0.357 * ny + 0.458 * nz),
        fz = 1 + nz,
        d5 = dif ** 5;
      let lum =
        0.17 +
        dif * 0.95 +
        rim * rim * 0.45 +
        fz * fz * fz * 0.18 +
        d5 * d5 * 0.5;
      if (cov !== undefined) lum = 0.13 + dif * 0.74 + rim * rim * 0.3;
      const du = (u - nx0) / (0.42 * long),
        dv = (v - ny0) / (0.42 / Math.sqrt(long)),
        nd = du * du + dv * dv;
      if (nd < 1) {
        if (cov === undefined)
          lum = nd > 0.55 ? lum * 0.18 : 0.5 + lum * 0.6 - du * 0.1;
        else if (cov >= 0.5) lum = nd > 0.6 ? lum * 0.45 : 0.6 + lum * 0.6;
      }
      // the membrane turns dark, so that every cell is a body of its own
      if (p > 0.82) lum *= 1 - (p - 0.82) * (cov === undefined ? 3.2 : 4.2);
      put(
        f,
        at,
        Math.min(1, lum * crease * c.gain),
        depth,
        c.hue,
        cov ?? 1,
        c.id,
      );
    }
  }
}
