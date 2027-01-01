import assert from "node:assert/strict";
import { test } from "node:test";

import { match } from "./glyphs.ts";
import { createPainter, SCENES, stillHtml, type SceneName } from "./piece.ts";

test("every scene draws at time 0, wide and narrow, dark and light", () => {
  for (const name of Object.keys(SCENES) as SceneName[]) {
    for (const [cols, rows] of [
      [206, 65],
      [56, 61],
    ] as const) {
      const painter = createPainter(cols, rows);
      for (const light of [false, true]) {
        painter.paint(light, 0, {
          scene: SCENES[name](),
          view: { progress: 0.5, pointer: null },
        });
        assert.ok(
          painter.chars.filter((c) => c !== 32).length > cols * rows * 0.03,
          `${name} ${cols} is empty`,
        );
      }
    }
    const still = stillHtml(name, 150, 47);
    assert.ok(still.length < 60_000, `${name} still weighs ${still.length}`);
  }
});

test("full cells get heavy glyphs, half cells edge glyphs", () => {
  const glyph = (...s: number[]) => String.fromCharCode(match(s));
  assert.match(glyph(1, 1, 1, 1, 1, 1), /[#@$MW8%&B]/);
  assert.equal(glyph(0, 0, 0, 0, 0, 0), " ");
  assert.match(glyph(0, 0, 0, 0, 1, 1), /[_.,a-z=]/);
  assert.match(glyph(1, 1, 0, 0, 0, 0), /["'^`*~T]/);
  assert.match(glyph(0, 1, 0, 0, 1, 0), /\//);
  assert.match(glyph(1, 0, 0, 0, 0, 1), /\\/);
});
