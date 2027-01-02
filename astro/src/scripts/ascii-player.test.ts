import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { mock, test } from "node:test";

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

test("a slow wheel adds up to one step", async () => {
  let wheel = (_: object) => {};
  let clock = 0,
    steps = 0;
  mock.method(performance, "now", () => clock);
  Object.assign(globalThis, {
    innerHeight: 800,
    scrollY: 0,
    scrollTo: () => steps++,
    addEventListener: (type: string, listener: (event: object) => void) => {
      if (type === "wheel") wheel = listener;
    },
  });
  Object.assign(document.documentElement, { scrollHeight: 4000 });
  const { stepByStep } = await import("./ascii-player.ts");
  /** Steps taken for `count` pushes of `size` px, `gap` ms apart. */
  const turn = (count: number, size: number, gap: number) => {
    stepByStep(
      () => true,
      () => 800,
    );
    clock += 10_000;
    steps = 0;
    for (let n = 0; n < count; n++)
      wheel({
        timeStamp: (clock += gap),
        deltaY: size,
        deltaX: 0,
        deltaMode: 0,
        preventDefault: () => {},
      });
    return steps;
  };
  assert.equal(turn(2, 11, 16), 1);
  assert.equal(turn(8, 4, 300), 1);
  assert.equal(turn(4, 15, 250), 2);
  assert.equal(turn(6, 10, 150), 1);
  assert.equal(turn(1, 100, 16), 1);
});
