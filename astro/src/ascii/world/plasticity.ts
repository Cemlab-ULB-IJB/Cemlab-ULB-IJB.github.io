/**
 * Cancer cell plasticity: a crowd of cells in depth, each passing through
 * round, spindle, branched and spread states. The change starts in the coral
 * cell and travels outwards: the nearest follow, the far ones are still as
 * they were. The neighbours touch the coral cell and give way as it changes.
 */
import { clear, Hue as H } from "../render.ts";
import { anchor, clamp, part, rng, sm, stage, type Scene } from "./common.ts";
import { between, draw, N, type Outline } from "./morph.ts";

const TAU = 2 * Math.PI;
/**
 * Seconds from each state to the next, and how fast the shape is still moving
 * (states per second) as it passes each: it slows into a state and never stops.
 * Round is passed through quickly.
 */
const SPAN = [3.4, 4.6, 4.6, 3.4],
  PACE = [0.28, 0.05, 0.05, 0.05],
  LOOP = SPAN.reduce((a, b) => a + b);
/** Seconds the wave takes to travel one coral cell radius. */
const LAG = 0.45;
const SPINDLE = 1,
  BRANCHED = 2,
  SPREAD = 3;

const near = (a: number, at: number): number =>
  Math.atan2(Math.sin(a - at), Math.cos(a - at));
/** An outline of the area of a circle of radius 1: a cell moves its body, it does not swell. */
const table = (r: (a: number) => number): Outline => {
  const out = Float32Array.from({ length: N }, (_, i) =>
      r((i / N) * TAU - Math.PI),
    ),
    size = Math.sqrt(out.reduce((sum, v) => sum + v * v, 0) / N);
  return out.map((v) => v / size);
};
/** A process that tapers from the body to its tip. */
const arm = (a: number, at: number, length: number, width: number): number =>
  length * Math.exp(-((near(a, at) / width) ** 2));
const oval = (a: number, long: number, short: number, p = 2): number =>
  (Math.abs(Math.cos(a) / long) ** p + Math.abs(Math.sin(a) / short) ** p) **
  (-1 / p);
const ROUND = table(() => 1);

/** Blunt processes round a small body. */
const branched = (a: number, arms: number[][]): number =>
  arms.reduce(
    // flat-topped, so that an arm ends blunt
    (r, [at, len, w]) => r + len! * Math.exp(-((near(a, at!) / w!) ** 4)),
    0.7,
  );

/**
 * A crawling cell, heading along angle 0: a fan wider than it is long with a
 * softly waved front, the nucleus well behind the middle, a short concave back.
 */
function spread(a: number, wide: number, p: number): number {
  const front = Math.cos(a) > 0,
    x = Math.abs(Math.cos(a) / (front ? 0.95 : 0.72)),
    y = Math.abs(Math.sin(a) / wide);
  return (
    (x ** 3 + y ** 3) ** (-1 / 3) *
    (1 - 0.5 * Math.exp(-((near(a, Math.PI) / 0.75) ** 2))) *
    (1 + 0.05 * Math.sin(5 * a + p) * Math.exp(-((near(a, 0) / 1.3) ** 4)))
  );
}

/** One cell's own four shapes and the way its processes curve. */
function genes(q: () => number) {
  const p1 = q() * TAU,
    p2 = q() * TAU,
    uneven = (a: number) =>
      1 + 0.045 * Math.sin(2 * a + p1) + 0.03 * Math.sin(3 * a + p2),
    own = (r: (a: number) => number) => table((a) => r(a) * uneven(a));
  const n = q() < 0.65 ? 3 : 4,
    arms = Array.from({ length: n }, (_, i) => [
      ((i + (q() - 0.5) * 0.35) / n) * TAU,
      0.6 + q() * 0.25,
      0.36 + q() * 0.05,
    ]);
  const long = 1.4 + q() * 0.25,
    fore = 0.22 + q() * 0.18,
    aft = 0.18 + q() * 0.18,
    wide = 1.6 + q() * 0.25;
  const shapes = [
    own(() => 1),
    own(
      (a) =>
        oval(a, long, 0.58) +
        arm(a, 0, fore, 0.28) +
        arm(a, Math.PI, aft, 0.26),
    ),
    own((a) => branched(a, arms)),
    own((a) => spread(a, wide, p1)),
  ];
  return { shapes, curve: q() < 0.5 ? -1 : 1 };
}
type Genes = ReturnType<typeof genes>;

/** Back to the area of a circle of radius 1, after outlines have been mixed. */
function level(out: Outline): void {
  const size = Math.sqrt(out.reduce((s, v) => s + v * v, 0) / N);
  for (let i = 0; i < N; i++) out[i]! /= size;
}

/**
 * Writes the outline of a cell `sec` seconds into its loop into `out`; returns
 * how far its processes bend.
 */
function pose(out: Outline, g: Genes, sec: number, much = 1): number {
  let u = ((sec % LOOP) + LOOP) % LOOP,
    from = 0;
  while (u >= SPAN[from]!) u -= SPAN[from++]!;
  const T = SPAN[from]!,
    to = (from + 1) % SPAN.length,
    v = u / T,
    w = 1 - v,
    // from 0 to 1, leaving and arriving at the states' pace without a jerk, so
    // that it stays near a state longer than a cubic does
    flow =
      v ** 3 * (10 - 15 * v + 6 * v * v) +
      T * PACE[from]! * v * w ** 3 * (1 + 3 * v) -
      T * PACE[to]! * w * v ** 3 * (1 + 3 * w),
    share = (state: number) =>
      (from === state ? 1 - flow : 0) + (to === state ? flow : 0);
  between(out, g.shapes[from]!, g.shapes[to]!, flow);
  if (much < 1) between(out, ROUND, out, much);
  // halfway between two outlines of one area is a smaller one: no shrinking
  level(out);
  return g.curve * 0.12 * (share(SPINDLE) + share(BRANCHED));
}

interface Place {
  x: number;
  y: number;
  r: number;
  d: number;
  a: number;
  b: number;
  g: Genes;
}

const inkOf = (b: number): number =>
  b < 0.4 ? H.teal : b < 0.68 ? H.deep : b < 0.86 ? H.slate : H.pale;

/** Cells thrown until the window is full: denser away from the words. */
function crowd(
  W: number,
  H_: number,
  narrow: boolean,
  band: boolean,
  A: { x: number; y: number; r: number },
): Place[] {
  const q = rng(7),
    left = narrow ? -0.02 * W : 0.47 * W,
    top = narrow ? 0.09 * H_ : 0.02 * H_,
    // a squarish band has its title beside the lower cells
    tall = narrow ? 0.4 * H_ : (band && W < 1.7 * H_ ? 0.7 : 0.96) * H_,
    // few enough to be read one by one; on a phone or a band fewer and larger
    // (the still drawn without JavaScript has a coarse grid)
    few = narrow || band || W <= 150,
    size = few ? 1.15 : 1,
    most = Math.round(
      clamp(
        ((W - left) * tall) / (A.r * A.r * (few ? 11 : 2.6)),
        7,
        few ? 20 : 40,
      ),
    ),
    P: Place[] = [];
  /** The gap from a place to the nearest cell, less than 0 where there is no room. */
  const room = (x: number, y: number, r: number, d: number): number => {
    // neighbours come close to the coral cell; only deep ones go behind it
    if (Math.hypot(x - A.x, y - A.y) < A.r * (d === 2 ? 1.2 : 1.6) + r * 0.85)
      return -1;
    // none between the coral cell and the end of the words beside it
    if (!narrow && x < A.x && y > A.y - 2.2 * A.r && y < A.y + 1.3 * A.r)
      return -1;
    // clear of the words, and the bright ones of the dots at the right edge;
    // the far ones stay further off the words
    if (!narrow && x - r * 1.75 < (d === 2 ? 0.5 * W : left)) return -1;
    if (!narrow && d < 2 && x + r * 1.3 > 0.98 * W) return -1;
    let gap = 1e9;
    for (const o of P) {
      const apart = o.d === d ? 1.18 : d === 2 || o.d === 2 ? 0.95 : 1.02;
      gap = Math.min(gap, Math.hypot(o.x - x, o.y - y) - (o.r + r) * apart);
    }
    return gap;
  };
  // front first, then the middle, then the back; a layer with no room left
  // hands over to the next
  for (let full = 0; P.length < most && full < 3;) {
    const d = Math.max(
        full,
        few || P.length < most * 0.4 ? 0 : P.length < most * 0.72 ? 1 : 2,
      ),
      r = A.r * size * [1, 0.84, 0.74][d]! * (0.88 + 0.24 * q());
    // few far ones: half seen behind the others, they read as camouflage
    if (d === 2 && P.filter((p) => p.d === 2).length >= most / 4) break;
    // the emptiest of a few random places: no large hole, and no grid
    let x = 0,
      y = 0,
      best = -1;
    for (let n = 0, found = 0; n < 2000 && found < 8; n++) {
      const u = left + (1.02 * W - left) * q(),
        v = top + tall * q(),
        gap = room(u, v, r, d);
      if (gap < 0) continue;
      found++;
      if (gap > best) [x, y, best] = [u, v, gap];
    }
    if (best < 0) {
      full = d + 1;
      continue;
    }
    // never the ink of the two nearest
    const close = [...P]
      .sort(
        (a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y),
      )
      .slice(0, 2)
      .map((o) => inkOf(o.b));
    let b = q();
    for (let i = 0; i < 9 && close.includes(inkOf(b)); i++) b = q();
    P.push({ x, y, r, d, a: q(), b, g: genes(q) });
  }
  return P;
}

export function plasticity(): Scene {
  const st = stage(),
    shape = new Float32Array(N),
    lead = new Float32Array(N),
    coral = genes(rng(4));
  // the leader branches in three even arms, so that the state is unmistakable
  coral.shapes[SPREAD] = table((a) => spread(near(a, -0.9), 1.8, 2));
  coral.shapes[BRANCHED] = table((a) =>
    branched(
      a,
      [0, 1, 2].map((i) => [(i * TAU) / 3, 0.95, 0.38]),
    ),
  );
  let places: Place[] = [],
    made = "",
    t0 = 0,
    last = -1e9,
    held = 1;
  return (f, t, vw) => {
    clear(f);
    const s = st(f, vw),
      k = s.k,
      A = anchor(s.W, s.H, s.band),
      grow = sm(0.03, 0.4, k) * (1 - sm(0.86, 0.99, k));
    if (made !== `${s.W} ${s.H} ${s.band}`) {
      made = `${s.W} ${s.H} ${s.band}`;
      places = crowd(s.W, s.H, s.narrow, s.band, A);
    }
    // the wave starts over whenever the cell is round again before an arrival
    if (k < 0.02) t0 = t;
    // the crowd steps back while the next stop takes the window; coming back
    // from there it stays back until that drawing has shrunk away
    const full = s.band ? 1 : 1 - 0.4 * sm(0.82, 0.98, k),
      gap = t - last;
    last = t;
    if (gap > 0.3 && k > 0.95) held = 0;
    else held = gap > 0 ? Math.min(full, held + gap * 0.6) : full;
    // in seconds; time 0 is a spindle
    const now = t - t0 + SPAN[0]!;
    const bend = pose(lead, coral, now);
    between(lead, ROUND, lead, grow);
    level(lead);
    if (s.on > 0.01) {
      // the coral cell reaches for the pointer
      const to = Math.atan2(s.my - A.y, s.mx - A.x) + 0.35 * grow;
      for (let i = 0; i < N; i++)
        lead[i]! += s.on * arm((i / N) * TAU - Math.PI, to, 0.9, 0.24);
    }
    const R = A.r * (1 + 0.22 * grow),
      turn = -0.35 * grow;
    draw(
      f,
      {
        x: A.x,
        y: A.y,
        z: -2 * A.r,
        r: R,
        ang: turn,
        bend: bend * grow,
        shape: lead,
        hue: H.coral,
        gain: 1,
        id: 1,
        seed: 2,
      },
      t,
    );
    places.forEach((p, i) => {
      let dx = p.x - A.x,
        dy = p.y - A.y;
      const dist = Math.hypot(dx, dy) / A.r,
        // they come in by size, nearest first
        shown = s.band ? 1 : sm(0, 0.12 + dist * 0.014, k);
      if (shown < 0.2) return;
      const curve = pose(
        shape,
        p.g,
        now - dist * LAG - (p.a - 0.5) * 0.2,
        // the far ones change less, and stay calm behind the rest
        p.d === 2 ? 0.5 : 1,
      );
      const r = p.r * shown * (0.7 + 0.3 * held);
      // the coral cell's outline pushes those around it, and lets them back
      if (p.d < 2) {
        const at = (near(Math.atan2(dy, dx), turn) + Math.PI) / TAU,
          need = lead[Math.floor(at * N) % N]! * R + r * 0.8,
          d = dist * A.r;
        if (d < need) {
          dx *= need / d;
          dy *= need / d;
        }
      }
      const x = A.x + dx + Math.sin((t * TAU) / 16 + p.a * 9) * p.r * 0.14,
        y = A.y + dy + Math.cos((t * TAU) / 8 + p.b * 9) * p.r * 0.1,
        [px, py] = part(s, x, y, A.r * 2.5, A.r * 0.7),
        lit =
          s.on *
          Math.exp(-(((s.mx - x) ** 2 + (s.my - y) ** 2) / (9 * A.r * A.r))),
        hue = inkOf(p.b);
      draw(
        f,
        {
          // never pushed on to the words
          x: s.narrow
            ? x + px
            : clamp(
                x + px,
                (p.d === 2 ? 0.5 : 0.47) * s.W + r * 1.75,
                p.d === 2 ? s.W : 0.98 * s.W - r * 1.3,
              ),
          y: s.narrow ? Math.min(y + py, 0.54 * s.H - r * 1.4) : y + py,
          z: [-0.2, 1.4, 3.2][p.d]! * A.r + p.a * A.r * 0.3,
          r,
          ang: p.a * TAU + Math.sin((t * TAU) / 16 + p.b * 6) * 0.2,
          bend: curve,
          shape,
          hue,
          // teal and cream are light inks: held down under the coral cell
          gain:
            [1.2, 1.02, 0.62][p.d]! *
            (hue === H.teal ? 0.9 : hue === H.pale ? 0.8 : 1) *
            (1 + 0.35 * lit) *
            (0.3 + 0.7 * held),
          id: i + 2,
          // on paper coverage is weight: the crowd lighter than the leader
          cov: [0.65, 0.5, 0.1][p.d]!,
          seed: p.b * 9,
        },
        t,
      );
    });
  };
}
