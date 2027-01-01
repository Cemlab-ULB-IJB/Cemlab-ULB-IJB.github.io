/** A venule laid open from the side: blood streams through it, and the coral cell and its cluster are slowed against the wall. */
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
  clamp,
  anchor,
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
      // coverage below the fade keeps them paler than the coral cell on the light theme
      put(
        f,
        at,
        Math.min(1, 0.05 + 0.72 * dif + 0.3 * (1 + gz / l) ** 2) * fade,
        z,
        H.red,
        0.6 * fade,
        id,
      );
    }
}

// the vessel's axis, running away to the upper right; U and V span its cross-section
const unitOf = (v: number[]) =>
  v.map((x) => x / Math.hypot(...v)) as [number, number, number];
const cross = (a: number[], b: number[]) => [
  a[1]! * b[2]! - a[2]! * b[1]!,
  a[2]! * b[0]! - a[0]! * b[2]!,
  a[0]! * b[1]! - a[1]! * b[0]!,
];
const AX = unitOf([0.84, -0.3, 0.42]),
  U = unitOf(cross(AX, [0, 0, 1])), // across the view: points down
  V = cross(AX, U) as [number, number, number]; // towards or away from the reader
const DEEP = V[2] > 0 ? 1 : -1;
const D = 12, // distance of the cell; its radius is 1
  R = 3.5,
  WALL = 0.42,
  LEN = 46,
  START = -12;
const wrap = (x: number) => ((x % LEN) + LEN) % LEN;

export function circulation(): Scene {
  const st = stage(),
    wall = createWall(),
    q = rng(21);
  const reds = Array.from({ length: 120 }, (_, i) => ({
    a: q() * 6.283,
    d: Math.sqrt(q()) * (R - 0.55),
    z: (i / 120) * LEN + q(),
    r: 0.46 + q() * 0.05,
    w: q() * 6.28,
    tw: 0.3 + q() * 0.9,
    ti: q() * 3.14,
  }));
  const whites = [1.9, 2.6, 0.7, 2.2].map((a, i) => ({
    a,
    z: 5 + i * 11.5,
    s: 0.16 + q() * 0.08,
    r: 0.66,
    seed: q() * 9,
  }));
  const streaks = Array.from({ length: 60 }, () => ({
    a: q() * 6.283,
    d: Math.sqrt(q()) * R * 0.95,
    z: q() * LEN,
    l: 1.2 + q() * 2,
  }));
  // the cluster behind the coral cell: along, across, deep, radius, hue
  const mates = [
    [0.95, -0.85, 0.5, 0.8, H.teal],
    [-0.35, -1.25, 0.7, 0.72, H.slate],
    [1.55, 0.2, 0.9, 0.74, H.deep],
    [0.3, -0.2, 1.5, 0.8, H.teal],
  ] as const;
  let flow: number | undefined,
    last = 0;

  return (f, t, vw) => {
    clear(f);
    const s = st(f, vw),
      k = sm(0.15, 0.85, s.k),
      A = anchor(s.W, s.H, s.band);
    const speed = mix(1, 0.3, k),
      dt = t - last;
    // integrated, so that slowing down does not run the blood backwards
    flow =
      flow === undefined || dt < 0 || dt > 0.5 ? t * speed : flow + dt * speed;
    last = t;
    const fl = A.r * D,
      vx = A.x - s.px * 5,
      vy = A.y - s.py * 5;
    const cam = { x: 0, y: 0, z: 0, f: fl, ox: vx - s.W / 2, oy: vy - s.H / 2 },
      v = view(cam);
    // the cell keeps its place on the screen; the vessel shifts until its lower far wall carries it
    const off = mix(-0.2, -(R - 1.0) * 0.8, k),
      away = mix(0, 0.9, k) * DEEP;
    const P = [0, 1, 2].map(
      (i) => (i === 2 ? D : 0) + U[i]! * off + V[i]! * away,
    );
    const at3 = (z: number, a: number, d: number): [number, number, number] => {
      const c = Math.cos(a) * d,
        w = Math.sin(a) * d * DEEP;
      return [
        P[0]! + AX[0] * z + U[0] * c + V[0] * w,
        P[1]! + AX[1] * z + U[1] * c + V[1] * w,
        P[2]! + AX[2] * z + U[2] * c + V[2] * w,
      ];
    };
    const pushed = (
      p: [number, number, number],
      reach: number,
      amount: number,
    ): [number, number, number] => {
      const [dx, dy] = part(
        s,
        vx + (p[0] * fl) / p[2],
        vy + (p[1] * fl) / p[2],
        reach,
        amount,
      );
      return [p[0] + (dx * p[2]) / fl, p[1] + (dy * p[2]) / fl, p[2]];
    };
    let id = 1;
    const [px, py] = pushed(
      [Math.sin(t * 1.1) * 0.08 * speed, Math.sin(t * 1.7) * 0.07 * speed, D],
      A.r * 1.8,
      A.r * 0.5,
    );
    const lie = Math.atan2(AX[1], AX[0]);
    body(
      f,
      cam,
      v,
      {
        i: id++,
        p: [px, py, D - 0.6],
        r: 0.95 * (1 + 0.035 * Math.sin(t * 1.9)),
        long: 1.06 + 0.25 * k * (1 - sm(0.85, 1, s.k)),
        ang: lie,
        hue: H.coral,
        seed: 2,
        spin: t * 0.35 * speed,
        wob: 0.05,
        bump: 0.28,
        freq: 4,
        gain: 1.1,
        nuc: false,
      },
      t,
    );
    const lone = 1 - sm(0.8, 1, s.k); // the cluster is carried off before the cell settles alone
    for (const [a, b, z, r, hue] of mates) {
      const go = (1 - lone) * 9,
        w = Math.sin(t * 0.5 + a * 3) * 0.06;
      body(
        f,
        cam,
        v,
        {
          i: id++,
          p: [
            px + AX[0] * (a + go) + U[0] * (b + w),
            py + AX[1] * (a + go) + U[1] * (b + w),
            D + z + AX[2] * go,
          ],
          r,
          hue,
          seed: r * 20 + z,
          spin: t * 0.3 * speed,
          wob: 0.06,
          bump: 0.28,
          freq: 4,
          gain: 0.95,
        },
        t,
      );
    }
    // red cells: fastest along the axis
    for (const b of reds) {
      const z0 = wrap(b.z + flow * 5.5 * (1 - 0.75 * (b.d / R) ** 2)) + START;
      const p = pushed(
        at3(z0, b.a + 0.15 * Math.sin(t * 0.5 + b.w), b.d),
        A.r * 2,
        A.r * 1.2,
      );
      const ox = vx + (p[0] * fl) / p[2],
        oy = vy + (p[1] * fl) / p[2],
        rad = (b.r * fl) / p[2];
      if (p[2] < D + 2 && Math.hypot(ox - A.x, oy - A.y) < A.r * 1.25 + rad)
        continue; // never hide the hero
      const ends = clamp((z0 - START) / 3) * clamp((START + LEN - z0) / 6);
      const fade = ends * Math.exp(-Math.max(0, p[2] - D - 1) / 9);
      if (fade > 0.06)
        redCell(f, ox, oy, p[2], rad, b.w, b.ti + t * b.tw * speed, id++, fade);
    }
    // white cells roll along the far wall
    for (const b of whites) {
      const z0 = wrap(b.z + flow * b.s * 6) + START;
      const p = pushed(at3(z0, b.a * 0.55 + 0.5, R - b.r), A.r * 1.5, A.r);
      body(
        f,
        cam,
        v,
        {
          i: id++,
          p,
          r: b.r,
          hue: H.pale,
          seed: b.seed,
          spin: -flow * 1.5,
          wob: 0.05,
          bump: 0.6,
          freq: 6,
          gain: 1.05,
          fade: clamp((z0 - START) / 3) * clamp((START + LEN - z0) / 6),
        },
        t,
        [D + 2, 12],
      );
    }
    for (const b of streaks) {
      const z0 = wrap(b.z + flow * 8 * (1 - 0.7 * (b.d / R) ** 2)) + START;
      fibre(
        f,
        cam,
        v,
        [at3(z0, b.a, b.d), at3(z0 + b.l * speed, b.a, b.d)],
        0.02,
        H.slate,
        0.5,
        [D, 9],
      );
    }
    wall(f, vx, vy, fl, P);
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
    N = 9;
  let key = "",
    kept = false,
    // 0: not looked at yet; 1: the wall is not there; 2: depth known; 3: shaded
    state = new Uint8Array(0),
    Z = new Float64Array(0),
    lum = new Float32Array(0),
    hue = new Uint8Array(0);
  return (f: Frame, vx: number, vy: number, fl: number, P: number[]): void => {
    const now = `${f.w} ${f.h} ${vx} ${vy} ${fl} ${P}`,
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
