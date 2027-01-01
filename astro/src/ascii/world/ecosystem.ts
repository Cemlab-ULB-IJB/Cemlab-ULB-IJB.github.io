/** The cell between the tumour nest and the stroma: collagen ropes, fibroblasts lying along them, immune cells. */
import { body, clear, fibre, Hue as H, SX, SY, type Frame } from "../render.ts";
import {
  anchor,
  ground,
  clamp,
  flat,
  LX,
  LY,
  LZ,
  mix,
  pack,
  part,
  put,
  rng,
  sm,
  stage,
  type Scene,
} from "./common.ts";

/** A lit, round-sectioned band along y = yc(x), `hw` thick to either side, `z` deep. */
function tube(
  f: Frame,
  x0: number,
  x1: number,
  yc: (x: number) => number,
  hw: (x: number) => number,
  z: number,
  hue: number,
  cov: number,
  albedo: (x: number, y: number, across: number) => number,
  /** Width of the bare margin that sets the band off from what lies behind it. */
  halo = 0,
): void {
  for (
    let i = Math.max(0, Math.floor(x0 * SX)),
      end = Math.min(f.w - 1, Math.ceil(x1 * SX));
    i <= end;
    i++
  ) {
    const x = (i + 0.5) / SX,
      r = hw(x);
    if (r <= 0.05) continue;
    const y = yc(x),
      slope = yc(x + 1) - y,
      len = Math.sqrt(1 + slope * slope),
      reach = r * len,
      outer = reach + halo * len;
    const top = Math.max(0, Math.floor(((y - outer) * SY) / 2)),
      bottom = Math.min(f.h - 1, Math.ceil(((y + outer) * SY) / 2));
    for (let j = top; j <= bottom; j++) {
      const py = ((j + 0.5) * 2) / SY,
        q = (py - y) / reach;
      const at = j * f.w + i;
      if (q <= -1 || q >= 1) {
        if (Math.abs(py - y) < outer && z < f.z[at]!)
          put(f, at, 0, z, hue, 0, 0);
        continue;
      }
      const nz = Math.sqrt(1 - q * q),
        depth = z - r * nz;
      if (depth >= f.z[at]!) continue;
      const dif = Math.max(
        0,
        (-slope / len) * q * LX + (q / len) * LY - nz * LZ,
      );
      const c = cov * clamp((1 - Math.abs(q)) * 4);
      put(
        f,
        at,
        Math.min(1, albedo(x, py, q) * (0.12 + 0.95 * dif)),
        depth,
        hue,
        c,
        0,
      );
    }
  }
}

export function ecosystem(): Scene {
  const st = stage(),
    q = rng(17);
  const nest = pack(64, 3.2, 0.78, 9)
    .map((c) => ({
      ...c,
      hue: [H.teal, H.teal, H.deep, H.slate][Math.floor(q() * 4)]!,
      bump: 0.2 + q() * 0.4,
      freq: 3 + q() * 5,
      nuc: q() < 0.6,
      gain: 0.8 + q() * 0.3,
    }))
    .sort((a, b) => a.p[2]! - b.p[2]!);
  // collagen: [offset from the focus, half width, depth, strength]
  const ropes = (
    [
      [15, 9, 20, 0.75],
      [46, 12, -6, 0.9],
      [-30, 5, 60, 0.4],
      [76, 9, 30, 0.6],
      [-58, 3.5, 80, 0.3],
      // the last three lie below the wide view: they carry the matrix down a phone screen
      [108, 8, 40, 0.6],
      [142, 11, 30, 0.55],
      [178, 7, 50, 0.5],
    ] as const
  ).map(([o, w, z, a]) => ({ o, w, z, a, ph: q() * 6 }));
  // fibroblasts: [rope, along (from the focus), half length, half width]
  const blasts = [
    [1, 8, 40, 8],
    [0, 40, 30, 6.5],
    [2, -30, 30, 5.5],
  ] as const;
  const immune = [
    [-38, 4],
    [-27, -22],
    [2, 31],
    [25, 36],
    [-47, 25],
  ] as const;

  return (f, t, vw) => {
    clear(f);
    const s = st(f, vw),
      k = sm(0, 1, s.k),
      n = s.narrow;
    const U = n
      ? Math.min(s.W / 100, s.H / 150) * 1.05
      : Math.min(s.W / 206, s.H / 130); // layout unit
    const cx = (n ? 0.52 : 0.64) * s.W,
      cy = (n ? 0.31 : 0.52) * s.H;
    const [cam, v] = flat(s, 260, cx, cy);
    const slope = n ? -0.38 : -0.3;
    const pushed = (
      x: number,
      y: number,
      reach: number,
      amount: number,
    ): [number, number] => {
      const [dx, dy] = part(s, cx + x, cy + y, reach, amount);
      return [x + dx, y + dy];
    };
    let id = 1;

    // the view follows the cell along its rope: everything else slides back up the slope
    const A = anchor(s.W, s.H, s.band),
      w = mix(-24, 36, k) * U;
    const nx = (n ? 18 : 42) * U + w,
      ny = (n ? -30 : -24) * U + w * slope,
      sc = (n ? 9 : 11) * U;
    for (let i = 0; i < immune.length; i++) {
      let x =
          nx +
          immune[i]![0] * U * (n ? 0.75 : 1) +
          Math.sin(t * 0.9 + i * 2) * 1.8 * U,
        y = ny + immune[i]![1] * U + Math.cos(t * 0.7 + i) * 1.6 * U;
      // immune cells go to the pointer
      x = mix(x, s.mx - cx + Math.cos(i * 1.3) * 11 * U, s.on * 0.8);
      y = mix(y, s.my - cy + Math.sin(i * 1.3) * 11 * U, s.on * 0.8);
      body(
        f,
        cam,
        v,
        {
          i: id++,
          p: [x, y, -58 * U],
          r: 4.2 * U,
          hue: H.pale,
          seed: i * 2.3,
          spin: t * 0.8,
          wob: 0.1,
          bump: 0.8,
          freq: 8,
          gain: 1.15,
        },
        t,
      );
    }
    // the hero, between nest and stroma, setting off along a rope
    const ropeY = (r: (typeof ropes)[number], x: number) =>
      A.y +
      (r.o - 2) * U +
      (x - A.x) * slope +
      Math.sin((x - cx - w) / (34 * U) + r.ph) * 4 * U;
    const [ax, ay] = pushed(
      A.x - cx,
      A.y - cy + Math.sin(t * 0.9) * 0.7 * U,
      26 * U,
      10 * U,
    );
    body(
      f,
      cam,
      v,
      {
        i: id++,
        p: [ax, ay, -44 * U],
        r: ((A.r * (260 - 44 * U)) / 260) * (1 + 0.035 * Math.sin(t * 1.9)),
        long: 1.15 + 0.5 * sm(0, 0.4, s.k) * (1 - sm(0.75, 1, s.k)),
        flat: 0.8,
        ang: Math.atan(slope),
        hue: H.coral,
        seed: 2,
        spin: t * 0.25,
        wob: 0.07,
        bump: 0.3,
        freq: 5,
        gain: 1,
        nuc: true,
      },
      t,
    );
    // one immune cell crawls down the coral cell's rope, touches it, and draws back
    {
      const u = (t / 16 + 0.3) % 1,
        out = sm(0, 0.45, u) * (1 - sm(0.7, 1, u)), // 0 far, 1 touching
        gap = mix(46 * U, A.r * 1.22 + 3.5 * U, out),
        step = Math.sin(t * 3.2) * (out < 0.98 ? 1 : 0.25),
        dx = gap / Math.hypot(1, slope),
        [x, y] = pushed(
          A.x - cx + dx,
          A.y - cy + dx * slope - 1.5 * U + Math.sin(dx / (9 * U)) * 1.2 * U,
          20 * U,
          8 * U,
        );
      const crawler = {
        i: id++,
        hue: H.pale,
        seed: 4,
        spin: t * 0.6,
        wob: 0.09,
        bump: 0.5,
        freq: 6,
        gain: 1.15,
      };
      body(
        f,
        cam,
        v,
        {
          ...crawler,
          p: [x, y, -62 * U],
          r: 5.6 * U,
          long: 1.2 + 0.14 * step,
          ang: Math.atan(slope),
          nuc: true,
        },
        t,
      );
      // the leading foot, reaching ahead
      body(
        f,
        cam,
        v,
        {
          ...crawler,
          i: id++,
          p: [x - (6.2 + step) * U, y - (6.2 + step) * U * slope, -60 * U],
          r: 2.4 * U,
          long: 1.5,
          ang: Math.atan(slope),
        },
        t,
      );
    }
    for (const c of nest) {
      const br = 1 + 0.02 * Math.sin(t * 0.8 + c.seed);
      const [x, y] = pushed(
        nx + c.p[0]! * sc * br,
        ny + c.p[1]! * sc * br * 0.9,
        24 * U,
        10 * U,
      );
      body(
        f,
        cam,
        v,
        {
          ...c,
          i: id++,
          p: [x, y, c.p[2]! * sc * 0.6],
          r: c.r * sc,
          spin: t * 0.1 + c.seed,
          wob: 0.04,
        },
        t,
        [260, 90],
      );
    }
    const bend = (x: number, y: number) => y + part(s, x, y, 24 * U, 13 * U)[1];
    for (let b = 0; b < blasts.length; b++) {
      const [at, along, half, wide] = blasts[b]!,
        rope = ropes[at]!;
      const mid =
          cx + w + (along * (n ? 0.65 : 1) + Math.sin(t * 0.5 + b * 2) * 3) * U,
        L = half * U;
      const u = (x: number) => (x - mid) / L;
      tube(
        f,
        mid - L,
        mid + L,
        (x) =>
          bend(
            x,
            ropeY(rope, x) -
              rope.w * U * 0.35 +
              Math.sin(u(x) * 3 + b) * 1.5 * U,
          ),
        (x) => {
          const a = 1 - u(x) ** 2;
          return a <= 0 ? 0 : (wide * a * a + 0.8) * U;
        },
        rope.z - 45 * U,
        H.slate,
        1,
        (x, _y, across) => {
          const nd = Math.hypot((x - mid) / (L * 0.2), across / 0.55);
          return nd < 1 ? (nd > 0.6 ? 0.2 : 1.35) : 1;
        },
        3.5 * U,
      );
    }
    for (const r of n ? ropes : ropes.slice(0, 5)) {
      const ph = r.ph;
      tube(
        f,
        0,
        s.W,
        (x) => bend(x, ropeY(r, x)),
        (x) =>
          r.w *
          U *
          (1 +
            0.18 * Math.sin((x - w) / (13 * U) + ph * 3) +
            0.1 * Math.sin((x - w) / (5 * U) + ph)),
        r.z,
        r.a > 0.7 ? H.deep : r.a > 0.5 ? H.teal : H.dim,
        0.45 * r.a,
        // strands twisted round one another
        (x, _y, across) =>
          r.a *
          (0.46 +
            0.42 *
              Math.sin(
                across * r.w * 0.75 +
                  1.6 * Math.sin((x - w) / (19 * U) + ph) +
                  (x - w) / (9 * U),
              )),
      );
      // loose fibres peeling off
      for (const side of [-1.5, 1.45])
        fibre(
          f,
          cam,
          v,
          Array.from({ length: 40 }, (_, i) => {
            const x = (i / 39) * s.W * 1.05 - 3;
            return [
              x - cx,
              bend(
                x,
                ropeY(r, x) +
                  side * r.w * U +
                  Math.sin((x - w) / (11 * U) + ph + side) * 3 * U,
              ) - cy,
              r.z,
            ];
          }),
          0.3,
          H.slate,
          (n ? 0.2 : 0.5) * r.a,
        );
    }
    ground(f, s, t, 0.74);
  };
}
