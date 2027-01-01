/** Another organ: its own tissue, and the nodule of daughters that the coral cell founds in it. */
import { body, clear, Hue as H } from "../render.ts";
import {
  anchor,
  clamp,
  flat,
  hash,
  mix,
  pack,
  part,
  relief,
  rng,
  sheet,
  sm,
  stage,
  type Scene,
} from "./common.ts";

export function colony(): Scene {
  const st = stage(),
    q = rng(33);
  // daughters, nearest to the founder first; positions in founder radii
  const kids = pack(44, 2.55, 0.74, 12)
    .map((c) => ({
      ...c,
      p: c.p.map((x) => x * 1.05),
      d: Math.hypot(c.p[0]!, c.p[1]!, c.p[2]! + 2),
      gain: 0.62 + q() * 0.22,
    }))
    .filter((c) => c.p[2]! < 0.9)
    .sort((a, b) => a.d - b.d);
  return (f, t, vw) => {
    clear(f);
    const s = st(f, vw),
      k = sm(0.05, 1, s.k),
      n = s.narrow,
      A = anchor(s.W, s.H, s.band);
    const cx = mix(A.x, (n ? 0.54 : 0.745) * s.W, k),
      cy = mix(A.y, (n ? 0.24 : 0.5) * s.H, k),
      r = A.r * mix(1, 0.86, k);
    const [cam, v] = flat(s, 300, cx, cy);
    const grow = k * (kids.length + 3);
    let id = 1;
    const pushed = (x: number, y: number, amount: number): [number, number] => {
      const [dx, dy] = part(s, cx + x, cy + y, r * 2, amount);
      return [x + dx, y + dy];
    };
    const [x0, y0] = pushed(-0.5 * r * k, 0.35 * r * k, r * 0.4);
    const zf = -r * mix(0.8, 3.1, k);
    body(
      f,
      cam,
      v,
      {
        i: id++,
        p: [x0, y0, zf],
        r: ((r * (300 + zf)) / 300) * (1 + 0.035 * Math.sin(t * 1.9)),
        long: 1.06,
        ang: -0.4,
        hue: H.coral,
        seed: 2,
        spin: t * 0.25,
        wob: 0.05,
        bump: 0.28,
        freq: 4,
        gain: 1.15,
        nuc: false,
      },
      t,
    );
    for (let i = 0; i < kids.length; i++) {
      const g = sm(0, 3, grow - i);
      if (g <= 0) break;
      const b = kids[i]!,
        br = g * (1 + 0.025 * Math.sin(t * 1.1 + b.p[0]! + b.p[1]!));
      const [x, y] = pushed(
        mix(x0, b.p[0]! * r, br),
        mix(y0, b.p[1]! * r, br),
        r * 0.5,
      );
      // one light for the whole nodule, as in the primary tumour
      const lit = mix(
        0.5,
        1.6,
        sm(-2.2, 2.2, -0.62 * b.p[0]! - 0.6 * b.p[1]! - 0.5 * b.p[2]!),
      );
      body(
        f,
        cam,
        v,
        {
          i: id++,
          p: [x, y, b.p[2]! * r * g - r * 0.3],
          r: b.r * r * (0.45 + 0.55 * g) * 1.12,
          hue: H.coral,
          seed: b.seed,
          spin: t * 0.15 + b.seed,
          wob: 0.06,
          bump: 0.25,
          freq: 3.5,
          gain: b.gain * lit,
        },
        t,
      );
    }
    // the organ's own cells, squeezed aside as the nodule grows
    const S = A.r * 1.7,
      R = r * mix(0.7, 3.1, Math.sqrt(k)),
      cells = sheet(S, t);
    relief(f, (x, y, m) => {
      const [ux, uy] = part(s, x, y, S * 1.5, S * 0.5);
      const dx = x - ux - cx + s.px * 6,
        dy = y - uy - cy + s.py * 6;
      const d = Math.sqrt(dx * dx + dy * dy) || 1e-3,
        src = d - R * 0.5 * Math.exp(-((d / (R * 2.3)) ** 2)),
        sc = Math.max(0, src) / d,
        sx = dx * sc + S * 0.37,
        sy = dy * sc + S * 0.2;
      const vd = cells(sx, sy),
        ed = vd.d,
        c = hash(vd.i + 5, vd.j + 1);
      let h = S * 0.2 * Math.sqrt(clamp(ed / (S * 0.34))),
        al = 0.2 + 0.1 * c;
      if (ed < S * 0.04) {
        al = 0.6;
        h = 0;
      } else if (ed < S * 0.1) al = 0.04;
      const nr = Math.sqrt((sx - vd.x) ** 2 + (sy - vd.y) ** 2) / (S * 0.2);
      if (nr < 1) {
        h += S * 0.08 * Math.sqrt(1 - nr * nr);
        al = 0.6;
      }
      m.h = h;
      m.a = al;
      m.hue = nr < 1 || c > 0.6 ? H.deep : H.dim;
      m.cov = 1;
    });
  };
}
