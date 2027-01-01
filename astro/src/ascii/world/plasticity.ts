/**
 * Cancer cell plasticity: one cell stays in place and flows from shape to shape
 * (round, cuboidal epithelial, mesenchymal spindle, stellate, amoeboid with
 * blebs, spread with a ruffled lamellipodium). Every shape is the same set of
 * parts with other numbers, so one body deforms and nothing fades.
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
  part,
  put,
  rng,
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
const FIRST = 17;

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
    [-0.32, 0.3],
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
/** Direction and half angle of the lamellipodium. */
const FAN = (-16 * Math.PI) / 180,
  HALF = (64 * Math.PI) / 180;

const HOLD = 2.4,
  FLOW = 1.5,
  STEP = HOLD + FLOW;
/** Where the loop stands on arrival, and with time stopped: half way from epithelial to spindle. */
const REST = STEP + HOLD + 0.62 * FLOW;

let heights = new Float32Array(0),
  tones = heights;

export function plasticity(): Scene {
  const st = stage(),
    q = rng(11);
  // loose matrix: place beside the cell in radii, length, slope, phase
  const fib = Array.from({ length: 6 }, (_, i) => ({
    x: -0.6 + q() * 5,
    y: (i < 3 ? -2.6 : 1.5) + q() * 1.3,
    len: 1.8 + q() * 2.2,
    sl: q() * 0.6 - 0.4,
    ph: q() * 6,
  }));
  const p = SHAPES[0]!.slice();
  // segments: both ends and both radii; per process: how many, thickness and box
  const SEG = new Float32Array((LIMBS + 1) * 5 * 6),
    BOX = new Float32Array((LIMBS + 1) * 6),
    // blebs standing out this frame: x, y, radius
    B = new Float32Array(BLEBS.length * 3);
  let t0 = 0;

  /** Lays out the processes; returns how many, and how far the farthest reaches. */
  function limbs(t: number): [number, number] {
    let n = 0,
      seg = 0,
      ext = 0;
    for (let at = FIRST; at < p.length; at += 7, n++) {
      const a = (p[at]! * Math.PI) / 180,
        len = p[at + 1]! * (1 + 0.04 * Math.sin(t * 1.7 + n * 2.3)),
        r0 = p[at + 2]!,
        r1 = p[at + 3]!,
        bend = (p[at + 5]! + 0.03 * Math.sin(t * 1.1 + n * 1.9)) * len,
        fork = p[at + 6]!,
        ex = Math.cos(a) * len,
        ey = Math.sin(a) * len,
        // control point of the curve
        mx = ex / 2 - Math.sin(a) * bend * 2,
        my = ey / 2 + Math.cos(a) * bend * 2,
        parts = len < 0.2 ? 1 : 3,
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
      BOX.set([seg - from, p[at + 4]!, lx, rx, ly, ry], n * 6);
      ext = Math.max(ext, len + Math.max(r1, fork));
    }
    return [n, ext];
  }

  /** Each bleb swells quickly and is taken back slowly, one after another. */
  function blebs(t: number): number {
    const amount = p[14]!;
    let n = 0;
    if (amount > 0.02)
      for (const [deg, size, phase] of BLEBS) {
        const u = (t / 2.6 + phase) % 1,
          g = u < 0.3 ? sm(0, 0.3, u) : 1 - sm(0.3, 1, u),
          a = (deg * Math.PI) / 180,
          d = amount * (0.6 + 0.34 * g);
        B[n++] = Math.cos(a) * d;
        B[n++] = Math.sin(a) * d;
        B[n++] = size * amount * (0.65 + 0.35 * g);
      }
    return n;
  }

  function cell(
    f: Frame,
    cx: number,
    cy: number,
    R: number,
    t: number,
  ): number {
    const [hx, hy, corner, turn, thick, bevel, nx, ny, na, nb, nturn, , , fan] =
      p as number[] as [
        number,
        number,
        number,
        number,
        number,
        number,
        number,
        number,
        number,
        number,
        number,
        number,
        number,
        number,
      ];
    const rad = Math.PI / 180,
      ca = Math.cos(turn * rad),
      sa = Math.sin(turn * rad),
      cn = Math.cos(nturn * rad),
      sn = Math.sin(nturn * rad),
      fc = Math.cos(FAN),
      fs = Math.sin(FAN),
      hc = Math.cos(HALF),
      hs = Math.sin(HALF),
      K = 0.13,
      [n, far] = limbs(t),
      nb3 = blebs(t);
    const reach = Math.max(Math.hypot(hx, hy), far, fan * 1.1, nb3 ? 1.5 : 0);
    const ext = (reach + 0.15) * R,
      x0 = Math.max(0, Math.floor((cx - ext) * SX)),
      x1 = Math.min(f.w - 1, Math.ceil((cx + ext) * SX)),
      y0 = Math.max(0, Math.floor(((cy - ext) * SY) / 2)),
      y1 = Math.min(f.h - 1, Math.ceil(((cy + ext) * SY) / 2)),
      w = x1 - x0 + 1,
      size = w * (y1 - y0 + 1);
    if (size <= 0) return reach;
    if (heights.length < size) {
      heights = new Float32Array(size);
      tones = new Float32Array(size);
    }
    for (let j = y0, k = 0; j <= y1; j++) {
      const y = (((j + 0.5) * 2) / SY - cy) / R;
      for (let i = x0; i <= x1; i++, k++) {
        const x = ((i + 0.5) / SX - cx) / R;
        // the trunk, a rounded box, as a signed distance
        const qx = Math.abs(x * ca + y * sa) - hx + corner,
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
              const front = rho - edge;
              h = Math.max(h, 0.17 * Math.sqrt(Math.min(1, -ds / 0.12)));
              // a negative tone is a light of its own, whatever the slope
              tone =
                front > -0.15
                  ? -0.95
                  : front > -0.36
                    ? 0.16
                    : 0.4 + 0.14 * Math.sin(a * 19 + rho * 3 - t);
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
            tone = 1.25;
          } else if (h - hb < 0.07) tone = 0.5;
        }
        if (h > 0) {
          const ux = x - nx,
            uy = y - ny,
            u = (ux * cn + uy * sn) / na,
            v = (uy * cn - ux * sn) / nb,
            nd = u * u + v * v;
          // the cytoplasm stays below the pale inside of the nucleus
          if (tone > 0) tone *= 0.8;
          if (nd < 1) {
            h += 0.14 * Math.sqrt(1 - nd);
            // a dark envelope round a pale inside with one nucleolus
            tone =
              nd > 0.52
                ? 0.14
                : (u - 0.2) ** 2 + (v + 0.1) ** 2 < 0.06
                  ? -0.4
                  : -1;
          }
        }
        heights[k] = h * R;
        tones[k] = tone;
      }
    }
    const grain = 4 / R;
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
          out = tone < 0 ? -tone : Math.min(1, lum * tone * 1.1);
        put(f, at, out, z, H.coral, 1, 1);
      }
    return reach;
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
      // a phone has its words below: little need to lean aside
      cx = A.x + p[11]! * R * (s.narrow ? 0.25 : 1),
      cy = A.y + p[12]! * R;
    // a small process reaches for the pointer, less far towards the words
    if (s.on > 0.01) {
      const dx = s.mx - cx,
        dy = s.my - cy,
        far = Math.min(dx < 0 ? 1.15 : 1.75, Math.hypot(dx, dy) / R) * s.on;
      p.push((Math.atan2(dy, dx) * 180) / Math.PI, far, 0.3, 0.1, 0.75, 0, 0);
    }
    const reach = cell(f, cx - s.px * 3, cy - s.py * 3, R, t);
    p.length = SHAPES[0]!.length;
    // the matrix far behind gives way a little as the cell reaches out
    const [cam, v] = flat(s, 400);
    for (const l of fib)
      fibre(
        f,
        cam,
        v,
        Array.from({ length: 16 }, (_, i) => {
          const u = i / 15 - 0.5,
            x = A.x + (l.x + u * l.len) * R,
            y =
              A.y +
              (l.y +
                u * l.len * l.sl +
                0.12 * Math.sin(u * 7 + l.ph + t * 0.25)) *
                R,
            dx = x - A.x,
            dy = y - A.y,
            d = Math.hypot(dx, dy) || 1,
            push =
              ((reach - 1.2) * R * 0.35 * Math.exp(-((d / (2.6 * R)) ** 2))) /
              d,
            [ux, uy] = part(s, x, y, R * 1.6, R * 0.4);
          return [x + dx * push + ux, y + dy * push + uy, 40];
        }),
        0.3,
        H.dim,
        0.3,
        null,
      );
  };
}
