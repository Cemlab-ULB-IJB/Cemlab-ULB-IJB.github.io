import assert from "node:assert/strict";
import { test } from "node:test";

import { createPainter } from "../piece.ts";
import { circulation } from "./circulation.ts";

test("the blood streams: no cell jumps between one frame and the next", () => {
  for (const [cols, rows] of [
    [240, 75],
    [98, 105],
  ] as const) {
    let now = new Map<string, [number, number]>(),
      before = now,
      checked = 0;
    const painter = createPainter(cols, rows),
      // 3.4 units a second on the axis, and as much again towards the reader and round the cell
      scene = circulation((cell, x, y, k) => {
        now.set(cell, [x, y]);
        const was = before.get(cell);
        if (!was) return;
        const moved = Math.hypot(x - was[0], y - was[1]);
        assert.ok(
          moved <= (k * 3.4 * 2) / 60,
          `${cols}: ${cell} moved ${moved} at ${k} per unit`,
        );
        checked++;
      });
    // long enough for every lane to come round
    for (let i = 0; i < 60 * 32; i++, before = now, now = new Map())
      painter.paint(false, i / 60, {
        scene,
        view: { progress: 0.8, pointer: null },
      });
    assert.ok(checked > 60 * 32 * 30, `only ${checked} moves checked`);
  }
});
