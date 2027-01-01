import assert from "node:assert/strict";
import { test } from "node:test";

import { Ink } from "./inks.ts";
import { SCENES } from "./scene.ts";

test("every scene draws at every size, from the still on", () => {
  for (const [name, factory] of Object.entries(SCENES)) {
    for (const [columns, rows] of [
      [20, 6],
      [60, 16],
      [200, 34],
      [300, 40],
    ] as const) {
      const scene = factory(columns, rows);
      let drawn = 0;
      const stage = {
        set(column: number, row: number, character: string) {
          assert.ok(Number.isFinite(column) && Number.isFinite(row), name);
          assert.equal(character.length, 1, name);
          if (character !== " ") drawn++;
        },
      };
      for (let i = 0; i <= 20 * 30; i++) {
        scene.frame(stage, i / 30, i ? 1 / 30 : 0, null);
        if (i === 0)
          assert.ok(drawn > 0, `${name} ${columns}x${rows} is empty`);
      }
    }
  }
});

test("the pointer cannot draw immune cells into the middle of the loop", () => {
  const scene = SCENES.immunity(200, 34);
  const pointer = { x: 100, y: 34 };
  for (let i = 0; i <= 10 * 30; i++) {
    scene.frame(
      {
        set(column, row, _character, ink) {
          const middle = Math.abs(column - 100) < 25 && Math.abs(row - 17) < 4;
          assert.ok(!(middle && ink === Ink.pale), `${column},${row}`);
        },
      },
      i / 30,
      1 / 30,
      pointer,
    );
  }
});
