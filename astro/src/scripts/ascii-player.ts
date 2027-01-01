/**
 * Plays the ASCII scenes on canvases: 30 frames a second, 60 while the page
 * scrolls, only while the canvas is on screen and the tab is visible, redrawing
 * only the cells that changed.
 * While motion is paused the scene's clock stands still, so a frame changes only
 * when the reader scrolls.
 * Glyphs are the bold JetBrains Mono that the shape table was measured from.
 */
import "@fontsource/jetbrains-mono/latin-700.css";

import { Hue, LEVELS } from "../ascii/render.ts";
import {
  createPainter,
  PALETTES,
  SCENES,
  type SceneName,
  type Shot,
} from "../ascii/piece.ts";
import { isMotionPaused } from "./motion.ts";

/** Width of a cell in CSS pixels, finer on phones; it is twice as tall. */
const cellFor = (width: number) => (width < 720 ? 5 : 7);
/** Seconds without movement until the pointer counts as gone. */
const IDLE = 3000;
/** Share of a stop, on each side of the border to the next, spent dissolving. */
const HOLD = 0.15;

/** Empty cells around the words, then cells over which the drawing returns. */
const QUIET = 1.5,
  FADE = 9;

/** Share of the window's height over which one scene dissolves into the next: --change in site.css. */
const CHANGE = 0.6;

const clamp = (x: number, low = 0, high = 1) =>
  Math.min(high, Math.max(low, x));
const pointer = { x: 0, y: 0, at: -Infinity };
let scrolled = -Infinity;

/** What one canvas shows: the shots of this frame, and a key that changes when they do. */
type Direct = (dt: number) => {
  key: string;
  from: Shot;
  to?: Shot;
  mix?: number;
};

export function initScenes(): void {
  const track = (event: PointerEvent) => {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.at = performance.now();
  };
  addEventListener("pointermove", track, { passive: true });
  addEventListener("pointerdown", track, { passive: true });
  addEventListener("scroll", () => (scrolled = performance.now()), {
    passive: true,
  });

  const journey = document.querySelector<HTMLElement>("[data-journey]");
  const stations = [
    ...document.querySelectorAll<HTMLElement>("[data-station]"),
  ];
  if (journey && stations.length) play(journey, followScroll(stations));
  document
    .querySelectorAll<HTMLElement>(".ascii[data-scene]")
    .forEach((band) => {
      // the journey draws its stations itself
      if (journey && band.closest("[data-station]")) return;
      const scene = SCENES[band.dataset.scene as SceneName]();
      const view = {
        progress: Number(band.dataset.progress ?? 0.5),
        pointer: null,
        band: true,
      };
      play(band, () => ({ key: "", from: { scene, view } }));
    });
}

/** Pictures and buttons under `element` as they are, and its text nodes. */
function collect(element: Node, into: Node[]): void {
  if (element instanceof Element && element.matches("img, svg, .button"))
    into.push(element);
  else if (element.nodeType === 3) {
    if (element.textContent!.trim()) into.push(element);
  } else element.childNodes.forEach((child) => collect(child, into));
}

/**
 * The stop and the progress through it, from the scroll position, smoothed.
 * Each stop lies under the end of the one before it (.pinned in site.css), so the
 * words stand still while the drawing dissolves, and change places halfway.
 */
function followScroll(stations: HTMLElement[]): Direct {
  const scenes = stations.map(
    () => undefined as ReturnType<(typeof SCENES)[SceneName]> | undefined,
  );
  const holds = stations.map((station) =>
    station.querySelector<HTMLElement>("[data-words]")!,
  );
  const marks = document.querySelectorAll(".progress a");
  const looks = holds.map((hold) => getComputedStyle(hold));
  let at: number | undefined,
    current = -1;

  // words taller than the window have to scroll: then, and without this script,
  // the stops simply follow each other
  const pin = () =>
    document.body.classList.toggle(
      "pinned",
      holds.every((hold) => hold.offsetHeight <= innerHeight + 1),
    );
  const fit = new ResizeObserver(pin);
  holds.forEach((hold) => fit.observe(hold));
  pin();

  const shot = (i: number, s: number): Shot => {
    const scene = (scenes[i] ??=
      SCENES[stations[i]!.dataset.station as SceneName]());
    return { scene, view: { progress: clamp(s - i), pointer: null } };
  };

  /** Shows the words of stop `now`; .hold in site.css fades them out and in. */
  function change(now: number): void {
    holds.forEach((hold, i) => {
      if (i === now) delete hold.dataset.away;
      else hold.dataset.away = i < now ? "before" : "after";
      if (i === now) marks[i]?.setAttribute("aria-current", "location");
      else marks[i]?.removeAttribute("aria-current");
    });
    current = now;
  }

  return (dt) => {
    const border = CHANGE * innerHeight,
      // unpinned, the drawing changes as the next words come up
      ahead = document.body.classList.contains("pinned") ? 0 : border;
    const tops = stations.map(
      (station, i) => station.getBoundingClientRect().top - (i && ahead),
    );
    let target = 0;
    tops.forEach((top, i) => {
      if (top > 0.5) return;
      const last = i === tops.length - 1,
        from = i ? HOLD : 0,
        to = last ? 1 : 1 - HOLD,
        start = i ? border : 0,
        end =
          (last
            ? document.documentElement.scrollHeight - innerHeight - scrollY
            : tops[i + 1]!) - top;
      target =
        i +
        (-top < start
          ? HOLD * ((-2 * top) / border - 1)
          : from +
            (to - from) * clamp((-top - start) / Math.max(1, end - start)));
    });
    at =
      at === undefined || Math.abs(target - at) < 0.001
        ? target
        : at + (target - at) * (1 - Math.exp(-dt * 9));
    const now = Math.min(stations.length - 1, Math.floor(at));
    if (now !== current) change(now);

    const next = Math.round(at);
    const key = `${at.toFixed(3)} ${Math.round(scrollY)} ${looks.map((look) => look.opacity).join()}`;
    if (next > 0 && next < stations.length && Math.abs(at - next) < HOLD) {
      const mix = (at - next + HOLD) / (2 * HOLD),
        to = shot(next, at);
      // the building is raised from the ground; the other scenes grow out of the cell
      if (stations[next]!.dataset.station === "institute") to.view.rise = mix;
      return { key, from: shot(next - 1, at), to, mix };
    }
    return {
      key,
      from: shot(now, at),
    };
  };
}

function play(host: HTMLElement, direct: Direct): void {
  const canvas = host.querySelector("canvas")!;
  const ctx = canvas.getContext("2d")!;
  // each glyph is drawn once per colour into the atlas, then copied from there
  const atlas = document.createElement("canvas");
  const ink = atlas.getContext("2d")!;
  // what must stay readable: pictures and buttons whole, words line by line
  const words = [...document.querySelectorAll<HTMLElement>("[data-words]")].map(
    (block) => {
      const nodes: Node[] = [];
      collect(block, nodes);
      return { look: getComputedStyle(block), nodes };
    },
  );
  const range = document.createRange();
  const eased = { x: 0, y: 0 };
  let painter: ReturnType<typeof createPainter> | undefined;
  let chars = new Uint8Array(0),
    colors = new Uint8Array(0),
    // how strongly each cell is drawn, in eighths: less near words
    shade = new Uint8Array(0),
    shown = new Uint8Array(0),
    made = new Uint8Array(0);
  let cellWidth = 0,
    light = false,
    palette = PALETTES.dark;
  let time = 0,
    then = 0,
    frame = 0,
    seen = false;
  let drawn: string | undefined;

  function draw(dt: number): void {
    const paused = isMotionPaused();
    if (!paused) time += dt;
    const { key, from, to, mix } = direct(dt);

    let at: Shot["view"]["pointer"] = null;
    if (!paused) {
      const live = performance.now() - pointer.at < IDLE;
      const box = live ? canvas.getBoundingClientRect() : undefined;
      const k = 1 - Math.exp(-dt * (live ? 5 : 1.5));
      const x = box
        ? clamp(((pointer.x - box.left) / box.width) * 2 - 1, -1, 1)
        : 0;
      const y = box
        ? clamp(((pointer.y - box.top) / box.height) * 2 - 1, -1, 1)
        : 0;
      eased.x += (x - eased.x) * k;
      eased.y += (y - eased.y) * k;
      if (live || Math.abs(eased.x) + Math.abs(eased.y) > 0.01) at = eased;
    }
    from.view.pointer = at;
    if (to) to.view.pointer = at;

    if (paused && key === drawn) return;
    drawn = key;
    const p = painter!;
    p.paint(light, time, from, to, mix);
    hush(p);
    const gw = cellWidth,
      gh = 2 * gw;
    for (let i = 0; i < p.chars.length; i++) {
      const char = p.chars[i]!,
        color = p.colors[i]!;
      if (char === chars[i] && color === colors[i] && shade[i] === shown[i])
        continue;
      // most cells that change held nothing: there is nothing to clear
      const inked = chars[i] !== 32 && shown[i];
      chars[i] = char;
      colors[i] = color;
      shown[i] = shade[i]!;
      const x = (i % p.cols) * gw,
        y = Math.floor(i / p.cols) * gh;
      if (inked) ctx.clearRect(x, y, gw, gh);
      if (char === 32 || !shade[i]) continue;
      const glyph = char - 32,
        slot = color * 95 + glyph;
      if (!made[slot]) {
        made[slot] = 1;
        ink.save();
        ink.beginPath();
        ink.rect(glyph * gw, color * gh, gw, gh);
        ink.clip();
        ink.fillStyle = palette[color]!;
        ink.fillText(
          String.fromCharCode(char),
          (glyph + 0.5) * gw,
          (color + 0.76) * gh,
        );
        ink.restore();
      }
      ctx.globalAlpha = shade[i]! / 8;
      ctx.drawImage(atlas, glyph * gw, color * gh, gw, gh, x, y, gw, gh);
    }
  }

  /**
   * Clears the cells behind every line of words and fades the drawing back in
   * around them. The coral cell the story follows does not fade.
   */
  function hush({
    cols,
    rows,
    colors,
  }: ReturnType<typeof createPainter>): void {
    shade.fill(8);
    const box = canvas.getBoundingClientRect(),
      cell = box.width / cols,
      reach = QUIET + FADE;
    for (const { look, nodes } of words) {
      const there = Number(look.opacity);
      if (!there) continue;
      for (const node of nodes) {
        // text is measured by its lines, so the clearing follows their ragged ends
        range[node.nodeType === 3 ? "selectNodeContents" : "selectNode"](node);
        for (const line of range.getClientRects()) {
          if (!line.width || line.bottom < box.top || line.top > box.bottom)
            continue;
          const l = (line.left - box.left) / cell,
            r = (line.right - box.left) / cell;
          const t = (line.top - box.top) / cell,
            b = (line.bottom - box.top) / cell;
          for (
            let y = Math.max(0, Math.floor((t - reach) / 2));
            y < Math.min(rows, (b + reach) / 2);
            y++
          )
            for (
              let x = Math.max(0, Math.floor(l - reach));
              x < Math.min(cols, r + reach);
              x++
            ) {
              const near =
                (Math.hypot(
                  Math.max(l - x - 1, 0, x - r),
                  Math.max(t - 2 * y - 2, 0, 2 * y - b),
                ) -
                  QUIET) /
                FADE;
              if (near >= 1) continue;
              const i = y * cols + x;
              const coral = Math.floor(colors[i]! / LEVELS) === Hue.coral;
              const most =
                near < 0.15
                  ? 0
                  : coral
                    ? 8
                    : Math.round(8 * ((near - 0.15) / 0.85) ** 1.3);
              const left = Math.round(8 - (8 - most) * there);
              if (left < shade[i]!) shade[i] = left;
            }
        }
      }
    }
  }

  /** Empties the atlas and the canvas, after a change of size or theme. */
  function reset(): void {
    if (!painter) return;
    light = document.documentElement.dataset.theme === "light";
    palette = light ? PALETTES.light : PALETTES.dark;
    atlas.width = 95 * cellWidth;
    atlas.height = palette.length * 2 * cellWidth;
    ink.font = `700 ${cellWidth * 1.62}px "JetBrains Mono", monospace`;
    ink.textAlign = "center";
    made = new Uint8Array(95 * palette.length);
    chars = new Uint8Array(painter.cols * painter.rows).fill(32);
    colors = new Uint8Array(chars.length);
    shade = new Uint8Array(chars.length).fill(8);
    shown = shade.slice();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawn = undefined;
    draw(0.033);
  }

  function resize(): void {
    const dpr = Math.min(3, devicePixelRatio || 1);
    // whole cells that cover the box, at most 320 x 120: on very large screens they grow
    const width = Math.ceil(
      Math.max(
        Math.round(cellFor(host.clientWidth) * dpr),
        (host.clientWidth * dpr) / 320,
        (host.clientHeight * dpr) / 240,
      ),
    );
    const cols = Math.ceil((host.clientWidth * dpr) / width);
    const rows = Math.ceil((host.clientHeight * dpr) / (2 * width));
    if (
      cols < 20 ||
      rows < 6 ||
      (cols === painter?.cols && rows === painter.rows && width === cellWidth)
    )
      return;
    cellWidth = width;
    painter = createPainter(cols, rows);
    canvas.width = cols * width;
    canvas.height = rows * 2 * width;
    canvas.style.width = `${canvas.width / dpr}px`;
    canvas.style.height = `${canvas.height / dpr}px`;
    reset();
    run();
  }

  function tick(now: number): void {
    frame = requestAnimationFrame(tick);
    // the scene and the words settle within a second of the last scroll
    if (now - then < 1000 / (now - scrolled < 1000 ? 60 : 30) - 3) return;
    const dt = Math.min(0.1, (now - then) / 1000);
    then = now;
    draw(dt);
  }

  function run(): void {
    const go = painter !== undefined && seen && !document.hidden;
    if (go && !frame) {
      then = performance.now();
      frame = requestAnimationFrame(tick);
    } else if (!go && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  }

  // glyphs drawn before the font arrived are in the fallback, and the words would still move
  void document.fonts
    .load('700 12px "JetBrains Mono"')
    .then(() => document.fonts.ready)
    .finally(() => {
      new ResizeObserver(resize).observe(host);
      new IntersectionObserver((entries) => {
        seen = entries.at(-1)!.isIntersecting;
        run();
      }).observe(canvas);
      document.addEventListener("visibilitychange", run);
      new MutationObserver(reset).observe(document.documentElement, {
        attributeFilter: ["data-theme"],
      });
    });
}
