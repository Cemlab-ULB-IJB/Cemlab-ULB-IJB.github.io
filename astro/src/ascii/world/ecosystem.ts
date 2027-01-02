/**
 * A tissue section as a multiplex stain shows it, filling its side of the window
 * and running off it: nests of packed tumour cells, stroma of fibroblasts lying
 * side by side between them, matrix fibres, immune cells, vessels cut across.
 * The coral cell is held by its neighbours, whose membranes light with its own
 * in turn, and talks to farther ones along straight links. All of it is light in
 * the samples. The map is worked out once for each size; a frame changes its
 * light and moves the few that creep or press.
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

interface Cell {
  x: number;
  y: number;
  type: number;
  /** Radius, about. */
  r: number;
  near: number[];
}

// where things are, in columns and rows from the coral cell, each times z
interface Layout {
  /** Tumour nests: middle and half axes. The first holds the coral cell. */
  nests: readonly (readonly [number, number, number, number])[];
  /** Middle and half axes. The coral cell talks to the first. */
  vessels: readonly (readonly [number, number, number, number])[];
  /**
   * Whom the coral cell talks to: type, the way there in character cells
   * (flat or one row a column, which strokes can draw unbroken) and how far.
   */
  links: readonly (readonly [number, number, number, number])[];
}
const WIDE: Layout = {
  nests: [
    [3, -2, 35, 20],
    [58, -31, 23, 14],
    [84, 7, 24, 17],
    [48, 33, 25, 13],
    [-5, -45, 26, 13],
    [-26, 39, 19, 11],
    [108, -40, 19, 14],
    [102, 40, 22, 12],
    [150, 5, 26, 20],
    // fills the left of a wide band
    [-50, 5, 19, 13],
  ],
  vessels: [
    [50, 0, 10, 4.2],
    [31, -24, 7, 4],
    [78, 31, 6, 4],
  ],
  links: [
    [TUMOUR, 1, -1, 19],
    [TCELL, -1, -1, 21],
    [MACRO, -1, 1, 20],
    [FIBRO, 1, 1, 21],
    [ENDO, 1, 0, 44],
  ],
};
const NARROW: Layout = {
  nests: [
    [1, 0, 36, 21],
    [48, -27, 20, 12],
    [-48, -20, 21, 13],
    [50, 26, 22, 11],
    [-42, 29, 19, 10],
  ],
  vessels: [[-34, 4, 7, 4]],
  links: [
    [TUMOUR, 1, 1, 18],
    [TCELL, -1, -1, 18],
    [MACRO, 1, -1, 18],
    [FIBRO, -1, 1, 19],
    [TCELL, 1, 0, 34],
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
  /** The neighbours that hold the coral cell: where they touch, and who. */
  touch: { x: number; y: number; id: number; at: number[] }[];
  /** Where T cells creep about. */
  creep: P[];
}

/** The coral cell's outline in the map, as a share of its radius: never a circle. */
const uneven = (a: number) =>
  1 +
  0.08 * Math.sin(2 * a + 0.6) +
  0.06 * Math.sin(3 * a + 1) +
  0.03 * Math.sin(5 * a);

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

function build(
  f: Frame,
  L: Layout,
  C: P,
  z: number,
  edge: { left: number; bottom: number },
): Tissue {
  const q = rng(23),
    d = 21 * z;
  const n = f.w * f.h,
    ink = new Float32Array(n),
    hue = new Uint8Array(n),
    who = new Int16Array(n).fill(-1);
  const cells: Cell[] = [];
  const add = (x: number, y: number, type: number, r: number) =>
    cells.push({ x, y, type, r, near: [] }) - 1;
  const X = (col: number) => C[0] + col * z,
    Y = (row: number) => C[1] + row * 2 * z;

  // one ragged edge, towards the words; the other sides run off the window
  const W = f.cols,
    tall = f.rows * 2,
    left = edge.left * W,
    bottom = edge.bottom * tall;
  const within = (x: number, y: number) =>
    x >
      left +
        (left > 0
          ? z * (3 + 3 * Math.sin(y / (9 * z)) + 2 * Math.sin(y / (3.1 * z)))
          : -d) &&
    y <
      bottom -
        (edge.bottom < 1
          ? z * (3 + 3 * Math.sin(x / (11 * z)) + 2 * Math.sin(x / (3.7 * z)))
          : -d);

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
      ex = (x - X(nx)) / (rx * 1.13 * z),
      ey = (y - Y(ny)) / (ry * 1.13 * 2 * z),
      far = Math.sqrt(ex * ex + ey * ey);
    // well outside, the outline's wobble makes no difference
    if (far > 1.8) return far / 1.11;
    const a = Math.atan2(ey, ex);
    return (
      far / (1 + 0.07 * Math.sin(3 * a + k) + 0.04 * Math.sin(7 * a + 2 * k))
    );
  };
  const nearest = (x: number, y: number) =>
    Math.min(...L.nests.map((_, k) => nestAt(x, y, k)));

  // the coral cell first, well over a tumour cell
  const rc = 17 * z;
  add(C[0], C[1], CORAL, rc);

  const vessels = L.vessels.map(([col, row, rx, ry]) => ({
    x: X(col),
    y: Y(row),
    rx: rx * z,
    ry: ry * 2 * z,
  }));
  const inVessel = (x: number, y: number, room: number) =>
    vessels.some(
      (v) =>
        Math.hypot((x - v.x) / (v.rx + room), (y - v.y) / (v.ry + room)) < 1,
    );

  // the neighbours that hold it: where round it they lie
  const around = (a: number, r: number): P => [
    C[0] + Math.cos(a) * r,
    C[1] + Math.sin(a) * r,
  ];
  const T_AT = Math.PI,
    M_AT = -Math.PI / 2,
    F_AT = Math.PI / 2;
  const docked = around(T_AT, rc + 0.25 * d),
    leaning = around(F_AT, rc + 0.25 * d);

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
      if (!within(x, y) || inVessel(x, y, 3 * z) || nearest(x, y) < 1.08)
        continue;
      L.nests.forEach(([nx, ny, ax, ay], k) => {
        const m = nestAt(x, y, k);
        if (m < 1.08 || m > 1.45) return;
        const a = Math.atan2((y - Y(ny)) / (2 * ay), (x - X(nx)) / ax),
          // along the band and across it, in screen units
          along = a * (ax + 2 * ay) * 0.5 * z,
          across =
            (m - 1.22) * (ax + 2 * ay) * 0.5 * z +
            1.3 * z * Math.sin(along / (5 * z) + k),
          strand = Math.round(across / (3.4 * z));
        if (
          Math.abs(strand) > 1 ||
          Math.abs(across - strand * 3.4 * z) > 0.6 ||
          // each strand breaks off and starts again
          Math.sin(along / (11 * z) + strand * 2.3 + k) < -0.35
        )
          return;
        ink[at] = strand ? 0.26 : 0.34;
        hue[at] = (strand + k) & 1 ? H.deep : H.slate;
        who[at] = 0;
      });
    }
  }

  /** A fibroblast: long and thin, lying along (c, s), its nucleus drawn out. */
  const spindle = (
    x: number,
    y: number,
    rx: number,
    ry: number,
    c: number,
    s: number,
    body: number,
    core: number,
    h: number,
  ) => {
    const id = add(x, y, FIBRO, ry);
    round(x, y, rx + 1.4, (dx, dy) => {
      const u = dx * c + dy * s,
        v = dy * c - dx * s,
        e = Math.hypot(u / rx, v / ry);
      if (e > 1.45) return null;
      if (e > 1) return [0, 0, -1];
      return Math.abs(u) < 0.28 * rx && e < 0.8
        ? [core, H.slate, id]
        : [body, h, id];
    });
    return id;
  };

  // stroma: fibroblasts side by side, wrapping the nests they lie between
  for (let j = 0, y = 0; y < tall; y += 0.3 * d, j++)
    for (let x = left + (j % 3) * 0.4 * d; x < W; x += 1.5 * d) {
      const px = x + (q() - 0.5) * 0.4 * d,
        py = y + (q() - 0.5) * 0.14 * d,
        tone = q(),
        e = 0.5,
        gx = nearest(px + e, py) - nearest(px - e, py),
        gy = nearest(px, py + e) - nearest(px, py - e),
        g = Math.hypot(gx, gy) || 1,
        c = -gy / g,
        sn = gx / g,
        rx = (0.7 + 0.25 * q()) * d;
      if (
        !within(px, py) ||
        inVessel(px, py, 0.3 * d) ||
        Math.hypot(px - C[0], py - C[1]) < rc + 0.5 * d ||
        [-0.8, 0, 0.8].some(
          (k) => nearest(px + k * rx * c, py + k * rx * sn) < 1.11,
        )
      )
        continue;
      spindle(
        px,
        py,
        rx,
        0.13 * d,
        c,
        sn,
        0.24 + 0.1 * tone,
        0.38 + 0.12 * tone,
        tone < 0.7 ? H.deep : H.slate,
      );
    }

  // tumour cells: a shaken grid of centres, each sample to the nearest
  const first = cells.length;
  const shape: { c: number; s: number; long: number; w: number }[] = [];
  add(other[0], other[1], TUMOUR, 0.55 * d);
  shape.push({ c: 1, s: 0, long: 1, w: 0.05 * d });
  /** Whether a tumour cell may have its middle here. */
  const room = (x: number, y: number, k: number) =>
    within(x, y) &&
    nearest(x, y) <= k &&
    Math.hypot(x - C[0], y - C[1]) >= rc + 0.36 * d &&
    Math.hypot(x - docked[0], y - docked[1]) > 0.6 * d &&
    Math.hypot(x - leaning[0], y - leaning[1]) > 0.6 * d &&
    Math.hypot(x - other[0], y - other[1]) > 0.75 * d &&
    !inVessel(x, y, 0.5 * d);
  for (let j = 0, y = -d; y < tall + d; y += 0.86 * d, j++)
    for (let x = left + (j & 1) * 0.5 * d; x < W + d; x += d) {
      const px = x + (q() - 0.5) * 0.7 * d,
        py = y + (q() - 0.5) * 0.6 * d,
        size = 0.62 + 0.85 * q(),
        a = q() * 3.14;
      if (!room(px, py, 0.93)) continue;
      add(px, py, TUMOUR, 0.5 * d * size);
      shape.push({
        c: Math.cos(a),
        s: Math.sin(a),
        long: 1 + 0.5 * q(),
        w: 0.5 * d * (size - 1),
      });
    }
  // the nests are packed: wherever the shaken grid left room, one more to fit it
  for (let y = 0; y < tall; y += d / 8)
    for (let x = left; x < W; x += d / 8) {
      if (!room(x, y, 0.9)) continue;
      let near = d;
      for (let id = first; id < cells.length && near >= 0.66 * d; id++)
        near = Math.min(near, Math.hypot(cells[id]!.x - x, cells[id]!.y - y));
      if (near < 0.66 * d) continue;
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
      const sy = ((j + 0.5) * 2) / SY;
      for (
        let i = Math.max(0, Math.floor((c.x - reach) * SX));
        i <= Math.min(f.w - 1, (c.x + reach) * SX);
        i++
      ) {
        const sx = (i + 0.5) / SX,
          x = sx - c.x + d * 0.11 * Math.sin(sy / (0.17 * d)),
          y = sy - c.y + d * 0.11 * Math.sin(sx / (0.19 * d) + 2),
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
      lit: v < 0.45 ? 0 : v < 0.85 ? 1 : 2,
      dx: Math.cos(a) * 0.13 * d,
      dy: Math.sin(a) * 0.13 * d,
      // an oval, lying any way
      c: Math.cos(a * 3),
      s: Math.sin(a * 3),
      r: (0.18 + 0.07 * q()) * d,
      dense: 0.8 + 0.4 * q(),
    };
  });
  // no cell has the colour of the one beside it, as far as three allow
  looks.forEach((look, i) => {
    const a = cells[first + i]!,
      seen = [0, 0, 0];
    for (let j = 0; j < i; j++) {
      const b = cells[first + j]!;
      if (Math.hypot(a.x - b.x, a.y - b.y) < 1.25 * d) seen[looks[j]!.lit]!++;
    }
    if (seen[look.lit]) look.lit = seen[0]! <= seen[1]! ? 0 : 1;
    if (seen[0] && seen[1] && !seen[2]) look.lit = 2;
  });
  // the one spoken to is not one of the quiet ones
  looks[0]!.lit = 1;
  for (let at = 0; at < n; at++) {
    const r = d1[at]!;
    const x = ((at % f.w) + 0.5) / SX,
      y = ((Math.floor(at / f.w) + 0.5) * 2) / SY,
      // how far from the coral cell: beside it, the others close every gap
      off = Math.hypot(x - C[0], y - C[1]) - rc,
      reach = off < 0.35 * d ? 0.95 * d : 0.6 * d;
    if (r > reach) continue;
    const id = owner[at]!;
    if (inVessel(x, y, 1.5)) continue;
    if (id !== first && (!within(x, y) || nearest(x, y) > 1.03)) continue;
    const c = cells[id]!,
      look = looks[id - first]!,
      // how far from the border with the next cell, or from the open edge
      edge = Math.min(
        d2[at]! - r,
        (reach - r) * 2,
        // (the seam round the coral cell is cut below)
        d,
      );
    // a thin dark gap between neighbours
    if (edge < 1.9) continue;
    const nx = x - c.x - look.dx,
      ny = y - c.y - look.dy,
      nucleus =
        Math.hypot(
          (nx * look.c + ny * look.s) / 1.3,
          (ny * look.c - nx * look.s) * 1.15,
        ) < look.r,
      // a solid body, a little brighter on its lit side; the nucleus a bright
      // core: as the coral cell is drawn, so that it reads at this size
      ux = (x - c.x) / (0.55 * d),
      uy = (y - c.y) / (0.55 * d),
      lean = ux * LX + uy * LY;
    ink[at] = clamp(
      [0.48, 0.54, 0.62][look.lit]! +
        0.5 * lean +
        (nucleus ? 0.2 : edge < 3.4 ? 0.06 : 0),
      0.32,
      0.9,
    );
    hue[at] = [H.deep, H.teal, H.slate][look.lit]!;
    who[at] = id;
  }

  /** A small round cell: dense nucleus, thin rim, dark round it. */
  const small = (
    x: number,
    y: number,
    r: number,
    type: number,
    h: number,
    light = 1,
  ) => {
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
      const nucleus = macro
        ? e < 0.62 * r && Math.hypot(dx - 0.4 * r, dy - 0.3 * r) > 0.42 * r
        : e < 0.6 * r;
      const up = clamp(
        0.62 + 0.5 * ((dx * LX + dy * LY) / r) + (nucleus ? 0.12 : 0),
        0.15,
        1,
      );
      return [up * (0.3 + 0.6 * light), h, id];
    });
    return id;
  };

  // vessels: a closed wall of flat cells, red cells in the lumen
  const walls = vessels.map((v) => {
    const { x, y, rx, ry } = v,
      FLAT = 9,
      thick = 4 * z;
    const wallId = add(x - rx, y, ENDO, thick);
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
    return wallId;
  });
  const wallId = walls[0] ?? 0;

  // those the coral cell talks to
  const partners = L.links.map(([type], k) => {
    const [x, y] = spots[k]!;
    if (type === ENDO) return wallId;
    if (type === TUMOUR) return first;
    if (type !== FIBRO)
      return small(x, y, (type === MACRO ? 0.36 : 0.28) * d, type, HUE[type]!);
    return spindle(x, y, 0.85 * d, 0.22 * d, 0.96, -0.28, 0.42, 0.9, H.slate);
  });

  // immune cells: strewn through the stroma, and gathered at nest borders
  const taken: P[] = partners
    .filter((id) => !walls.includes(id))
    .map((id) => [cells[id]!.x, cells[id]!.y]);
  const free = (x: number, y: number, gap: number) =>
    // deep enough inside the edge not to hang alone below or beside the tissue
    within(x, y + d) &&
    within(x - d, y) &&
    x > 0 &&
    x < W &&
    y > 0 &&
    y < tall &&
    Math.hypot(x - C[0], y - C[1]) > rc + 0.8 * d &&
    !inVessel(x, y, 0.3 * d) &&
    taken.every(([a, b]) => Math.hypot(x - a, y - b) > gap);
  const immune = (x: number, y: number, type: number, r: number, light = 1) => {
    taken.push([x, y]);
    small(x, y, r, type, H.amber, light);
  };
  const area = (W - left) * Math.min(tall, bottom);
  L.nests.forEach(([nx, ny, ax, ay], k) => {
    for (let g = 0; g < 1; g++) {
      const a = q() * 6.28,
        x = X(nx + Math.cos(a) * ax * 1.14),
        y = Y(ny + Math.sin(a) * ay * 1.14);
      for (let m = 0; m < 3 + ((k + g) % 3); m++) {
        const px = x + (q() - 0.5) * 1.3 * d,
          py = y + (q() - 0.5) * 0.9 * d;
        if (free(px, py, 0.36 * d) && nearest(px, py) > 0.96)
          immune(px, py, TCELL, (0.2 + 0.04 * q()) * d);
      }
    }
  });
  for (let i = 0, n = area / (d * d * 22); i < n * 6 && i >= 0; i++) {
    const x = left + q() * (W - left),
      y = q() * Math.min(tall, bottom);
    if (nearest(x, y) > 1.15 && free(x, y, 1.7 * d))
      immune(x, y, MACRO, (0.25 + 0.05 * q()) * d, 0.5);
    if (i > n) break;
  }
  for (let i = 0, n = area / (d * d * 16); i < n; i++) {
    const x = left + q() * (W - left),
      y = q() * Math.min(tall, bottom);
    if (free(x, y, 0.8 * d)) immune(x, y, TCELL, (0.19 + 0.05 * q()) * d, 0.65);
  }
  const creep: P[] = [];
  for (let i = 0; i < 400 && creep.length < 11; i++) {
    const x = left + 2 * d + q() * Math.min(W - left, 110 * z),
      y = q() * Math.min(tall, bottom);
    if (nearest(x, y) > 1.05 && free(x, y, 0.5 * d)) creep.push([x, y]);
  }

  // the neighbours that hold the coral cell
  const flatCell = (
    [x, y]: P,
    along: number,
    across: number,
    a: number,
  ): number => {
    const id = add(x, y, TCELL, across),
      nx = Math.cos(a),
      ny = Math.sin(a);
    round(x, y, along + 1.4, (dx, dy) => {
      const e = Math.hypot(
        (dx * nx + dy * ny) / across,
        (dy * nx - dx * ny) / along,
      );
      if (e > 1.3) return null;
      if (e > 1) return [0, 0, -1];
      return [
        clamp(0.52 + (0.5 * (dx * LX + dy * LY)) / along, 0.18, 0.86),
        H.amber,
        id,
      ];
    });
    return id;
  };
  flatCell(docked, 0.5 * d, 0.24 * d, T_AT);
  // a macrophage reaching round it: a ragged arm over the top and its body
  const macro = add(...around(M_AT - 0.55, rc + 0.52 * d), MACRO, 0.38 * d);
  {
    const [mx, my] = [cells[macro]!.x, cells[macro]!.y];
    round(C[0], C[1], rc + 0.8 * d, (dx, dy, at) => {
      const x = C[0] + dx,
        y = C[1] + dy,
        far = Math.hypot(dx, dy),
        a = Math.atan2(dy, dx),
        // the arm thins to its tip
        t = clamp((a - (M_AT - 0.6)) / 1.25),
        thick = (0.26 - 0.14 * t) * d,
        arm =
          a > M_AT - 0.6 && a < M_AT + 0.65 ? far - rc * uneven(a) - 1.1 : -1,
        soma = Math.hypot(x - mx, y - my),
        ragged =
          0.38 * d * (1 + 0.1 * Math.sin(5 * Math.atan2(y - my, x - mx)));
      if (far < rc * uneven(a) + 1) return null;
      if (soma < ragged) {
        const nucleus = Math.hypot(x - mx + 0.1 * d, y - my) < 0.18 * d;
        return [
          clamp(
            0.48 +
              (0.5 * ((x - mx) * LX + (y - my) * LY)) / (0.48 * d) +
              (nucleus ? 0.1 : 0),
            0.2,
            1,
          ),
          H.amber,
          macro,
        ];
      }
      if (arm >= 0 && arm < thick)
        return [0.35 + (0.4 * arm) / thick, H.amber, macro];
      return (arm >= thick && arm < thick + 1.2) || soma < ragged + 1.2
        ? who[at] === macro
          ? null
          : [0, 0, -1]
        : null;
    });
  }
  spindle(
    leaning[0],
    leaning[1],
    1.25 * d,
    0.24 * d,
    0.96,
    -0.28,
    0.62,
    1,
    H.slate,
  );
  // one dark seam round the coral cell: whatever is beside it lies flat to it
  const skin = (x: number, y: number) =>
    Math.hypot(x - C[0], y - C[1]) -
    rc * uneven(Math.atan2(y - C[1], x - C[0]));
  for (let i = 0; i < n; i++) {
    const x = ((i % f.w) + 0.5) / SX,
      y = ((Math.floor(i / f.w) + 0.5) * 2) / SY,
      off = skin(x, y);
    if (off < 1.1 || !within(x, y)) {
      ink[i] = 0;
      who[i] = -1;
    } else if (off < 2.6 && ink[i]! > 0)
      // the border it shares with whatever lies flat against it
      ink[i] = Math.min(1, ink[i]! * 1.25);
  }
  // where they and two tumour cells touch it, in turn
  const touch = [T_AT, 0.5, M_AT + 0.2, 2.6, F_AT].map((a) => {
    const [x, y] = around(a, rc * uneven(a) + 1.3);
    let id = -1;
    const at: number[] = [];
    // only the stretch of membrane that meets it
    round(x, y, 0.34 * d, (dx, dy, i) => {
      if (
        Math.hypot(dx, dy) < 0.34 * d &&
        skin(x + dx, y + dy) < 3.1 &&
        ink[i]! > 0 &&
        who[i]! > 0
      ) {
        at.push(i);
        id = who[i]!;
      }
      return null;
    });
    return { x, y, id, at };
  });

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
    touch,
    creep,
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
 * everything, with a dark margin of one character on both sides, ending at the
 * partner's membrane. Flat it is drawn "=", aslant two strokes to a row.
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
  // which entry of the map lies on each sample
  let slot = new Int32Array(0),
    slotOf: Tissue | undefined;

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
      map = build(
        f,
        s.narrow ? NARROW : WIDE,
        [A.x, A.y],
        A.r / 15,
        // the words lie left of it, or below it on a phone; a band has its own
        s.narrow
          ? { left: 0, bottom: s.band ? 1 : 0.53 }
          : { left: s.band ? 0.42 : 0.46, bottom: 1 },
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

    // the contact that is lit now, and how much
    const beat = t / 1.7,
      now1 = map.touch[Math.floor(beat) % map.touch.length]!,
      synapse = Math.sin(Math.PI * (beat % 1)) * live;

    const { at, who, ink, dist } = map,
      wave = ((t / 5 + 0.15) % 1) * (map.far + 2 * map.d);
    // the tissue gives way in a slow swell that runs out from the coral cell
    if (slotOf !== map) {
      slotOf = map;
      slot = new Int32Array(f.z.length).fill(-1);
      for (let n = 0; n < at.length; n++) slot[at[n]!] = n;
    }
    // everything that goes by the cell is worked out once for each
    const gain = new Float32Array(map.cells.length);
    cells.forEach((c, id) => {
      // a signal travels out from the coral cell through the tissue
      const gap =
          (Math.hypot(c.x - coral.x, c.y - coral.y) - wave) / (0.8 * map.d),
        crest = id && gap > -1 && gap < 1 ? (1 - gap * gap) ** 2 * live : 0;
      gain[id] =
        (1 + 0.5 * crest) *
        // the tumour cells breathe
        (c.type === TUMOUR ? 1 + 0.08 * Math.sin(t * 0.9 + id * 1.7) : 1) *
        (0.4 + 0.6 * lit[id]!) *
        // while a link is in use the rest steps back, so that it is found at once
        (id === link.to ? 1 : 1 - 0.12 * live);
    });
    // the one spoken to lights up in its own colour, most as it answers; the
    // vessel is large, so it does so softly and stays second
    const told =
      link.to > 0
        ? live *
          held *
          (cells[link.to]!.type === ENDO
            ? 0.15 + 0.25 * answer
            : 0.5 + 0.4 * answer)
        : 0;
    for (let row = 0, cell = 0; row < f.rows; row++)
      for (let col = 0; col < f.cols; col++, cell++) {
        const X = col + 0.5 - A.x,
          Y = row * 2 + 1 - A.y,
          far = Math.sqrt(X * X + Y * Y) || 1,
          give =
            ((1.9 * live * Math.sin(1.257 * t - far / (1.1 * map.d))) / far) *
            Math.max(0, 1 - far / (3.5 * map.d)),
          across = Math.round(X * give * SX),
          shift = Math.round((Y * give * SY) / 2) * f.w + across,
          top = row * SY * f.w + col * SX;
        for (let j = 0; j < SY; j++)
          for (
            let x = col * SX, i = top + j * f.w, end = i + SX;
            i < end;
            i++, x++
          ) {
            const from = i - shift,
              // never round the side of the picture
              n =
                x >= across &&
                x - across < f.w &&
                from >= 0 &&
                from < slot.length
                  ? slot[from]!
                  : -1;
            if (n < 0 || f.z[i]! < 0) continue; // empty, or behind the words
            const have = (segment - dist[n]! - 5) / 9;
            if (have <= 0) continue;
            const id = who[n]!;
            let lum = ink[n]! * gain[id]!;
            if (id === link.to) lum += (1 - lum) * told;
            const v = have > 1 ? 1 : have;
            put(f, i, (lum > 1 ? 1 : lum) * v, 10, map.hue[n]!, v);
          }
      }
    // the two membranes of a contact light together
    if (synapse > 0.05)
      for (const i of now1.at)
        if (f.z[i]! >= 0 && f.lum[i]! > 0.05) {
          f.lum[i] = f.lum[i]! + (1 - f.lum[i]!) * synapse;
        }
    // T cells creeping between the others
    if (live > 0)
      map.creep.forEach(([x, y], i) => {
        // each one stretches toward where it goes, then draws its tail in
        const run = t * 0.45 + 2 * i,
          px = x + 1.3 * map.d * Math.sin(run * 0.6),
          py = y + 0.7 * map.d * Math.sin(run),
          rad = 0.2 * map.d * live,
          step = 0.5 + 0.5 * Math.sin(t * 3 + i),
          tx = px - step * rad * 1.8 * Math.cos(run * 0.6),
          ty = py - step * rad * 1.8 * Math.cos(run);
        spot(f, tx, ty, 0.6 * rad, 0.45, H.amber, 5.5);
        spot(f, px, py, rad + 1.2, 0, H.amber, 6);
        spot(f, px, py, rad, 0.6, H.amber, 5);
        spot(f, px, py, 0.55 * rad, 0.95, H.amber, 4);
      });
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
      rc * uneven(a) + 1.2 * live * Math.sin(1.257 * t - 0.6);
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
            // a thin dark gap: its neighbours press right up to it
            if (r < R + 1.1) put(f, at, 0, 2, H.coral, 0);
            continue;
          }
          const q = r / R,
            nz = Math.sqrt(1 - q * q),
            dif = Math.max(0, (x / R) * LX + (y / R) * LY - nz * LZ),
            side = Math.max(0, (x * 0.82 + y * 0.36) / R),
            ball = 0.08 + 0.66 * dif + 0.4 * side * side + 0.4 * dif ** 6,
            // from the nucleus: an oval, off centre
            nx = x + 0.28 * rc,
            ny = y - 0.18 * rc,
            inner =
              Math.hypot(
                (nx * 0.85 + ny * 0.53) / 1.22,
                (ny * 0.85 - nx * 0.53) * 1.1,
              ) / rc,
            // membrane, dense nucleus and nucleolus, envelope, soft cytoplasm
            drawn =
              r > R - 2
                ? 0.6 + 0.5 * ball
                : inner < 0.44
                  ? 0.88 + 0.3 * ball
                  : // a thin soft edge to the nucleus, then the body in its light
                    inner < 0.52
                    ? 0.2 + 0.3 * ball
                    : 0.3 + 0.62 * ball;
          const lit1 =
            synapse > 0.4 &&
            r > R - 2.2 &&
            Math.hypot(A.x + x - now1.x, A.y + y - now1.y) < 0.34 * map.d;
          put(
            f,
            at,
            lit1 ? 1 : Math.min(1, mix(ball, drawn, flat) * glow),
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
