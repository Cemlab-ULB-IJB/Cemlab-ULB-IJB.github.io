import { QUARTERS, type Stage } from "./stage.ts";

/** A cell of the body. Units as in stage.ts: a column is 1 wide, a row 2 tall. */
export interface Cell {
  x: number;
  y: number;
  /** Radius when round. */
  r: number;
  ink: number;
  /** Length over width, area kept: 1 is round, 3 a migrating spindle. */
  stretch?: number;
  /** Direction of the long axis, in radians. */
  angle?: number;
  /** Size of the wobble of the outline, as a share of the radius. */
  wobble?: number;
  /** Where in the wobble it is; add time to make it move. */
  phase?: number;
  /** Hide the nucleus. */
  bare?: boolean;
}

/**
 * Draws cells with a gap between neighbours: overlapping ones flatten against
 * each other like the cells of the CEMLab logo, single ones stay round.
 */
export function drawCells(
  stage: Stage,
  columns: number,
  rows: number,
  cells: readonly Cell[],
  gap = 0.9,
): void {
  // every cell of the grid is sampled at 2 x 2 points
  const width = columns * 2;
  const nearest = new Float32Array(width * rows * 2).fill(Infinity);
  const second = new Float32Array(nearest.length).fill(Infinity);
  const owner = new Int16Array(nearest.length).fill(-1);

  for (const [index, cell] of cells.entries()) {
    const { x, y, r, angle = 0, phase = 0, stretch = 1, wobble = 0 } = cell;
    const long = Math.sqrt(stretch);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const reach = r * Math.max(long, 1 / long) * (1 + wobble) + gap;
    const left = Math.max(0, Math.floor((x - reach) * 2));
    const right = Math.min(width - 1, Math.ceil((x + reach) * 2));
    const top = Math.max(0, Math.floor(y - reach));
    const bottom = Math.min(rows * 2 - 1, Math.ceil(y + reach));
    for (let j = top; j <= bottom; j++) {
      const dy = j + 0.5 - y;
      for (let i = left; i <= right; i++) {
        const dx = (i + 0.5) / 2 - x;
        const u = (dx * cos + dy * sin) / long;
        const v = (dy * cos - dx * sin) * long;
        const edge = wobble
          ? r * (1 + wobble * Math.sin(3 * Math.atan2(v, u) + phase))
          : r;
        const distance = Math.sqrt(u * u + v * v) - edge;
        const at = j * width + i;
        if (distance < nearest[at]!) {
          second[at] = nearest[at]!;
          nearest[at] = distance;
          owner[at] = index;
        } else if (distance < second[at]!) second[at] = distance;
      }
    }
  }

  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      let mask = 0;
      let index = -1;
      for (let quarter = 0; quarter < 4; quarter++) {
        const at =
          (row * 2 + (quarter >> 1)) * width + column * 2 + (quarter & 1);
        if (nearest[at]! < 0 && second[at]! - nearest[at]! > gap) {
          mask |= 1 << quarter;
          index = owner[at]!;
        }
      }
      const cell = cells[index];
      if (!cell) continue;
      const nucleus =
        !cell.bare &&
        mask === 15 &&
        Math.hypot(column + 0.5 - cell.x, row * 2 + 1 - cell.y) < cell.r * 0.4;
      stage.set(column, row, nucleus ? "o" : QUARTERS.charAt(mask), cell.ink);
    }
  }
}
