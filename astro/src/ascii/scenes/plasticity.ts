import { drawCells } from "../cells.ts";
import { Ink } from "../inks.ts";
import type { SceneFactory } from "../scene.ts";

export const plasticity: SceneFactory = (columns, rows) => ({
  frame(stage, time) {
    drawCells(stage, columns, rows, [
      {
        x: columns / 2,
        y: rows,
        r: rows * 0.6,
        ink: Ink.teal,
        wobble: 0.1,
        phase: time,
      },
    ]);
  },
});
