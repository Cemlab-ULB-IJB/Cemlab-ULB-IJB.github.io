import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

// the player imports its font's stylesheet, which Node cannot load
registerHooks({
  load: (url, context, next) =>
    url.endsWith(".css")
      ? { format: "module", source: "", shortCircuit: true }
      : next(url, context),
});

test("with motion paused, a scene still draws, before and after a theme change", async () => {
  let glyphs = 0;
  let themeChanged = () => {};
  const context = new Proxy(
    {},
    { get: (_, key) => () => void (key === "drawImage" && glyphs++) },
  );
  const canvas = () => ({
    style: {},
    getContext: () => context,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 700 }),
  });
  const band = {
    dataset: { scene: "tumour" },
    clientWidth: 700,
    clientHeight: 420,
    closest: () => null,
    querySelector: canvas,
  };
  class Observer {
    callback: (entries: object[]) => void;
    constructor(callback: (entries: object[]) => void) {
      this.callback = callback;
    }
    observe(target: object) {
      if (target === band) this.callback([]);
    }
  }
  Object.assign(globalThis, {
    devicePixelRatio: 1,
    addEventListener: () => {},
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
    ResizeObserver: Observer,
    IntersectionObserver: Observer,
    MutationObserver: class {
      constructor(callback: () => void) {
        themeChanged = callback;
      }
      observe() {}
    },
    document: {
      documentElement: { dataset: { motion: "paused", theme: "dark" } },
      fonts: { load: () => Promise.resolve(), ready: Promise.resolve() },
      createElement: canvas,
      createRange: () => ({}),
      addEventListener: () => {},
      querySelector: () => null,
      querySelectorAll: (selector: string) =>
        selector === ".ascii[data-scene]" ? [band] : [],
    },
  });

  const { initScenes } = await import("./ascii-player.ts");
  initScenes();
  await new Promise((done) => setTimeout(done));
  assert.ok(glyphs > 100, `drew ${glyphs} glyphs`);
  glyphs = 0;
  themeChanged();
  assert.ok(glyphs > 100, `drew ${glyphs} glyphs after the theme change`);
});
