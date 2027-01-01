/**
 * The metastatic cascade as one wide band: a primary tumour, a vessel, a second
 * colony. A travelling cell's place is a function of its age alone, so the
 * story stays stable at any frame rate and the still already shows every stage.
 */
import { drawCells, type Cell } from "../cells.ts";
import { Ink } from "../inks.ts";
import { createRandom, type SceneFactory } from "../scene.ts";
import { clamp } from "../stage.ts";
import { levelGlyph } from "./plasticity.ts";

interface Traveller {
  age: number;
  /** Few circulating cells found a colony; the rest die in the vessel. */
  survives: boolean;
  /** Cells that travel together. */
  size: number;
  ink: number;
}

type Point = readonly [x: number, y: number];

const ease = (t: number) => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const along = (a: Point, b: Point, t: number): Point => [
  mix(a[0], b[0], t),
  mix(a[1], b[1], t),
];

export const cascade: SceneFactory = (columns, rows) => {
  const random = createRandom(11);
  const width = columns;
  const height = rows * 2;
  const narrow = columns < 90;
  const radius = Math.min(height * 0.074, width * (narrow ? 0.062 : 0.032));
  const gap = clamp(radius * (narrow ? 0.26 : 0.32), 0.8, 1.6);

  // the vessel: its middle line and half width
  const half = radius * (narrow ? 1.2 : 1.45);
  const vessel = (x: number) =>
    height *
    (narrow
      ? 0.57 - 0.07 * Math.sin(((x / width) * Math.PI) / 2)
      : 0.75 + 0.12 * Math.cos((x / width) * Math.PI * 1.6));
  const wall = (x: number, side: number) => vessel(x) + side * half;

  // primary tumour: a jittered hexagonal packing inside a lumpy ellipse
  const centre: Point = narrow
    ? [width * 0.27, height * 0.235]
    : [width * 0.11, height * 0.375];
  const reachX = narrow ? width * 0.25 : Math.min(width * 0.13, radius * 7.2);
  const reachY = height * (narrow ? 0.17 : 0.27);
  const inks = [Ink.deep, Ink.teal, Ink.deep, Ink.teal, Ink.slate];
  const tumour: Cell[] = [];
  const step = radius * 1.7;
  for (let j = -8; j <= 8; j++) {
    for (let i = -12; i <= 12; i++) {
      const x = (i + (j & 1) / 2) * step + (random() - 0.5) * step * 0.35;
      const y = j * step * 0.87 + (random() - 0.5) * step * 0.35;
      const lump = 1 + 0.14 * Math.sin(3 * Math.atan2(y, x) + 2);
      if (Math.hypot(x / reachX, y / reachY) > lump) continue;
      const ink =
        random() < 0.13 ? Ink.coral : inks[Math.floor(random() * inks.length)]!;
      tumour.push({
        x: centre[0] + x,
        y: centre[1] + y,
        r: radius * (0.8 + random() * 0.55),
        ink,
        bare: true,
      });
    }
  }

  // second colony: places filled from the middle outwards
  const home: Point = narrow
    ? [width * 0.73, height * 0.8]
    : [width * 0.86, height * 0.3];
  const places: Point[] = [];
  for (let j = -3; j <= 3; j++) {
    for (let i = -4; i <= 4; i++) {
      places.push([
        home[0] + (i + (j & 1) / 2) * step * 1.08 + (random() - 0.5),
        home[1] + j * step * 0.9 + (random() - 0.5),
      ]);
    }
  }
  const off = (p: Point) => Math.hypot((p[0] - home[0]) * 0.8, p[1] - home[1]);
  places.sort((a, b) => off(a) - off(b));
  const cap = narrow ? 7 : 12;
  const colony: Cell[] = [];
  function settle(ink: number): void {
    const place = places[colony.length]!;
    colony.push({
      x: place[0],
      y: place[1],
      r: radius * (0.85 + random() * 0.35),
      ink,
      bare: true,
    });
  }
  for (const ink of narrow ? [1, 2, 4, 3, 2] : [1, 2, 2, 4, 3, 2, 1])
    settle(ink);

  // the journey, as waypoints
  const start: Point = [
    centre[0] + reachX * (narrow ? 0.7 : 0.98),
    centre[1] + reachY * (narrow ? 0.72 : 0.48),
  ];
  const enter = start[0] + width * (narrow ? 0.12 : 0.1);
  const leave = width * (narrow ? 0.64 : 0.73);
  const outSide = narrow ? 1 : -1;
  const loose: Point = [start[0] + radius * 3, start[1] + radius * 1.1];
  const above: Point = [enter, wall(enter, -1) - radius * 0.7];
  const inside: Point = [enter + radius * 2.5, vessel(enter + radius * 2.5)];
  const stuck: Point = [leave, vessel(leave) + outSide * (half - radius * 0.9)];
  const outX = leave + radius * 2;
  const out: Point = [outX, wall(outX, outSide) + outSide * radius * 1.1];

  const speed = narrow ? 5 : 11;
  const drift = Math.max(2, (leave - inside[0]) / speed);
  // loosen, crawl, enter, drift, stick, leave, settle
  const spans = [3.5, 5, 3.5, drift, 3, 3.5, 5];
  const starts = spans.map((_, k) =>
    spans.slice(0, k).reduce((a, b) => a + b, 0),
  );
  const life = starts[6]! + spans[6]!;
  const at = (phase: number, part: number) =>
    starts[phase]! + spans[phase]! * part;

  // for the still, one traveller at every stage
  const travellers: Traveller[] = (
    [
      [at(0, 0.6), false, 1, Ink.teal],
      [at(1, 0.55), false, 1, Ink.coral],
      [at(2, 0.45), true, 1, Ink.teal],
      [at(3, 0.2), false, 1, Ink.slate],
      [at(3, 0.58), true, 3, Ink.coral],
      [at(4, 0.7), true, 1, Ink.teal],
      [at(5, 0.5), true, 1, Ink.coral],
      [at(6, 0.4), true, 1, Ink.teal],
    ] as const
  )
    // a phone has room for three travellers only
    .filter((_, i) => !narrow || [1, 4, 6].includes(i))
    .map(([age, survives, size, ink]) => ({ age, survives, size, ink }));
  let spawned = 0;

  /** The cells of one traveller at its age. */
  function journey(traveller: Traveller): Cell[] {
    const { age, survives, size, ink } = traveller;
    let phase = 6;
    while (phase > 0 && age < starts[phase]!) phase--;
    const t = clamp((age - starts[phase]!) / spans[phase]!, 0, 1);
    const e = ease(t);
    const bulge = Math.sin(Math.PI * t);
    let place: Point;
    let from: Point = start;
    let to: Point = loose;
    let stretch = 1;
    let r = radius * 0.95;
    if (phase === 0) {
      place = along(start, loose, e);
      stretch = 1 + 1.4 * e;
      r *= 0.7 + 0.3 * ease(clamp(t * 3, 0, 1));
    } else if (phase === 1) {
      from = loose;
      to = above;
      // crawling: reach out, then pull the rear along, three times
      place = along(from, to, t - Math.sin(t * Math.PI * 6) / 30);
      stretch = 2.4 + 0.5 * Math.sin(t * Math.PI * 6);
    } else if (phase === 2) {
      from = above;
      to = inside;
      place = along(from, to, e);
      stretch = 2.4 + 0.8 * bulge - 1.4 * ease(clamp(t * 2 - 1, 0, 1));
    } else if (phase === 3) {
      // carried by the flow, slowing before it sticks
      const u = mix(t, Math.sin((t * Math.PI) / 2), 0.6);
      const x = mix(inside[0], stuck[0], u);
      const lift = stuck[1] - vessel(leave);
      place = [
        x,
        vessel(x) +
          lift * ease(clamp(u * 4 - 3, 0, 1)) +
          Math.sin(age * 2.1) * half * 0.18 * (1 - u),
      ];
      from = [x, place[1]];
      to = [x + 1, vessel(x + 1) + place[1] - vessel(x)];
    } else if (phase === 4) {
      place = stuck;
      from = stuck;
      to = [stuck[0] + 1, vessel(stuck[0] + 1) - vessel(stuck[0]) + stuck[1]];
      stretch = 1 + 0.6 * e;
    } else if (phase === 5) {
      from = stuck;
      to = out;
      place = along(from, to, e);
      stretch = 1.6 + 1.2 * bulge + 0.4 * t;
    } else {
      from = out;
      to = places[Math.min(colony.length, places.length - 1)]!;
      // a full colony takes no more: the arrival stays small and fades
      if (colony.length >= cap) to = [to[0] - radius, to[1]];
      place = along(from, to, e);
      stretch = 2 - e;
      if (colony.length >= cap) r *= 1 - e;
    }
    if (!survives) {
      // gone somewhere along the vessel
      const gone = at(3, 0.75);
      r *= clamp((gone - age) / 3, 0, 1);
    }
    if (r < 0.3) return [];
    const angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
    const cells: Cell[] = [];
    for (let k = 0; k < size; k++) {
      // only the first cell of a cluster leaves the vessel
      if (k && phase > 4) break;
      // a cluster is tight in the flow and in file through a wall
      const open = phase === 3 ? Math.sin(Math.PI * clamp(t * 1.15, 0, 1)) : 0;
      cells.push({
        x: place[0] - k * radius * mix(1.9, 1.35, open),
        y:
          place[1] +
          (k ? (k === 1 ? -1 : 1) * radius * 0.7 * open : 0) +
          (phase === 3 ? vessel(place[0] - k * radius) - vessel(place[0]) : 0),
        r: k && phase === 4 ? r * (1 - e) : r,
        ink: k === 2 ? Ink.teal : ink,
        stretch,
        angle,
        wobble: 0.06,
        phase: age * 2 + k,
        bare: true,
      });
    }
    return cells;
  }

  const patrols = [
    [0.3, 0.2],
    [0.46, narrow ? 0.9 : 0.42],
    [0.6, narrow ? 0.34 : 0.14],
    [0.7, narrow ? 0.93 : 0.93],
    [0.95, narrow ? 0.62 : 0.55],
  ]
    .slice(0, narrow ? 3 : 5)
    .map(([x, y], i) => ({
      homeX: x! * width,
      homeY: y! * height,
      x: x! * width,
      y: y! * height,
      seed: i * 1.7,
    }));

  const flecks = Array.from({ length: Math.round(width / 7) }, () => ({
    x: random() * width,
    y: (random() - 0.5) * 1.4,
    speed: 0.7 + random() * 0.6,
  }));

  let clock = 0;

  return {
    frame(stage, _time, dt, pointer) {
      clock += dt;

      for (const fleck of flecks) {
        const x = (fleck.x + clock * speed * fleck.speed) % width;
        const row = Math.floor((vessel(x) + fleck.y * (half - 1.5)) / 2);
        stage.set(Math.floor(x), row, fleck.speed > 1 ? "-" : "·", Ink.dim);
      }

      const moving: Cell[] = [];
      for (const traveller of travellers) {
        traveller.age += dt;
        if (traveller.age >= life) {
          if (traveller.survives && colony.length < cap) settle(traveller.ink);
          spawned++;
          traveller.age -= life;
          traveller.survives = spawned % 3 === 0;
          traveller.size = spawned % 9 === 0 ? 3 : spawned % 7 === 0 ? 2 : 1;
          traveller.ink = [Ink.teal, Ink.coral, Ink.slate][spawned % 3]!;
        }
        moving.push(...journey(traveller));
      }

      // one character wide, so it slopes smoothly; opens where a cell crosses
      for (let x = 0; x < width; x++) {
        for (const side of [-1, 1]) {
          const y = wall(x + 0.5, side);
          const crossed = moving.some(
            (cell) => Math.hypot((cell.x - x) * 0.8, cell.y - y) < cell.r + 1,
          );
          if (!crossed) stage.set(x, Math.floor(y / 2), levelGlyph(y), Ink.dim);
        }
      }

      const immune = patrols.map((cell, i): Cell => {
        let goalX =
          cell.homeX + Math.sin(clock * 0.21 + cell.seed) * radius * 3;
        let goalY =
          cell.homeY + Math.sin(clock * 0.34 + cell.seed * 2) * radius;
        if (pointer) {
          const around = (i / patrols.length) * Math.PI * 2 + clock * 0.3;
          goalX = pointer.x + Math.cos(around) * radius * 2.2;
          goalY = pointer.y + Math.sin(around) * radius * 2.2;
        }
        const pull = 1 - Math.exp(-dt * (pointer ? 1.1 : 0.4));
        cell.x += (goalX - cell.x) * pull;
        cell.y += (goalY - cell.y) * pull;
        return {
          x: cell.x,
          y: cell.y,
          r: Math.max(0.9, radius * 0.34),
          ink: Ink.pale,
          wobble: 0.22,
          phase: clock * 1.8 + cell.seed,
          bare: true,
        };
      });

      const breathe = (cell: Cell, i: number): Cell => ({
        ...cell,
        r: cell.r * (1 + 0.035 * Math.sin(clock * 0.9 + i * 1.3)),
      });
      drawCells(
        stage,
        columns,
        rows,
        [...tumour.map(breathe), ...colony.map(breathe), ...moving, ...immune],
        gap,
      );
    },
  };
};
