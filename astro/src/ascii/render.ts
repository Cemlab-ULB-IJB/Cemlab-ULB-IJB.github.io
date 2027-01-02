/**
 * Software renderer: lit ellipsoids and fibres into 2x3 samples per character,
 * then the glyph whose shape fits those six samples.
 * Screen units: a column is 1 wide, a row 2 tall. y points down, z away.
 */
import { match } from "./glyphs.ts";

export const SX = 2;
export const SY = 3;

export const Hue = {
  dim: 0,
  deep: 1,
  teal: 2,
  slate: 3,
  coral: 4,
  pale: 5,
  red: 6,
  amber: 7,
} as const;
export const LEVELS = 8;

export interface Frame {
  cols: number;
  rows: number;
  /** Size in samples. */
  w: number;
  h: number;
  lum: Float32Array;
  cov: Float32Array;
  z: Float32Array;
  /** Body number; -1 for scenery drawn in light itself (lines), -2 for fibres. */
  id: Int16Array;
  hue: Uint8Array;
  /** One per cell: a character written over the drawing, for lettering; 0 for none. */
  stamp: Uint8Array;
  /** One per sample: 1 where nothing will be seen, so that nothing need be drawn. */
  skip?: Uint8Array;
}

export function createFrame(cols: number, rows: number): Frame {
  const w = cols * SX,
    h = rows * SY,
    n = w * h;
  const f: Frame = {
    cols,
    rows,
    w,
    h,
    lum: new Float32Array(n),
    cov: new Float32Array(n),
    z: new Float32Array(n),
    id: new Int16Array(n),
    hue: new Uint8Array(n),
    stamp: new Uint8Array(cols * rows),
  };
  clear(f);
  return f;
}

export function clear(f: Frame): void {
  f.lum.fill(0);
  f.cov.fill(0);
  f.z.fill(1e9);
  f.id.fill(-1);
  f.hue.fill(0);
  f.stamp.fill(0);
  const { skip } = f;
  // nearer than anything: every drawing routine leaves such a sample alone
  if (skip)
    for (let at = 0; at < skip.length; at++) if (skip[at]) f.z[at] = -1e9;
}

export type Vec = [number, number, number];
/** f is the focal length in columns; ox, oy move the picture's centre. */
export interface Camera {
  x: number;
  y: number;
  z: number;
  yaw?: number;
  pitch?: number;
  f: number;
  ox?: number;
  oy?: number;
}
export type Projector = (p: readonly number[]) => Vec;
/** Beyond `near` the light falls off over `range`. */
export type Fog = readonly [near: number, range: number] | null;

export function view(cam: Camera): Projector {
  const cy = Math.cos(cam.yaw ?? 0),
    sy = Math.sin(cam.yaw ?? 0),
    cp = Math.cos(cam.pitch ?? 0),
    sp = Math.sin(cam.pitch ?? 0);
  return (p) => {
    const x = p[0]! - cam.x,
      y = p[1]! - cam.y,
      z = p[2]! - cam.z;
    const X = x * cy - z * sy,
      Z = x * sy + z * cy;
    return [X, y * cp - Z * sp, y * sp + Z * cp];
  };
}

export interface Body {
  p: readonly number[];
  r: number;
  hue: number;
  /** Stretch along its own axis, and squash across it. */
  long?: number;
  flat?: number;
  /** Direction of the long axis in the screen plane. */
  ang?: number;
  seed?: number;
  /** Turn of the surface bumps. */
  spin?: number;
  kind?: "rbc" | string;
  /** Wobble of the outline. */
  wob?: number;
  /** Depth and frequency of the surface bumps. */
  bump?: number;
  freq?: number;
  gain?: number;
  fade?: number;
  /** Number of the body: neighbours get a dark crease between them. */
  i?: number;
  nuc?: boolean | number;
  spindle?: boolean;
}

// light from the upper left front, rim light from behind on the right
const LL = Math.hypot(-0.55, -0.62, -0.56),
  LX = -0.55 / LL,
  LY = -0.62 / LL,
  LZ = -0.56 / LL;
const RL = Math.hypot(0.8, 0.35, 0.45),
  RX = 0.8 / RL,
  RY = 0.35 / RL,
  RZ = 0.45 / RL;
const SIN = Float32Array.from({ length: 4096 }, (_, i) =>
  Math.sin((i / 4096) * 2 * Math.PI),
);
const K = 4096 / (2 * Math.PI);

export function body(
  f: Frame,
  cam: Camera,
  v: Projector,
  b: Body,
  t: number,
  fog?: Fog,
): void {
  const c = v(b.p),
    cz = c[2],
    br = b.r;
  if (cz < br * 0.3 + 0.2) return;
  const k = cam.f / cz,
    R = br * k;
  if (R < 0.25) return;
  const fade =
    (b.fade ?? 1) * (fog ? Math.exp(-Math.max(0, cz - fog[0]) / fog[1]) : 1);
  if (fade < 0.02) return;
  const long = b.long ?? 1,
    flat = b.flat ?? 1,
    thick = br * Math.min(flat, 1);
  const ox = f.cols / 2 + (cam.ox ?? 0) + c[0] * k,
    oy = f.rows + (cam.oy ?? 0) + c[1] * k;
  const ca = Math.cos(b.ang ?? 0),
    sa = Math.sin(b.ang ?? 0),
    a = R * long,
    e = (R * flat) / Math.sqrt(long);
  const wob = b.wob ?? 0,
    spindle = !!b.spindle,
    rbc = b.kind === "rbc",
    nuc = !!b.nuc;
  const q = b.freq ?? 5,
    amp = (b.bump ?? 0.35) * 0.5,
    seed = b.seed ?? 0;
  const cs = Math.cos(b.spin ?? 0),
    ss = Math.sin(b.spin ?? 0);
  const w3 = seed + t * 0.5,
    w5 = -seed * 2 - t * 0.37;
  const s3 = Math.sin(w3),
    c3 = Math.cos(w3),
    s5 = Math.sin(w5),
    c5 = Math.cos(w5);

  // the ellipse, widest wobble included, as a quadratic in dx for each row
  const M = 1 + Math.abs(wob) * 1.7,
    ia = 1 / (a * a),
    ie = 1 / (e * e);
  const A = ca * ca * ia + sa * sa * ie,
    Bq = 2 * ca * sa * (ia - ie),
    Cq = sa * sa * ia + ca * ca * ie;
  const ry = M * Math.sqrt(a * a * sa * sa + e * e * ca * ca);
  const y0 = Math.max(0, Math.ceil(((oy - ry) * SY) / 2 - 0.5)),
    y1 = Math.min(f.h - 1, Math.floor(((oy + ry) * SY) / 2 - 0.5));

  const { lum: L, z: Z, id, cov, hue: H, w: W } = f;
  const bid = b.i ?? 0,
    hue = b.hue,
    gain = (b.gain ?? 1) * fade,
    band = br * 0.16;
  // nothing of this body can change a sample nearer than this
  const behind = cz - thick - band;

  for (let j = y0; j <= y1; j++) {
    const dy = ((j + 0.5) * 2) / SY - oy;
    const B = Bq * dy,
      disc = B * B - 4 * A * (Cq * dy * dy - M * M);
    if (disc <= 0) continue;
    const sq = Math.sqrt(disc);
    const x0 = Math.max(0, Math.ceil((ox + (-B - sq) / (2 * A)) * SX - 0.5));
    const x1 = Math.min(
      W - 1,
      Math.floor((ox + (-B + sq) / (2 * A)) * SX - 0.5),
    );
    for (let i = x0, at = j * W + x0; i <= x1; i++, at++) {
      const zat = Z[at]!;
      if (zat <= behind) continue;
      const dx = (i + 0.5) / SX - ox;
      const u = (dx * ca + dy * sa) / a;
      let s = (dy * ca - dx * sa) / e;
      if (spindle) {
        const au = u < 0 ? -u : u;
        s /= Math.min(1, Math.max(0.12, 1 - au * Math.sqrt(au)) * 1.25);
      }
      let d2 = u * u + s * s;
      if (wob !== 0 && d2 > 1e-6) {
        const inv = 1 / Math.sqrt(d2),
          co = u * inv,
          si = s * inv,
          co2 = co * co,
          si2 = si * si;
        const sin3 = si * (3 - 4 * si2),
          cos3 = co * (4 * co2 - 3);
        const sin5 = si * (5 - 20 * si2 + 16 * si2 * si2),
          cos5 = co * (16 * co2 * co2 - 20 * co2 + 5);
        const m =
          1 +
          wob * (sin3 * c3 + cos3 * s3) +
          wob * 0.7 * (sin5 * c5 + cos5 * s5);
        d2 /= m * m;
      }
      if (d2 >= 1) continue;
      let nz = -Math.sqrt(1 - d2);
      const depth = cz + nz * thick;
      const edge = depth > zat ? depth - zat : zat - depth;
      if (depth >= zat) {
        if (edge < band) L[at] = L[at]! * (0.35 + (0.65 * edge) / band);
        continue;
      }
      const crease =
        id[at]! >= 0 && edge < band ? 0.35 + (0.65 * edge) / band : 1;
      // surface normal on screen axes
      let nx = u * ca - s * sa,
        ny = u * sa + s * ca;
      let lum: number;
      if (rbc) {
        const rr = Math.sqrt(d2),
          r1 = rr / 0.62;
        const dim = rr < 0.62 ? -2.2 * r1 * (1 - r1 * r1) : 0.5;
        nx *= dim;
        ny *= dim;
        const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        const dif = (nx * LX + ny * LY + nz * LZ) / l;
        lum = 0.1 + 0.95 * (dif > 0 ? dif : 0) + 0.1 * (1 - Math.abs(nz / l));
      } else {
        const fz = 1 + nz;
        // bumps, in the cell's own turning frame
        const px = ((nx * cs - nz * ss) * q + seed) * K,
          py = (ny * q + seed * 1.7) * K,
          pz = ((nx * ss + nz * cs) * q - seed) * K;
        const spx = SIN[px & 4095]!,
          cpx = SIN[(px + 1024) & 4095]!,
          spy = SIN[py & 4095]!,
          cpy = SIN[(py + 1024) & 4095]!,
          spz = SIN[pz & 4095]!,
          cpz = SIN[(pz + 1024) & 4095]!;
        nx += (cpx * cpy - spz * spx) * amp;
        ny += (cpy * cpz - spx * spy) * amp;
        nz += (cpz * cpx - spy * spz) * amp;
        const l = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
        let dif = (nx * LX + ny * LY + nz * LZ) * l,
          rim = (nx * RX + ny * RY + nz * RZ) * l;
        if (dif < 0) dif = 0;
        if (rim < 0) rim = 0;
        const d5 = dif * dif * dif * dif * dif;
        lum =
          0.05 +
          dif * 0.78 +
          rim * rim * 0.4 +
          fz * fz * fz * 0.16 +
          d5 * d5 * 0.5;
        if (nuc) {
          const du = (u - 0.12) / 0.5,
            dw = (s + 0.06) / 0.5,
            nd = du * du + dw * dw;
          if (nd < 1)
            lum =
              lum * 0.5 +
              (nd > 0.72 ? 0 : 0.18 + 0.25 * Math.max(0, -0.5 * du - 0.5 * dw));
        }
      }
      L[at] = lum * crease * gain;
      Z[at] = depth;
      id[at] = bid;
      cov[at] = fade;
      H[at] = hue;
    }
  }
}

/** A fibre: a line through world points, `th` thick (world units). */
export function fibre(
  f: Frame,
  cam: Camera,
  v: Projector,
  pts: readonly (readonly number[])[],
  th: number,
  hue: number,
  gain: number,
  fog?: Fog,
): void {
  const { lum, z: Z, id, cov, hue: H, w: W, h } = f;
  const cx = f.cols / 2 + (cam.ox ?? 0),
    cy = f.rows + (cam.oy ?? 0);
  let px = 0,
    py = 0,
    pz = 0,
    has = false;
  for (let n = 0; n < pts.length; n++) {
    const c = v(pts[n]!);
    if (c[2] <= 0.3) {
      has = false;
      continue;
    }
    const x = cx + (c[0] * cam.f) / c[2],
      y = cy + (c[1] * cam.f) / c[2],
      z = c[2];
    if (
      has &&
      !(
        (x < 0 && px < 0) ||
        (x > f.cols && px > f.cols) ||
        (y < -2 && py < -2) ||
        (y > f.rows * 2 + 2 && py > f.rows * 2 + 2)
      )
    ) {
      const len = Math.hypot(x - px, y - py);
      if (len < 800) {
        const steps = Math.ceil(len * 2.2) + 1;
        const fd = fog
          ? Math.exp(-Math.max(0, (z + pz) / 2 - fog[0]) / fog[1])
          : 1;
        for (let i = 0; i < steps; i++) {
          const k = i / steps,
            xx = px + (x - px) * k,
            yy = py + (y - py) * k,
            zz = pz + (z - pz) * k;
          const jx = Math.floor(xx * SX);
          if (jx < 0 || jx >= W) continue;
          const r = (Math.max(0.3, (th * cam.f) / zz) * SY) / 2,
            r1 = Math.ceil(r),
            mid = Math.floor((yy * SY) / 2);
          for (let o = -r1; o <= r1; o++) {
            const row = mid + o,
              off = (o < 0 ? -o : o) / (r + 0.35);
            if (row < 0 || row >= h || off > 1) continue;
            const at = row * W + jx;
            if (zz >= Z[at]!) continue;
            Z[at] = zz;
            lum[at] = gain * fd * (1 - 0.55 * off) * (o <= 0 ? 1 : 0.6);
            H[at] = hue;
            cov[at] = fd;
            id[at] = -2;
          }
        }
      }
    }
    px = x;
    py = y;
    pz = z;
    has = true;
  }
}

const unit = (fn: (x: number) => number) =>
  Float32Array.from({ length: 1025 }, (_, i) => fn(i / 1024));
const P08 = unit((x) => x ** 0.8);
const P17 = unit((x) => x ** 1.7);
const LEVEL = Uint8Array.from(
  unit((x) => Math.min(LEVELS - 1, Math.floor(x ** 0.7 * LEVELS * 1.15))),
);
let ink = new Float32Array(0);
const s = new Float32Array(6);

/**
 * Turns the samples into one character code and one colour (hue * 8 + level)
 * per cell. On a light ground ink is shadow: lit parts are left bare.
 */
export function resolve(
  f: Frame,
  light: boolean,
  chars: Uint8Array,
  colors: Uint8Array,
): void {
  const { lum, cov, id, hue, w, h, cols, rows } = f;
  // one sample of margin all round, so neighbours need no bounds checks
  const p = w + 2,
    need = p * (h + 2);
  if (ink.length < need) ink = new Float32Array(need);
  ink.fill(0, 0, need);
  for (let y = 0, at = 0; y < h; y++) {
    for (let x = 0, to = (y + 1) * p + 1; x < w; x++, at++, to++) {
      let l = lum[at]!;
      if (l > 1) l = 1;
      if (light) {
        const c = cov[at]!;
        if (c <= 0) continue;
        // fibres stay thin and pale; bodies are modelled by their shadows
        if (id[at] === -2) l *= 0.5;
        else if (id[at]! >= 0) {
          // a floor keeps the lit side's outline on paper; the coral cell's
          // is higher, so that the cell the story follows is a body there too
          l =
            ((hue[at] === Hue.coral ? 0.42 : 0.1) +
              0.98 * (1 - P08[(l * 1024) | 0]!)) *
            c;
          l = l > 1 ? 1 : l;
        }
      }
      ink[to] = l;
    }
  }
  for (let r = 0, cell = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++, cell++) {
      const a = (r * SY + 1) * p + c * SX + 1,
        b = a + p,
        d = b + p;
      const l0 = ink[a]!,
        l1 = ink[a + 1]!,
        l2 = ink[b]!,
        l3 = ink[b + 1]!,
        l4 = ink[d]!,
        l5 = ink[d + 1]!;
      const sum = l0 + l1 + l2 + l3 + l4 + l5;
      chars[cell] = 32;
      colors[cell] = 0;
      if (f.stamp[cell]) {
        chars[cell] = f.stamp[cell]!;
        colors[cell] = Hue.pale * LEVELS + LEVELS - 1;
        continue;
      }
      if (sum < 0.035) continue;
      // contrast against the brightest neighbour outside the cell sharpens edges
      s[0] = edgeOf(l0, ink[a - 1]!, ink[a - p]!);
      s[1] = edgeOf(l1, ink[a + 2]!, ink[a + 1 - p]!);
      s[2] = edgeOf(l2, ink[b - 1]!, 0);
      s[3] = edgeOf(l3, ink[b + 2]!, 0);
      s[4] = edgeOf(l4, ink[d - 1]!, ink[d + p]!);
      s[5] = edgeOf(l5, ink[d + 2]!, ink[d + 1 + p]!);
      let m = 0;
      for (let i = 0; i < 6; i++) if (s[i]! > m) m = s[i]!;
      if (m < 0.035) continue;
      const im = 1024 / m;
      for (let i = 0; i < 6; i++) s[i] = P17[(s[i]! * im) | 0]! * m;
      const g = match(s);
      if (g === 32) continue;
      let best = l0,
        at = r * SY * w + c * SX,
        from = at;
      if (l1 > best) ((best = l1), (from = at + 1));
      at += w;
      if (l2 > best) ((best = l2), (from = at));
      if (l3 > best) ((best = l3), (from = at + 1));
      at += w;
      if (l4 > best) ((best = l4), (from = at));
      if (l5 > best) ((best = l5), (from = at + 1));
      chars[cell] = g;
      colors[cell] = hue[from]! * LEVELS + LEVEL[((sum / 6) * 1024) | 0]!;
    }
  }
}

function edgeOf(l: number, n1: number, n2: number): number {
  const e = n1 > n2 ? (n1 > l ? n1 : l) : n2 > l ? n2 : l;
  return e > 0 ? (l * l) / e : 0;
}
