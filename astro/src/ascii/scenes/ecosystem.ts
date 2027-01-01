/** A tumour nest among matrix fibres, fibroblasts and immune cells. */
import { drawCells, type Cell } from "../cells.ts";
import { Ink } from "../inks.ts";
import { createRandom, type SceneFactory } from "../scene.ts";
import { fillShape, isInCapsule, type Capsule } from "../stage.ts";
import { lineGlyph, wallGlyph } from "./plasticity.ts";

const TAU = Math.PI * 2;

export const ecosystem: SceneFactory = (columns, rows) => {
  const random = createRandom(7);
  const height = rows * 2;
  const cx = columns / 2;
  const cy = height / 2;
  // cells of the nest, row by row; fewer on a phone so each stays legible
  const lanes = columns < 90 ? [2, 3, 2] : [4, 5, 4];
  // radius of one tumour cell, and the half axes of the nest
  const r = Math.min(height * 0.085, columns / (lanes[1]! * 2.1 + 5));
  const nestX = r * (lanes[1]! + 0.3);
  const nestY = r * 3;

  let i = 0;
  const nest = lanes.flatMap((count, lane) =>
    Array.from({ length: count }, (_, k) => ({
      x: cx + ((k - (count - 1) / 2) * 2 + (random() - 0.5) * 0.35) * r,
      y: cy + ((lane - 1) * 1.75 + (random() - 0.5) * 0.35) * r,
      r: r * (1.2 + random() * 0.2),
      ink: [Ink.teal, Ink.deep, Ink.teal, Ink.coral, Ink.deep][i++ % 5]!,
      phase: random() * TAU,
    })),
  );

  // one leaving, towards the flank where the collagen turns
  nest.push({
    x: cx + nestX + r * 1.9,
    y: cy - r * 1.1,
    r: r * 0.9,
    ink: Ink.coral,
    phase: random() * TAU,
  });

  // a point around the nest, `out` units beyond its edge; wide bands spread sideways
  const wide = columns > height * 3 ? 2.2 : 1;
  const around = (angle: number, out: number) => ({
    x: cx + Math.cos(angle) * (nestX + out * wide),
    y: cy + Math.sin(angle) * (nestY + out * 0.8),
  });

  // matrix: loose wavy bundles across the tissue, the nest sitting among them
  const SLOPE = -0.16;
  const bundles = Math.max(3, Math.round(height / 12));
  const matrix = Array.from({ length: bundles }, (_, i) => ({
    y: ((i + 0.5 + (random() - 0.5) * 0.5) / bundles) * height,
    phase: random() * TAU,
  }));
  const along = (f: (typeof matrix)[number], x: number, clock: number) =>
    f.y + SLOPE * (x - cx) + 2.2 * Math.sin(x * 0.09 + f.phase + clock * 0.2);
  const isClear = (x: number, y: number) =>
    Math.hypot((x - cx) / (nestX + 5), (y - cy) / (nestY + 5)) > 1;

  // short fibres on the two flanks, which turn from along the nest to radial
  const flanks = [-0.45, 0, 0.45, Math.PI - 0.45, Math.PI, Math.PI + 0.45].map(
    (angle) => ({ angle, ...around(angle, 6), phase: random() * TAU }),
  );

  // fibroblasts: thin spindles lying in the matrix
  const fibroblasts = [
    [-1, 1],
    [1, -1],
    [0.15, 1],
  ].map(([sx, sy]) => {
    const x = cx + sx! * Math.min(nestX + 12, cx - 10);
    const y = cy + sy! * (nestY + (Math.abs(sx!) < 1 ? 5 : 2));
    const points = [-9, -3, 3, 9].map((d) => [x + d, y + SLOPE * d] as const);
    const radius = [0.5, 1.7, 1.7, 0.5];
    return points.slice(1).map((b, j): Capsule => {
      const a = points[j]!;
      return [a[0], a[1], b[0], b[1], radius[j]!, radius[j + 1]!];
    });
  });

  // immune cells: some against tumour cells, the others held outside by the fibres
  const immune = Array.from({ length: 9 }, (_, i) => {
    const touching = i < 4;
    const angle = [0.2, 2.4, 3.55, 5.0][i] ?? ((i - 4) / 5) * TAU + random();
    const home = around(angle, touching ? 0.6 : 7 + random() * 14);
    return { ...home, touching, phase: random() * TAU, dx: 0, dy: 0 };
  });

  let clock = 0;

  return {
    frame(stage, _time, dt, pointer) {
      clock += dt;
      // starts part way, so the still shows both arrangements
      const radial = 0.5 - 0.5 * Math.cos(1.9 + (clock / 24) * TAU);

      for (const f of matrix) {
        for (let x = 0; x < columns; x++) {
          const y = along(f, x + 0.5, clock);
          // broken into lengths, so no line runs edge to edge
          if (Math.sin(x * 0.13 + f.phase * 3) < -0.45 || !isClear(x, y))
            continue;
          const dy = along(f, x + 1.5, clock) - y;
          stage.set(x, Math.floor(y / 2), wallGlyph(1, dy, y), Ink.dim);
        }
      }
      for (const f of flanks) {
        // a right angle from radial is along the nest
        const angle =
          f.angle +
          (Math.PI / 2) * (1 - radial) +
          Math.sin(clock * 0.3 + f.phase) * 0.12;
        for (let s = -4; s <= 4; s++) {
          const dx = Math.cos(angle);
          const dy = Math.sin(angle);
          stage.set(
            Math.floor(f.x + dx * s),
            Math.floor((f.y + dy * s) / 2),
            lineGlyph(dx, dy),
            Ink.dim,
          );
        }
      }

      for (const body of fibroblasts) {
        for (const c of body) {
          const bounds = {
            left: Math.min(c[0], c[2]) - 2,
            right: Math.max(c[0], c[2]) + 2,
            top: (Math.min(c[1], c[3]) - 2) / 2,
            bottom: (Math.max(c[1], c[3]) + 2) / 2,
          };
          fillShape(stage, bounds, Ink.slate, (x, y) => isInCapsule(x, y, c));
        }
        const middle = body[1]!;
        stage.set(
          Math.floor((middle[0] + middle[2]) / 2),
          Math.floor((middle[1] + middle[3]) / 4),
          " ",
        );
      }

      drawCells(
        stage,
        columns,
        rows,
        nest.map((c) => ({
          ...c,
          bare: true,
          wobble: 0.05,
          phase: c.phase + clock * 0.6,
        })),
        1.1,
      );
      // nuclei as holes: drawCells' own are too crowded at this size
      for (const c of nest) {
        stage.set(Math.floor(c.x - 0.5), Math.floor(c.y / 2), " ");
        stage.set(Math.floor(c.x + 0.5), Math.floor(c.y / 2), " ");
      }

      const cells: Cell[] = immune.map((c) => {
        const drift = c.touching ? 0.3 : 2;
        const x = c.x + Math.sin(clock * 0.31 + c.phase) * drift;
        const y = c.y + Math.cos(clock * 0.23 + c.phase) * drift * 0.6;
        // drawn towards the pointer, but never through into the nest
        let wantX = 0;
        let wantY = 0;
        if (pointer && !c.touching) {
          const dx = pointer.x - x;
          const dy = pointer.y - y;
          const pull = Math.min(0.75, 18 / (Math.hypot(dx, dy) + 1));
          wantX = dx * pull;
          wantY = dy * pull;
        }
        const ease = Math.min(1, dt * 2.5);
        c.dx += (wantX - c.dx) * ease;
        c.dy += (wantY - c.dy) * ease;
        let px = x + c.dx;
        let py = y + c.dy;
        const inside = Math.hypot(
          (px - cx) / (nestX + 3),
          (py - cy) / (nestY + 3),
        );
        if (!c.touching && inside < 1) {
          px = cx + (px - cx) / inside;
          py = cy + (py - cy) / inside;
        }
        return { x: px, y: py, r: 1.55, ink: Ink.pale, bare: true };
      });
      drawCells(stage, columns, rows, cells, 0.4);
    },
  };
};
