/**
 * Plays the ASCII scenes. mount() from ascii.rest runs one only while it is on
 * screen and the tab is visible; while motion is paused it holds one frame.
 */
import { mount } from "ascii.rest";
import { MAX } from "ascii.rest/kit";

import { splitByInk } from "../ascii/inks.ts";
import { createScene, type Player, type SceneName } from "../ascii/scene.ts";
import { requireElement } from "./dom.ts";
import { isMotionPaused, onMotionChange } from "./motion.ts";

export function initScenes(): void {
  // characters can be measured once the font is in
  void document.fonts.ready.then(() => {
    document.querySelectorAll<HTMLElement>("[data-scene]").forEach(initScene);
  });
}

function initScene(band: HTMLElement): void {
  // the phone still is for before this script runs, and for without it
  band.querySelector(".ascii-phone")?.remove();
  const screen = requireElement(band, ".ascii-screen");
  const layers = [...screen.querySelectorAll("pre")];
  const first = requireElement<HTMLPreElement>(screen, "pre");
  let columns = 0;
  let rows = 0;
  let cellWidth = 0;
  let cellHeight = 0;
  let player: Player | undefined;
  let stop: (() => void) | undefined;

  function play(): void {
    stop?.();
    stop = undefined;
    if (!player) return;
    const { piece } = player;
    const draw = piece.default();
    const color = new Uint8Array(columns * rows);
    const render = (time: number): string => {
      const texts = splitByInk(draw(time, { color }), color);
      for (const [i, layer] of layers.entries()) {
        const text = texts[i] ?? "";
        // mount() writes the first layer itself
        if (i > 0 && layer.textContent !== text) layer.textContent = text;
      }
      return texts[0] ?? "";
    };
    if (isMotionPaused()) first.textContent = render(0);
    else {
      // motion: isMotionPaused() has already weighed the reduced motion setting
      const module = { meta: piece.meta, default: () => render };
      stop = mount(first, module, { motion: true });
    }
  }

  function resize(): void {
    const probe = document.createElement("span");
    probe.textContent = "0".repeat(20);
    first.append(probe);
    cellWidth = probe.getBoundingClientRect().width / 20;
    cellHeight = parseFloat(getComputedStyle(first).lineHeight);
    probe.remove();
    const newColumns = Math.min(
      MAX.cols,
      Math.floor(band.clientWidth / cellWidth),
    );
    const newRows = Math.min(
      MAX.rows,
      Math.floor(band.clientHeight / cellHeight),
    );
    // too small to draw on, or hidden: the still stays
    if (!(newColumns >= 20 && newRows >= 6)) return;
    if (newColumns === columns && newRows === rows) return;
    columns = newColumns;
    rows = newRows;
    player = createScene(band.dataset.scene as SceneName, columns, rows);
    play();
  }

  band.addEventListener("pointermove", (event) => {
    if (!player) return;
    const box = screen.getBoundingClientRect();
    player.pointer = {
      x: (event.clientX - box.left) / cellWidth,
      y: ((event.clientY - box.top) / cellHeight) * 2,
    };
  });
  band.addEventListener("pointerleave", () => {
    if (player) player.pointer = null;
  });
  onMotionChange(play);
  new ResizeObserver(resize).observe(band);
}
