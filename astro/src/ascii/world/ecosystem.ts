/**
 * A tissue section as a multiplex stain shows it, filling its side of the window
 * and running off it: nests of packed tumour cells, stroma of fibroblasts lying
 * side by side between them, matrix fibres, immune cells, vessels cut across.
 * The coral cell is held by its neighbours in the middle of it. All of it is
 * light in the samples. The map is worked out once for each size; in a frame
 * its cells only drift, each at its own pace, and a few T cells creep.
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

interface Cell {
  x: number;
  y: number;
}

// where things are, in columns and rows from the coral cell, each times z
interface Layout {
  /** Tumour nests: middle and half axes. The first holds the coral cell. */
  nests: readonly (readonly [number, number, number, number])[];
  /** Middle and half axes. */
  vessels: readonly (readonly [number, number, number, number])[];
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
};

interface Tissue {
  /** Radius of the coral cell in the map, and the width of a tumour cell. */
  rc: number;
  d: number;
  cells: Cell[];
  /** The samples that hold something: where, whose, how bright, what colour. */
  at: Int32Array;
  who: Int16Array;
  ink: Float32Array;
  hue: Uint8Array;
  /** When each cell comes into view, 0 to 1: no order that the eye can follow. */
  due: Float32Array;
  /** Where T cells creep about, and the two paces of each. */
  creep: (readonly [number, number, number, number])[];
}

/** The coral cell's outline in the map, as a share of its radius: never a circle. */
const uneven = (a: number) =>
  1 +
  0.08 * Math.sin(2 * a + 0.6) +
  0.06 * Math.sin(3 * a + 1) +
  0.03 * Math.sin(5 * a);

/** Works the map out in steps of a few milliseconds, so that a page at work can wait between them. */
function* build(
  f: Frame,
  L: Layout,
  C: P,
  z: number,
  edge: { left: number; bottom: number },
): Generator<undefined, Tissue> {
  const q = rng(23),
    d = 18.5 * z;
  const n = f.w * f.h,
    ink = new Float32Array(n),
    hue = new Uint8Array(n),
    who = new Int16Array(n).fill(-1);
  const cells: Cell[] = [];
  const add = (x: number, y: number) => cells.push({ x, y }) - 1;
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
  const nestAt = (x: number, y: number, k: number, most: number) => {
    const [nx, ny, rx, ry] = L.nests[k]!,
      ex = (x - X(nx)) / (rx * 1.13 * z),
      ey = (y - Y(ny)) / (ry * 1.13 * 2 * z),
      far = Math.sqrt(ex * ex + ey * ey);
    // well outside, or certain to be past `most`, the outline's wobble makes no difference
    if (far > 1.8 || far / 1.11 > most) return far / 1.11;
    const a = Math.atan2(ey, ex);
    return (
      far / (1 + 0.07 * Math.sin(3 * a + k) + 0.04 * Math.sin(7 * a + 2 * k))
    );
  };
  const nearest = (x: number, y: number) => {
    let least = Infinity;
    for (let k = 0; k < L.nests.length; k++)
      least = Math.min(least, nestAt(x, y, k, least));
    return least;
  };

  // the coral cell first, well over a tumour cell
  const rc = 15.5 * z;
  add(C[0], C[1]);

  const vessels = L.vessels.map(([col, row, rx, ry]) => ({
    x: X(col),
    y: Y(row),
    rx: rx * z,
    ry: ry * 2 * z,
  }));
  const inVessel = (x: number, y: number, room: number) =>
    vessels.some(
      (v) =>
        ((x - v.x) / (v.rx + room)) ** 2 + ((y - v.y) / (v.ry + room)) ** 2 < 1,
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

  // matrix: fine wavy strands that follow the curve round each nest
  for (let j = 0, at = 0; j < f.h; j++) {
    if (j % 32 === 31) yield;
    const y = ((j + 0.5) * 2) / SY;
    for (let i = 0; i < f.w; i++, at++) {
      const x = (i + 0.5) / SX;
      if (!within(x, y) || inVessel(x, y, 3 * z) || nearest(x, y) < 1.08)
        continue;
      L.nests.forEach(([nx, ny, ax, ay], k) => {
        const m = nestAt(x, y, k, 1.45);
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
    const id = add(x, y);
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
  };

  // stroma: fibroblasts side by side, wrapping the nests they lie between
  for (let j = 0, y = 0; y < tall; y += 0.3 * d, j++)
    for (let x = left + (j % 3) * 0.4 * d; x < W; x += 1.3 * d) {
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
        0.16 * d,
        c,
        sn,
        0.24 + 0.1 * tone,
        0.38 + 0.12 * tone,
        tone < 0.7 ? H.deep : H.slate,
      );
    }

  yield;
  // tumour cells: a shaken grid of centres, each sample to the nearest
  const first = cells.length;
  const shape: { c: number; s: number; long: number; w: number }[] = [];
  /** Whether a tumour cell may have its middle here. */
  const room = (x: number, y: number, k: number) =>
    within(x, y) &&
    nearest(x, y) <= k &&
    Math.hypot(x - C[0], y - C[1]) >= rc + 0.36 * d &&
    Math.hypot(x - docked[0], y - docked[1]) > 0.6 * d &&
    Math.hypot(x - leaning[0], y - leaning[1]) > 0.6 * d &&
    !inVessel(x, y, 0.5 * d);
  for (let j = 0, y = -d; y < tall + d; y += 0.86 * d, j++)
    for (let x = left + (j & 1) * 0.5 * d; x < W + d; x += d) {
      const px = x + (q() - 0.5) * 0.7 * d,
        py = y + (q() - 0.5) * 0.6 * d,
        size = 0.62 + 0.85 * q(),
        a = q() * 3.14;
      if (!room(px, py, 0.93)) continue;
      add(px, py);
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
      let id = first;
      while (
        id < cells.length &&
        (cells[id]!.x - x) ** 2 + (cells[id]!.y - y) ** 2 >= (0.66 * d) ** 2
      )
        id++;
      if (id < cells.length) continue;
      const a = q() * 3.14;
      add(x, y);
      shape.push({
        c: Math.cos(a),
        s: Math.sin(a),
        long: 1 + 0.3 * q(),
        w: 0.5 * d * (-0.25 + 0.15 * q()),
      });
    }
  yield;
  const last = cells.length;
  const d1 = new Float32Array(n).fill(1e9),
    d2 = new Float32Array(n).fill(1e9),
    owner = new Int16Array(n);
  for (let id = first; id < last; id++) {
    if (id % 64 === 63) yield;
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
      // unread, but its draw keeps the immune cells where they are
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
  for (let at = 0; at < n; at++) {
    if (at % (64 * f.w) === 0) yield;
    const r = d1[at]!;
    // no cell near: farther than the widest reach
    if (r > 1.15 * d) continue;
    const x = ((at % f.w) + 0.5) / SX,
      y = ((Math.floor(at / f.w) + 0.5) * 2) / SY,
      // how far from the coral cell: beside it, the others close every gap
      off = Math.sqrt((x - C[0]) ** 2 + (y - C[1]) ** 2) - rc,
      reach = off < 0.5 * d ? 1.15 * d : 0.63 * d;
    if (r > reach) continue;
    const id = owner[at]!;
    if (inVessel(x, y, 1.5)) continue;
    if (!within(x, y) || nearest(x, y) > 1.03) continue;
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
    macro: boolean,
    light: number,
  ) => {
    const id = add(x, y);
    round(x, y, r * 1.2 + 1.4, (dx, dy) => {
      const a = Math.atan2(dy, dx),
        ragged = macro
          ? 1 + 0.09 * Math.sin(3 * a + 1) + 0.07 * Math.sin(5 * a)
          : 1,
        e = Math.hypot(dx, dy) / ragged;
      if (e > r + 1.2) return null;
      if (e > r) return [0, 0, -1];
      const nucleus = macro
        ? e < 0.62 * r && Math.hypot(dx - 0.4 * r, dy - 0.3 * r) > 0.42 * r
        : e < 0.6 * r;
      const up = clamp(
        0.62 + 0.5 * ((dx * LX + dy * LY) / r) + (nucleus ? 0.12 : 0),
        0.15,
        1,
      );
      return [up * (0.3 + 0.6 * light), H.amber, id];
    });
  };

  yield;
  // vessels: a closed wall of flat cells, red cells in the lumen
  vessels.forEach((v) => {
    const { x, y, rx, ry } = v,
      FLAT = 9,
      thick = 4 * z;
    const wallId = add(x - rx, y);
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
  });

  // immune cells: strewn through the stroma, and gathered at nest borders
  const taken: P[] = [];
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
  const immune = (
    x: number,
    y: number,
    r: number,
    macro = false,
    light = 1,
  ) => {
    taken.push([x, y]);
    small(x, y, r, macro, light);
  };
  const area = (W - left) * Math.min(tall, bottom);
  L.nests.forEach(([nx, ny, ax, ay], k) => {
    {
      const a = q() * 6.28,
        x = X(nx + Math.cos(a) * ax * 1.14),
        y = Y(ny + Math.sin(a) * ay * 1.14);
      for (let m = 0; m < 3 + (k % 3); m++) {
        const px = x + (q() - 0.5) * 1.3 * d,
          py = y + (q() - 0.5) * 0.9 * d;
        if (free(px, py, 0.36 * d) && nearest(px, py) > 0.96)
          immune(px, py, (0.2 + 0.04 * q()) * d);
      }
    }
  });
  for (let i = 0, n = area / (d * d * 22); ; i++) {
    const x = left + q() * (W - left),
      y = q() * Math.min(tall, bottom);
    if (nearest(x, y) > 1.15 && free(x, y, 1.7 * d))
      immune(x, y, (0.25 + 0.05 * q()) * d, true, 0.5);
    if (i > n) break;
  }
  for (let i = 0, n = area / (d * d * 16); i < n; i++) {
    const x = left + q() * (W - left),
      y = q() * Math.min(tall, bottom);
    if (free(x, y, 0.8 * d)) immune(x, y, (0.19 + 0.05 * q()) * d, false, 0.65);
  }
  const creep: [number, number, number, number][] = [];
  for (let i = 0; i < 600 && creep.length < 16; i++) {
    const x = left + 2 * d + q() * Math.min(W - left, 110 * z),
      y = q() * Math.min(tall, bottom);
    if (nearest(x, y) > 1.05 && free(x, y, 0.5 * d))
      creep.push([x, y, 0.05 + 0.09 * q(), 0.04 + 0.07 * q()]);
  }

  // the neighbours that hold the coral cell
  const flatCell = ([x, y]: P, along: number, across: number, a: number) => {
    const id = add(x, y),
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
  };
  flatCell(docked, 0.5 * d, 0.24 * d, T_AT);
  // a macrophage reaching round it: a ragged arm over the top and its body
  const macro = add(...around(M_AT - 0.55, rc + 0.52 * d));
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
  const skin = (x: number, y: number) => {
    const far = Math.sqrt((x - C[0]) ** 2 + (y - C[1]) ** 2);
    // no need for the outline out there
    return far > 1.2 * rc + 3
      ? far
      : far - rc * uneven(Math.atan2(y - C[1], x - C[0]));
  };
  yield;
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
  const at: number[] = [];
  for (let i = 0; i < n; i++) if (ink[i] !== 0) at.push(i);
  // a little from the middle outwards, mostly by chance, so no ring shows
  const reach = Math.hypot(W - C[0], tall);
  const due = Float32Array.from(
    cells,
    (c) =>
      0.25 * Math.min(1, Math.hypot(c.x - C[0], c.y - C[1]) / reach) +
      0.75 * q(),
  );
  return {
    rc,
    d,
    cells,
    at: Int32Array.from(at),
    who: Int16Array.from(at, (i) => Math.max(0, who[i]!)),
    ink: Float32Array.from(at, (i) => ink[i]!),
    hue: Uint8Array.from(at, (i) => hue[i]!),
    due,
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

export function ecosystem(): Scene {
  const st = stage();
  let key = "",
    map: Tissue,
    making: ReturnType<typeof build> | undefined;
  // how much the pointer lights each cell, eased; and where each has drifted to
  let lit = new Float32Array(0),
    across = new Float32Array(0),
    down = new Float32Array(0),
    shown = new Float32Array(0);

  const scene: Scene = (f, t, vw): void | false => {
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
      making = build(
        f,
        s.narrow ? NARROW : WIDE,
        [A.x, A.y],
        A.r / 15,
        // the words lie left of it, or below it on a phone; a band has its own
        s.narrow
          ? { left: 0, bottom: s.band ? 1 : 0.53 }
          : { left: s.band ? 0.42 : 0.46, bottom: 1 },
      );
    }
    while (making) {
      const step = making.next();
      if (!step.done) {
        if (vw.ahead) return false;
        continue;
      }
      making = undefined;
      map = step.value;
      lit = new Float32Array(map.cells.length);
      across = new Float32Array(map.cells.length);
      down = new Float32Array(map.cells.length);
      shown = new Float32Array(map.cells.length);
    }
    const { cells, rc, d, at, who, ink, hue, due } = map;

    // the tissue comes in round the lone cell, and goes again at the very end
    const back = 1 - sm(0.83, 0.98, k),
      grow = sm(0, 0.25, k) * back,
      // how flat the coral cell is: a lit ball at both ends
      flat = sm(0.02, 0.2, k) * (1 - sm(0.86, 0.99, k));

    // the cell under the pointer
    let over = -1;
    if (s.on > 0.5) {
      let best = d;
      cells.forEach((c, id) => {
        const r = Math.hypot(c.x - s.mx, c.y - s.my) - (id ? 0 : rc / 2);
        if (r < best) ((best = r), (over = id));
      });
    }

    // what goes by the cell is worked out once for each
    cells.forEach((c, id) => {
      const near =
        over < 0 || id === over
          ? 0
          : sm(
              4 * d,
              d,
              Math.hypot(c.x - cells[over]!.x, c.y - cells[over]!.y),
            );
      // 1 under the pointer, below 0 for those round it, which step back
      lit[id] = lit[id]! + ((id === over ? 1 : -0.75 * near) - lit[id]!) * 0.12;
      shown[id] = clamp((grow * 1.3 - due[id]!) / 0.3);
      // each drifts less than a character, slowly, at its own pace
      across[id] =
        0.9 * Math.sin(t * (0.07 + 0.05 * ((id * 0.618) % 1)) + id * 2.4);
      down[id] =
        0.7 * Math.sin(t * (0.06 + 0.05 * ((id * 0.414) % 1)) + id * 1.3);
    });
    // the matrix goes by the coral cell's number: it neither drifts nor lights
    across[0] = down[0] = 0;
    lit[0] = over === 0 ? lit[0]! : 0;
    shown[0] = clamp(grow * 2 - 0.6);
    const part = (v: number) => 0.5 * clamp(v / (0.5 * d), -1, 1);
    for (let n = 0; n < at.length; n++) {
      const id = who[n]!,
        v = shown[id]!;
      if (v <= 0) continue;
      // a step runs once through the cell, top to bottom or side to side: no jump
      const c = cells[id]!,
        col = at[n]! % f.w,
        row = (at[n]! - col) / f.w,
        dx = id ? Math.round(across[id]! + part((row * 2) / SY - c.y)) : 0,
        dy = id ? Math.round(down[id]! + part(col / SX - c.x)) : 0,
        x = col + dx,
        i = at[n]! + dx + f.w * dy;
      // never round the side of the picture, nor behind the words
      if (x < 0 || x >= f.w || i < 0 || i >= f.z.length || f.z[i]! < 0)
        continue;
      const lum = ink[n]! * (id ? 1 + 0.6 * lit[id]! : 1);
      put(f, i, (lum > 1 ? 1 : lum) * v, 10, hue[n]!, v);
    }
    // T cells creeping between the others, each by its own slow path
    map.creep.forEach(([x, y, a, b], i) => {
      const v = clamp((grow * 1.3 - 0.3 - 0.6 * ((i * 0.618) % 1)) / 0.3);
      if (v <= 0) return;
      const px = x + 1.2 * d * Math.sin(t * a + 2.1 * i),
        py = y + 0.9 * d * Math.sin(t * b + 1.3 * i),
        rad = 0.2 * d * v;
      spot(f, px, py, rad + 1.2, 0, H.amber, 6);
      spot(f, px, py, rad, 0.6 * v, H.amber, 5);
      spot(f, px, py, 0.55 * rad, 0.95 * v, H.amber, 4);
    });

    // the coral cell: a lit ball that settles flat into its place in the map
    {
      const reach = Math.max(A.r, rc) + 2,
        glow = 1 + 0.25 * lit[0]!;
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
            R = mix(A.r, rc * uneven(a), flat);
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
  };
  scene.calm = true;
  return scene;
}
