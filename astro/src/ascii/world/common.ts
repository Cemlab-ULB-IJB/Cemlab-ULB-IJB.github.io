/** What the scenes share: composing in screen units, the pointer, height fields, packed cells. */
import {
  Hue,
  SX,
  SY,
  view,
  type Camera,
  type Frame,
  type Projector,
  createFrame,
} from "../render.ts";

export interface View {
  progress: number;
  pointer: { x: number; y: number } | null;
  /** A band at the head of a page rather than the whole window. */
  band?: boolean;
  /** Share of the building that is up, while it is being raised. */
  rise?: number;
  /** Not for show: the scene may build a part of what it needs, and answer false until all is there. */
  ahead?: boolean;
}
export type Scene = ((
  frame: Frame,
  time: number,
  view: View,
) => void | false) & {
  /** Moves fast enough to want 60 frames a second at rest. */
  fast?: boolean;
  /** Moves so little at rest that 15 frames a second show all of it. */
  calm?: boolean;
};

export const clamp = (x: number, a = 0, b = 1): number =>
  x < a ? a : x > b ? b : x;
export const sm = (a: number, b: number, x: number): number => {
  x = clamp((x - a) / (b - a));
  return x * x * (3 - 2 * x);
};
export const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
export function rng(s: number): () => number {
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const LX = -0.55,
  LY = -0.62,
  LZ = -0.56;

/** One frame's composition. A column is 1 unit wide, a row 2 units tall. */
export interface Stage {
  W: number;
  H: number;
  narrow: boolean;
  k: number;
  px: number;
  py: number;
  mx: number;
  my: number;
  on: number;
  band: boolean;
}

/** The pointer is eased per call, so it still answers while the clock stands still. */
export function stage(): (f: Frame, v: View, time?: number) => Stage {
  let px = 0,
    py = 0,
    on = 0,
    last = 0;
  return (f, v, time = last + 1 / 30) => {
    const W = f.cols,
      H = f.rows * 2,
      p = v.pointer,
      // tuned at 30 frames a second; the same pace at any other
      n = clamp((time - last) * 30, 0, 3),
      near = 1 - 0.65 ** n;
    last = time;
    if (p) {
      px += (p.x - px) * near;
      py += (p.y - py) * near;
    }
    on += ((p ? 1 : 0) - on) * (1 - 0.8 ** n);
    return {
      W,
      H,
      narrow: W < H,
      k: clamp(v.progress),
      px: px * on,
      py: py * on,
      mx: ((px + 1) / 2) * W,
      my: ((py + 1) / 2) * H,
      on,
      band: !!v.band,
    };
  };
}

const NONE: readonly [number, number] = [0, 0];

/** Offset that pushes a screen point away from the pointer. */
export function part(
  s: Stage,
  x: number,
  y: number,
  reach: number,
  amount: number,
): readonly [number, number] {
  if (s.on < 0.01) return NONE;
  const dx = x - s.mx,
    dy = y - s.my;
  if (Math.abs(dx) > 2.2 * reach || Math.abs(dy) > 2.2 * reach) return NONE;
  const d = Math.sqrt(dx * dx + dy * dy) || 1e-3;
  const m =
    amount *
    s.on *
    Math.exp(-((d / reach) ** 2)) *
    Math.min(1, d / (reach * 0.35));
  return [(dx / d) * m, (dy / d) * m];
}

/** A camera whose z = 0 plane is in screen units: world (x, y, 0) lands at (ox + x, oy + y). */
export function flat(s: Stage, D: number, ox = 0, oy = 0): [Camera, Projector] {
  const cam = {
    x: 0,
    y: 0,
    z: -D,
    f: D,
    ox: ox - s.W / 2 - s.px * 6,
    oy: oy - s.H / 2 - s.py * 6,
  };
  return [cam, view(cam)];
}

export function put(
  f: Frame,
  at: number,
  lum: number,
  z: number,
  hue: number,
  cov: number,
  id = -1,
): void {
  f.lum[at] = lum;
  f.z[at] = z;
  f.hue[at] = hue;
  f.cov[at] = cov;
  f.id[at] = id;
}

/** What a height field says at one point: height in columns, albedo, hue, coverage (0 = nothing there). */
export interface Surface {
  h: number;
  a: number;
  hue: number;
  cov: number;
}

let HB = new Float32Array(0),
  AB = HB,
  CB = HB,
  UB = new Uint8Array(0);
const M: Surface = { h: 0, a: 0, hue: 0, cov: 0 };
/** Depth of the ground of a height field: behind every body. */
const GROUND = 1e6;

/** A surface seen from above, lit from the upper left. Only samples still empty or farther are drawn. */
export function relief(
  f: Frame,
  fn: (x: number, y: number, m: Surface) => void,
): void {
  const { w, h } = f,
    n = w * h;
  if (HB.length !== n) {
    HB = new Float32Array(n);
    AB = new Float32Array(n);
    CB = new Float32Array(n);
    UB = new Uint8Array(n);
  }
  // one value per column, the sample between two taken as their mean: half the work, no visible loss
  for (let j = 0; j < h; j++) {
    const row = j * w;
    for (let i = 0; i < w; i += 2) {
      const at = row + i;
      M.h = M.a = M.hue = M.cov = 0;
      if (f.z[at]! > GROUND - 100) fn((i + 1) / SX, ((j + 0.5) * 2) / SY, M);
      HB[at] = M.h;
      AB[at] = M.a;
      UB[at] = M.hue;
      CB[at] = M.cov;
    }
    for (let i = 1; i < w; i += 2) {
      const at = row + i,
        next = i < w - 1 ? at + 1 : at - 1;
      HB[at] = (HB[at - 1]! + HB[next]!) / 2;
      AB[at] = (AB[at - 1]! + AB[next]!) / 2;
      UB[at] = UB[at - 1]!;
      CB[at] = (CB[at - 1]! + CB[next]!) / 2;
    }
  }
  for (let j = 0, at = 0; j < h; j++)
    for (let i = 0; i < w; i++, at++) {
      if (CB[at]! <= 0.02 || f.z[at]! <= GROUND - HB[at]!) continue;
      const gx =
        (HB[i < w - 1 ? at + 1 : at]! - HB[i > 0 ? at - 1 : at]!) / (2 / SX);
      const gy =
        (HB[j < h - 1 ? at + w : at]! - HB[j > 0 ? at - w : at]!) / (4 / SY);
      const dif = Math.max(
        0,
        (-gx * LX - gy * LY - LZ) / Math.sqrt(gx * gx + gy * gy + 1),
      );
      put(
        f,
        at,
        Math.min(1, AB[at]! * (0.08 + 0.95 * dif * dif + 0.25 * dif)),
        GROUND - HB[at]!,
        UB[at]!,
        CB[at]!,
      );
    }
}

/** Cells pushed to touch inside a ball. */
export function pack(
  n: number,
  R: number,
  r: number,
  seed: number,
): { p: number[]; r: number; seed: number }[] {
  const q = rng(seed),
    P: { p: number[]; r: number; seed: number }[] = [];
  for (let i = 0; i < n; i++) {
    const u = q() * 2 - 1,
      a = q() * 6.283,
      d = R * Math.cbrt(q()),
      s = Math.sqrt(1 - u * u);
    P.push({
      p: [s * Math.cos(a) * d, u * d * 0.92, s * Math.sin(a) * d],
      r: r * (0.72 + q() * q() * 0.85),
      seed: q() * 9,
    });
  }
  for (let k = 0; k < 50; k++) {
    for (let i = 0; i < n; i++)
      for (let j = 0; j < i; j++) {
        const a = P[i]!,
          b = P[j]!,
          dx = a.p[0]! - b.p[0]!,
          dy = a.p[1]! - b.p[1]!,
          dz = a.p[2]! - b.p[2]!;
        const d = Math.hypot(dx, dy, dz) || 1e-3,
          w = (a.r + b.r) * 0.86;
        if (d >= w) continue;
        const e = ((w - d) / d) * 0.5;
        a.p[0]! += dx * e;
        a.p[1]! += dy * e;
        a.p[2]! += dz * e;
        b.p[0]! -= dx * e;
        b.p[1]! -= dy * e;
        b.p[2]! -= dz * e;
      }
    for (const a of P) for (let i = 0; i < 3; i++) a.p[i]! *= 0.987;
  }
  return P;
}

/** A jittered hexagonal sheet of cells: the nearest site, and the distance to the cell's border. */
export const hash = (i: number, j: number): number => {
  const x = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export interface Site {
  d: number;
  i: number;
  j: number;
  x: number;
  y: number;
}

// sites are placed once per frame: a sample only compares distances
const N = 64,
  HALF = 32;
const X = new Float64Array(N * N),
  Y = new Float64Array(N * N),
  seen = new Int32Array(N * N);
const V: Site = { d: 0, i: 0, j: 0, x: 0, y: 0 };
let frame = 0;

export function sheet(s: number, t: number): (x: number, y: number) => Site {
  frame++;
  const rh = s * 0.866;
  return (x, y) => {
    const j0 = Math.round(y / rh);
    let b1 = 1e9,
      b2 = 1e9,
      x1 = 0,
      y1 = 0,
      x2 = 0,
      y2 = 0;
    for (let j = j0 - 1; j <= j0 + 1; j++) {
      const off = (j & 1) * 0.5,
        i0 = Math.round(x / s - off);
      for (let i = i0 - 1; i <= i0 + 1; i++) {
        const n = (((j + HALF) & (N - 1)) << 6) | ((i + HALF) & (N - 1));
        if (seen[n] !== frame) {
          const a = hash(i, j);
          X[n] =
            (i + off + (a - 0.5) * 0.34 + 0.045 * Math.sin(t * 0.8 + a * 40)) *
            s;
          Y[n] = (j + (hash(j, i) - 0.5) * 0.3) * rh;
          seen[n] = frame;
        }
        const px = X[n]!,
          py = Y[n]!,
          d = (x - px) * (x - px) + (y - py) * (y - py);
        if (d < b1) {
          b2 = b1;
          x2 = x1;
          y2 = y1;
          b1 = d;
          x1 = px;
          y1 = py;
          V.i = i;
          V.j = j;
        } else if (d < b2) {
          b2 = d;
          x2 = px;
          y2 = py;
        }
      }
    }
    V.x = x1;
    V.y = y1;
    V.d =
      (b2 - b1) /
      (2 * (Math.sqrt((x2 - x1) * (x2 - x1) + (y2 - y1) * (y2 - y1)) || 1));
    return V;
  };
}

/** On a phone, quiet tissue under a scene, from `from` of the height down, so that it reaches the bottom. */
export function ground(f: Frame, s: Stage, from: number): void {
  if (!s.narrow) return;
  // it lies still, so it is worked out once and then only copied under the scene
  const px = Math.round(s.px * 8) / 8,
    key = `${f.w} ${f.h} ${s.W} ${s.H} ${px} ${from}`;
  if (key !== laid) {
    laid = key;
    under = createFrame(f.cols, f.rows);
    lay(under, s, px, from);
  }
  const g = under!;
  for (let at = 0; at < g.z.length; at++)
    if (g.cov[at]! > 0.02 && f.z[at]! > g.z[at]!)
      put(f, at, g.lum[at]!, g.z[at]!, g.hue[at]!, g.cov[at]!);
}

let under: Frame | undefined,
  laid = "";

function lay(f: Frame, s: Stage, px: number, from: number): void {
  const S = s.W * 0.22,
    cells = sheet(S, 0);
  let v: ReturnType<typeof cells> | undefined;
  relief(f, (x, y, m) => {
    const shown = sm(from, from + 0.18, y / s.H + 0.03 * Math.sin(x / 7));
    if (!shown) return;
    // the nearest cell changes slowly: looked up at every second character
    if (!v || (x | 0) % 2 === 0) v = cells(x + px * 4, y);
    const c = hash(v.i + 5, v.j + 1),
      ex = x + px * 4 - v.x,
      ey = y - v.y,
      nr = Math.sqrt(ex * ex + ey * ey) / (S * 0.2),
      edge = v.d < S * 0.05;
    m.h = edge ? 0 : S * 0.18 * Math.sqrt(clamp(v.d / (S * 0.34)));
    if (nr < 1) m.h += S * 0.08 * Math.sqrt(1 - nr * nr);
    m.a = (edge || nr < 1 ? 0.55 : 0.18 + 0.1 * c) * shown;
    m.hue = nr < 1 || c > 0.6 ? Hue.deep : Hue.dim;
    m.cov = shown;
  });
}

/** Where the travelling cell waits whenever one stop gives way to the next, in screen units. */
export const anchor = (
  W: number,
  H: number,
  band = false,
): { x: number; y: number; r: number } =>
  W < H
    ? { x: 0.52 * W, y: 0.27 * H, r: Math.min(0.105 * W, 0.059 * H) }
    : band && W > 2.1 * H // a wide band: its title lies lower left
      ? { x: 0.7 * W, y: 0.42 * H, r: 0.088 * H }
      : { x: 0.63 * W, y: 0.57 * H, r: 0.07 * H };
