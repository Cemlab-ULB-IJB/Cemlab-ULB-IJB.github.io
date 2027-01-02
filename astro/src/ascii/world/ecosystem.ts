/**
 * A tissue section as a multiplex stain shows it: a packed mosaic of tumour
 * cells, each a soft membrane, pale cytoplasm and a nucleus, small immune cells,
 * wavy bands of matrix, a vessel cut across, and the lines by which the coral
 * cell talks to its neighbours. All of it is light in the samples, and the
 * characters follow. The map is worked out once for each size; a frame only
 * changes its light.
 */
import { clear, Hue as H, SX, SY, type Frame } from "../render.ts";
import {
  anchor,
  clamp,
  LX,
  LY,
  LZ,
  mix,
  put,
  rng,
  sm,
  stage,
  type Scene,
} from "./common.ts";

type P = readonly [number, number];

const TUMOUR = 0,
  FIBRO = 1,
  TCELL = 2,
  MACRO = 3,
  ENDO = 4,
  CORAL = 5;
//           tumour  fibroblast T        macrophage endothelium coral
const HUE = [H.teal, H.slate, H.amber, H.amber, H.slate, H.coral];
// parts of a tumour cell
const CYTOPLASM = 0,
  MEMBRANE = 1,
  NUCLEUS = 2;

interface Cell {
  x: number;
  y: number;
  type: number;
  /** Radius, about. */
  r: number;
  near: number[];
}

// where things are, in columns and rows of a 206 by 65 picture, from the coral cell
interface Layout {
  /** The section: left, top, right, bottom, as shares of the picture. */
  rect: readonly [number, number, number, number];
  /** Tumour nests: middle and half axes. The first holds the coral cell. */
  nests: readonly (readonly [number, number, number, number])[];
  /** Middle and half axes. */
  vessel?: readonly [number, number, number, number];
  /**
   * Whom the coral cell talks to: type, the way there in character cells
   * (flat or one row a column, which strokes can draw unbroken) and how far.
   */
  links: readonly (readonly [number, number, number, number])[];
  /** Quiet fibroblasts lying along the matrix: column, row, slope (rows per column). */
  spindles: readonly (readonly [number, number, number])[];
  /** Loose groups of immune cells: column, row, how many. */
  groups: readonly (readonly [number, number, number])[];
}
const WIDE: Layout = {
  rect: [0.545, 0.1, 0.965, 0.9],
  nests: [
    [10, -2, 29, 15],
    [54, -20, 13, 7],
    [55, 16, 13, 7],
  ],
  vessel: [49, 0, 10, 3.8],
  links: [
    [TUMOUR, 1, -1, 15],
    [TCELL, -1, -1, 16],
    [MACRO, -1, 1, 16],
    [FIBRO, 1, 1, 17],
    [ENDO, 1, 0, 42],
  ],
  spindles: [
    [-2, 21, 0.22],
    [29, 20, -0.12],
    [-23, 5, 0.6],
    [41, 12, -0.65],
    [43, -17, 0.5],
  ],
  groups: [
    [46, -5, 3],
    [50, 9, 3],
    [24, -18, 3],
    [24, 15, 3],
    [-10, -17, 2],
    [39, -12, 2],
  ],
};
const NARROW: Layout = {
  rect: [0.02, 0.08, 0.98, 0.47],
  nests: [[14, -2, 34, 15]],
  links: [
    [TUMOUR, 1, 1, 17],
    [TCELL, -1, -1, 13],
    [MACRO, 1, -1, 13],
    [FIBRO, -1, 1, 17],
    [TCELL, 1, 0, 33],
  ],
  spindles: [
    [30, 14, -0.25],
    [-26, -13, -0.4],
  ],
  groups: [
    [-27, -8, 2],
    [-18, 13, 3],
  ],
};

interface Link {
  to: number;
  /** The way: a column, and a row or none. */
  sx: number;
  sy: number;
  /** The character cells from the coral membrane to the partner's. */
  path: (readonly [number, number])[];
  /** The straight from the coral nucleus to the partner's, for the faint thread. */
  pts: P[];
}

interface Tissue {
  /** Radius of the coral cell in the map, and the width of a tumour cell. */
  rc: number;
  d: number;
  cells: Cell[];
  links: Link[];
  /** The samples that hold something: where, whose, how bright, what colour, how far out. */
  at: Int32Array;
  who: Int16Array;
  ink: Float32Array;
  hue: Uint8Array;
  dist: Float32Array;
  /** Transcripts: places in the lists above. */
  dots: number[];
  /** Farthest sample from the coral cell. */
  far: number;
  /** Whose each sample of the picture is, -1 for none. */
  grid: Int16Array;
}

const curve = (a: P, b: P, bend: number): P[] => {
  const mx = (a[0] + b[0]) / 2 - (b[1] - a[1]) * bend,
    my = (a[1] + b[1]) / 2 + (b[0] - a[0]) * bend;
  return Array.from({ length: 33 }, (_, i) => {
    const u = i / 32,
      v = 1 - u;
    return [
      v * v * a[0] + 2 * u * v * mx + u * u * b[0],
      v * v * a[1] + 2 * u * v * my + u * u * b[1],
    ] as const;
  });
};

function build(f: Frame, L: Layout, C: P, z: number): Tissue {
  const q = rng(23),
    d = 14.25 * z;
  const n = f.w * f.h,
    ink = new Float32Array(n),
    hue = new Uint8Array(n),
    who = new Int16Array(n).fill(-1);
  const cells: Cell[] = [];
  const add = (x: number, y: number, type: number, r: number) =>
    cells.push({ x, y, type, r, near: [] }) - 1;
  const X = (col: number) => C[0] + col * z,
    Y = (row: number) => C[1] + row * 2 * z;

  const [left, top, right, bottom] = [
    L.rect[0] * f.cols,
    L.rect[1] * f.rows * 2,
    L.rect[2] * f.cols,
    L.rect[3] * f.rows * 2,
  ];
  // the section has a torn edge
  const within = (x: number, y: number) =>
    x > left + z * (2 + 2 * Math.sin(y / (5 * z)) + Math.sin(y / (1.9 * z))) &&
    x < right - z * (2 - 2 * Math.sin(y / (6 * z) + 2)) &&
    y > top + z * (3 + 3 * Math.sin(x / (7 * z) + 1)) &&
    y < bottom - z * (3 - 3 * Math.sin(x / (9 * z)));

  /** Lays light in every sample within `reach` of a point where `of` says so. */
  const round = (
    x: number,
    y: number,
    reach: number,
    of: (
      dx: number,
      dy: number,
      at: number,
    ) => readonly [number, number, number] | null,
  ) => {
    for (
      let j = Math.max(0, Math.floor(((y - reach) * SY) / 2));
      j <= Math.min(f.h - 1, ((y + reach) * SY) / 2);
      j++
    )
      for (
        let i = Math.max(0, Math.floor((x - reach) * SX));
        i <= Math.min(f.w - 1, (x + reach) * SX);
        i++
      ) {
        const at = j * f.w + i,
          v = of((i + 0.5) / SX - x, ((j + 0.5) * 2) / SY - y, at);
        if (!v) continue;
        ink[at] = v[0];
        hue[at] = v[1];
        who[at] = v[2];
      }
  };

  /** How far outside a nest, in shares of its radius: under 1 is inside. */
  const nestAt = (x: number, y: number, k: number) => {
    const [nx, ny, rx, ry] = L.nests[k]!,
      ex = (x - X(nx)) / (rx * z),
      ey = (y - Y(ny)) / (ry * 2 * z),
      a = Math.atan2(ey, ex);
    return (
      Math.hypot(ex, ey) /
      (1 + 0.07 * Math.sin(3 * a + k) + 0.04 * Math.sin(7 * a + 2 * k))
    );
  };
  const nearest = (x: number, y: number) =>
    Math.min(...L.nests.map((_, k) => nestAt(x, y, k)));

  // the coral cell first, half as wide again as a tumour cell
  const rc = 11 * z;
  add(C[0], C[1], CORAL, rc);

  const vessel = L.vessel && {
    x: X(L.vessel[0]),
    y: Y(L.vessel[1]),
    rx: L.vessel[2] * z,
    ry: L.vessel[3] * 2 * z,
  };
  const inVessel = (x: number, y: number, room: number) =>
    !!vessel &&
    Math.hypot(
      (x - vessel.x) / (vessel.rx + room),
      (y - vessel.y) / (vessel.ry + room),
    ) < 1;

  // the cell of the coral nucleus, and where each partner lies from it
  const c0 = Math.floor(C[0]),
    r0 = Math.floor(C[1] / 2);
  const spots: P[] = L.links.map(([, sx, sy, k]) => {
    const n = Math.round(k * z);
    return [c0 + sx * n + 0.5, (r0 + sy * n + 0.5) * 2];
  });
  const other = spots[L.links.findIndex(([type]) => type === TUMOUR)]!;

  // matrix: fine wavy strands that follow the curve round each nest
  for (let j = 0, at = 0; j < f.h; j++) {
    const y = ((j + 0.5) * 2) / SY;
    for (let i = 0; i < f.w; i++, at++) {
      const x = (i + 0.5) / SX;
      if (!within(x, y) || inVessel(x, y, 5 * z) || nearest(x, y) < 1.1)
        continue;
      L.nests.forEach(([nx, ny, ax, ay], k) => {
        const m = nestAt(x, y, k);
        if (m < 1.1 || m > 1.6) return;
        const a = Math.atan2((y - Y(ny)) / (2 * ay), (x - X(nx)) / ax),
          // along the band and across it, in screen units
          along = a * (ax + 2 * ay) * 0.5 * z,
          across =
            (m - (k ? 1.36 : 1.25)) * (ax + 2 * ay) * 0.5 * z +
            1.3 * z * Math.sin(along / (5 * z) + k),
          strand = Math.round(across / (3.4 * z));
        if (
          Math.abs(strand) > 1 ||
          Math.abs(across - strand * 3.4 * z) > 0.6 ||
          // each strand breaks off and starts again
          Math.sin(along / (11 * z) + strand * 2.3 + k) < -0.35
        )
          return;
        ink[at] = strand ? 0.24 : 0.34;
        hue[at] = (strand + k) & 1 ? H.deep : H.slate;
        who[at] = 0;
      });
    }
  }

  // tumour cells: a shaken grid of centres, each sample to the nearest
  const first = cells.length;
  const shape: { c: number; s: number; long: number; w: number }[] = [];
  add(other[0], other[1], TUMOUR, 0.55 * d);
  shape.push({ c: 1, s: 0, long: 1, w: 0.05 * d });
  for (let j = 0, y = top; y < bottom; y += 0.86 * d, j++)
    for (let x = left + (j & 1) * 0.5 * d; x < right; x += d) {
      const px = x + (q() - 0.5) * 0.45 * d,
        py = y + (q() - 0.5) * 0.4 * d,
        size = 0.8 + 0.45 * q(),
        a = q() * 3.14;
      if (
        !within(px, py) ||
        nearest(px, py) > 0.93 ||
        Math.hypot(px - C[0], py - C[1]) < rc + 0.4 * d ||
        Math.hypot(px - other[0], py - other[1]) < 0.8 * d ||
        inVessel(px, py, 0.55 * d)
      )
        continue;
      add(px, py, TUMOUR, 0.5 * d * size);
      shape.push({
        c: Math.cos(a),
        s: Math.sin(a),
        long: 1 + 0.3 * q(),
        w: 0.5 * d * (size - 1),
      });
    }
  // the nests are packed: wherever the shaken grid left room, one more to fit it
  for (let y = top; y < bottom; y += d / 8)
    for (let x = left; x < right; x += d / 8) {
      if (
        !within(x, y) ||
        nearest(x, y) > 0.9 ||
        Math.hypot(x - C[0], y - C[1]) < rc + 0.3 * d ||
        inVessel(x, y, 0.5 * d)
      )
        continue;
      let room = d;
      for (let id = first; id < cells.length; id++)
        room = Math.min(room, Math.hypot(cells[id]!.x - x, cells[id]!.y - y));
      if (room < 0.6 * d) continue;
      const a = q() * 3.14;
      add(x, y, TUMOUR, 0.4 * d);
      shape.push({
        c: Math.cos(a),
        s: Math.sin(a),
        long: 1 + 0.3 * q(),
        w: 0.5 * d * (-0.25 + 0.15 * q()),
      });
    }
  const last = cells.length;
  const d1 = new Float32Array(n).fill(1e9),
    d2 = new Float32Array(n).fill(1e9),
    owner = new Int16Array(n);
  for (let id = first; id < last; id++) {
    const c = cells[id]!,
      m = shape[id - first]!,
      reach = 1.2 * d;
    for (
      let j = Math.max(0, Math.floor(((c.y - reach) * SY) / 2));
      j <= Math.min(f.h - 1, ((c.y + reach) * SY) / 2);
      j++
    ) {
      const y = ((j + 0.5) * 2) / SY - c.y;
      for (
        let i = Math.max(0, Math.floor((c.x - reach) * SX));
        i <= Math.min(f.w - 1, (c.x + reach) * SX);
        i++
      ) {
        const x = (i + 0.5) / SX - c.x,
          u = (x * m.c + y * m.s) / m.long,
          v = (y * m.c - x * m.s) * m.long,
          r = Math.sqrt(u * u + v * v) - m.w,
          at = j * f.w + i;
        if (r < d1[at]!) {
          d2[at] = d1[at]!;
          d1[at] = r;
          owner[at] = id;
        } else if (r < d2[at]!) d2[at] = r;
      }
    }
  }
  // most are quiet, some brighter, a few glow; each nucleus sits off centre
  const looks = shape.map(() => {
    const v = q(),
      a = q() * 6.28;
    return {
      lit: v < 0.65 ? 0 : v < 0.93 ? 1 : 2,
      dx: Math.cos(a) * 0.13 * d,
      dy: Math.sin(a) * 0.13 * d,
      // an oval, lying any way
      c: Math.cos(a * 3),
      s: Math.sin(a * 3),
      r: (0.18 + 0.07 * q()) * d,
      dense: 0.8 + 0.4 * q(),
    };
  });
  // the one spoken to is not one of the quiet ones
  looks[0]!.lit = 1;
  for (let at = 0; at < n; at++) {
    const r = d1[at]!;
    if (r > 0.6 * d) continue;
    const x = ((at % f.w) + 0.5) / SX,
      y = ((Math.floor(at / f.w) + 0.5) * 2) / SY;
    const id = owner[at]!;
    if (inVessel(x, y, 1.5)) continue;
    if (id !== first && (!within(x, y) || nearest(x, y) > 1.03)) continue;
    const c = cells[id]!,
      look = looks[id - first]!,
      // how far from the border with the next cell, or from the open edge
      edge = Math.min(d2[at]! - r, (0.6 * d - r) * 2);
    // a thin dark gap between neighbours
    if (edge < 1.5) continue;
    const nx = x - c.x - look.dx,
      ny = y - c.y - look.dy,
      nucleus =
        Math.hypot(
          (nx * look.c + ny * look.s) / 1.3,
          (ny * look.c - nx * look.s) * 1.15,
        ) < look.r,
      p = edge < 3 ? MEMBRANE : nucleus ? NUCLEUS : CYTOPLASM;
    ink[at] =
      [
        [0.09, 0.5, 0.85],
        [0.11, 0.6, 0.9],
        [0.22, 0.95, 0.95],
      ][look.lit]![p]! * (p === NUCLEUS ? 0.85 + 0.15 * look.dense : 1);
    hue[at] = look.lit ? H.teal : p === NUCLEUS ? H.slate : H.deep;
    who[at] = id;
  }

  /** A small round cell: dense nucleus, thin rim, dark round it. */
  const small = (x: number, y: number, r: number, type: number, h: number) => {
    const id = add(x, y, type, r);
    const macro = type === MACRO;
    round(x, y, r * 1.2 + 1.4, (dx, dy) => {
      const a = Math.atan2(dy, dx),
        ragged = macro
          ? 1 + 0.09 * Math.sin(3 * a + 1) + 0.07 * Math.sin(5 * a)
          : 1,
        e = Math.hypot(dx, dy) / ragged;
      if (e > r + 1.2) return null;
      if (e > r) return [0, h, -1];
      if (e > r - 0.9) return [0.62, h, id];
      const nucleus = macro
        ? e < 0.62 * r && Math.hypot(dx - 0.4 * r, dy - 0.3 * r) > 0.42 * r
        : e < 0.6 * r;
      return nucleus ? [0.9, h, id] : [0.12, h, id];
    });
    return id;
  };

  // the vessel: a closed wall of flat cells, red cells in its lumen
  let wallId = 0;
  if (vessel) {
    const { x, y, rx, ry } = vessel,
      FLAT = 9,
      thick = 4 * z;
    wallId = add(x - rx, y, ENDO, thick);
    round(x, y, Math.max(rx, ry) + 2, (dx, dy) => {
      const m = Math.hypot(dx / rx, dy / ry),
        off = ((m - 1) * Math.hypot(dx, dy)) / (m || 1);
      if (off > thick / 2 + 1) return null;
      if (Math.abs(off) > thick / 2) return [0, 0, -1];
      const turn = (Math.atan2(dy / ry, dx / rx) / 6.2832 + 0.5) * FLAT,
        along = Math.abs((turn % 1) - 0.5),
        // no two nuclei the same way along their cell
        from = Math.abs((turn % 1) - 0.5 - 0.15 * Math.sin(2.4 * (turn | 0)));
      // a fine slant-cut seam between one flat cell and the next
      if (along > 0.46 && Math.abs(off) < thick * 0.3)
        return [0.1, H.slate, wallId];
      return from < 0.18 && Math.abs(off) < thick * 0.22
        ? [0.95, H.slate, wallId]
        : [0.34, H.slate, wallId];
    });
    for (const [ex, ey] of [
      [-0.42, -0.18],
      [0.2, 0.36],
      [0.38, -0.34],
    ] as const) {
      const r = 0.25 * d;
      round(x + ex * rx, y + ey * ry, r, (dx, dy) => {
        const e = Math.hypot(dx, dy * 1.15);
        return e > r ? null : [e > 0.45 * r ? 0.5 : 0.3, H.red, wallId];
      });
    }
  }

  /** A fibroblast: long and thin, its nucleus drawn out with it. */
  const spindle = (
    x: number,
    y: number,
    rx: number,
    ry: number,
    slope: number,
    body: number,
    core: number,
  ) => {
    const id = add(x, y, FIBRO, ry),
      h = Math.hypot(1, 2 * slope),
      c = 1 / h,
      sn = (2 * slope) / h;
    round(x, y, rx + 1.4, (dx, dy) => {
      const u = dx * c + dy * sn,
        v = dy * c - dx * sn,
        e = Math.hypot(u / rx, v / ry);
      if (e > 1.45) return null;
      if (e > 1) return [0, 0, -1];
      return Math.abs(u) < 0.3 * rx && e < 0.75
        ? [core, H.slate, id]
        : [body, H.slate, id];
    });
    return id;
  };

  // those the coral cell talks to
  const partners = L.links.map(([type], k) => {
    const [x, y] = spots[k]!;
    if (type === ENDO) return wallId;
    if (type === TUMOUR) return first;
    if (type !== FIBRO)
      return small(x, y, (type === MACRO ? 0.36 : 0.28) * d, type, HUE[type]!);
    return spindle(x, y, 0.85 * d, 0.24 * d, -0.08, 0.42, 0.9);
  });
  for (const [col, row, slope] of L.spindles) {
    const x = X(col),
      y = Y(row);
    if (within(x, y) && !inVessel(x, y, 0.5 * d))
      spindle(x, y, 0.65 * d, 0.17 * d, slope, 0.22, 0.45);
  }
  // immune cells in loose groups at the nest's border and round the vessel
  for (const [col, row, many] of L.groups)
    for (let m = 0; m < many; m++) {
      const x = X(col + (m ? (m & 1 ? 5 : -2) : 0) + q()),
        y = Y(row + (m ? (m & 1 ? 1 : 3) : 0) + q() - 0.5),
        r = (0.2 + 0.05 * q()) * d;
      if (
        within(x, y) &&
        Math.hypot(x - C[0], y - C[1]) > rc + 0.5 * d &&
        !inVessel(x, y, 2 * z) &&
        // none on top of one the coral cell talks to
        partners.every(
          (id) =>
            id === wallId ||
            Math.hypot(x - cells[id]!.x, y - cells[id]!.y) >
              r + cells[id]!.r + 1.5,
        )
      )
        small(x, y, r, TCELL, H.amber);
    }

  // who touches whom
  cells.forEach((a, i) =>
    cells.forEach((b, j) => {
      if (i !== j && Math.hypot(a.x - b.x, a.y - b.y) < 1.4 * d) a.near.push(j);
    }),
  );

  const links: Link[] = partners.map((to, k) => {
    const [, sx, sy] = L.links[k]!,
      path: [number, number][] = [];
    for (let i = 1; i < f.cols; i++) {
      const col = c0 + sx * i,
        row = r0 + sy * i;
      if (col < 1 || col >= f.cols - 2 || row < 1 || row >= f.rows - 1) break;
      if (Math.hypot(col + 0.5 - C[0], (row + 0.5) * 2 - C[1]) < 1.06 * rc)
        continue;
      const a = row * SY * f.w + col * SX;
      if (
        [a, a + 1, a + f.w, a + f.w + 1, a + 2 * f.w, a + 2 * f.w + 1].some(
          (j) => who[j] === to,
        )
      )
        break;
      path.push([col, row]);
    }
    return { to, sx, sy, path, pts: curve([C[0], C[1]], spots[k]!, 0) };
  });

  const at: number[] = [],
    dist: number[] = [],
    dots: number[] = [];
  let far = 0;
  for (let i = 0; i < n; i++) {
    if (ink[i] === 0) continue;
    const x = ((i % f.w) + 0.5) / SX,
      y = ((Math.floor(i / f.w) + 0.5) * 2) / SY,
      c = who[i]! > 0 ? cells[who[i]!]! : { x, y },
      r = Math.hypot(c.x - C[0], c.y - C[1]);
    far = Math.max(far, r);
    if (q() < 0.012) dots.push(at.length);
    at.push(i);
    dist.push(r);
  }
  return {
    rc,
    d,
    cells,
    links,
    at: Int32Array.from(at),
    who: Int16Array.from(at, (i) => Math.max(0, who[i]!)),
    ink: Float32Array.from(at, (i) => ink[i]!),
    hue: Uint8Array.from(at, (i) => hue[i]!),
    dist: Float32Array.from(dist),
    dots,
    far,
    grid: who,
  };
}

/** A disc of light, or of bare slide where `lum` is 0, in front of the map. */
function spot(
  f: Frame,
  x: number,
  y: number,
  r: number,
  lum: number,
  hue: number,
  z: number,
): void {
  for (
    let j = Math.max(0, Math.floor(((y - r) * SY) / 2));
    j <= Math.min(f.h - 1, Math.ceil(((y + r) * SY) / 2));
    j++
  ) {
    const dy = ((j + 0.5) * 2) / SY - y;
    for (
      let i = Math.max(0, Math.floor((x - r) * SX));
      i <= Math.min(f.w - 1, Math.ceil((x + r) * SX));
      i++
    ) {
      const dx = (i + 0.5) / SX - x,
        at = j * f.w + i;
      // never in front of the words
      if (dx * dx + dy * dy < r * r && z < f.z[at]! && f.z[at]! >= 0)
        put(f, at, lum, z, hue, lum > 0 ? 1 : 0);
    }
  }
}

/**
 * A faint thread up to the share `g` of a curve: one sample at every step, in a
 * dark channel. It leaves out what `inside` claims and ends where `done` says it
 * has arrived.
 */
function thread(
  f: Frame,
  pts: readonly P[],
  g: number,
  inside: (x: number, y: number) => boolean,
  done: (at: number) => boolean,
): void {
  if (g <= 0) return;
  const path: number[] = [];
  for (let m = 0; m <= g * (pts.length - 1) * 16; m++) {
    const p = m / 16,
      i = Math.min(pts.length - 2, p | 0),
      x = mix(pts[i]![0], pts[i + 1]![0], p - i),
      y = mix(pts[i]![1], pts[i + 1]![1], p - i);
    if (x < 1 || x >= f.cols - 1 || y < 0 || y >= f.rows * 2) continue;
    if (inside(x, y)) continue;
    const at = Math.floor((y * SY) / 2) * f.w + Math.floor(x * SX);
    if (done(at)) break;
    path.push(x, y, at);
  }
  for (let n = 0; n < path.length; n += 3)
    spot(f, path[n]!, path[n + 1]!, 1.3, 0, H.pale, 0.9);
  for (let n = 0; n < path.length; n += 3)
    // never over the words
    if (f.z[path[n + 2]!]! >= 0) put(f, path[n + 2]!, 0.3, 0.85, H.slate, 1);
}

/** Puts a character in a cell, or with none leaves the cell dark. Not on words. */
function mark(f: Frame, col: number, row: number, ch = ""): void {
  if (col < 0 || col >= f.cols || row < 0 || row >= f.rows) return;
  const a = row * SY * f.w + col * SX;
  if (f.z[a]! < 0) return;
  for (let j = 0; j < SY; j++)
    for (let i = 0; i < SX; i++) f.lum[a + j * f.w + i] = 0;
  f.stamp[row * f.cols + col] = ch.charCodeAt(0) || 0;
}

/**
 * The link in use, up to the share `g` of it: a pale stroke in front of
 * everything, with a dark margin of one character on both sides, ending in a pad
 * on the partner. Flat it is drawn "=", aslant two strokes to a row.
 */
function stroke(f: Frame, { path, sx, sy }: Link, g: number): void {
  const n = Math.round(g * path.length),
    wide = sy === 0 ? 1 : 2;
  for (let i = 0; i < n; i++) {
    const [col, row] = path[i]!;
    if (sy === 0) for (const j of [-1, 1]) mark(f, col, row + j);
    else for (const j of [-1, wide]) mark(f, col + j, row);
  }
  for (let i = 0; i < n; i++) {
    const [col, row] = path[i]!;
    for (let j = 0; j < wide; j++)
      mark(f, col + j, row, sy === 0 ? "=" : sx === sy ? "\\" : "/");
  }
  if (n < path.length || !n) return;
  const [col, row] = path[n - 1]!;
  for (let i = -1; i <= 2; i++) mark(f, col + i, row, "@");
}

/** Seconds one exchange takes. */
const TURN = 3;
/** Who is spoken to, in turn: the fibroblast first, then across the map. */
const ORDER = [3, 2, 1, 4, 0];

export function ecosystem(): Scene {
  const st = stage();
  let key = "",
    map: Tissue;
  // light of each cell: as it is now
  let lit = new Float32Array(0);

  return (f, t, vw) => {
    clear(f);
    const s = st(f, vw),
      at0 = anchor(s.W, s.H, s.band),
      // a phone's band is short: higher up, clear of the menu, as the vessel scene is
      A =
        s.band && s.W < 1.2 * s.H
          ? { ...at0, y: s.H * (s.narrow ? 0.36 : 0.42) }
          : at0,
      // a band stands still part of the way: show it complete
      k = s.band ? 0.8 : s.k;
    const now = `${s.W} ${s.H} ${s.band}`;
    if (now !== key) {
      key = now;
      // on a squarer window the map shrinks, so that its right side stays in it
      const z = A.r / 15;
      map = build(
        f,
        s.narrow ? NARROW : WIDE,
        [A.x, A.y],
        // and in a wide band it shrinks too, so that its top clears the menu
        s.narrow
          ? z
          : Math.min(z, (0.94 * s.W - A.x) / 60, s.band ? A.y / 62 : z),
      );
      lit = new Float32Array(map.cells.length);
    }
    const { cells, links, rc } = map,
      coral = cells[0]!;

    // the scan runs out from the lone cell, and back into it at the very end
    const back = 1 - sm(0.83, 0.98, k),
      scan = sm(0.03, 0.32, k) * back * (map.far + 8),
      // how flat the coral cell is: a lit ball at both ends
      flat = sm(0.02, 0.2, k) * (1 - sm(0.86, 0.99, k));

    // one exchange at a time: a pulse there, the partner fills, a pulse back
    const turn = t / TURN + 0.62,
      link = links[ORDER[Math.floor(turn) % ORDER.length]!]!,
      u = turn % 1,
      live = sm(0.74, 0.8, k) * back,
      // a link grows out of the coral cell and draws back into it
      held = sm(0, 0.1, u) * (1 - sm(0.94, 1, u)),
      bell = (a: number, b: number) =>
        sm(a, a + 0.04, u) * (1 - sm(b - 0.1, b, u)),
      answer = bell(0.39, 0.8) * live,
      ring = bell(0.42, 0.76) * live,
      // the coral cell lights up as the answer arrives, into the next turn
      heard = Math.max(sm(0.93, 0.97, u), 1 - sm(0, 0.14, u)) * live;
    // the cell under the pointer
    let over = -1;
    if (s.on > 0.5) {
      let best = map.d;
      cells.forEach((c, id) => {
        const r = Math.hypot(c.x - s.mx, c.y - s.my) - (id ? 0 : rc / 2);
        if (r < best) ((best = r), (over = id));
      });
    }

    lit.fill(1);
    // the neighbours of the one spoken to glow for a moment
    for (const id of cells[link.to]!.near) lit[id] = 1 + 0.6 * ring;
    if (over >= 0) {
      for (const id of cells[over]!.near) lit[id] = 1.5;
      lit[over] = 2.2;
    }
    // the matrix goes by the coral cell's number: it does not light with it
    lit[0] = 1;
    // the scan finds transcripts first, then the cells they make up
    const segment = sm(0.24, 0.56, k) * back * (map.far + 14);

    const { at, who, ink, dist } = map;
    for (let n = 0; n < at.length; n++) {
      const have = (segment - dist[n]! - 5) / 9;
      if (have <= 0) continue;
      const i = at[n]!;
      if (f.z[i]! < 0) continue; // behind the words
      const id = who[n]!;
      // while a link is in use the rest steps back, so that it is found at once
      let lum =
        ink[n]! *
        (0.4 + 0.6 * lit[id]!) *
        (id === link.to ? 1 : 1 - 0.12 * live);
      const hue = map.hue[n]!;
      // the one spoken to lights up in its own colour, most as it answers; the
      // vessel is large, so it does so softly and stays second
      if (id === link.to && id > 0 && live > 0) {
        const wall = cells[id]!.type === ENDO,
          to = live * held * (wall ? 0.15 + 0.25 * answer : 0.5 + 0.4 * answer);
        lum += (1 - lum) * to;
      }
      const v = have > 1 ? 1 : have;
      put(f, i, (lum > 1 ? 1 : lum) * v, 10, hue, v);
    }
    // transcripts: dots that the segmentation gathers up
    for (const n of map.dots) {
      const i = at[n]!,
        v =
          clamp((scan - dist[n]!) / 4) *
          (1 - clamp((segment - dist[n]! - 5) / 9));
      if (v <= 0 || f.z[i]! < 0) continue;
      for (const j of [i, i + 1, i + f.w])
        if (j < f.z.length) put(f, j, 0.5 * v, 5, map.hue[n]!, v);
    }

    // its outline in the map: slightly uneven, and it breathes
    const outline = (a: number) =>
      rc *
      (1 +
        0.05 * Math.sin(2 * a + 0.6) +
        0.035 * Math.sin(3 * a + 1 + 0.15 * Math.sin(t / 2)) +
        0.02 * Math.sin(5 * a));
    // the coral cell: a lit ball that settles flat into its place in the map
    {
      const reach = Math.max(A.r, rc) + 2,
        glow = 1 + 0.2 * heard + (over === 0 ? 0.25 : 0);
      for (
        let j = Math.max(0, Math.floor(((A.y - reach) * SY) / 2));
        j <= Math.min(f.h - 1, Math.ceil(((A.y + reach) * SY) / 2));
        j++
      ) {
        const y = ((j + 0.5) * 2) / SY - A.y;
        for (
          let i = Math.max(0, Math.floor((A.x - reach) * SX));
          i <= Math.min(f.w - 1, Math.ceil((A.x + reach) * SX));
          i++
        ) {
          const x = (i + 0.5) / SX - A.x,
            at = j * f.w + i;
          if (f.z[at]! < 0) continue;
          const r = Math.hypot(x, y),
            a = Math.atan2(y, x),
            R = mix(A.r, outline(a), flat);
          if (r >= R) {
            // a dark moat, so that it stands alone
            if (r < R + 1.8) put(f, at, 0, 2, H.coral, 0);
            continue;
          }
          const q = r / R,
            nz = Math.sqrt(1 - q * q),
            dif = Math.max(0, (x / R) * LX + (y / R) * LY - nz * LZ),
            side = Math.max(0, (x * 0.82 + y * 0.36) / R),
            ball = 0.08 + 0.72 * dif + 0.4 * side * side + 0.4 * dif ** 6,
            // from the nucleus: an oval, off centre
            nx = x + 0.2 * rc,
            ny = y - 0.12 * rc,
            inner =
              Math.hypot(
                (nx * 0.85 + ny * 0.53) / 1.22,
                (ny * 0.85 - nx * 0.53) * 1.1,
              ) / rc,
            nucleolus = Math.hypot(nx - 0.1 * rc, ny + 0.1 * rc) < 0.11 * rc,
            // membrane, dense nucleus and nucleolus, envelope, soft cytoplasm
            drawn =
              r > R - 1.5
                ? 0.9
                : inner < 0.42
                  ? nucleolus
                    ? 0.4
                    : 1
                  : inner < 0.55
                    ? 0.08
                    : 0.26 + 0.2 * dif;
          put(
            f,
            at,
            Math.min(1, mix(ball, drawn, flat) * glow),
            2,
            H.coral,
            1,
            flat < 0.5 ? 0 : -1,
          );
        }
      }
    }

    // the links, one after another, membrane to membrane
    const offCoral = (x: number, y: number) =>
      Math.hypot(x - coral.x, y - coral.y) <
      outline(Math.atan2(y - coral.y, x - coral.x)) + 0.5;
    const grown = (n: number) => {
      const a = 0.56 + n * 0.028;
      return sm(a, a + 0.06, k) * back;
    };
    links.forEach((l, n) => {
      if (l !== link || live <= 0.5)
        thread(f, l.pts, grown(n), offCoral, (at) => map.grid[at] === l.to);
    });
    // the pointer's cell and what it touches
    if (over >= 0 && live > 0 && back > 0.9) {
      const from = cells[over]!;
      for (const id of from.near) {
        const to = cells[id]!;
        thread(
          f,
          curve([from.x, from.y], [to.x, to.y], 0.08),
          1,
          offCoral,
          (at) => map.grid[at] === id,
        );
      }
    }
    if (live <= 0.5) return;
    stroke(f, link, grown(links.indexOf(link)) * held);

    // the signal: a bright bead in its sender's colour, there and back
    for (const [start, home] of [
      [0, false],
      [0.55, true],
    ] as const) {
      const go = (u - start) / 0.4;
      if (go <= 0 || go >= 1) continue;
      const hue = home ? HUE[cells[link.to]!.type]! : H.coral,
        along = sm(0, 1, go),
        here =
          link.path[
            Math.round((home ? 1 - along : along) * (link.path.length - 1))
          ];
      if (!here) continue;
      const x = here[0] + (link.sy ? 1 : 0.5),
        y = (here[1] + 0.5) * 2;
      // the stroke gives way where the bead is
      for (let j = -1; j <= 1; j++)
        for (let i = -2; i <= 2; i++)
          if (Math.hypot(i, 2 * j) < 2.5)
            mark(f, Math.floor(x) + i, here[1] + j);
      spot(f, x, y, 2.6, 1, hue, 0.5);
    }
  };
}
