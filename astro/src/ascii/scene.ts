import { piece, type KitPiece } from "ascii.rest/kit";

import { PALETTE } from "./inks.ts";
import { cascade } from "./scenes/cascade.ts";
import { ecosystem } from "./scenes/ecosystem.ts";
import { immunity } from "./scenes/immunity.ts";
import { plasticity } from "./scenes/plasticity.ts";
import { clamp, clipStage, type Stage } from "./stage.ts";

/** Where the pointer is, in units (see stage.ts), or null when away. */
export type Pointer = { x: number; y: number } | null;

/** A moving drawing. It holds its own state. */
export interface Scene {
  /** Moves on by `dt` seconds (0 on a still, at most 0.05), then draws. */
  frame(stage: Stage, time: number, dt: number, pointer: Pointer): void;
}

/** Builds a scene for a stage. Must look finished at time 0: that is the still. */
export type SceneFactory = (columns: number, rows: number) => Scene;

export const SCENES = { cascade, plasticity, ecosystem, immunity };
export type SceneName = keyof typeof SCENES;

export interface Player {
  piece: KitPiece;
  pointer: Pointer;
}

/** Wraps a scene as a piece of ascii.rest. */
export function createScene(
  name: SceneName,
  columns: number,
  rows: number,
): Player {
  const scene = SCENES[name](columns, rows);
  let last = 0;
  const player: Player = {
    pointer: null,
    piece: piece(
      { name, cols: columns, rows, fps: 30, palette: PALETTE },
      (time, surface) => {
        // the clock starts over after a pause
        const dt = clamp(time - last, 0, 0.05);
        last = time;
        const stage = clipStage(surface, columns, rows);
        scene.frame(stage, time, dt, player.pointer);
      },
    ),
  };
  return player;
}

/** Random numbers in [0, 1) that are the same on every visit (mulberry32). */
export function createRandom(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
