import assert from "node:assert/strict";
import { test } from "node:test";

import { CHARS, match } from "./glyphs.ts";
import { createPainter, SCENES, stillHtml, type SceneName } from "./piece.ts";
import { silhouette } from "./silhouette.ts";
import { createFrame } from "./render.ts";
import { anchor } from "./world/common.ts";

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

test("the ecosystem starts and ends as the lone coral cell", () => {
  const painter = createPainter(206, 65),
    scene = SCENES.ecosystem(),
    { x, y, r } = anchor(206, 130);
  for (const progress of [0, 1]) {
    painter.paint(false, 0, { scene, view: { progress, pointer: null } });
    painter.chars.forEach((c, i) => {
      const d = Math.hypot(
        (i % 206) + 0.5 - x,
        Math.floor(i / 206) * 2 + 1 - y,
      );
      assert.ok(c === 32 || d < r + 3, `${progress}: ink ${d} from the cell`);
    });
  }
});

test("the building rises from the ground in front of a fading scene", () => {
  const painter = createPainter(206, 65);
  const top = (rise: number) => {
    painter.paint(
      false,
      0,
      { scene: SCENES.circulation(), view: { progress: 1, pointer: null } },
      { scene: SCENES.institute(), view: { progress: 0, pointer: null, rise } },
      rise,
    );
    return Math.floor(painter.chars.findIndex((c) => c !== 32) / 206);
  };
  // from 0.75 on nothing is left of the scene before
  const rows = [0.75, 0.85, 1].map(top);
  assert.ok(rows[0]! > rows[1]! && rows[1]! > rows[2]!, `tops at ${rows}`);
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

test("a silhouette is a head on a neck on wider shoulders, clear of the sides", () => {
  for (let n = 0; n < 60; n++) {
    const { cov, w, h } = silhouette(n);
    const width = (row: number) =>
      cov.subarray(row * w, (row + 1) * w).filter((c) => c > 0).length;
    const rows = Array.from({ length: h }, (_, row) => width(row));
    const head = Math.max(...rows.slice(0, h * 0.45)),
      neck = Math.min(...rows.slice(h * 0.45, h * 0.7)),
      shoulders = rows[h - 1]!;
    assert.equal(rows[0], 0);
    assert.ok(
      neck > 4 && neck < head * 0.8 && head < shoulders * 0.6 && shoulders < w,
      `${n}: head ${head}, neck ${neck}, shoulders ${shoulders}`,
    );
  }
});

test("the ecosystem stamps only characters the player can draw", () => {
  for (const [cols, rows] of [
    [206, 65],
    [65, 70],
  ] as const) {
    const frame = createFrame(cols, rows),
      scene = SCENES.ecosystem();
    const seen = new Set<string>();
    // five exchanges, three seconds each
    for (let t = 0; t < 15; t += 0.1) {
      scene(frame, t, { progress: 0.8, pointer: null });
      for (const c of frame.stamp) if (c) seen.add(String.fromCharCode(c));
    }
    assert.ok(seen.size > 0);
    for (const c of seen) assert.ok(CHARS.includes(c), `stamped ${c}`);
  }
});
