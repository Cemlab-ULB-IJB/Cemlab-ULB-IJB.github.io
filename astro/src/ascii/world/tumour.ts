/** The primary tumour: cells pressed together into one lumpy body, and the coral cell that works loose from it. */
import {
  body,
  clear,
  fibre,
  Hue as H,
  SX,
  SY,
  view,
  type Frame,
} from "../render.ts";
import {
  anchor,
  clamp,
  ground,
  mix,
  part,
  put,
  rng,
  sm,
  stage,
  type Scene,
} from "./common.ts";

// the camera's distance, and the mass's radius in the world
const D = 15,
  R = 4.2;
// everything about the mass is in units of its radius: a cell's usual half width
const CELL = 0.057;
// and the least it may be in characters, or the cells turn into loose letters
const LEAST = 4.4,
  LEAST_PHONE = 4.8;
// wider than tall, so that it is large without being cut off below
const TALL = 0.88;
// how flat the cells are on top, and how lopsided the long ones
const ROUND = 1.1,
  LONG = 0.85;

interface Cell {
  u: number;
  v: number;
  r: number;
  long: number;
  ang: number;
  hue: number;
  ph: number;
  /** How far the cell spreads, in units of `r`: more where it is pressed against others. */
  d: number;
}

// room between cells: a little everywhere, more in the folds where two lumps meet
const GAP = 1.18,
  FOLD = 0.5,
  PRESSED = 0.86,
  DISC = 1.17;

/** 1 on the top of a lump, 0 in the fold between two. */
function ridge(u: number, v: number): number {
  let h1 = 0,
    h2 = 0;
  for (const [x, y, r, z] of LUMPS) {
    const q = r * r - (u - x) ** 2 - (v - y) ** 2;
    if (q <= 0) continue;
    const top = z + Math.sqrt(q);
    if (top > h1) {
      h2 = h1;
      h1 = top;
    } else if (top > h2) h2 = top;
  }
  return sm(0, 0.16, h1 - h2);
}

/** How far the mass reaches in each direction: a few lobes, none alike. */
const reach = (a: number) =>
  1 +
  0.1 * Math.sin(3 * a + 1.2) +
  0.07 * Math.sin(5 * a + 4) +
  0.035 * Math.sin(9 * a + 2);

/** Cells of many sizes dropped where there is room, the largest first. */
function grow(size: number): Cell[] {
  const q = rng(5),
    cells: Cell[] = [];
  const sizes = Array.from(
    { length: 520 },
    () => size * (0.62 + 0.9 * q() ** 1.7),
  ).sort((a, b) => b - a);
  for (const r of sizes)
    for (let tries = 0; tries < 300; tries++) {
      const u = q() * 2.4 - 1.2,
        v = q() * 2.4 - 1.2;
      // squared distances: Math.hypot would be most of the time this takes
      const far = (c: Cell) => (u - c.u) ** 2 + (v - c.v) ** 2;
      const room = reach(Math.atan2(v, u)) - Math.sqrt(u * u + v * v);
      if (room < r * 0.8) continue;
      // the rim and the cells round the coral one keep touching
      const pressed = room < 0.2 || (u + 0.7) ** 2 + (v - 0.34) ** 2 < 0.09;
      const gap = pressed ? PRESSED : GAP + FOLD * (1 - ridge(u, v));
      if (cells.some((c) => far(c) < ((r + c.r) * gap) ** 2)) continue;
      // the colour its neighbours have least of
      const near = cells.filter((c) => far(c) < ((r + c.r) * 1.5) ** 2);
      const hue = (
        [
          [H.teal, 0.9],
          [H.deep, 0.5],
          [H.slate, 0.3],
        ] as const
      )
        .map(
          ([h, w]) =>
            [h, w + q() - near.filter((c) => c.hue === h).length] as const,
        )
        .sort((a, b) => b[1] - a[1])[0]![0];
      cells.push({
        u,
        v,
        r,
        long: 1 + LONG * q() ** 3,
        ang: q() * Math.PI,
        hue,
        ph: q() * 6.283,
        d: pressed ? 1.42 : DISC,
      });
      break;
    }
  // a few are dividing: two daughters, still waist to waist
  for (const i of [7, 19, 33].filter((i) => i < cells.length)) {
    const c = cells[i]!,
      du = Math.cos(c.ang) * c.r * 0.55,
      dv = Math.sin(c.ang) * c.r * 0.55;
    const half = { ...c, r: c.r * 0.72, long: 1.25, ang: c.ang + Math.PI / 2 };
    cells[i] = { ...half, u: c.u - du, v: c.v - dv };
    cells.push({ ...half, u: c.u + du, v: c.v + dv, ph: c.ph + 0.5 });
  }
  // and some come loose at the rim, by the coral cell
  for (const [a, out, r] of [
    [2.28, 0.09, 0.85],
    [2.04, 0.1, 0.65],
    [3.06, 0.09, 0.75],
  ] as const) {
    const d = reach(a) + out;
    cells.push({
      u: Math.cos(a) * d,
      v: Math.sin(a) * d,
      r: size * r * 0.8,
      long: 1.3,
      ang: a + 1.2,
      hue: H.teal,
      ph: a * 3,
      d: 1.42,
    });
  }
  return cells;
}

// for each sample, the two cells it lies deepest in
let ALL = new Float32Array(0),
  BED = ALL;
let D1 = new Float32Array(0),
  D2 = D1,
  I1 = new Int16Array(0),
  I2 = I1;

/** The lumps the mass is made of, in units of its radius: where, how large, how near. */
const LUMPS = [
  [-0.62, -0.42, 0.5, 0.1],
  [0.02, -0.72, 0.52, 0.02],
  [-0.2, -0.08, 0.5, 0.34],
  [-0.66, 0.24, 0.42, 0.14],
  [0.42, -0.2, 0.56, 0.2],
  [-0.26, 0.56, 0.48, 0.16],
  [0.28, 0.42, 0.5, 0.3],
  [0.8, 0.3, 0.5, 0],
  [0.72, -0.66, 0.46, 0],
  [0.12, 0.92, 0.42, 0],
] as const;

/** How dark the side away from the light is. */
const DARK = 0.38;

/** The light: upper left front. */
const LX = -0.55,
  LY = -0.66,
  LZ = -0.51;

function massLight(
  lumps: readonly { u: number; v: number; r: number; z: number }[],
  u: number,
  v: number,
  mx: number,
  my: number,
  mz: number,
): number {
  let h1 = -1,
    h2 = -1,
    bx = mx,
    by = my,
    bz = mz;
  for (const l of lumps) {
    const a = (u - l.u) / l.r,
      b = (v - l.v) / l.r,
      q = 1 - a * a - b * b;
    if (q <= 0) continue;
    const z = Math.sqrt(q),
      top = l.z + z * l.r;
    if (top > h1) {
      h2 = h1;
      h1 = top;
      bx = a;
      by = b;
      bz = -z;
    } else if (top > h2) h2 = top;
  }
  const fold = h1 < 0 ? 0.6 : mix(0.5, 1, sm(0, 0.16, h1 - Math.max(h2, 0)));
  const face =
    0.45 * (mx * LX + my * LY + mz * LZ) + 0.55 * (bx * LX + by * LY + bz * LZ);
  return mix(DARK, 1.2, sm(-0.15, 0.8, face)) * fold;
}

/**
 * Draws the mass centred on (cx, cy) with radius `rad`. Every cell claims the
 * samples inside its ellipse; where two claim one, the wall runs where both are
 * equally deep, so that neighbours flatten against each other.
 */
function tissue(
  f: Frame,
  cells: Cell[],
  cx: number,
  cy: number,
  rad: number,
  t: number,
  shove: (x: number, y: number) => readonly [number, number],
): void {
  const { w, h } = f;
  const lumps = LUMPS.map(([u, v, r, z], i) => ({
    u: u + 0.05 * Math.sin(t * 0.4 + i * 2.1),
    v: v + 0.05 * Math.cos(t * 0.33 + i * 1.7),
    r,
    z,
  }));
  if (D1.length !== w * h) {
    D1 = new Float32Array(w * h);
    D2 = new Float32Array(w * h);
    I1 = new Int16Array(w * h);
    I2 = new Int16Array(w * h);
  }
  D1.fill(1);
  // the light of the mass changes slowly: worked out once a character, not a sample
  if (ALL.length !== (w * h) / (SX * SY))
    ALL = new Float32Array(f.cols * f.rows);
  ALL.fill(-1);
  if (BED.length !== ALL.length) BED = new Float32Array(ALL.length);
  BED.fill(-1);
  D2.fill(1);
  const G = cells.map((c, i) => {
    // each cell jostles and slides with its neighbours, a slow churn: no beat runs through them
    let x =
        cx +
        rad *
          (c.u +
            0.035 * Math.sin(t * 0.45 + c.v * 3) +
            0.016 * Math.sin(t * 0.8 + c.ph)),
      y =
        cy +
        rad *
          TALL *
          (c.v +
            0.035 * Math.cos(t * 0.38 + c.u * 3) +
            0.016 * Math.cos(t * 0.65 + c.ph * 2));
    const [dx, dy] = shove(x, y);
    x += dx;
    y += dy;
    // the discs overlap well, so no gap is left between neighbours
    const r = rad * c.r * c.d * (1 + 0.04 * Math.sin(t * 0.5 + c.ph * 3)),
      a = r * Math.sqrt(c.long),
      b = r / Math.sqrt(c.long),
      co = Math.cos(c.ang),
      si = Math.sin(c.ang);
    const A = (co * co) / (a * a) + (si * si) / (b * b),
      B = co * si * (1 / (a * a) - 1 / (b * b)),
      C = (si * si) / (a * a) + (co * co) / (b * b);
    const x0 = Math.max(0, Math.ceil((x - a) * SX - 0.5)),
      x1 = Math.min(w - 1, Math.floor((x + a) * SX - 0.5)),
      y0 = Math.max(0, Math.ceil(((y - a) * SY) / 2 - 0.5)),
      y1 = Math.min(h - 1, Math.floor(((y + a) * SY) / 2 - 0.5));
    for (let j = y0; j <= y1; j++) {
      const py = ((j + 0.5) * 2) / SY - y;
      for (let k = x0, at = j * w + x0; k <= x1; k++, at++) {
        const px = (k + 0.5) / SX - x,
          d = A * px * px + 2 * B * px * py + C * py * py;
        if (d < D1[at]!) {
          D2[at] = D1[at]!;
          I2[at] = I1[at]!;
          D1[at] = d;
          I1[at] = i;
        } else if (d < D2[at]!) {
          D2[at] = d;
          I2[at] = i;
        }
      }
    }
    return { x, y, A, B, C, r, hue: c.hue };
  });
  for (let j = 0, at = 0; j < h; j++)
    for (let k = 0; k < w; k++, at++) {
      const s1 = D1[at]!;
      const x = (k + 0.5) / SX,
        y = ((j + 0.5) * 2) / SY;
      if (s1 >= 1) {
        // between the cells, deeper tissue in shade: one mass, not loose balls
        const q = ((j / SY) | 0) * f.cols + (k >> 1);
        let low = BED[q]!;
        if (low < 0) {
          const u = (x - cx) / rad,
            v = (y - cy) / rad / TALL;
          low = BED[q] =
            // the first test spares the outline's sines over the rest of the window
            u * u + v * v < 1.3 &&
            u * u + v * v < (reach(Math.atan2(v, u)) - 0.07) ** 2
              ? 0.17 *
                massLight(
                  lumps,
                  u,
                  v,
                  u / 1.18,
                  v / 1.18,
                  -Math.sqrt(Math.max(0.06, 1 - (u * u + v * v) / 1.39)),
                )
              : 0;
        }
        if (low > 0 && f.z[at]! > D + 5) put(f, at, low, D + 5, H.deep, 1);
        continue;
      }
      const i = I1[at]!,
        c = G[i]!,
        px = x - c.x,
        py = y - c.y,
        d = Math.sqrt(s1) || 1e-3;
      // how far it is to the edge of the cell, and which way
      let gx = (c.A * px + c.B * py) / d,
        gy = (c.B * px + c.C * py) / d,
        len = Math.sqrt(gx * gx + gy * gy) || 1e-3,
        edge = (1 - d) / len,
        ex = gx / len,
        ey = gy / len;
      const s2 = D2[at]!;
      if (s2 < 1) {
        const o = G[I2[at]!]!,
          qx = x - o.x,
          qy = y - o.y,
          d2 = Math.sqrt(s2) || 1e-3;
        gx -= (o.A * qx + o.B * qy) / d2;
        gy -= (o.B * qx + o.C * qy) / d2;
        len = Math.sqrt(gx * gx + gy * gy) || 1e-3;
        const wall = (d2 - d) / len;
        if (wall < edge) {
          edge = wall;
          ex = gx / len;
          ey = gy / len;
        }
      }
      // one dome for the whole mass
      const u = (x - cx) / rad,
        v = (y - cy) / rad / TALL,
        far = 1.18,
        mx = u / far,
        my = v / far,
        mz = -Math.sqrt(Math.max(0.06, 1 - mx * mx - my * my));
      // and its lumps, each with its own light and a shadow where two meet
      const q = ((j / SY) | 0) * f.cols + (k >> 1);
      let all = ALL[q]!;
      if (all < 0) all = ALL[q] = massLight(lumps, u, v, mx, my, mz);
      // and each cell's own: nearly flat on top, turning down at its walls
      const turn = clamp(1 - edge / (c.r * 0.5)),
        nx = mx * 0.6 + ex * turn * turn * ROUND + (px / c.r) * 0.3,
        ny = my * 0.6 + ey * turn * turn * ROUND + (py / c.r) * 0.3,
        nz = mz - 0.25,
        dif = Math.max(
          0,
          (nx * LX + ny * LY + nz * LZ) /
            Math.sqrt(nx * nx + ny * ny + nz * nz),
        );
      const z = D + 2 * mz + (edge < 0 ? 0 : 0.01 * d);
      if (z >= f.z[at]!) continue;
      const lum = Math.min(
        1,
        all * 1.03 * (0.3 + 0.55 * dif + 0.35 * dif * dif),
      );
      // coverage counts only on the light ground, where ink is shadow: the lit
      // side gets more of it, so that the mass keeps its body on paper
      put(f, at, lum, z, c.hue, 0.72 + 0.34 / (1.08 - 0.98 * lum), i + 10);
    }
}

/** A bare line one character wide wherever two bodies meet, on either theme. */
function seams({ w, h, id, cov, lum }: Frame) {
  for (let y = 0, at = 0; y < h; y++)
    for (let x = 0; x < w; x++, at++) {
      const a = id[at]!;
      if (a < 0) continue;
      const r = x + 2 < w ? id[at + 2]! : -1,
        d = y + 2 < h ? id[at + 2 * w]! : -1;
      if ((r >= 0 && r !== a) || (d >= 0 && d !== a)) lum[at] = cov[at] = 0;
    }
}

export function tumour(): Scene {
  const st = stage(),
    q = rng(8);
  // on a small screen the cells are fewer and larger; grown again only when it changes size
  let size = 0,
    cells: Cell[] = [];
  const fib = Array.from({ length: 26 }, () => {
    const z = 2 + q() * 7,
      y = -9 + q() * 18,
      k = q() * 0.5 - 0.1,
      ph = q() * 6;
    return Array.from({ length: 28 }, (_, i) => [
      -17 + i * 1.2,
      y + i * 0.3 * (0.6 + k) + Math.sin(i * 0.5 + ph) * 0.35,
      z + Math.sin(i * 0.3 + ph) * 0.8,
    ]);
  });
  return (f, t, vw) => {
    clear(f);
    const s = st(f, vw),
      k = sm(0.02, 0.9, s.k),
      n = s.narrow,
      A = anchor(s.W, s.H, s.band);
    // the mass's radius on the screen
    const rad = (n ? s.W * 0.5 : s.H * 0.55) * mix(1, 1.06, k),
      fl = (rad * D) / R;
    const want = Math.max(
      CELL,
      n ? LEAST_PHONE / (s.W * 0.5) : LEAST / (s.H * 0.55),
    );
    if (want !== size) cells = grow((size = want));
    // the view follows the cell out: the mass slides off to the right
    // wider than a laptop's window the mass comes inwards, or most of it lies past the edge
    const wide = clamp((s.W / s.H - 1.8) / 0.5);
    const cx =
        (n ? mix(0.68, 0.84, k) : mix(0.84, 0.95, k) - 0.06 * wide) * s.W +
        s.px * 3,
      cy = (n ? 0.22 : 0.46) * s.H + s.py * 2;
    const cam = {
      x: s.px * 0.7,
      y: s.py * 0.5,
      z: -D,
      f: fl,
      ox: cx - s.W / 2,
      oy: cy - s.H / 2,
      yaw: s.px * 0.12,
      pitch: -s.py * 0.08,
    };
    const v = view(cam);
    // the coral cell, placed on the screen: first pressed into the lower left face, a
    // cell among cells, then growing on its way to the common anchor
    const z = -3.5,
      m = (D + z) / fl,
      sway = k * Math.sin(t * 0.8) * 0.6;
    // one cell among the others until the reader leaves; it grows only on its way out
    const out = sm(0.82, 1, s.k);
    const hx = mix(cx - 0.7 * rad, A.x, k),
      hy = mix(cy + 0.3 * rad, A.y, k) + sway;
    let id = 1;
    // without the pointer's parallax, or it would slide off the cells it is pressed against
    const still = { ...cam, x: 0, y: 0, yaw: 0, pitch: 0 };
    body(
      f,
      still,
      view(still),
      {
        i: id++,
        p: [(hx - cx) * m, (hy - cy) * m, z],
        r: mix(rad * size * 1.42 * 1.3, A.r, out) * m,
        long: mix(1.3, 1, out) + 0.2 * Math.sin(Math.PI * k) ** 2,
        ang: -0.5,
        hue: H.coral,
        seed: 2,
        spin: t * 0.25,
        wob: 0.09,
        bump: 0.28,
        freq: 4,
        gain: 1.4,
        nuc: false,
      },
      t,
    );
    // immune cells patrol, and go to the pointer
    for (let i = 0; i < 5; i++) {
      // up and down the side in view, along the rim
      const a =
          [2.14, 3.4, 3.95, 1.8, 2.7][i]! + 0.16 * Math.sin(t * 0.3 + i * 2.1),
        d = (R * reach(a) + 0.12 + 0.12 * Math.sin(t * 1.1 + i)) * 0.8;
      const p = [Math.cos(a) * d, Math.sin(a) * d * TALL, -3];
      const pull = s.on * 0.75;
      // called to the pointer, they come out in front of the mass
      p[2] = mix(p[2]!, -6, pull);
      const c = v(p),
        m = fl / c[2]!;
      p[0]! += ((s.mx + Math.cos(i * 1.26) * 17 - cx - c[0]! * m) / m) * pull;
      p[1]! += ((s.my + Math.sin(i * 1.26) * 17 - cy - c[1]! * m) / m) * pull;
      body(
        f,
        cam,
        v,
        {
          i: id++,
          p,
          // one character less in radius, but never under the two and a half a phone needs
          r: Math.max(0.19 + (i % 2) * 0.035, (2.4 * R) / rad),
          hue: H.pale,
          seed: i * 1.7,
          spin: t * 0.7,
          bump: mix(0.7, 0.2, pull),
          freq: 7,
          gain: 1.1,
        },
        t,
        [D, 9],
      );
    }
    // the cells give way to the pointer: their walls shift, no hole opens
    tissue(f, cells, cx, cy, rad, t, (x, y) =>
      part(s, x, y, rad * 0.35, rad * 0.07),
    );
    seams(f);
    for (const l of fib) fibre(f, cam, v, l, 0.05, H.dim, 0.3, [D - 5, 8]);
    ground(f, s, 0.43);
  };
}
