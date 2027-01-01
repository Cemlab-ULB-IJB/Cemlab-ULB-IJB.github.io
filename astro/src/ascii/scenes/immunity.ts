/** The circulation: a vessel joining a lymph node, the blood and a tumour. */
import { drawCells, type Cell } from "../cells.ts";
import { Ink } from "../inks.ts";
import { createRandom, type SceneFactory } from "../scene.ts";
import { clamp, quarterCharacter } from "../stage.ts";
import { wallGlyph } from "./plasticity.ts";

const TAU = Math.PI * 2;
// places on the loop, as angles; y points down, so 0.75 turns is the top
const TUMOUR = TAU * 0.04;
const NODE = TAU * 0.46;
const BLOOD = TAU * 0.75;

export const immunity: SceneFactory = (columns, rows) => {
  const random = createRandom(11);
  const height = rows * 2;
  const cx = columns / 2;
  // the loop fills its stage down to the last row, so a title can sit under it
  const ry = height / 2 - 5.5;
  const cy = height - ry - 3.2;
  // radius of the lymph node and of the tumour
  const size = Math.min(height * 0.19, columns * 0.15);
  const rx = Math.min(columns / 2 - size * 1.25, height * 1.2);

  const path = (a: number, off = 0) => {
    const x = cx + Math.cos(a) * rx;
    const y = cy + Math.sin(a) * ry;
    const nx = Math.cos(a) * ry;
    const ny = Math.sin(a) * rx;
    const n = Math.hypot(nx, ny);
    return { x: x + (nx / n) * off, y: y + (ny / n) * off };
  };
  // how far apart the walls are: the blood is a wider stretch of the vessel
  const halfWidth = (a: number) => {
    const away = Math.atan2(Math.sin(a - BLOOD), Math.cos(a - BLOOD));
    return 2.6 + 2.6 * Math.exp(-((away / 0.6) ** 2));
  };

  const node = path(NODE);
  const tumour = path(TUMOUR);
  // a bean: an ellipse with a bite taken from the side facing the loop
  const inNode = (x: number, y: number, shrink = 0): boolean =>
    Math.hypot(
      (x - node.x) / (size - shrink),
      (y - node.y) / (size * 1.15 - shrink),
    ) < 1 &&
    Math.hypot(x - node.x - size * 1.12, y - node.y + size * 0.1) >
      size * 0.72 + shrink;

  // the walls end inside the node and the tumour
  const hidden = (p: { x: number; y: number }): boolean =>
    inNode(p.x, p.y, -1) ||
    Math.hypot(p.x - tumour.x, p.y - tumour.y) < size * 1.1;

  const walls: [number, number, string][] = [];
  for (let i = 0; i < 900; i++) {
    const a = (i / 900) * TAU;
    for (const side of [-1, 1]) {
      const p = path(a, side * halfWidth(a));
      const q = path(a + 0.01, side * halfWidth(a + 0.01));
      if (!hidden(p)) {
        walls.push([
          Math.floor(p.x),
          Math.floor(p.y / 2),
          wallGlyph(q.x - p.x, q.y - p.y, p.y),
        ]);
      }
    }
  }

  const rim: [number, number, string][] = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const c = quarterCharacter(
        column,
        row,
        (x, y) => inNode(x, y) && !inNode(x, y, 1.3),
      );
      if (c) rim.push([column, row, c]);
    }
  }

  const tumourCells = [
    [0, 0],
    [0.64, 0.05],
    [0.3, 0.6],
    [-0.36, 0.55],
    [-0.62, -0.05],
    [-0.28, -0.6],
    [0.36, -0.56],
  ].map(([x, y], i) => ({
    x: tumour.x + x! * size * 1.05,
    y: tumour.y + y! * size * 1.05,
    r: size * 0.45,
    ink: [
      Ink.coral,
      Ink.teal,
      Ink.deep,
      Ink.teal,
      Ink.slate,
      Ink.deep,
      Ink.teal,
    ][i]!,
    bare: true,
    wobble: 0.06,
    phase: random() * TAU,
  }));

  // cells that live in the node
  const residents = Array.from({ length: 22 }, (_, i) => {
    const radius = Math.sqrt((i + 0.5) / 22) * (size - 2.6);
    const x = node.x + Math.cos(i * 2.39996) * radius;
    const y = node.y + Math.sin(i * 2.39996) * radius * 1.15;
    return { x, y };
  }).filter(({ x, y }) => inNode(x, y, 2.2));

  // where a visiting cell rests
  const restIn = (mode: number) => {
    const a = random() * TAU;
    const d = mode === 1 ? 0.55 + random() * 0.55 : Math.sqrt(random()) * 0.55;
    const c = mode === 1 ? tumour : { x: node.x - size * 0.15, y: node.y };
    return { x: c.x + Math.cos(a) * size * d, y: c.y + Math.sin(a) * size * d };
  };

  // mode 0 travels, 1 is in the tumour, 2 is in the node
  const immune = Array.from({ length: 16 }, (_, i) => {
    const mode = i < 3 ? 1 : i < 5 ? 2 : 0;
    const a = ((i - 5) / 11) * TAU + random() * 0.3;
    const lane = random() * 2 - 1;
    const rest = restIn(mode || 2);
    const at = mode ? rest : path(a, lane);
    return { mode, a, lane, rest, wait: 2 + random() * 8, x: at.x, y: at.y };
  });

  let clock = 0;

  return {
    frame(stage, _time, dt, pointer) {
      clock += dt;
      for (const [column, row, c] of walls) stage.set(column, row, c, Ink.dim);

      // red cells, faster in the middle of the stream
      for (let i = 0; i < 24; i++) {
        const lane = ((i * 5) % 7) / 3 - 1;
        const a = BLOOD + (i / 24 + clock * 0.006 * (2 - Math.abs(lane))) * TAU;
        const p = path(a, lane * (halfWidth(a) - 1.6));
        if (!hidden(p))
          stage.set(Math.floor(p.x), Math.floor(p.y / 2), "o", Ink.coral);
      }

      for (const [column, row, c] of rim) stage.set(column, row, c, Ink.slate);
      for (const p of residents) {
        stage.set(Math.floor(p.x), Math.floor(p.y / 2), "o", Ink.pale);
      }
      drawCells(
        stage,
        columns,
        rows,
        tumourCells.map((c) => ({ ...c, phase: c.phase + clock * 0.5 })),
        1,
      );

      const drawn: Cell[] = immune.map((c) => {
        let target = c.rest;
        if (c.mode) {
          c.wait -= dt;
          if (c.wait < 0) {
            // back into the stream where the site meets the vessel
            c.a = c.mode === 1 ? TUMOUR : NODE;
            c.mode = 0;
          }
        }
        if (!c.mode) {
          const p = path(c.a);
          const q = path(c.a + 0.01);
          const before = c.a;
          c.a += (dt * 6 * 0.01) / Math.hypot(q.x - p.x, q.y - p.y);
          for (const [site, mode, chance] of [
            [TUMOUR, 1, 0.4],
            [NODE, 2, 0.4],
          ] as const) {
            const passes =
              Math.floor((c.a - site) / TAU) >
              Math.floor((before - site) / TAU);
            if (passes && random() < chance) {
              c.mode = mode;
              c.rest = restIn(mode);
              c.wait = 5 + random() * 8;
            }
          }
          target = path(c.a, c.lane);
        }
        let { x, y } = target;
        if (pointer) {
          const dx = pointer.x - x;
          const dy = pointer.y - y;
          const pull = Math.min(0.7, 12 / (Math.hypot(dx, dy) + 1));
          x += dx * pull;
          y += dy * pull;
          if (c.mode) {
            // a cell in a site stays in it
            const inTumour = c.mode === 1;
            const site = inTumour
              ? tumour
              : { x: node.x - size * 0.15, y: node.y };
            const far = Math.hypot(x - site.x, y - site.y);
            const keep = Math.min(
              1,
              (size * (inTumour ? 0.8 : 0.45)) / (far || 1),
            );
            x = site.x + (x - site.x) * keep;
            y = site.y + (y - site.y) * keep;
          } else {
            // one in the blood gathers along the wall nearest the pointer
            const a = Math.atan2((y - cy) / ry, (x - cx) / rx);
            const mid = path(a);
            const out = path(a, 1);
            const off = clamp(
              (pointer.x - mid.x) * (out.x - mid.x) +
                (pointer.y - mid.y) * (out.y - mid.y),
              -1,
              1,
            );
            ({ x, y } = path(a, off * (halfWidth(a) - 1.8)));
          }
        }
        const ease = Math.min(1, dt * 3);
        c.x += (x - c.x) * ease;
        c.y += (y - c.y) * ease;
        return { x: c.x, y: c.y, r: 1.5, ink: Ink.pale, bare: true };
      });
      drawCells(stage, columns, rows, drawn, 0.4);
    },
  };
};
