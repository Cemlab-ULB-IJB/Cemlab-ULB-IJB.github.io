import assert from "node:assert/strict";
import { test } from "node:test";

import { createPainter, SCENES } from "../piece.ts";
import { Hue, LEVELS } from "../render.ts";
import { anchor } from "./common.ts";

test("the cell stays on the anchor and changes shape without a jump", () => {
  const painter = createPainter(206, 65),
    scene = SCENES.plasticity(),
    A = anchor(206, 130),
    middle = Math.round(A.y / 2) * 206 + Math.round(A.x);
  const draw = (t: number, progress: number) => {
    painter.paint(false, t, { scene, view: { progress, pointer: null } });
    return Array.from(
      painter.colors,
      (c, i) => painter.chars[i] !== 32 && Math.floor(c / LEVELS) === Hue.coral,
    );
  };
  for (const progress of [0, 1]) assert.ok(draw(0, progress)[middle]);
  // two turns of the loop, at the player's 30 frames a second
  let before = draw(0, 0.8);
  const first = before;
  let most = 0;
  for (let n = 1; n < 30 * 50; n++) {
    const now = draw(n / 30, 0.8);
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
