/** The primary tumour: a packed mass lit as one body, and the coral cell that works loose from it. */
import { body, clear, fibre, Hue as H, view } from "../render.ts";
import {
  anchor,
  clamp,
  ground,
  mix,
  pack,
  part,
  rng,
  sm,
  stage,
  type Scene,
} from "./common.ts";

// how large the mass is beside the window it was first drawn for
const SMALL = 0.88;

export function tumour(): Scene {
  const st = stage(),
    q = rng(8);
  const C = pack(135, 3.3, 0.84, 3).map((c) => {
    const u = q();
    return {
      ...c,
      hue: u < 0.5 ? H.teal : u < 0.78 ? H.deep : H.slate,
      bump: 0.12 + q() * 0.3,
      freq: 2.5 + q() * 3,
      gain: 0.85 + q() * 0.3,
      nuc: false,
    };
  });
  const R = Math.max(...C.map((c) => Math.hypot(...c.p) + c.r));
  const fib = Array.from({ length: 26 }, () => {
    const z = 2 + q() * 7,
      y = -9 + q() * 18,
      k = q() * 0.5 - 0.1,
      ph = q() * 6;
    return Array.from({ length: 28 }, (_, i) => [
      -17 + i * 1.2,
      y + i * 0.3 * (0.6 + k) + Math.sin(i * 0.5 + ph) * 0.35,
      z + Math.sin(i * 0.3 + ph) * 0.8,
    ]);
  });
  return (f, t, vw) => {
    clear(f);
    const s = st(f, vw),
      k = sm(0.02, 0.9, s.k),
      n = s.narrow,
      A = anchor(s.W, s.H, s.band);
    const D = 15,
      rad = (n ? s.W * 0.56 : s.H * 0.56) * SMALL * mix(1, 1.22, k),
      fl = (rad * D) / R;
    // the view follows the cell out: the mass slides off to the right
    // wider than a laptop's window the mass comes inwards, or most of it lies past the edge
    const wide = clamp((s.W / s.H - 1.8) / 0.5);
    const cx = (n ? mix(0.66, 0.98, k) : mix(0.81, 1.0, k) - 0.1 * wide) * s.W,
      cy = (n ? 0.21 : mix(0.47, 0.42, k)) * s.H;
    const cam = {
      x: s.px * 0.7,
      y: s.py * 0.5,
      z: -D,
      f: fl,
      ox: cx - s.W / 2,
      oy: cy - s.H / 2,
      yaw: s.px * 0.12,
      pitch: -s.py * 0.08,
    };
    const v = view(cam);
    const push = (p: number[], amount: number) => {
      const c = v(p),
        m = fl / c[2]!,
        [dx, dy] = part(s, cx + c[0]! * m, cy + c[1]! * m, rad * 0.35, amount);
      return [p[0]! + dx / m, p[1]! + dy / m, p[2]!];
    };
    // the coral cell, placed on the screen: first in the mass's lower left face, then at the common anchor
    const z = mix(-3.3, -4.2, k),
      m = (D + z) / fl,
      sway = k * Math.sin(t * 0.8) * 0.6;
    const shrunk = (from: number, to: number) => to + (from - to) * SMALL;
    const hx = mix(shrunk((n ? 0.3 : 0.565) * s.W, cx), A.x, k),
      hy = mix(shrunk((n ? 0.34 : 0.7) * s.H, cy), A.y, k) + sway;
    let id = 1;
    body(
      f,
      cam,
      v,
      {
        i: id++,
        p: push([(hx - cx) * m, (hy - cy) * m, z], rad * 0.08),
        r:
          mix(A.r * 0.82 * SMALL, A.r, k) * m * (1 + 0.035 * Math.sin(t * 1.9)),
        long: 1 + 0.5 * Math.sin(Math.PI * k) ** 2,
        ang: -0.35,
        hue: H.coral,
        seed: 2,
        spin: t * 0.25,
        wob: 0.05,
        bump: 0.28,
        freq: 4,
        gain: 1.1,
        nuc: false,
      },
      t,
    );
    // immune cells patrol, and go to the pointer
    for (let i = 0; i < 5; i++) {
      const a = i * 1.26 + t * 0.11,
        d = R + 0.5 + (i % 3) * 0.4;
      const p = [
        Math.cos(a) * d,
        Math.sin(i * 2.4) * 3.4 + Math.sin(t * 0.7 + i) * 0.4,
        Math.sin(a) * d * 0.7 - 1.5,
      ];
      const c = v(p),
        m = fl / c[2]!,
        pull = s.on * 0.75;
      p[0]! += ((s.mx + Math.cos(i * 2) * 9 - cx - c[0]! * m) / m) * pull;
      p[1]! += ((s.my + Math.sin(i * 2) * 9 - cy - c[1]! * m) / m) * pull;
      body(
        f,
        cam,
        v,
        {
          i: id++,
          p,
          r: 0.3 + (i % 2) * 0.05,
          hue: H.pale,
          seed: i * 1.7,
          spin: t * 0.7,
          bump: 0.7,
          freq: 7,
          gain: 1.1,
        },
        t,
        [D, 9],
      );
    }
    const ry = t * 0.06,
      c = Math.cos(ry),
      sn = Math.sin(ry);
    const seen = C.map(
      (b) =>
        [b, b.p[0]! * c + b.p[2]! * sn, b.p[2]! * c - b.p[0]! * sn] as const,
    ).sort((a, b) => a[2] - b[2]);
    for (const [b, x, z] of seen) {
      if (z > 1.6) break;
      // one light for the whole mass: bright upper left shoulder, lower right in shade
      const mass = mix(
        0.42,
        1.12,
        sm(-0.75, 0.7, (-0.62 * x - 0.6 * b.p[1]! - 0.5 * z) / R),
      );
      const br = 1 + 0.022 * Math.sin(t * 1.1 + x * 0.8 + b.p[1]! * 0.6);
      body(
        f,
        cam,
        v,
        {
          ...b,
          i: id++,
          p: push([x * br, b.p[1]! * br, z * br], rad * 0.25),
          gain: b.gain * mass,
          spin: ry + b.seed,
          wob: 0.045,
        },
        t,
      );
    }
    for (const l of fib) fibre(f, cam, v, l, 0.05, H.dim, 0.3, [D - 5, 8]);
    ground(f, s, t, 0.43);
  };
}
