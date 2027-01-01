/** A venule laid open from the side: the blood streams past the coral cell held at its centre, and immune cells come up to it. */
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
  LX,
  LY,
  LZ,
  mix,
  part,
  put,
  rng,
  sm,
  stage,
  type Scene,
} from "./common.ts";

/** Half thickness squared of a red cell at squared radius r2 (Evans and Fung's biconcave profile). */
const disc = (a: number, b: number, c: number): number => {
  const r2 = a * a + b * b;
  if (r2 >= 1) return 1;
  const h = 0.575 * (0.207 + 2 * r2 - 1.12 * r2 * r2);
  return c * c - (1 - r2) * h * h;
};

/** One red cell, ray marched in its own frame, orthographic: true dumbbell in profile, dimpled face on. */
function redCell(
  f: Frame,
  ox: number,
  oy: number,
  depth: number,
  R: number,
  az: number,
  tilt: number,
  id: number,
  fade: number,
): void {
  const ct = Math.cos(tilt),
    st = Math.sin(tilt),
    ca = Math.cos(az),
    sa = Math.sin(az);
  // n is the disc's axis; e and g span the disc
  const nx = ca * st,
    ny = sa * st,
    nz = -ct,
    ex = ca * ct,
    ey = sa * ct,
    ez = st,
    gx0 = -sa,
    gy0 = ca;
  const x0 = Math.max(0, Math.floor((ox - R) * SX)),
    x1 = Math.min(f.w - 1, Math.ceil((ox + R) * SX));
  const y0 = Math.max(0, Math.floor(((oy - R) * SY) / 2)),
    y1 = Math.min(f.h - 1, Math.ceil(((oy + R) * SY) / 2));
  for (let j = y0; j <= y1; j++)
    for (let i = x0; i <= x1; i++) {
      const X = ((i + 0.5) / SX - ox) / R,
        Y = (((j + 0.5) * 2) / SY - oy) / R,
        q = 1 - X * X - Y * Y;
      if (q <= 0) continue;
      const at = j * f.w + i,
        reach = Math.sqrt(q);
      if (depth - reach >= f.z[at]!) continue;
      // along the ray the disc's coordinates are linear in Z
      const a0 = X * ex + Y * ey,
        b0 = X * gx0 + Y * gy0,
        c0 = X * nx + Y * ny;
      let lo = -reach,
        hi = lo,
        found = false;
      for (let m = 1; m <= 12 && !found; m++) {
        hi = -reach + (2 * reach * m) / 12;
        if (disc(a0 + hi * ez, b0, c0 + hi * nz) < 0) found = true;
        else lo = hi;
      }
      if (!found) continue;
      for (let m = 0; m < 4; m++) {
        const mid = (lo + hi) / 2;
        if (disc(a0 + mid * ez, b0, c0 + mid * nz) < 0) hi = mid;
        else lo = mid;
      }
      const z = depth + hi * 0.9;
      if (z >= f.z[at]!) continue;
      const a = a0 + hi * ez,
        b = b0,
        c = c0 + hi * nz,
        E = 0.02,
        F = disc(a, b, c);
      const ga = disc(a + E, b, c) - F,
        gb = disc(a, b + E, c) - F,
        gc = disc(a, b, c + E) - F;
      const gx = ga * ex + gb * gx0 + gc * nx,
        gy = ga * ey + gb * gy0 + gc * ny,
        gz = ga * ez + gc * nz;
      const l = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1;
      const dif = Math.max(0, (gx * LX + gy * LY + gz * LZ) / l);
      // dull beside the coral cell, and dark in the middle where the disc is thin
      const dimple = 0.62 + 0.38 * sm(0.1, 0.55, a * a + b * b);
      const lit = 0.08 + 0.62 * dif + 0.22 * (1 + gz / l) ** 2;
      put(f, at, clamp(lit * dimple, 0.22) * fade, z, H.red, 0.6 * fade, id);
    }
}

/**
 * A white cell or stem cell: a lit, filled body, quieter than the coral cell,
 * with a nucleus told by its shape. Drawn in light itself (id -1), so that the
 * nucleus is the dense part on both themes.
 */
function leukocyte(
  f: Frame,
  ox: number,
  oy: number,
  depth: number,
  R: number,
  kind: Kind,
  turn: number,
  fade: number,
  lobes: number,
): void {
  const ca = Math.cos(turn),
    sa = Math.sin(turn),
    halo = 1 + 1.2 / R; // a dark gap that parts the cell from whatever lies behind
  const x0 = Math.max(0, Math.floor((ox - R * halo) * SX)),
    x1 = Math.min(f.w - 1, Math.ceil((ox + R * halo) * SX));
  const y0 = Math.max(0, Math.floor(((oy - R * halo) * SY) / 2)),
    y1 = Math.min(f.h - 1, Math.ceil(((oy + R * halo) * SY) / 2));
  const stem = kind === "stem",
    hue = stem ? H.pale : H.slate,
    ink = stem ? H.amber : kind === "neutrophil" ? H.pale : H.teal;
  for (let j = y0; j <= y1; j++)
    for (let i = x0; i <= x1; i++) {
      const X = ((i + 0.5) / SX - ox) / R,
        Y = (((j + 0.5) * 2) / SY - oy) / R,
        r2 = X * X + Y * Y;
      if (r2 >= halo * halo) continue;
      const at = j * f.w + i;
      if (r2 >= 1) {
        if (depth < f.z[at]!) put(f, at, 0, depth, H.dim, 0);
        continue;
      }
      const nz = Math.sqrt(1 - r2),
        z = depth - nz * 0.4;
      if (z >= f.z[at]!) continue;
      const u = X * ca + Y * sa,
        v = Y * ca - X * sa,
        dif = Math.max(0, X * LX + Y * LY - nz * LZ);
      let n = 0, // light of the nucleus here, 0 in the cytoplasm
        bay = false;
      if (kind === "neutrophil") {
        // round lobes on a horseshoe, joined by thin bridges
        const orbit = lobes === 3 ? 0.56 : 0.6,
          step = lobes === 3 ? 2 : 1.5,
          size = lobes === 3 ? 0.09 : 0.068;
        for (let m = 0; m < lobes; m++) {
          const a = 0.7 + m * step,
            d =
              ((u - orbit * Math.cos(a)) ** 2 +
                (v - orbit * Math.sin(a)) ** 2) /
              size;
          if (d < 1) n = 0.9 + 0.1 * dif;
        }
        const a = (Math.atan2(v, u) - 0.7 + 4 * Math.PI) % (2 * Math.PI);
        if (
          !n &&
          a < (lobes - 1) * step &&
          Math.abs(Math.hypot(u, v) - orbit) < 0.055
        )
          n = 0.5;
      } else if (kind === "monocyte") {
        // a thick kidney: a disc with a bay bitten out of one side
        if (u * u + v * v < 0.55) {
          bay = (u - 0.62) ** 2 + v * v <= 0.24;
          if (!bay) n = 0.9 + 0.1 * dif;
        }
      } else if (u * u + v * v < (stem ? 0.6 : 0.68))
        n = stem ? 0.6 + 0.4 * dif : 0.9 + 0.1 * dif;
      // the edge falls off softly, but the outline closes all round
      let lum =
        n ||
        (bay
          ? 0.35
          : kind === "neutrophil" // paler, so that the lobes stand apart
            ? 0.28 + 0.26 * dif
            : 0.42 + 0.33 * dif);
      // the stem cell's little cytoplasm is a bright rim
      if (!n && stem && r2 > 0.66) lum = 0.9;
      lum *= 1 - 0.15 * sm(0.72, 1, r2);
      if (!n && r2 > 0.8) lum = Math.max(0.5, lum);
      put(f, at, Math.min(1, lum) * fade, z, n ? ink : hue, fade);
    }
}
type Kind = "neutrophil" | "lymphocyte" | "monocyte" | "stem";
const SIZE = {
  neutrophil: 0.64,
  lymphocyte: 0.49,
  monocyte: 0.76,
  stem: 0.52,
} as const;

// the vessel's axis, running away to the upper right; U and V span its cross-section
const unitOf = (v: number[]) =>
  v.map((x) => x / Math.hypot(...v)) as [number, number, number];
const cross = (a: number[], b: number[]) => [
  a[1]! * b[2]! - a[2]! * b[1]!,
  a[2]! * b[0]! - a[0]! * b[2]!,
  a[0]! * b[1]! - a[1]! * b[0]!,
];
const AX = unitOf([0.88, -0.27, 0.34]),
  U = unitOf(cross(AX, [0, 0, 1])), // across the view: points up
  V = cross(AX, U) as [number, number, number]; // towards or away from the reader
const DEEP = V[2] > 0 ? 1 : -1;
/** Depth of the tissue: behind every body, in front of the phones' ground. */
const BEHIND = 2e6;
const D = 12, // distance of the cell; its radius is about 1
  R = 2.25,
  WALL = 0.34,
  LEN = 28, // the stretch of blood that goes round
  START = -13;
const wrap = (x: number) => (((x % LEN) + LEN) % LEN) + START;
const ends = (z: number) =>
  clamp((z - START) / 3) * clamp((START + LEN - z) / 5);
/** Slow at the middle of each round, quick at its ends: how a cell comes by. */
const linger = (u: number) =>
  u - (0.5 * Math.sin(2 * Math.PI * u)) / (2 * Math.PI);
/*
 * Two files of white cells, one above the coral cell and one below. In each all
 * follow one path, evenly spaced in time, so that none ever runs into another:
 * the closest two come, at the middle, is 1.6, more than any two radii.
 */
const FILES: [side: number, cells: [kind: Kind, far: number][]][] = [
  [
    3.15,
    [
      ["neutrophil", 0],
      ["lymphocyte", 0.6],
      ["neutrophil", 0.15],
      ["stem", 0.2],
      ["neutrophil", 0],
      ["monocyte", 0],
      ["neutrophil", 0.2],
      ["lymphocyte", 0.2],
    ],
  ],
  [
    0.05,
    [
      ["monocyte", 0],
      ["neutrophil", 0.2],
      ["lymphocyte", 0.35],
      ["neutrophil", 0],
      ["neutrophil", 0.15],
      ["stem", 0],
      ["lymphocyte", 0.6],
      ["neutrophil", 0.1],
    ],
  ],
];

export function circulation(): Scene {
  const st = stage(),
    wall = createWall(),
    q = rng(21);
  const reds = Array.from({ length: 28 }, (_, i) => ({
    a: 0.15 + q() * 2.85, // behind the middle, so that they hide no nucleus
    d: 0.35 + 0.65 * Math.sqrt(q()),
    z: (i / 28) * LEN + q(),
    r: 0.4 + q() * 0.04,
    w: q() * 6.28,
    tw: 0.3 + q() * 0.9,
    ti: q() * 3.14,
  }));
  const streaks = Array.from({ length: 34 }, () => ({
    a: q() * 6.283,
    d: Math.sqrt(q()) * R * 0.95,
    z: q() * LEN,
    l: 0.8 + q() * 1.4,
  }));

  return (f, t, vw) => {
    clear(f);
    const s = st(f, vw),
      gather = sm(0, 0.8, s.k),
      A = anchor(s.W, s.H, s.band);
    // a little smaller than the anchor's own measure, for calm space around
    const size = A.r * 0.88,
      fl = size * D,
      vx = A.x - s.px * 5,
      // on a phone's page head the vein sits lower, so that both walls show
      cy = s.band && s.narrow ? s.H * 0.36 : A.y,
      vy = cy - s.py * 5;
    const cam = { x: 0, y: 0, z: 0, f: fl, ox: vx - s.W / 2, oy: vy - s.H / 2 },
      v = view(cam);
    // on wide windows the vessel dims where the words lie
    const words = s.narrow || s.band ? 0 : s.W;
    const shown = (x: number) =>
      words ? 0.3 + 0.7 * sm(0.2 * words, 0.52 * words, x) : 1;
    // a cell fades as a whole, by its left edge: none is cut in half beside the words
    const whole = (left: number) => (words ? sm(0.47, 0.55, left / words) : 1);
    const P = [0, 0, D];
    const at3 = (z: number, a: number, d: number): [number, number, number] => {
      const c = Math.cos(a) * d,
        w = Math.sin(a) * d * DEEP;
      return [
        AX[0] * z + U[0] * c + V[0] * w,
        AX[1] * z + U[1] * c + V[1] * w,
        D + AX[2] * z + U[2] * c + V[2] * w,
      ];
    };
    /** Where a point shows, pushed aside by the pointer: x, y, columns per unit. */
    const onScreen = (
      p: [number, number, number],
      reach: number,
      amount: number,
    ): [number, number, number] => {
      const k = fl / p[2],
        x = vx + p[0] * k,
        y = vy + p[1] * k,
        [dx, dy] = part(s, x, y, reach, amount);
      return [x + dx, y + dy, k];
    };
    const [hx, hy] = onScreen(
      [Math.sin(t * 1.1) * 0.05, Math.sin(t * 1.7) * 0.05, D],
      A.r * 1.8,
      A.r * 0.4,
    );
    body(
      f,
      cam,
      v,
      {
        i: 1,
        p: [((hx - vx) * D) / fl, ((hy - vy) * D) / fl, D],
        r: 0.95 * (1 + 0.035 * Math.sin(t * 1.9)),
        long: 1.06,
        ang: Math.atan2(AX[1], AX[0]),
        hue: H.coral,
        seed: 2,
        spin: t * 0.12,
        wob: 0.05,
        bump: 0.28,
        freq: 4,
        gain: 1.1,
        nuc: false,
      },
      t,
    );
    // coverage only counts on the light theme: more ink away from the light, for volume
    const reach = size * 1.4;
    for (
      let j = Math.max(0, Math.floor(((hy - reach) * SY) / 2));
      j < Math.min(f.h, ((hy + reach) * SY) / 2);
      j++
    )
      for (
        let i = Math.max(0, Math.floor((hx - reach) * SX));
        i < Math.min(f.w, (hx + reach) * SX);
        i++
      ) {
        const at = j * f.w + i;
        if (f.hue[at] !== H.coral) continue;
        const X = ((i + 0.5) / SX - hx) / size + 0.45,
          Y = (((j + 0.5) * 2) / SY - hy) / size + 0.5;
        f.cov[at] = 1.4 + 0.6 * (X * X + Y * Y);
      }
    // those that come by: down the stream, against the coral cell, and on
    FILES.forEach(([side, cells], lane) =>
      cells.forEach(([kind, far], n) => {
        const u =
            ((((t / 34 + (n + lane / 2) / cells.length) % 1) + 1) % 1) - 0.5,
          way = linger(u) * 26,
          // on arrival they are all still a little upstream
          z = way - (1 - gather) * 6,
          r = SIZE[kind] * (1 - 0.18 * far),
          near = 1 - sm(0.8, 3.5, Math.abs(z)),
          // the small ones keep clear of the coral cell's shaded foot
          touch = SIZE[kind] < 0.6 ? 1 + r : 0.9 + 0.9 * r,
          p = at3(z, side, mix(R - r * 0.9, touch, near)),
          [x, y, k] = onScreen(p, A.r * 1.6, A.r),
          fade =
            (1 - 0.25 * far) *
            clamp((13 - Math.abs(way)) / 3) * // gone before its round starts again
            ends(z) *
            whole(x - r * k),
          // rows are coarse: a neutrophil only rocks, about a pose that keeps its
          // lobes apart, and a monocyte keeps its bay in the shade
          rock = Math.sin(z * 0.9 + n * 2),
          lobes = far < 0.2 && n & 1 ? 4 : 3,
          turn =
            kind === "neutrophil"
              ? (lobes === 3 ? -1.13 : -0.6) + 0.35 * rock
              : kind === "monocyte"
                ? 0.5 + 0.4 * rock
                : z * 0.6 + n * 2;
        if (fade > 0.06)
          leukocyte(f, x, y, p[2] + far * 0.5, r * k, kind, turn, fade, lobes);
      }),
    );
    // red cells: fastest along the axis
    let id = 2;
    for (const b of reds) {
      const z = wrap(b.z + t * 3.2 * (1 - 0.6 * b.d ** 2));
      const p = at3(z, b.a + 0.15 * Math.sin(t * 0.5 + b.w), b.d * (R - 0.45)),
        [ox, oy, k] = onScreen(p, A.r * 2, A.r * 1.2),
        rad = b.r * k;
      if (p[2] < D + 2 && Math.hypot(ox - A.x, oy - cy) < size * 1.25 + rad)
        continue; // never hide the hero
      const fade =
        ends(z) * whole(ox - rad) * Math.exp(-Math.max(0, p[2] - D - 1) / 9);
      if (fade > 0.06)
        // rocking, never edge on for long, so that the dimple shows
        redCell(
          f,
          ox,
          oy,
          p[2],
          rad,
          b.w,
          0.7 * Math.sin(t * b.tw + b.ti),
          id++,
          fade * 0.75,
        );
    }
    for (const b of streaks) {
      const z = wrap(b.z + t * 5 * (1 - 0.6 * (b.d / R) ** 2));
      fibre(
        f,
        cam,
        v,
        [at3(z, b.a, b.d), at3(z + b.l, b.a, b.d)],
        0.015,
        H.slate,
        0.4 * ends(z),
        [D, 9],
      );
    }
    wall(f, vx, vy, fl, P, shown);
    ground(f, s, t, 0.64);
  };
}
/**
 * The vessel wall does not move with the clock: once the view has stood for a
 * frame, each sample is worked out once and kept until the view changes. While
 * the view moves nothing is kept, which would only cost time.
 */
function createWall() {
  const out = (R + WALL) * (R + WALL),
    N = 7;
  let key = "",
    kept = false,
    // 0: not looked at yet; 1: the wall is not there; 2: depth known; 3: shaded
    state = new Uint8Array(0),
    Z = new Float64Array(0),
    lum = new Float32Array(0),
    hue = new Uint8Array(0);
  return (
    f: Frame,
    vx: number,
    vy: number,
    fl: number,
    P: number[],
    shown: (x: number) => number,
  ): void => {
    const now = `${f.w} ${f.h} ${vx} ${vy} ${fl} ${shown(0)}`,
      keep = now === key;
    key = now;
    if (!keep) kept = false;
    else if (!kept) {
      kept = true;
      if (state.length !== f.z.length) {
        state = new Uint8Array(f.z.length);
        Z = new Float64Array(f.z.length);
        lum = new Float32Array(f.z.length);
        hue = new Uint8Array(f.z.length);
      } else state.fill(0);
    }
    const ax = AX[0],
      ay = AX[1],
      az = AX[2];
    const pd = P[0]! * ax + P[1]! * ay + P[2]! * az,
      bx = P[0]! - pd * ax,
      by = P[1]! - pd * ay,
      bz = P[2]! - pd * az,
      bb = bx * bx + by * by + bz * bz;
    // the strands' waviness depends only on the column
    const wave = new Float64Array(f.w);
    for (let i = 0; i < f.w; i++)
      wave[i] = 0.9 * Math.sin((((i + 0.5) / SX - vx) / 9) * 0.55);
    for (let j = 0, at = 0; j < f.h; j++) {
      const dy = (((j + 0.5) * 2) / SY - vy) / fl;
      for (let i = 0; i < f.w; i++, at++) {
        const limit = f.z[at]!;
        const known = keep ? state[at]! : 0;
        if (known) {
          if (known === 1 || Z[at]! >= limit) continue;
          if (known === 3) {
            put(f, at, lum[at]!, Z[at]!, hue[at]!, 1);
            continue;
          }
        }
        // where this sample's line of sight meets the wall, and its light there
        const dx = ((i + 0.5) / SX - vx) / fl,
          rd = dx * ax + dy * ay + az,
          qx = dx - rd * ax,
          qy = dy - rd * ay,
          qz = 1 - rd * az,
          a = qx * qx + qy * qy + qz * qz,
          b = qx * bx + qy * by + qz * bz,
          near = bb - (b * b) / a; // squared distance of the line of sight from the axis
        const inside = near < R * R;
        if (keep) state[at] = 1;
        if (near > out) {
          // the tissue round the vessel: a few wavy collagen strands, far behind everything
          const x = (dx * fl) / 9,
            y = (dy * fl) / 9,
            strand = y + 0.35 * x + wave[i]!;
          if (
            Math.abs(strand - Math.round(strand / 2.3) * 2.3) < 0.07 &&
            Math.sin(x * 0.9 + Math.round(strand / 2.3) * 2.4) > 0.35
          ) {
            const l = 0.2 * shown((i + 0.5) / SX);
            if (keep) {
              state[at] = 3;
              Z[at] = BEHIND;
              lum[at] = l;
              hue[at] = H.dim;
            }
            if (BEHIND < limit) put(f, at, l, BEHIND, H.dim, 1);
          }
          continue;
        }
        // the far wall inside; the cut edge of the wall, level with the axis, outside
        const z = inside
          ? (b + Math.sqrt(b * b - a * (bb - R * R))) / a
          : b / a;
        if (z <= 0) continue;
        const along = rd * z - pd;
        if (along > 40) continue;
        if (keep) {
          state[at] = 2;
          Z[at] = z;
        }
        if (z >= limit) continue; // hidden: leave its light until it shows
        const nx = (qx * z - bx) / R,
          ny = (qy * z - by) / R,
          nz = (qz * z - bz) / R;
        let light: number, tint: number;
        const far = Math.exp(-Math.max(0, z - D) / 12);
        if (!inside) {
          // endothelium seen edge on: a bright line with nuclei in it
          const w = (Math.sqrt(near) - R) / WALL,
            fu = along / 2.3 - Math.floor(along / 2.3),
            nuc = ((fu - 0.5) / 0.2) ** 2 + ((w - 0.45) / 0.4) ** 2 < 1;
          light = (nuc ? 0.95 : fu < 0.05 ? 0.1 : 0.5 - 0.25 * w) * far;
          tint = nuc ? H.teal : H.deep;
        } else {
          const turn =
              (Math.atan2(
                nx * V[0] + ny * V[1] + nz * V[2],
                nx * U[0] + ny * U[1] + nz * U[2],
              ) /
                (2 * Math.PI)) *
              N,
            row = Math.floor(turn),
            fv = turn - row,
            u = along / 3.6 + (row & 1) * 0.5 + 0.17 * Math.sin(row * 2.1),
            fu = u - Math.floor(u);
          const e =
              0.5 * Math.sqrt(Math.sin(Math.PI * fu)) - Math.abs(fv - 0.5),
            ridge = Math.exp(-((e / 0.035) ** 2)),
            nd = ((fu - 0.5) / 0.13) ** 2 + ((fv - 0.5) / 0.2) ** 2;
          // inward normal to the light: the lower wall catches it, the upper lies in shade
          const lit = 0.25 + 0.75 * Math.max(0, -(nx * LX + ny * LY + nz * LZ));
          light =
            (0.04 + 0.4 * ridge + (nd < 1 ? 0.38 * (1 - nd) + 0.14 : 0)) *
            lit *
            far;
          tint = ridge > 0.5 || nd < 1 ? H.deep : H.dim;
        }
        light *= shown((i + 0.5) / SX);
        if (keep) {
          state[at] = 3;
          lum[at] = light;
          hue[at] = tint;
        }
        put(f, at, light, z, tint, 1);
      }
    }
  };
}
