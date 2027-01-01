/** Epithelial-mesenchymal transition: one cell leaves an orderly sheet, its front spread and its tail trailing. */
import { clear, fibre, Hue as H, SX, SY, type Frame } from "../render.ts";
import {
  anchor,
  clamp,
  flat,
  hash,
  LX,
  LY,
  LZ,
  mix,
  part,
  put,
  relief,
  rng,
  sheet,
  sm,
  stage,
  type Scene,
  type Surface,
} from "./common.ts";

/** Distance from (x, y) to the segment a-b, less a radius tapering from r0 to r1; and that radius. */
function taper(
  x: number,
  y: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  r0: number,
  r1: number,
): number {
  const ex = bx - ax,
    ey = by - ay,
    k = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1));
  const rad = mix(r0, r1, k),
    d2 = (x - ax - ex * k) ** 2 + (y - ay - ey * k) ** 2;
  return d2 < rad * rad ? Math.sqrt(rad * rad - d2) : 0;
}

let heights = new Float32Array(0),
  tones = heights;

/**
 * The coral cell as one surface, lit like the bodies of the other stops. At
 * `el` 0 it is their round cell; at 1 a migrating mesenchymal cell: a broad,
 * thin, ruffled front to the left, three short filopodia, the body with its
 * nucleus, and one tail tapering away.
 */
function migratingCell(
  f: Frame,
  hx: number,
  hy: number,
  r: number,
  el: number,
  ang: number,
  t: number,
): void {
  const ca = Math.cos(ang),
    sa = Math.sin(ang);
  const x0 = Math.max(0, Math.floor((hx - r * 3.2) * SX)),
    x1 = Math.min(f.w - 1, Math.ceil((hx + r * 4) * SX));
  const y0 = Math.max(0, Math.floor(((hy - r * 2.2) * SY) / 2)),
    y1 = Math.min(f.h - 1, Math.ceil(((hy + r * 2.2) * SY) / 2));
  const w = x1 - x0 + 1,
    n = w * (y1 - y0 + 1);
  if (heights.length < n) {
    heights = new Float32Array(n);
    tones = new Float32Array(n);
  }
  // body: half length, half width, height, and where it sits behind the front
  const a = r * (1 + 0.15 * el),
    b = r * (1 - 0.34 * el),
    top = r * (1 - 0.3 * el),
    mid = r * 0.1 * el;
  // front: a sector opening to the left from inside the body
  const apex = r * 0.4,
    reach = r * (0.8 + 1.85 * el),
    open = 0.58;
  const ruffle = (phi: number) =>
    reach *
    (1 +
      0.045 * Math.sin(phi * 11 + t * 1.7) +
      0.028 * Math.sin(phi * 23 - t * 2.6));
  const toes = [-0.42, -0.02, 0.4].map((phi, i) => {
    const from = ruffle(phi) - r * 0.15,
      to = ruffle(phi) + r * el * (0.4 + 0.1 * Math.sin(t * 1.5 + i * 2.1));
    return [
      apex - Math.cos(phi) * from,
      Math.sin(phi) * from,
      apex - Math.cos(phi) * to,
      Math.sin(phi) * to,
    ] as const;
  });
  const bendU = mid + a + r * 0.9 * el,
    bendW = r * (0.06 + 0.06 * Math.sin(t * 0.8)) * el,
    endU = bendU + r * 1.5 * el,
    endW = r * 0.42 * el;
  const nu = mid + r * 0.22 * el,
    shown = sm(0.15, 0.6, el);
  for (let j = y0, k = 0; j <= y1; j++) {
    const dy = ((j + 0.5) * 2) / SY - hy;
    for (let i = x0; i <= x1; i++, k++) {
      const dx = (i + 0.5) / SX - hx,
        u = dx * ca + dy * sa,
        v = dy * ca - dx * sa;
      const q = ((u - mid) / a) ** 2 + (v / b) ** 2;
      let h = q < 1 ? top * Math.sqrt(1 - q) : 0,
        tone = 1;
      if (el > 0.02) {
        const lu = apex - u,
          rho = Math.sqrt(lu * lu + v * v),
          phi = Math.atan2(v, lu);
        const edge = ruffle(phi),
          d = Math.max(
            rho - edge,
            (Math.abs(phi) - open) * Math.max(rho, r * 0.6),
          );
        if (d < 0) {
          const ridge =
            Math.exp(-(((rho - edge + r * 0.17) / (r * 0.09)) ** 2)) * el;
          const sheetHeight =
            r * 0.17 * Math.sqrt(clamp(-d / (r * 0.22))) + ridge * r * 0.13;
          if (sheetHeight > h) {
            h = sheetHeight;
            tone =
              0.78 +
              0.34 * ridge +
              0.1 * Math.sin(phi * 30 + Math.sin(rho / (r * 0.4)));
          }
        }
        for (const [au, av, bu, bv] of toes) {
          const fh = taper(u, v, au, av, bu, bv, r * 0.11 + 0.3, 0.45);
          if (fh > h) {
            h = fh;
            tone = 0.95;
          }
        }
        const th =
          Math.max(
            taper(u, v, mid + a * 0.4, 0, bendU, bendW, b * 0.72, r * 0.17),
            taper(u, v, bendU, bendW, endU, endW, r * 0.17, 0.4),
          ) * el;
        if (th > h) {
          h = th;
          tone = 0.92;
        }
      }
      if (h > 0) {
        const nd = Math.sqrt(
          ((u - nu) / (r * 0.52)) ** 2 + (v / (r * 0.38)) ** 2,
        );
        if (nd < 1) {
          h += r * 0.14 * Math.sqrt(1 - nd * nd) * shown;
          tone *= mix(1, nd > 0.66 ? 0.32 : 1.35, shown);
        }
      }
      heights[k] = h;
      tones[k] = tone;
    }
  }
  for (let j = y0, k = 0; j <= y1; j++)
    for (let i = x0; i <= x1; i++, k++) {
      const h = heights[k]!,
        at = j * f.w + i,
        z = -r - h;
      if (h <= 0 || z >= f.z[at]!) continue;
      const gx =
        ((i < x1 ? heights[k + 1]! : 0) - (i > x0 ? heights[k - 1]! : 0)) /
        (2 / SX);
      const gy =
        ((j < y1 ? heights[k + w]! : 0) - (j > y0 ? heights[k - w]! : 0)) /
        (4 / SY);
      // the same light, rim and grain as a body
      const x = (i + 0.5) / SX - hx,
        y = ((j + 0.5) * 2) / SY - hy;
      const nx =
          -gx + 0.12 * Math.sin((x * 4) / r + t * 0.3) * Math.cos((y * 5) / r),
        ny =
          -gy + 0.12 * Math.cos((y * 4) / r - t * 0.2) * Math.sin((x * 5) / r),
        l = 1 / Math.sqrt(nx * nx + ny * ny + 1);
      const dif = Math.max(0, (nx * LX + ny * LY - LZ) * l),
        rim = Math.max(0, (nx * 0.8 + ny * 0.35 - 0.45) * l),
        fz = 1 - l;
      const lum =
        0.05 +
        dif * 0.78 +
        rim * rim * 0.4 +
        fz * fz * fz * 0.16 +
        dif ** 10 * 0.5;
      put(f, at, Math.min(1, lum * tones[k]! * 1.1), z, H.coral, 1, 1);
    }
}

export function plasticity(): Scene {
  const st = stage(),
    q = rng(5);
  const fib = Array.from({ length: 22 }, () => ({
    y: q(),
    ph: q() * 6,
    sl: q() * 0.12 - 0.06,
  }));
  return (f, t, vw) => {
    clear(f);
    const s = st(f, vw),
      k = s.k,
      A = anchor(s.W, s.H, s.band),
      r = A.r,
      S = r * 2; // sheet cell spacing
    // stretched in the middle of the stop, gathering itself again towards its end
    const el = sm(0.12, 0.65, k) * (1 - 0.45 * sm(0.86, 1, k));
    // the view follows the cell, so the sheet falls behind to the right
    const oy = A.y,
      edge = A.x + S * 2.2 * sm(0.08, 0.8, k);
    const [cam, v] = flat(s, 400);
    const [ox, oyy] = part(s, A.x, A.y, r * 2, r * 0.4);
    const hx =
        A.x +
        r * el * (s.narrow ? -0.35 : 0.65) * (1 - 0.6 * sm(0.86, 1, k)) +
        ox,
      hy = oy + Math.sin(t * 0.9) * 0.6 * el + oyy;
    migratingCell(
      f,
      hx,
      hy,
      r * (1 + 0.035 * Math.sin(t * 1.9)),
      el,
      -0.1 * el,
      t,
    );
    const cells = sheet(S, t);
    relief(f, (x: number, y: number, m: Surface) => {
      const [ux, uy] = part(s, x, y, S * 1.4, S * 0.45);
      const dx = x - ux - edge,
        dy = y - uy - oy;
      if (dx < -S * 1.6) return;
      const vd = cells(dx, dy);
      // the gap the cell left, and the free edge of the sheet
      if ((vd.i === 0 && vd.j === 0) || vd.x < -S * 0.7) return;
      const ed = vd.d,
        c = hash(vd.i + 3, vd.j + 9);
      let h = S * 0.3 * Math.sqrt(clamp(ed / (S * 0.36))),
        al = 0.55 + 0.25 * c;
      if (ed < S * 0.035) {
        al = 0.95; // tight junction
        h = 0;
      } else if (ed < S * 0.09) al = 0.1;
      const nd = Math.hypot(
        (dx - vd.x - S * 0.06) / (S * 0.2),
        (dy - vd.y) / (S * 0.17),
      );
      if (nd < 1) {
        h += S * 0.08 * Math.sqrt(1 - nd * nd);
        al = nd > 0.75 ? 0.12 : 1;
      }
      m.h = h;
      m.a = al * 0.9;
      m.hue = c < 0.5 ? H.teal : c < 0.8 ? H.deep : H.slate;
      m.cov = 1;
    });
    // matrix under the cells
    for (const l of fib)
      fibre(
        f,
        cam,
        v,
        Array.from({ length: 24 }, (_, i) => {
          const x = (i / 23) * s.W * 1.1 - 4,
            y = l.y * s.H + x * l.sl + Math.sin(i * 0.5 + l.ph) * 3,
            [ux, uy] = part(s, x, y, S, S * 0.6);
          return [x + ux, y + uy, 40];
        }),
        0.3,
        H.dim,
        0.3,
        null,
      );
  };
}
