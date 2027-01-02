import assert from "node:assert/strict";
import { test } from "node:test";

import { createPainter, SCENES } from "../piece.ts";
import { Hue, LEVELS } from "../render.ts";
import { anchor } from "./common.ts";

function inks(cols: number, rows: number) {
  const painter = createPainter(cols, rows),
    scene = SCENES.plasticity();
  /** The ink of every drawn cell, -1 where nothing is. */
  return (t: number, progress: number) => {
    painter.paint(false, t, { scene, view: { progress, pointer: null } });
    return Array.from(painter.colors, (c, i) =>
      painter.chars[i] === 32 ? -1 : Math.floor(c / LEVELS),
    );
  };
}

test("the coral cell stays on the anchor and changes shape without a jump", () => {
  const draw = inks(206, 65),
    A = anchor(206, 130),
    middle = Math.round(A.y / 2) * 206 + Math.round(A.x);
  const coral = (t: number) => draw(t, 0.6).map((ink) => ink === Hue.coral);
  for (const progress of [0, 1])
    assert.equal(draw(0, progress)[middle], Hue.coral);
  // one loop of four states, at the player's 30 frames a second
  const first = coral(0);
  let before = first,
    most = 0;
  for (let n = 1; n < 30 * 16; n++) {
    const now = coral(n / 30);
    assert.ok(now[middle], `off the anchor at ${n / 30} s`);
    const changed = now.filter((on, i) => on !== before[i]).length;
    assert.ok(
      changed < now.filter(Boolean).length * 0.2,
      `jump at ${n / 30} s`,
    );
    most = Math.max(most, now.filter((on, i) => on !== first[i]).length);
    before = now;
  }
  assert.ok(most > first.filter(Boolean).length * 0.4, "one shape only");
});

test("the coral cell is as large in every state", () => {
  // twice the grid: on a coarse one the count is mostly rim, longer in a spindle
  const draw = inks(412, 130),
    // the whole loop, not only the four states
    sizes = Array.from({ length: 16 }, (_, t) => t).map(
      (t) => draw(t, 0.6).filter((ink) => ink === Hue.coral).length,
    );
  assert.ok(Math.max(...sizes) < 1.1 * Math.min(...sizes), sizes.join());
});

for (const [cols, rows] of [
  [206, 65],
  [78, 85],
] as const)
  test(`the crowd comes, leaves and keeps off the words, ${cols} wide`, () => {
    const draw = inks(cols, rows),
      phone = cols < rows * 2;
    assert.ok(draw(0, 0).every((ink) => ink === -1 || ink === Hue.coral));
    for (let t = 0; t < 16; t += 0.5) {
      let others = 0;
      draw(t, 0.6).forEach((ink, i) => {
        if (ink === -1) return;
        if (ink !== Hue.coral) others++;
        const x = (i % cols) / cols,
          y = Math.floor(i / cols) / rows;
        assert.ok(phone ? y < 0.56 : x > 0.44, `on the words at ${t} s`);
      });
      assert.ok(others > cols * rows * 0.05, `empty at ${t} s`);
    }
  });
