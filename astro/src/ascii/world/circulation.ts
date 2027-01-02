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
  LX,
  LY,
  LZ,
  part,
  put,
  rng,
  sm,
  stage,
  type Scene,
  type View,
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
  const gap = 1 + 0.9 / R;
  // n is the disc's axis; e and g span the disc
  const nx = ca * st,
    ny = sa * st,
    nz = -ct,
    ex = ca * ct,
    ey = sa * ct,
    ez = st,
    gx0 = -sa,
    gy0 = ca;
  const box = R * 1.15 + 1; // the bent outline reaches past the radius
  const x0 = Math.max(0, Math.floor((ox - box) * SX)),
    x1 = Math.min(f.w - 1, Math.ceil((ox + box) * SX));
  const y0 = Math.max(0, Math.floor(((oy - box) * SY) / 2)),
    y1 = Math.min(f.h - 1, Math.ceil(((oy + box) * SY) / 2));
  for (let j = y0; j <= y1; j++)
    for (let i = x0; i <= x1; i++) {
      let X = ((i + 0.5) / SX - ox) / R,
        Y = (((j + 0.5) * 2) / SY - oy) / R;
      // soft cells: each is bent a little by the flow, in its own way
      const bent =
        1 +
        0.13 *
          Math.max(
            -1,
            Math.min(1, 2 * X * Y * ca + (X * X - Y * Y) * sa + 0.5 * X * sa),
          );
      X *= bent;
      Y *= bent;
      const q = 1 - X * X - Y * Y,
        at = j * f.w + i;
      if (q <= 0) {
        // a dark gap parts it from the cells behind
        if (q > 1 - gap * gap && depth < f.z[at]! && f.hue[at] !== H.coral)
          put(f, at, 0, depth, H.dim, 0);
        continue;
      }
      const reach = Math.sqrt(q);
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
      // coverage below the fade keeps them paler than the coral cell on the light theme
      put(
        f,
        at,
        Math.min(1, 0.16 + 0.66 * dif + 0.3 * (1 + gz / l) ** 2) * fade,
        z,
        H.red,
        0.62 * fade,
        id,
      );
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
  live: number,
): void {
  const ca = Math.cos(turn),
    sa = Math.sin(turn),
    halo = 1 + 1.2 / R, // a dark gap that parts the cell from whatever lies behind
    // no white cell is round: the outline bulges and draws in as the cell lives
    rough = ROUGH[kind],
    box = R * halo * (1 + 1.5 * rough);
  const x0 = Math.max(0, Math.floor((ox - box) * SX)),
    x1 = Math.min(f.w - 1, Math.ceil((ox + box) * SX));
  const y0 = Math.max(0, Math.floor(((oy - box) * SY) / 2)),
    y1 = Math.min(f.h - 1, Math.ceil(((oy + box) * SY) / 2));
  const stem = kind === "stem",
    hue = stem ? H.pale : H.slate,
    ink = stem ? H.amber : kind === "neutrophil" ? H.pale : H.teal;
  // beyond this, in radii squared, no bulge reaches
  const outside = (halo * (1 + 2 * rough)) ** 2,
    s2 = Math.sin(live),
    c2 = Math.cos(live),
    s3 = 0.6 * Math.sin(1.7 * live),
    c3 = 0.6 * Math.cos(1.7 * live),
    s5 = 0.4 * Math.sin(2.3 * live),
    c5 = 0.4 * Math.cos(2.3 * live);
  // a neutrophil's round lobes lie on a horseshoe, joined by thin bridges
  const orbit = lobes === 3 ? 0.56 : 0.6,
    step = lobes === 3 ? 2 : 1.5,
    size = lobes === 3 ? 0.09 : 0.068,
    lobe = Array.from({ length: lobes }, (_, m) => [
      orbit * Math.cos(0.7 + m * step),
      orbit * Math.sin(0.7 + m * step),
    ]);
  for (let j = y0; j <= y1; j++)
    for (let i = x0, at = j * f.w + x0; i <= x1; i++, at++) {
      // behind something, or unseen
      if (f.z[at]! <= depth - 0.4) continue;
      let X = ((i + 0.5) / SX - ox) / R,
        Y = (((j + 0.5) * 2) / SY - oy) / R;
      const far = X * X + Y * Y;
      if (far >= outside) continue;
      // sines of 2, 3 and 5 times the angle, from its own sine and cosine
      const inv = far > 0 ? 1 / Math.sqrt(far) : 0,
        co = X * inv,
        si = Y * inv,
        co2 = co * co,
        si2 = si * si,
        edge =
          1 +
          rough *
            (2 * si * co * c2 +
              (co2 - si2) * s2 +
              si * (3 - 4 * si2) * c3 -
              co * (4 * co2 - 3) * s3 +
              si * (5 - 20 * si2 + 16 * si2 * si2) * c5 +
              co * (16 * co2 * co2 - 20 * co2 + 5) * s5);
      X /= edge;
      Y /= edge;
      const r2 = X * X + Y * Y;
      if (r2 >= halo * halo) continue;
      // they touch the coral cell from behind, so that it stays whole
      if (f.hue[at] === H.coral) continue;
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
        for (let m = 0; m < lobes; m++) {
          const mid = lobe[m]!;
          if (((u - mid[0]!) ** 2 + (v - mid[1]!) ** 2) / size < 1)
            n = 0.9 + 0.1 * dif;
        }
        if (
          !n &&
          Math.abs(Math.sqrt(u * u + v * v) - orbit) < 0.055 &&
          (Math.atan2(v, u) - 0.7 + 4 * Math.PI) % (2 * Math.PI) <
            (lobes - 1) * step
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
      lum *= 0.74 + 0.24 * nz + 0.14 * dif;
      put(f, at, Math.min(1, lum) * fade, z, n ? ink : hue, fade);
    }
}
type Kind = "neutrophil" | "lymphocyte" | "monocyte" | "stem";
const ROUGH = {
  neutrophil: 0.14,
  lymphocyte: 0.09,
  monocyte: 0.14,
  stem: 0.1,
} as const;
const SIZE = {
  neutrophil: 0.47,
  lymphocyte: 0.35,
  monocyte: 0.5,
  stem: 0.39,
} as const;

// the vessel's axis, running away to the upper right; U and V span its cross-section
const unitOf = (v: number[]) =>
  v.map((x) => x / Math.hypot(...v)) as [number, number, number];
const cross = (a: number[], b: number[]) => [
  a[1]! * b[2]! - a[2]! * b[1]!,
  a[2]! * b[0]! - a[0]! * b[2]!,
  a[0]! * b[1]! - a[1]! * b[0]!,
];
const AX = unitOf([0.84, -0.3, 0.42]),
  U = unitOf(cross(AX, [0, 0, 1])), // across the view: points up
  V = cross(AX, U) as [number, number, number]; // towards or away from the reader
const DEEP = V[2] > 0 ? 1 : -1;
const D = 12, // distance of the coral cell
  R = 3.5,
  WALL = 0.42,
  LEN = 46, // the stretch of blood that goes round
  LANE = 28, // and of each lane of white cells
  SPEED = 3.4, // of the blood on the axis; slower towards the wall
  START = -13,
  OFF = -0.3; // the axis lies a little above the coral cell
const wrap = (x: number, len = LEN) => (((x % len) + len) % len) + START;
/** max(0, x) without the corner, which would show as a jerk. */
const soft = (x: number, w: number) => (x + Math.hypot(x, w)) / 2;
const ends = (z: number, len = LEN) =>
  clamp((z - START) / 3) * clamp((START + len - z) / 5);

// pressed against the coral cell: kind, direction on the screen
const TOUCHING: [Kind, number, number][] = [
  ["neutrophil", -2.0, 0.92],
  ["lymphocyte", -0.95, 0.84],
  ["neutrophil", 0.5, 0.94],
  ["monocyte", 1.75, 0.9],
  ["stem", 2.95, 0.96],
  ["monocyte", -0.2, 1.42],
  ["lymphocyte", 1.1, 1.62],
];
// along the wall: side of the vessel, speed, and who goes by in turn
const LANES: [side: number, speed: number, kinds: Kind[]][] = [
  [
    3.14,
    0.9,
    ["neutrophil", "lymphocyte", "neutrophil", "monocyte", "neutrophil"],
  ],
  [0, 0.45, ["neutrophil", "stem", "neutrophil", "lymphocyte", "monocyte"]],
];

export function circulation(
  /** Told where each cell is drawn, and how many columns a unit of blood takes there. */
  seen?: (cell: string, x: number, y: number, k: number) => void,
): Scene {
  const st = stage(),
    wall = createWall(),
    q = rng(21);
  // red cells in three rings round the axis, each ring at one speed and evenly
  // spaced: no bunch and no empty stretch ever comes by
  const reds = [
    [0.9, 25],
    [1.8, 40],
    [2.6, 45],
  ].flatMap(([ring, count]) =>
    Array.from({ length: count! }, (_, i) => ({
      a: i * 2.4 + q() * 0.6, // the golden angle spreads neighbours round the vessel
      d: ring! + (q() - 0.5) * 0.7,
      ring: ring!,
      z: ((i + 0.4 * q()) / count!) * LEN,
      r: 0.42 + q() * 0.06,
      w: q() * 6.28,
      tw: 0.15 + q() * 0.3, // they lean over slowly, never flip
      ti: q() * 3.14,
    })),
  );
  const streaks = Array.from({ length: 60 }, () => ({
    a: q() * 6.283,
    d: Math.sqrt(q()) * R * 0.95,
    z: q() * LEN,
    l: 1.2 + q() * 2,
  }));

  return Object.assign(
    (f: Frame, t: number, vw: View) => {
      clear(f);
      const s = st(f, vw, t),
        gather = s.band ? 1 : sm(0, 0.35, s.k),
        A = anchor(s.W, s.H, s.band);
      // the vessel is drawn large, on its own measure: the coral cell is smaller
      const size = (A.r / 0.7) * 1.005,
        fl = size * D,
        // on a phone's page head the vein sits lower, so that both walls show
        cy = s.band && s.narrow ? s.H * 0.36 : A.y,
        // the view stands still, so the wall is worked out once; the pointer parts the cells
        vx = A.x,
        vy = cy;
      const cam = {
          x: 0,
          y: 0,
          z: 0,
          f: fl,
          ox: vx - s.W / 2,
          oy: vy - s.H / 2,
        },
        v = view(cam);
      // on wide windows the vessel dims where the words lie, and a cell fades as
      // a whole, by its left edge: none is cut in half beside them
      const words = s.narrow || s.band ? 0 : s.W;
      const shown = (x: number) =>
        words
          ? sm(0.28 * words, 0.32 * words, x) *
            (0.15 + 0.85 * sm(0.25 * words, 0.52 * words, x))
          : 1;
      const whole = (left: number) =>
        words ? sm(0.43, 0.51, left / words) : 1;
      const P = [U[0] * OFF, U[1] * OFF, D + U[2] * OFF];
      const at3 = (
        z: number,
        a: number,
        d: number,
      ): [number, number, number] => {
        const c = Math.cos(a) * d,
          w = Math.sin(a) * d * DEEP;
        return [
          P[0]! + AX[0] * z + U[0] * c + V[0] * w,
          P[1]! + AX[1] * z + U[1] * c + V[1] * w,
          P[2]! + AX[2] * z + U[2] * c + V[2] * w,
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
      const core = (0.95 * A.r * D) / fl; // its radius in the world
      // its uneven outline comes after arrival and goes before leaving: at both
      // ends it is the same lit ball as in every scene
      const alive = sm(0.05, 0.6, s.k) * (1 - sm(0.8, 0.98, s.k));
      body(
        f,
        cam,
        v,
        {
          i: 1,
          p: [((hx - vx) * D) / fl, ((hy - vy) * D) / fl, D],
          r: core,
          long: 1 + 0.06 * alive,
          ang: Math.atan2(AX[1], AX[0]),
          hue: H.coral,
          seed: 2,
          spin: t * 0.12,
          wob: 0.05 + 0.05 * alive,
          bump: 0.28 + 0.14 * alive,
          freq: 4,
          gain: 1.1 + 0.5 * alive,
          nuc: false,
        },
        t,
      );
      // a dark rim round it, so that no red cell or wall runs into it
      const rim = A.r * 1.22;
      for (
        let j = Math.max(0, Math.floor(((hy - rim) * SY) / 2));
        j < Math.min(f.h, ((hy + rim) * SY) / 2);
        j++
      )
        for (
          let i = Math.max(0, Math.floor((hx - rim) * SX));
          i < Math.min(f.w, (hx + rim) * SX);
          i++
        ) {
          const at = j * f.w + i;
          if (
            f.hue[at] !== H.coral &&
            Math.hypot((i + 0.5) / SX - hx, ((j + 0.5) * 2) / SY - hy) < rim
          )
            put(f, at, 0, D, H.dim, 0);
        }
      // coverage only counts on the light theme: more ink away from the light, for volume
      const reach = A.r * 1.4;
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
          const X = ((i + 0.5) / SX - hx) / A.r + 0.45,
            Y = (((j + 0.5) * 2) / SY - hy) / A.r + 0.5;
          f.cov[at] = 1.7 + 0.7 * (X * X + Y * Y);
        }

      /** A white cell at a point of the world, drawn nearer than it is so that no red cell hides it. */
      const white = (
        kind: Kind,
        p: [number, number, number],
        n: number,
        roll: number,
        dim: number,
        who: string,
      ) => {
        const [x, y, k] = onScreen(p, A.r * 2.2, A.r * 1.4),
          r = SIZE[kind] * k,
          fade = dim * whole(x - r),
          // rows are coarse: a neutrophil only rocks, about a pose that keeps its
          // lobes apart, and a monocyte keeps its bay in the shade
          rock = Math.sin(roll * 0.9 + n * 2),
          lobes = n & 1 ? 4 : 3;
        if (fade > 0.06) seen?.(`${kind} ${who}`, x, y, k);
        if (fade > 0.06)
          leukocyte(
            f,
            x,
            y,
            p[2] - 2.5,
            r,
            kind,
            kind === "neutrophil"
              ? (lobes === 3 ? -1.13 : -0.6) + 0.35 * rock
              : kind === "monocyte"
                ? 0.5 + 0.4 * rock
                : roll + n * 2,
            fade,
            lobes,
            n * 2.4 + t * 0.35,
          );
      };
      TOUCHING.forEach(([kind, a, off], n) => {
        // on arrival they drift down the stream to the coral cell, then each in turn
        // draws back and presses on it again
        const far =
            (core + SIZE[kind]) *
            // only the front row draws back, never more than two at once
            (off +
              (off > 1 ? 0 : 0.2 * sm(0.2, 1, Math.sin(t * 0.7 + n * 2.5)))),
          turn = a + 0.16 * Math.sin(t * 0.4 + n * 1.7),
          back = (1 - gather) * (2.5 + 0.5 * n);
        white(
          kind,
          [
            Math.cos(turn) * far - AX[0] * back,
            Math.sin(turn) * far - AX[1] * back,
            D + (off > 1 ? 1 : 0),
          ],
          n,
          t * 0.5,
          off > 1 ? 0.8 : 1,
          `at ${n}`,
        );
      });
      LANES.forEach(([side, speed, kinds], lane) =>
        kinds.forEach((kind, n) => {
          const z = wrap(
            ((n + lane / 2) / kinds.length) * LANE + t * speed - START,
            LANE,
          );
          white(
            kind,
            at3(z, side, R - SIZE[kind] * 0.9),
            n + lane,
            (z * 0.6) / SIZE[kind],
            ends(z, LANE),
            `lane ${lane} ${n}`,
          );
        }),
      );
      // red cells: fastest along the axis
      const along = Math.hypot(AX[0], AX[1]),
        ux = AX[0] / along,
        uy = AX[1] / along;
      let id = 2;
      for (const b of reds) {
        const speed = SPEED * (1 - 0.75 * (b.ring / R) ** 2),
          z = wrap(b.z + t * speed);
        const p = at3(z, b.a + 0.15 * Math.sin(t * 0.5 + b.w), b.d),
          [ox, oy, k] = onScreen(p, A.r * 2.5, A.r * 1.6),
          rad = b.r * k;
        // the stream parts in long curves round the cancer cell and its nest and
        // closes behind them; those far behind run straight, hidden by it
        const front = sm(D + 3, D - 2, p[2]);
        let x = ox,
          y = oy;
        if (front > 0) {
          // the side is the lane's own, from the resting place: it never changes
          const q = at3(0, b.a, b.d),
            side =
              ux * ((q[1] * fl) / q[2]) - uy * ((q[0] * fl) / q[2]) < 0
                ? -1
                : 1,
            clear = A.r * 2.1 + rad * 0.8,
            past = Math.abs(ux * (ox - hx) + uy * (oy - hy)),
            push =
              front *
              sm(clear * 7, 0, past) *
              soft(
                clear - side * (ux * (oy - hy) - uy * (ox - hx)),
                clear * 0.6,
              );
          x -= uy * side * push;
          y += ux * side * push;
        }
        const fade =
          ends(z) *
          // beside the words it comes up over about a second, however fast it runs
          (words ? sm(0, 1.2 * speed * along * k, x - rad - 0.47 * words) : 1) *
          Math.exp(-Math.max(0, p[2] - D - 0.5) / 6.5);
        if (fade > 0.06) seen?.(`red ${id}`, x, y, k);
        if (fade > 0.06)
          redCell(f, x, y, p[2], rad, b.w, b.ti + t * b.tw, id, fade);
        id++;
      }
      for (const b of streaks) {
        const z = wrap(b.z + t * SPEED * 1.5 * (1 - 0.7 * (b.d / R) ** 2)),
          p = at3(z, b.a, b.d),
          seen = whole(vx + (p[0] * fl) / p[2]);
        if (seen < 0.1) continue;
        fibre(
          f,
          cam,
          v,
          [at3(z, b.a, b.d), at3(z + b.l, b.a, b.d)],
          0.02,
          H.slate,
          0.5 * ends(z) * seen,
          [D, 9],
        );
      }
      wall(f, vx, vy, fl, P, shown);
      // on a phone the words lie below: the vein thins out above them, and nothing is drawn under them
      if (s.narrow && !s.band)
        for (let at = 0, j = 0; j < f.h; j++) {
          const left = 1 - sm(0.48 * s.H, 0.57 * s.H, ((j + 0.5) * 2) / SY);
          for (let i = 0; i < f.w; i++, at++) {
            if (left === 1) continue;
            f.lum[at]! *= left;
            f.cov[at]! *= left;
          }
        }
    },
    { fast: true },
  );
}

/**
 * The vessel wall does not move with the clock: once the view has stood for a
 * frame, each sample is worked out once and kept until the view changes. While
 * the view moves nothing is kept, which would only cost time.
 */
function createWall() {
  const out = (R + WALL) * (R + WALL),
    N = 9;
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
        if (near > out) continue;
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
            fu = along / 3.1 - Math.floor(along / 3.1),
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
            u = along / 5.2 + (row & 1) * 0.5 + 0.17 * Math.sin(row * 2.1),
            fu = u - Math.floor(u);
          const e =
              0.5 * Math.sqrt(Math.sin(Math.PI * fu)) - Math.abs(fv - 0.5),
            ridge = Math.exp(-((e / 0.035) ** 2)),
            nd = ((fu - 0.5) / 0.13) ** 2 + ((fv - 0.5) / 0.2) ** 2;
          // inward normal to the light: the lower wall catches it, the upper lies in shade
          const lit = 0.25 + 0.75 * Math.max(0, -(nx * LX + ny * LY + nz * LZ));
          light =
            (0.08 + 0.62 * ridge + (nd < 1 ? 0.45 * (1 - nd) + 0.15 : 0)) *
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
