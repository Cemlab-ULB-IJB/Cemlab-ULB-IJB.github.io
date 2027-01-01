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

for (const [cols, rows, apart] of [
  [206, 65, 36],
  [58, 70, 4],
] as const)
  test(`four neighbours come, keep apart and leave, ${cols} wide`, () => {
    const painter = createPainter(cols, rows),
      scene = SCENES.plasticity();
    /** Places of the solid characters of each ink; thin marks are matrix fibres. */
    const inks = (t: number, progress: number) => {
      painter.paint(false, t, { scene, view: { progress, pointer: null } });
      const by = new Map<number, [number, number][]>();
      painter.colors.forEach((colour, i) => {
        const ink = Math.floor(colour / LEVELS),
          char = String.fromCharCode(painter.chars[i]!);
        if (ink === Hue.dim || " ._-'`\":,".includes(char)) return;
        const at: [number, number] = [i % cols, Math.floor(i / cols) * 2];
        by.set(ink, [...(by.get(ink) ?? []), at]);
      });
      return [...by.values()];
    };
    for (const progress of [0, 1]) assert.equal(inks(0, progress).length, 1);
    for (let t = 0; t < 24; t += 0.5) {
      const cells = inks(t, 0.8);
      assert.equal(cells.length, 5, `${cells.length} cells at ${t} s`);
      cells.forEach((a, i) => {
        for (const b of cells.slice(i + 1))
          assert.ok(
            a.every(([x, y]) =>
              b.every(([u, v]) => (x - u) ** 2 + (y - v) ** 2 > apart),
            ),
            `cells touch at ${t} s`,
          );
      });
    }
  });
