/** One cell, close up: epithelial to partial to mesenchymal and back. */
import { Ink } from "../inks.ts";
import type { SceneFactory } from "../scene.ts";
import { clamp, QUARTERS } from "../stage.ts";

/** The line character closest to a direction, in units (y points down). */
export function lineGlyph(dx: number, dy: number): string {
  if (Math.abs(dy) < Math.abs(dx) * 0.4) return "-";
  if (Math.abs(dx) < Math.abs(dy) * 0.4) return "|";
  return dx * dy > 0 ? "\\" : "/";
}

/** A level line at the height of `y` within its row, one of three. */
export function levelGlyph(y: number): string {
  // rows above the stage have a negative y
  const height = (((y / 2) % 1) + 1) % 1;
  return '"-_'[Math.floor(height * 3)]!;
}

/** As lineGlyph, but a shallow slope steps through three heights in its row. */
export function wallGlyph(dx: number, dy: number, y: number): string {
  const glyph = lineGlyph(dx, dy);
  return glyph === "-" ? levelGlyph(y) : glyph;
}

const ease = (a: number, b: number, t: number): number => {
  const x = clamp((t - a) / (b - a), 0, 1);
  return x * x * (3 - 2 * x);
};
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;

/** Distance to the outline of a tapered capsule, negative inside. */
function capsule(
  x: number,
  y: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  ra: number,
  rb: number,
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const p = clamp(
    ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1),
    0,
    1,
  );
  return Math.hypot(x - ax - dx * p, y - ay - dy * p) - mix(ra, rb, p);
}

/** A union with a rounded joint. */
function join(a: number, b: number, k = 3): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - (h * h * k) / 4;
}

const CYCLE = 14;

export const plasticity: SceneFactory = (columns, rows) => {
  const width = columns;
  const height = rows * 2;
  const cx = width / 2;
  const cy = height / 2;
  const R = Math.min(height * 0.35, width * 0.29);
  // half length of the spindle
  const L = Math.min(width * 0.43, R * 2.5);
  let clock = 0;
  let reach = 0;
  let toward = 0;
  let extent = 0;

  // neighbours: direction from the cell, and size relative to it
  const around = [
    { angle: Math.PI * 1.04, size: 0.95 },
    { angle: -0.42, size: 0.88 },
    { angle: 0.62, size: 0.8 },
  ];

  return {
    frame(stage, _time, dt, pointer) {
      clock = (clock + dt) % CYCLE;
      // 0 epithelial, 0.5 hybrid, 1 mesenchymal
      const m =
        0.5 * ease(2.5, 4.5, clock) +
        0.5 * ease(6, 8, clock) -
        ease(11, CYCLE, clock);
      const breathe = Math.sin((clock / CYCLE) * Math.PI * 6);
      const tilt = -0.13 * m;
      const cos = Math.cos(tilt);
      const sin = Math.sin(tilt);

      let want = 0;
      if (pointer) {
        const dx = pointer.x - cx;
        const dy = pointer.y - cy;
        toward = Math.atan2(dy, dx);
        extent = Math.min(Math.hypot(dx, dy), R * 2.3);
        want = 1;
      }
      reach += (want - reach) * Math.min(1, dt * 2.5);

      const a = mix(R * 1.04, L * 0.52, m);
      const b = mix(R, R * 0.46, m);
      const grow = ease(0.3, 1, m);
      // the rear tail, the leading fan and its two fingers
      const tail = mix(a * 0.5, L, grow);
      const lead = mix(a * 0.5, L * 0.72, grow);

      const central = (x: number, y: number): number => {
        const far =
          Math.abs(x - cx) > L * 1.2 + 2 || Math.abs(y - cy) > R * 1.4 + 2;
        if (far && reach <= 0.02) return 99;
        const u = (x - cx) * cos + (y - cy) * sin;
        const v = (y - cy) * cos - (x - cx) * sin;
        const k = Math.hypot(u / a, v / b);
        const wave =
          0.035 * Math.sin(5 * Math.atan2(v / b, u / a) + breathe * 0.8);
        let d = (k - 1 - wave) * Math.min(a, b);
        if (grow > 0) {
          d = join(d, capsule(u, v, 0, 0, -tail, R * 0.2 * grow, b * 0.8, 0.8));
          d = join(
            d,
            capsule(u, v, 0, 0, lead, -R * 0.08, b * 0.75, R * 0.36 * grow),
          );
          for (const side of [-1, 1]) {
            d = join(
              d,
              capsule(
                u,
                v,
                lead,
                -R * 0.08 + side * R * 0.2,
                lead + R * 0.48 * grow,
                -R * 0.08 + side * R * (0.45 + 0.07 * breathe),
                1.5,
                0.55,
              ),
              1.5,
            );
          }
        }
        if (reach > 0.02) {
          const length = extent * reach;
          d = join(
            d,
            capsule(
              x - cx,
              y - cy,
              0,
              0,
              Math.cos(toward) * length,
              Math.sin(toward) * length,
              R * 0.4 * reach,
              0.9,
            ),
            4,
          );
        }
        return d;
      };

      // neighbours let go one after the other and drift out of frame
      const others = around.map((n, i) => {
        const gone = ease(0.25 + i * 0.12, 0.8 + i * 0.1, m);
        const far = R * (1 + n.size) * 0.92 + gone * R * 0.85;
        return {
          x: cx + Math.cos(n.angle) * far * 1.08,
          y: cy + Math.sin(n.angle) * far,
          r: R * n.size * (1 - 0.15 * gone),
          gone,
        };
      });

      const ink = m < 0.3 ? Ink.teal : m < 0.75 ? Ink.slate : Ink.coral;
      const nx = cx - R * 0.5 * grow * cos;
      const ny = cy - R * 0.5 * grow * sin;
      const nucleusA = R * mix(0.34, 0.46, m);
      const nucleusB = R * mix(0.34, 0.24, m);
      const distances = new Float64Array(4);

      for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) {
          let membrane = 0;
          let nucleus = 0;
          let owner = 0;
          let deep = 0;
          for (let q = 0; q < 4; q++) {
            const x = column + 0.25 + 0.5 * (q & 1);
            const y = (row + 0.25 + 0.5 * (q >> 1)) * 2;
            distances[0] = central(x, y);
            for (let i = 0; i < others.length; i++) {
              const o = others[i]!;
              const dx = x - o.x;
              const dy = y - o.y;
              const far = Math.abs(dx) > o.r + 2 || Math.abs(dy) > o.r + 2;
              distances[i + 1] = far ? 99 : Math.hypot(dx, dy) - o.r;
            }
            let best = 0;
            let second = 99;
            for (let i = 1; i < 4; i++) {
              if (distances[i]! < distances[best]!) {
                second = distances[best]!;
                best = i;
              } else second = Math.min(second, distances[i]!);
            }
            const d = distances[best]!;
            // flatten against each other, with a gap, like the logo
            const inner = Math.max(d, (0.9 - (second - d)) / 1.4);
            if (inner >= 0) continue;
            deep = Math.min(deep, inner);
            if (inner > -1.25) {
              membrane |= 1 << q;
              owner = best;
              continue;
            }
            const o = best ? others[best - 1]! : null;
            const u = o ? x - o.x : (x - nx) * cos + (y - ny) * sin;
            const v = o ? y - o.y : (y - ny) * cos - (x - nx) * sin;
            const size = o ? o.r / R : 1;
            const e = Math.hypot(
              u / (o ? R * 0.3 * size : nucleusA),
              v / (o ? R * 0.3 * size : nucleusB),
            );
            if (e < 1) {
              nucleus |= 1 << q;
              owner = best;
            }
          }
          const gone = owner ? others[owner - 1]!.gone : 0;
          if (membrane) {
            const colour = owner ? (gone > 0.5 ? Ink.dim : Ink.deep) : ink;
            stage.set(column, row, QUARTERS.charAt(membrane), colour);
          } else if (nucleus) {
            const colour = owner ? Ink.dim : Ink.deep;
            stage.set(column, row, QUARTERS.charAt(nucleus), colour);
          } else if (deep < -2.5 && (column * 7 + row * 13) % 23 === 0) {
            stage.set(column, row, ".", Ink.dim);
          }
        }
      }

      // the nucleolus
      stage.set(
        Math.floor(nx - nucleusA * 0.3),
        Math.floor(ny / 2),
        "o",
        Ink.pale,
      );

      // cytoskeleton: a ring under the membrane that becomes long fibres
      const skeleton = ease(0.15, 0.85, m);
      const inset = 3.2;
      for (let fibre = 0; fibre < 6; fibre++) {
        const upper = fibre < 3 ? -1 : 1;
        const lane = fibre % 3;
        const steps = Math.ceil(a * 2.2);
        let lastX = 0;
        let lastY = 0;
        for (let i = 0; i <= steps; i++) {
          const s = i / steps;
          // ring: an arc of the cortex
          const theta = upper * Math.PI * (1 - s);
          const shrink = lane === 0 ? 1 : lane === 1 ? 0.82 : 0;
          const ringU = Math.cos(theta) * (a - inset) * (shrink || 1);
          const ringV = Math.sin(theta) * (b - inset) * (shrink || 1);
          // stress fibre: nearly straight, gathered towards both ends
          const span = L * (lane === 1 ? 0.68 : 0.82);
          const lineU = mix(-span, span * 0.94, s);
          const spread = (0.14 + lane * 0.24) * R * upper;
          const lineV =
            spread * (0.35 + 0.65 * Math.sin(Math.PI * s)) +
            R * 0.1 * (1 - s) * grow -
            R * 0.04;
          const u = mix(ringU, lineU, skeleton);
          const v = mix(ringV, lineV, skeleton);
          const x = cx + u * cos - v * sin;
          const y = cy + u * sin + v * cos;
          const hidden = lane === 2 && skeleton < 0.3;
          const inNucleus =
            Math.hypot((x - nx) / (nucleusA + 1), (y - ny) / (nucleusB + 1)) <
            1;
          if (i && !hidden && !inNucleus && central(x, y) < -1.8) {
            stage.set(
              Math.floor(x),
              Math.floor(y / 2),
              lineGlyph(x - lastX, y - lastY),
              lane === 1 && skeleton < 0.5 ? Ink.dim : ink,
            );
          }
          lastX = x;
          lastY = y;
        }
      }
    },
  };
};
