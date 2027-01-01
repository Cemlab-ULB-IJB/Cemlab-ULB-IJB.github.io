/**
 * Cancer cell plasticity: one cell stays in place and flows from shape to shape
 * (round, cuboidal epithelial, mesenchymal spindle, stellate, amoeboid with
 * blebs, spread with a ruffled lamellipodium). Every shape is the same set of
 * parts with other numbers, so one body deforms and nothing fades. Four smaller
 * neighbours, in the family's other inks, each do one thing: crawl, bleb,
 * divide, squeeze through the matrix.
 */
import { clear, fibre, Hue as H, SX, SY, type Frame } from "../render.ts";
import {
  anchor,
  clamp,
  flat,
  LX,
  LY,
  LZ,
  mix,
  put,
  sm,
  stage,
  type Scene,
} from "./common.ts";

// Lengths in cell radii, angles in degrees clockwise from the right.
/** Trunk: half length, half width, corner, angle, thickness, bevel. */
type Trunk = [number, number, number, number, number, number];
/** Nucleus: x, y, half length, half width, angle. */
type Nucleus = [number, number, number, number, number];
/**
 * Process from the centre: angle, reach, radius at the root and at the tip,
 * thickness, sideways bend, length of the two prongs of a forked tip.
 */
type Limb = [number, number, number, number, number, number, number];

const LIMBS = 7;
/** Where each process sleeps inside the trunk. */
const SLOTS = [-20, 35, 100, 160, 215, 270, 320];
/** Where the numbers of the processes start. */
const FIRST = 19;

/**
 * `lean` moves the shape up and to the right of its place, away from the words;
 * `fan` is the radius of a lamellipodium; `blebs` how much the cell blebs.
 */
function shape(
  trunk: Trunk,
  nucleus: Nucleus,
  lean: [number, number],
  limbs: Record<number, Limb> = {},
  fan = 0,
  blebs = 0,
): number[] {
  return [
    ...trunk,
    ...nucleus,
    ...lean,
    fan,
    blebs,
    // direction of the lamellipodium; halves apart; solid chromatin; halves of the nucleus apart
    -16,
    0,
    0,
    0,
    ...SLOTS.flatMap((a, i) => limbs[i] ?? [a, 0.15, 0.2, 0.2, 1, 0, 0]),
  ];
}

const SHAPES = [
  // round
  shape([1, 1, 1, 0, 1, 1], [0.08, -0.04, 0.48, 0.44, 0], [0, 0]),
  // cuboidal epithelial
  shape(
    [0.98, 0.86, 0.26, -6, 0.9, 0.42],
    [0, 0.18, 0.44, 0.39, -6],
    [0.08, -0.05],
  ),
  // spindle: fine ends, a small fan at the leading one
  shape(
    [0.85, 0.35, 0.35, -23, 1, 0.35],
    [0, 0, 0.56, 0.23, -23],
    [0.55, -0.22],
    {
      0: [-23, 1.9, 0.3, 0.05, 0.9, -0.03, 0],
      3: [157, 1.9, 0.3, 0.02, 0.9, 0.04, 0],
      6: [337, 1.74, 0.02, 0.34, 0.3, 0, 0],
    },
  ),
  // stellate: uneven, curved, tapering protrusions, two of them forked
  shape([0.56, 0.5, 0.5, 0, 1, 0.5], [0.02, 0, 0.37, 0.31, 30], [0.4, -0.18], {
    0: [-22, 1.85, 0.34, 0.1, 1, 0.14, 0.46],
    1: [30, 1.4, 0.28, 0.06, 1, -0.18, 0],
    2: [102, 1.0, 0.26, 0.055, 1, 0.14, 0],
    3: [163, 1.45, 0.32, 0.06, 1, -0.13, 0],
    4: [214, 1.0, 0.22, 0.05, 1, 0.17, 0],
    5: [260, 1.4, 0.3, 0.095, 1, -0.12, 0.4],
    6: [322, 0.95, 0.22, 0.05, 1, 0.12, 0],
  }),
  // amoeboid: a round body with blebs that come and go
  shape(
    [0.74, 0.7, 0.7, 20, 1, 0.7],
    [-0.08, 0.08, 0.38, 0.33, 40],
    [0.25, -0.1],
    {},
    0,
    1,
  ),
  // flattened and spread: a thin fan ahead, body and nucleus at the back
  shape(
    [0.64, 0.54, 0.54, -25, 0.85, 0.54],
    [-0.1, 0.04, 0.42, 0.32, -25],
    [-0.15, 0.3],
    { 3: [158, 1.05, 0.28, 0.04, 0.6, 0.1, 0] },
    1.86,
  ),
];

/** Blebs of the amoeboid shape: angle, largest radius, place in the cycle. */
const BLEBS = [
  [-36, 0.4, 0],
  [16, 0.23, 0.43],
  [64, 0.33, 0.71],
  [118, 0.21, 0.14],
  [172, 0.28, 0.57],
  [236, 0.37, 0.29],
  [294, 0.22, 0.86],
] as const;
/** Fewer and rounder for the small blebbing neighbour, which seven would tear. */
const FEW = [
  [-55, 0.42, 0],
  [30, 0.31, 0.55],
  [125, 0.39, 0.28],
  [245, 0.34, 0.8],
] as const;
/** Half angle of the lamellipodium. */
const HALF = (64 * Math.PI) / 180;

/** Numbers of a neighbour's shape, by name. */
const [HX, HY, CORNER, TURN, , BEVEL, NX, NY, NA, NB, NTURN] = [
  0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
];
const FANR = 13,
  BLEB = 14,
  FANDIR = 15,
  SPLIT = 16,
  SOLID = 17,
  NSPLIT = 18;

function trunk(v: number[], hx: number, hy: number, turn = 0): void {
  v[HX] = hx;
  v[HY] = v[CORNER] = v[BEVEL] = hy;
  v[TURN] = v[NTURN] = turn;
}
function nucleus(
  v: number[],
  x: number,
  y: number,
  a: number,
  b: number,
): void {
  v[NX] = x;
  v[NY] = y;
  v[NA] = a;
  v[NB] = b;
}
function limb(v: number[], i: number, ...n: Limb): void {
  for (let j = 0; j < 7; j++) v[FIRST + i * 7 + j] = n[j]!;
}
const wave = (t: number, period: number): number =>
  Math.sin((t / period) * 2 * Math.PI);

/**
 * A neighbour: its ink and brightness; column, height and size (shares of the
 * window, of the anchor's radius) on a wide window, a band, a phone and a
 * band too short for a wide one: a tablet upright or on its side; and
 * what it does. `pose` writes its shape and returns how far it has moved, in
 * its own radii. `blebbing` is how much the coral cell is blebbing just now.
 */
interface Neighbour {
  hue: number;
  gain: number;
  wide: [number, number, number];
  band: [number, number, number];
  narrow: [number, number, number];
  mid: [number, number, number];
  side: [number, number, number];
  pose: (v: number[], t: number, blebbing: number) => [number, number];
}

/** In the order in which they come out of depth. */
const OTHERS: Neighbour[] = [
  // crawling: a ruffling fan in front, a tail that stretches and is pulled in
  {
    hue: H.teal,
    gain: 0.85,
    wide: [0.872, 0.25, 0.72],
    band: [0.23, 0.4, 0.62],
    narrow: [0.18, 0.43, 0.46],
    mid: [0.14, 0.38, 0.55],
    side: [0.14, 0.4, 0.55],
    pose(v, t) {
      const go = wave(t, 5.6),
        heading = -28,
        a = (heading * Math.PI) / 180;
      trunk(v, 0.6, 0.48, heading);
      v[FANR] = 1.5 + 0.16 * wave(t + 0.7, 5.6);
      v[FANDIR] = heading;
      nucleus(v, -0.12 * Math.cos(a), -0.12 * Math.sin(a), 0.4, 0.3);
      limb(
        v,
        3,
        heading + 180,
        1.35 + 0.65 * wave(t - 1, 5.6),
        0.3,
        0.05,
        0.7,
        0.08,
        0,
      );
      return [0.35 * go * Math.cos(a), 0.35 * go * Math.sin(a)];
    },
  },
  // blebbing; while the coral cell blebs it crawls off one large bleb instead
  {
    hue: H.slate,
    gain: 0.7,
    wide: [0.54, 0.22, 0.72],
    band: [0.42, 0.28, 0.66],
    narrow: [0.83, 0.455, 0.52],
    mid: [0.34, 0.17, 0.56],
    side: [0.34, 0.33, 0.62],
    pose(v, t, blebbing) {
      trunk(v, mix(0.66, 0.72, blebbing), mix(0.64, 0.56, blebbing), 150);
      // one solid nucleus at this size
      v[SOLID] = 1;
      v[BLEB] = 1 - blebbing;
      limb(
        v,
        0,
        150,
        1.05 * blebbing + 0.15,
        0.22,
        0.42 * blebbing + 0.1,
        1,
        0,
        0,
      );
      nucleus(v, -0.06, 0.06, 0.38, 0.34);
      return [0.08 * wave(t, 7), 0.06 * wave(t, 5)];
    },
  },
  // dividing: a plate of chromatin, two sets drawn apart, a furrow, two daughters
  {
    hue: H.deep,
    gain: 0.95,
    wide: [0.89, 0.85, 0.72],
    band: [0.88, 0.68, 0.66],
    narrow: [0.73, 0.56, 0.42],
    mid: [0.87, 0.17, 0.48],
    side: [0.9, 0.7, 0.48],
    pose(v, t) {
      const u = (t + 1.1) % 11.7,
        back = 1 - sm(8.2, 10.8, u),
        split = (0.92 * sm(3.2, 4.9, u) + 0.22 * sm(5, 7, u)) * back,
        plate = sm(1.6, 2.6, u) * (1 - sm(5, 6.2, u)),
        daughter = clamp(split),
        r = mix(1, 0.7, daughter);
      trunk(v, r, r, 8);
      v[SPLIT] = split;
      v[NSPLIT] = Math.max(0.46 * sm(2.8, 3.9, u) * back, split);
      v[SOLID] = plate;
      nucleus(
        v,
        0,
        0,
        mix(mix(0.46, 0.3, daughter), 0.17, plate),
        mix(mix(0.44, 0.29, daughter), 0.6, plate),
      );
      return [0, 0];
    },
  },
  // squeezing through a gap in the matrix, the nucleus deforming on the way
  {
    hue: H.pale,
    gain: 0.6,
    wide: [0.55, 0.875, 0.9],
    band: [0.52, 0.66, 0.78],
    narrow: [0.34, 0.555, 0.44],
    mid: [0.61, 0.16, 0.6],
    side: [0.89, 0.32, 0.6],
    pose(v, t) {
      const q = 0.5 + 0.5 * wave(t - 1, 9.4),
        front = mix(0.26, 0.7, q),
        rear = mix(0.7, 0.26, q),
        pinch = 1 - Math.abs(2 * q - 1);
      trunk(v, 0.14, 0.11, SQUEEZE);
      limb(v, 0, SQUEEZE, mix(0.75, 1.4, q), 0.07, front, 0.9, 0, 0);
      limb(v, 1, SQUEEZE + 180, mix(1.4, 0.75, q), 0.07, rear, 0.9, 0, 0);
      const along = mix(-1.25, 1.25, sm(0.15, 0.85, q)),
        a = (SQUEEZE * Math.PI) / 180;
      nucleus(
        v,
        along * Math.cos(a),
        along * Math.sin(a),
        mix(0.3, 0.55, pinch),
        mix(0.28, 0.1, pinch),
      );
      return [0, 0];
    },
  },
];
/** Direction of the squeeze. */
const SQUEEZE = 0;

const HOLD = 2.4,
  FLOW = 1.5,
  STEP = HOLD + FLOW;
/** Where the loop stands on arrival, and with time stopped: half way from epithelial to spindle. */
const REST = STEP + HOLD + 0.62 * FLOW;

let heights = new Float32Array(0),
  tones = heights;

export function plasticity(): Scene {
  const st = stage();
  const p = SHAPES[0]!.slice(),
    others = OTHERS.map(() => SHAPES[0]!.slice());
  // segments: both ends and both radii; per process: how many, thickness and box
  const SEG = new Float32Array((LIMBS + 1) * 5 * 6),
    BOX = new Float32Array((LIMBS + 1) * 6),
    // blebs standing out this frame: x, y, radius
    B = new Float32Array(BLEBS.length * 3);
  let t0 = 0;

  /** Lays out the processes; returns how many, and how far the farthest reaches. */
  function limbs(p: number[], t: number): [number, number] {
    let n = 0,
      seg = 0,
      ext = 0;
    for (let at = FIRST, i = 0; at < p.length; at += 7, i++) {
      // one asleep in the trunk changes nothing worth drawing
      if (p[at + 1]! < 0.2) continue;
      const a = (p[at]! * Math.PI) / 180,
        len = p[at + 1]! * (1 + 0.04 * Math.sin(t * 1.7 + i * 2.3)),
        r0 = p[at + 2]!,
        r1 = p[at + 3]!,
        bend = (p[at + 5]! + 0.03 * Math.sin(t * 1.1 + i * 1.9)) * len,
        fork = p[at + 6]!,
        ex = Math.cos(a) * len,
        ey = Math.sin(a) * len,
        // control point of the curve
        mx = ex / 2 - Math.sin(a) * bend * 2,
        my = ey / 2 + Math.cos(a) * bend * 2,
        parts = 3,
        from = seg;
      let x = 0,
        y = 0,
        lx = 0,
        rx = 0,
        ly = 0,
        ry = 0;
      const add = (
        ax: number,
        ay: number,
        bx: number,
        by: number,
        ra: number,
        rb: number,
      ) => {
        SEG.set([ax, ay, bx, by, ra, rb], seg++ * 6);
        const m = Math.max(ra, rb) + 0.15;
        lx = Math.min(lx, ax - m, bx - m);
        rx = Math.max(rx, ax + m, bx + m);
        ly = Math.min(ly, ay - m, by - m);
        ry = Math.max(ry, ay + m, by + m);
      };
      for (let i = 1; i <= parts; i++) {
        const u = i / parts,
          v = 2 * u * (1 - u),
          nx = v * mx + u * u * ex,
          ny = v * my + u * u * ey;
        add(x, y, nx, ny, mix(r0, r1, (i - 1) / parts), mix(r0, r1, u));
        x = nx;
        y = ny;
      }
      if (fork > 0.03) {
        const dir = Math.atan2(ey - my, ex - mx);
        for (const side of [-0.6, 0.55])
          add(
            x,
            y,
            x + Math.cos(dir + side) * fork,
            y + Math.sin(dir + side) * fork,
            r1,
            r1 * 0.35,
          );
      }
      BOX.set([seg - from, p[at + 4]!, lx, rx, ly, ry], n++ * 6);
      ext = Math.max(ext, len + Math.max(r1, fork));
    }
    return [n, ext];
  }

  /** Each bleb swells quickly and is taken back slowly, one after another. */
  function blebs(p: number[], t: number, few: boolean): number {
    const amount = p[BLEB]!;
    let n = 0;
    if (amount > 0.02)
      for (const [deg, size, phase] of few ? FEW : BLEBS) {
        const u = (t / (few ? 4 : 2.6) + phase) % 1,
          g = few
            ? sm(0, 0.2, u) * (1 - sm(0.45, 0.7, u))
            : u < 0.3
              ? sm(0, 0.3, u)
              : 1 - sm(0.3, 1, u),
          a = (deg * Math.PI) / 180,
          d = amount * (few ? 0.4 + 0.46 * g : 0.6 + 0.34 * g);
        B[n++] = Math.cos(a) * d;
        B[n++] = Math.sin(a) * d;
        B[n++] = size * amount * (few ? 0.6 + 0.4 * g : 0.65 + 0.35 * g);
      }
    return n;
  }

  /**
   * One cell of shape `p` and radius `R` at (cx, cy), in `hue`, as bright as
   * `gain`, `shown` of the way out of depth. Only its own box is touched.
   */
  function cell(
    f: Frame,
    p: number[],
    cx: number,
    cy: number,
    R: number,
    t: number,
    hue: number,
    gain: number,
    shown: number,
    few = false,
  ): void {
    const hx = p[HX]!,
      hy = p[HY]!,
      corner = p[CORNER]!,
      turn = p[TURN]!,
      thick = p[4]!,
      bevel = p[BEVEL]!,
      nx = p[NX]!,
      ny = p[NY]!,
      na = p[NA]!,
      nb = p[NB]!,
      nturn = p[NTURN]!,
      fan = p[FANR]!,
      split = p[SPLIT]!,
      solid = p[SOLID]!,
      apart = p[NSPLIT]!;
    const rad = Math.PI / 180,
      ca = Math.cos(turn * rad),
      sa = Math.sin(turn * rad),
      cn = Math.cos(nturn * rad),
      sn = Math.sin(nturn * rad),
      fc = Math.cos(p[FANDIR]! * rad),
      fs = Math.sin(p[FANDIR]! * rad),
      hc = Math.cos(HALF),
      hs = Math.sin(HALF),
      K = 0.13,
      [n, far] = limbs(p, t),
      nb3 = blebs(p, t, few);
    const reach = Math.max(
      Math.hypot(hx + split, hy),
      far,
      fan * 1.1,
      nb3 ? 1.5 : 0,
    );
    const ext = (reach + 0.15) * R,
      x0 = Math.max(0, Math.floor((cx - ext) * SX)),
      x1 = Math.min(f.w - 1, Math.ceil((cx + ext) * SX)),
      y0 = Math.max(0, Math.floor(((cy - ext) * SY) / 2)),
      y1 = Math.min(f.h - 1, Math.ceil(((cy + ext) * SY) / 2)),
      w = x1 - x0 + 1,
      size = w * (y1 - y0 + 1);
    if (size <= 0) return;
    if (heights.length < size) {
      heights = new Float32Array(size);
      tones = new Float32Array(size);
    }
    for (let j = y0, k = 0; j <= y1; j++) {
      const y = (((j + 0.5) * 2) / SY - cy) / R;
      for (let i = x0; i <= x1; i++, k++) {
        const x = ((i + 0.5) / SX - cx) / R;
        // the trunk, a rounded box, as a signed distance
        // mirrored about the middle when the cell is dividing
        const qx = Math.abs(Math.abs(x * ca + y * sa) - split) - hx + corner,
          qy = Math.abs(y * ca - x * sa) - hy + corner;
        let d =
            (qx > 0 && qy > 0
              ? Math.sqrt(qx * qx + qy * qy)
              : Math.max(qx, qy)) - corner,
          round = bevel,
          z = thick,
          seg = 0;
        // processes melt into it, each bringing its own radius and thickness
        for (let o = 0; o < n * 6; o += 6) {
          const parts = BOX[o]!;
          if (
            x < BOX[o + 2]! ||
            x > BOX[o + 3]! ||
            y < BOX[o + 4]! ||
            y > BOX[o + 5]!
          ) {
            seg += parts * 6;
            continue;
          }
          let di = 9,
            r = 0;
          for (let c = 0; c < parts; c++, seg += 6) {
            const ax = SEG[seg]!,
              ay = SEG[seg + 1]!,
              ex = SEG[seg + 2]! - ax,
              ey = SEG[seg + 3]! - ay,
              u = clamp(
                ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey + 1e-6),
              ),
              ri = mix(SEG[seg + 4]!, SEG[seg + 5]!, u),
              dx = x - ax - ex * u,
              dy = y - ay - ey * u,
              dc = Math.sqrt(dx * dx + dy * dy) - ri;
            if (dc < di) {
              di = dc;
              r = ri;
            }
          }
          const m = clamp(0.5 + (0.5 * (d - di)) / K);
          if (m <= 0) continue;
          d = mix(d, di, m) - K * m * (1 - m);
          round = mix(round, r, m);
          z = mix(z, BOX[o + 1]!, m);
        }
        // the surface crawls a little
        if (d > -0.15 && d < 0.1)
          d += 0.022 * Math.sin(x * 7 + t * 1.6) * Math.sin(y * 8 - t * 1.2);
        let h = 0,
          tone = 0;
        if (d < 0) {
          const a = Math.max(0.05, round),
            in_ = Math.min(a, -d);
          h = z * Math.sqrt(in_ * (2 * a - in_));
          tone = mix(0.72, 1, clamp(h * 1.5));
        }
        // the lamellipodium: a thin sheet with a bright, rippling front
        if (fan > 0.05 && h < 0.17) {
          const u = x * fc + y * fs,
            v = y * fc - x * fs,
            rho = Math.sqrt(u * u + v * v),
            side = Math.abs(v);
          if (rho < fan * 1.15) {
            // the sine of the angle from the middle of the fan stands in for the angle
            const a = v / (rho + 1e-6),
              edge =
                fan *
                (1 -
                  0.33 * a * a * a * a +
                  (rho > fan * 0.5
                    ? 0.045 * Math.sin(a * 15 + t * 2.6) +
                      0.03 * Math.sin(a * 27 - t * 3.7)
                    : 0)),
              along = clamp(side * hs + u * hc, 0, edge),
              ex = side - hs * along,
              ey = u - hc * along,
              off = Math.sqrt(ex * ex + ey * ey),
              ds = Math.max(rho - edge, hc * side - hs * u > 0 ? off : -off);
            if (ds < 0) {
              const front = rho - edge,
                // from beside the body to behind the front, with one soft fold
                sheet =
                  mix(0.55, 0.36, sm(0.6, fan - 0.4, rho)) +
                  0.09 * Math.max(0, 1 - Math.abs(front + 0.55) / 0.16);
              h = Math.max(h, 0.17 * Math.sqrt(Math.min(1, -ds / 0.12)));
              // a negative tone is a light of its own, whatever the slope
              tone =
                front > -0.15
                  ? -0.95
                  : front > -0.32
                    ? -0.3
                    : -mix(0.7, sheet, sm(0, 0.3, d));
            }
          }
        }
        for (let o = 0; o < nb3; o += 3) {
          const dx = x - B[o]!,
            dy = y - B[o + 1]!,
            r = B[o + 2]!,
            in_ = r * r - dx * dx - dy * dy;
          // round domes standing out from the body, which keeps its middle
          if (in_ <= 0 || d < -0.2) continue;
          const hb = Math.sqrt(in_);
          if (hb > h) {
            h = hb;
            tone = few ? 0.95 : 1.25;
          } else if (!few && h - hb < 0.07) tone = 0.5;
        }
        if (h > 0) {
          const ux = x - nx,
            uy = y - ny,
            along = ux * cn + uy * sn,
            u = (apart > 0.01 ? Math.abs(along) - apart : along) / na,
            v = (uy * cn - ux * sn) / nb,
            nd = u * u + v * v;
          // the cytoplasm stays below the pale inside of the nucleus
          if (tone > 0) tone *= 0.8;
          if (nd < 1) {
            h += 0.14 * Math.sqrt(1 - nd);
            // a dark envelope round a pale inside with one nucleolus
            // condensed chromosomes are solid
            tone =
              nd > 0.52 + 0.48 * solid
                ? 0.14
                : solid < 0.5 && (u - 0.2) ** 2 + (v + 0.1) ** 2 < 0.06
                  ? -0.4
                  : -1;
          }
        }
        heights[k] = h * R;
        tones[k] = tone;
      }
    }
    const grain = 4 / R,
      // evens the light where shadow would leave a hollow: the star, the body behind a fan, the small blebbing cell
      even = few ? 0.5 : hue === H.coral ? 0.75 * (1 - sm(0.6, 0.72, hx)) : 0;
    for (let j = y0, k = 0; j <= y1; j++)
      for (let i = x0; i <= x1; i++, k++) {
        const h = heights[k]!,
          at = j * f.w + i,
          z = -R - h;
        if (h <= 0 || z >= f.z[at]!) continue;
        const gx =
            ((i < x1 ? heights[k + 1]! : 0) - (i > x0 ? heights[k - 1]! : 0)) /
            (2 / SX),
          gy =
            ((j < y1 ? heights[k + w]! : 0) - (j > y0 ? heights[k - w]! : 0)) /
            (4 / SY);
        // the same light, rim and grain as a body
        const x = (i + 0.5) / SX - cx,
          y = ((j + 0.5) * 2) / SY - cy,
          vx =
            -gx +
            0.14 * Math.sin(x * grain + t * 0.3) * Math.cos(y * grain * 1.25),
          vy =
            -gy +
            0.14 * Math.cos(y * grain - t * 0.2) * Math.sin(x * grain * 1.25),
          l = 1 / Math.sqrt(vx * vx + vy * vy + 1);
        const dif = Math.max(0, (vx * LX + vy * LY - LZ) * l),
          rim = Math.max(0, (vx * 0.8 + vy * 0.35 - 0.45) * l),
          fz = 1 - l,
          lum =
            0.11 +
            dif * 0.8 +
            rim * rim * 0.4 +
            fz * fz * fz * 0.16 +
            dif ** 10 * 0.5;
        const tone = tones[k]!,
          out =
            tone < 0 ? -tone : Math.min(1, mix(lum, 0.75, even) * tone * 1.1);
        put(f, at, out * gain * (0.35 + 0.65 * shown), z, hue, shown, 1);
      }
  }

  return (f, t, vw) => {
    clear(f);
    const s = st(f, vw),
      k = s.k,
      A = anchor(s.W, s.H, s.band);
    // the loop starts over whenever the cell is round again before an arrival
    if (k < 0.02) t0 = t;
    // round at both borders of the stop, changing between them
    const w = sm(0.04, 0.5, k) * (1 - sm(0.86, 0.99, k));
    const at = REST + Math.max(0, t - t0 - 4),
      n = Math.floor(at / STEP),
      a = SHAPES[n % SHAPES.length]!,
      b = SHAPES[(n + 1) % SHAPES.length]!,
      flow = sm(HOLD, STEP, at - n * STEP);
    for (let i = 0; i < p.length; i++)
      p[i] = mix(SHAPES[0]![i]!, mix(a[i]!, b[i]!, flow), w);
    const R =
        A.r *
        (1 + (s.band ? 0.06 : 0.18) * w) *
        (1 + 0.018 * Math.sin(t * 1.9)),
      // a phone has its words below and its edges close: no lean to the right
      cx = A.x + (s.narrow ? 0.25 * Math.min(0, p[11]!) : p[11]!) * R,
      cy = A.y + p[12]! * R;
    if (s.narrow) {
      for (let at = FIRST + 1; at < p.length; at += 7) p[at]! *= 0.85;
      p[FANR]! *= 0.92;
    }
    // the neighbours run on a clock that is the coral cell's once it has set off
    const tau = t - t0 + REST - 4,
      blebbing =
        (n % SHAPES.length === 4 ? 1 - flow : 0) +
        ((n + 1) % SHAPES.length === 4 ? flow : 0);
    const cells = [
      { v: p, x: cx, y: cy, R, hue: H.coral as number, gain: 1, shown: 1 },
    ];
    OTHERS.forEach((o, i) => {
      const place = s.narrow
          ? o.narrow
          : !s.band
            ? o.wide
            : s.W > 2.1 * s.H // where `anchor` calls a band wide
              ? o.band
              : s.W > 1.3 * s.H
                ? o.side
                : o.mid,
        // one after another on arrival, and gone before the next stop
        // (the head of a page shows the whole company from the start)
        shown = s.band
          ? 1
          : sm(0.16 + 0.05 * i, 0.42 + 0.05 * i, k) * (1 - sm(0.84, 0.95, k));
      if (shown < 0.02) return;
      let [px, py, scale] = place;
      // a squarer window: the logo is wide beside the slate cell, the edge near the crawler
      if (place === o.wide && s.W < 1.5 * s.H)
        px = o.hue === H.slate ? 0.57 : o.hue === H.teal ? 0.85 : px;
      if (s.band && s.narrow && o.hue === H.slate) scale = 0.46;
      const v = others[i]!;
      for (let j = 0; j < v.length; j++) v[j] = SHAPES[0]![j]!;
      const [dx, dy] = o.pose(v, tau, blebbing),
        size = A.r * scale * (0.45 + 0.55 * shown);
      cells.push({
        v,
        x: px * s.W + dx * size,
        y: py * s.H + dy * size,
        R: size,
        hue: o.hue,
        gain: o.gain,
        shown,
      });
    });
    // the nearest cell reaches for the pointer, less far towards the words
    let near: (typeof cells)[number] | undefined;
    if (s.on > 0.01) {
      let best = 1e9;
      for (const c of cells) {
        const d = Math.hypot(s.mx - c.x, s.my - c.y);
        if (d < best) ((best = d), (near = c));
      }
      const c = near!,
        dx = s.mx - c.x,
        far = Math.min(dx < 0 ? 1.15 : 1.75, best / c.R) * s.on;
      c.v.push(
        (Math.atan2(s.my - c.y, dx) * 180) / Math.PI,
        far,
        0.3,
        0.1,
        0.75,
        0,
        0,
      );
    }
    for (const c of cells)
      cell(
        f,
        c.v,
        c.x - s.px * 3,
        c.y - s.py * 3,
        c.R,
        t,
        c.hue,
        c.gain,
        c.shown,
        c.hue === H.slate,
      );
    if (near) near.v.length = SHAPES[0]!.length;
    const [cam, v] = flat(s, 400);
    // the gap in the matrix that the pale cell squeezes through
    const pale = cells.find((c) => c.hue === H.pale);
    if (pale) {
      const a = (SQUEEZE * Math.PI) / 180;
      // two walls of nearly parallel fibres across the path, one opening between
      for (const side of [-1, 1])
        for (const at of [-0.24, 0, 0.24])
          fibre(
            f,
            cam,
            v,
            Array.from({ length: 10 }, (_, i) => {
              const u = i / 9,
                across = side * (0.17 + 0.68 * u) * pale.R,
                along = at * pale.R;
              return [
                pale.x + along * Math.cos(a) - across * Math.sin(a),
                pale.y + along * Math.sin(a) + across * Math.cos(a),
                0,
              ];
            }),
            0.8,
            H.dim,
            pale.shown,
            null,
          );
    }
  };
}
