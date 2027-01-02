/**
 * Plays the ASCII scenes on canvases: 30 frames a second, 60 while the page
 * scrolls or a fast scene is quick enough to draw, 15 once a calm scene has
 * settled and no pointer moves in it, only while the canvas is on screen and the tab is visible, redrawing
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

/** Width of a cell in CSS pixels, finer on phones and tablets; it is twice as tall. */
const cellFor = (width: number) => (width < 720 ? 4 : width < 1000 ? 5 : 6);
/** Seconds without movement until the pointer counts as gone. */
const IDLE = 3000;
/** Where the story of a scene rests until the reader moves on. */
const REST = 0.8;
/** Seconds one scene takes to dissolve into another, and a whole story to play. */
const DISSOLVE = 1.2,
  STORY = 5;

/** Glyphs in a row of the atlas. */
const ACROSS = 32;

/** Empty cells around the words, then cells over which the drawing returns. */
const QUIET = 1.5,
  FADE = 9;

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
  next?: Shot;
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
 * The scene of the stop the reader is at. Leaving a stop starts the dissolve to
 * the next; once there, its story plays by itself and rests. Scrolling only says
 * where: each stop is one window of scroll (.pinned in site.css).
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
  const last = stations.length - 1;
  /** How far the story of each scene is. */
  const told = stations.map(() => 0);
  // the two scenes of a dissolve in page order, and how much of the later one is there
  let early = 0,
    late = 0,
    mix = 1;
  let current = -1,
    settled = 0;

  const pinned = () => document.body.classList.contains("pinned");
  // words taller than the window have to scroll: then, and without this script,
  // the stops simply follow each other
  const pin = () => {
    const was = pinned();
    const is = document.body.classList.toggle(
      "pinned",
      holds.every((hold) => hold.offsetHeight <= innerHeight + 1),
    );
    // a turned phone keeps its place
    if (is !== was) stations[current]?.scrollIntoView({ behavior: "instant" });
  };
  const fit = new ResizeObserver(pin);
  holds.forEach((hold) => fit.observe(hold));
  // before the next frame takes the new size for a move of the reader
  addEventListener("resize", pin);
  pin();
  /** From one stop to the next, in pixels, while pinned. */
  const stride = () => stations[2]!.offsetTop - stations[1]!.offsetTop;
  stepByStep(pinned, stride);

  const shot = (i: number): Shot => {
    const scene = (scenes[i] ??=
      SCENES[stations[i]!.dataset.station as SceneName]());
    return { scene, view: { progress: told[i]!, pointer: null } };
  };

  /** The stop the reader is at, or has just set off for. */
  function where(): number {
    if (!pinned())
      return Math.max(
        0,
        stations.findLastIndex(
          (station) => station.getBoundingClientRect().top <= innerHeight / 2,
        ),
      );
    const x = scrollY / stride();
    if (Math.abs(x - Math.round(x)) < 0.05) settled = Math.round(x);
    // a move counts from its first bit, so the answer to a swipe is immediate
    const away = x - settled;
    return clamp(
      Math.abs(away) < 0.15
        ? settled
        : away > 0
          ? Math.ceil(x - 0.15)
          : Math.floor(x + 0.15),
      0,
      last,
    );
  }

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
    const now = where(),
      paused = isMotionPaused();
    if (current < 0) {
      early = late = now;
      if (paused) told[now] = REST;
    }
    if (now !== current) change(now);

    const shown = mix === 1 ? late : mix === 0 ? early : undefined;
    if (shown !== undefined && shown !== now) {
      early = Math.min(shown, now);
      late = Math.max(shown, now);
      mix = now > shown ? 0 : 1;
      // going on, a story starts anew; going back, it is found at its end
      told[now] = now < shown ? 1 : paused ? REST : 0;
    }
    if (early !== late) {
      // past both on a quick scroll: to the nearer one, and straight on from there
      const on =
          now < early || now > late
            ? mix < 0.5
              ? -1
              : 1
            : now === early
              ? -1
              : 1,
        // a stop that is only passed is passed quickly
        pace = now === early || now === late ? 1 : 2.5;
      mix = clamp(mix + (on * pace * dt) / DISSOLVE);
    }
    told.forEach((share, i) => {
      if (paused) return;
      if (i === now)
        told[i] =
          share +
          clamp(
            (REST - share) * (1 - Math.exp(-3 * dt)),
            -1,
            (REST / STORY) * dt,
          );
      // the cell goes back to where the next scene grows from
      else if (i === early && mix < 1)
        told[i] = share + (1 - share) * (1 - Math.exp(-5 * dt));
    });

    const key = `${early} ${late} ${mix.toFixed(3)} ${told[now]!.toFixed(3)} ${Math.round(scrollY)} ${looks.map((look) => look.opacity).join()}`;
    if (mix === 1 || mix === 0)
      return {
        key,
        from: shot(mix ? late : early),
        next: now < last && told[now]! > REST / 2 ? shot(now + 1) : undefined,
      };
    const k = mix * mix * (3 - 2 * mix),
      to = shot(late);
    // the building is raised from the ground; the other scenes grow out of the cell
    if (stations[late]!.dataset.station === "institute") to.view.rise = k;
    return { key, from: shot(early), to, mix: k };
  };
}

/**
 * One wheel gesture or arrow key, one stop; Home and End jump to either end.
 * Page Down, Space, links and touch, but for
 * a swipe back from the footer, are left to the browser, whose scroll snapping
 * does the same; after a wheel notch or an arrow key it only springs back.
 */
export function stepByStep(pinned: () => boolean, stride: () => number): void {
  let goal = 0,
    stepped = -Infinity,
    wheeled = -Infinity,
    pushed = 0,
    usual = 0,
    spent = false;
  const step = (way: number) => {
    const height = stride(),
      end = document.documentElement.scrollHeight - innerHeight,
      foot = Math.ceil(end / height - 0.01),
      moving = performance.now() - stepped < 800;
    if (!moving) goal = scrollY > end - 2 ? foot : Math.round(scrollY / height);
    // words and drawing make the change by themselves; only the footer scrolls into view
    const seen =
      Math.abs(way) === 1 &&
      Math.max(goal, goal + way) >= foot &&
      !isMotionPaused();
    goal = clamp(goal + way, 0, foot);
    stepped = performance.now();
    scrollTo({
      top: Math.min(end, goal * height),
      behavior: seen ? "smooth" : "instant",
    });
  };
  addEventListener(
    "wheel",
    (event) => {
      // zooming and sideways gestures are not ours
      if (
        !pinned() ||
        event.ctrlKey ||
        event.shiftKey ||
        Math.abs(event.deltaX) > Math.abs(event.deltaY)
      )
        return;
      event.preventDefault();
      const now = event.timeStamp,
        push = event.deltaY * (event.deltaMode ? 30 : 1);
      // the glide after a swipe only dies away: a pause or a stronger push is a new one
      if (
        now - wheeled > 200 ||
        (now - stepped > 450 && Math.abs(push) > 1.5 * usual + 5)
      ) {
        // a slow wheel sends small pushes far apart: they add up until one step is taken
        if (spent || now - wheeled > 600 || push * pushed < 0) pushed = 0;
        spent = false;
        usual = 0;
      }
      wheeled = now;
      usual += (Math.abs(push) - usual) * 0.3;
      pushed += push;
      if (spent || Math.abs(pushed) < 20 || now - stepped < 450) return;
      spent = true;
      step(Math.sign(pushed));
    },
    { passive: false },
  );
  // the footer is shorter than a swipe, which would carry on past the last stop
  let from: number | null = null,
    taken = false;
  addEventListener(
    "touchstart",
    (event) => {
      const end = document.documentElement.scrollHeight - innerHeight;
      taken = false;
      from =
        pinned() && event.touches.length === 1 && scrollY > end - 2
          ? event.touches[0]!.clientY
          : null;
    },
    { passive: true },
  );
  addEventListener(
    "touchmove",
    (event) => {
      if (from === null) return;
      const pull = event.touches[0]!.clientY - from;
      if (pull <= 0 && !taken) return;
      event.preventDefault();
      if (taken || pull < 20) return;
      taken = true;
      step(-1);
    },
    { passive: false },
  );
  addEventListener("keydown", (event) => {
    // Home and End too: the browser would glide over every stop on the way
    const way = {
      ArrowDown: 1,
      ArrowUp: -1,
      Home: -Infinity,
      End: Infinity,
    }[event.key];
    if (
      !way ||
      !pinned() ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    )
      return;
    event.preventDefault();
    if (!event.repeat) step(way);
  });
}

function play(host: HTMLElement, direct: Direct): void {
  const canvas = host.querySelector("canvas")!;
  const ctx = canvas.getContext("2d")!;
  // each glyph is drawn once per colour into the atlas, when first needed, then copied from there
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
  // how strongly each cell is drawn, in eighths: less near words, the coral cell less so
  let shade = new Uint8Array(0),
    coralShade = new Uint8Array(0),
    // cells that words leave unseen, their neighbours too: nothing is painted there
    hidden: Uint8Array | undefined,
    // what the canvas holds in each cell: shade, colour and character; 0 for nothing
    shown = new Uint32Array(0),
    // the cells that change in this frame
    changed = new Uint8Array(0),
    // where in the atlas a colour and character lie, from 1; 0 for not drawn yet
    made = new Uint16Array(0),
    glyphs = 0;
  // the lines of words the shades were worked out for: five numbers each
  let cleared: number[] | undefined;
  let cellWidth = 0,
    light = false,
    palette = PALETTES.dark;
  let time = 0,
    then = 0,
    frame = 0,
    seen = false,
    woke = 0;
  let drawn: string | undefined;
  // whether the scene on show moves fast or hardly at all, and what a frame costs to draw, ms
  let fast = false,
    calm = false,
    cost = 0,
    eager = true;

  /** Draws one frame; false if, with motion paused, nothing had changed. */
  function draw(dt: number): boolean {
    const paused = isMotionPaused();
    if (!paused) time += dt;
    const { key, from, to, mix, next } = direct(dt);
    fast = !!from.scene.fast;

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

    calm = !!from.scene.calm && !at && key === drawn;
    if (paused && key === drawn) return false;
    drawn = key;
    const p = painter!;
    hush(p.cols, p.rows);
    const began = performance.now();
    p.paint(light, time, from, to, mix, hidden);
    // its first frame is slow (a map is drawn up), so not in the dissolve
    if (next)
      (globalThis.requestIdleCallback ?? setTimeout)(() => p.warm(next));
    const gw = cellWidth,
      gh = 2 * gw;
    let alpha = 0,
      wiped = 0;
    // what goes is cleared first, neighbours in one stroke: a stroke costs more than its width
    for (let i = 0; i < p.chars.length; i++) {
      const color = p.colors[i]!,
        strength =
          Math.floor(color / LEVELS) === Hue.coral ? coralShade[i]! : shade[i]!,
        char = p.chars[i]!,
        cell =
          char === 32 || !strength ? 0 : (strength << 16) | (color << 8) | char;
      changed[i] = cell === shown[i] ? 0 : 1;
      // most cells that change held nothing: there is nothing to clear
      if (changed[i] && shown[i]) wiped++;
      const x = i % p.cols;
      if (wiped && (!changed[i] || !shown[i] || x === p.cols - 1)) {
        const end = changed[i] && shown[i] ? x + 1 : x;
        ctx.clearRect(
          (end - wiped) * gw,
          Math.floor(i / p.cols) * gh,
          wiped * gw,
          gh,
        );
        wiped = 0;
      }
      shown[i] = cell;
    }
    // new glyphs all before the first copy: drawing in the atlas once it has been
    // copied from costs a copy of the whole atlas
    for (let i = 0; i < shown.length; i++) {
      const glyph = shown[i]! & 0xffff;
      if (!changed[i] || !glyph || made[glyph]) continue;
      if (glyphs === ACROSS * (atlas.height / gh)) {
        // full: twice as large, and this frame's glyphs over again
        emptyAtlas(atlas.height * 2);
        i = -1;
        continue;
      }
      const x = (glyphs % ACROSS) * gw,
        y = Math.floor(glyphs / ACROSS) * gh;
      made[glyph] = ++glyphs;
      ink.save();
      ink.beginPath();
      ink.rect(x, y, gw, gh);
      ink.clip();
      ink.fillStyle = palette[glyph >> 8]!;
      ink.fillText(
        String.fromCharCode(glyph & 255),
        x + 0.5 * gw,
        y + 0.76 * gh,
      );
      ink.restore();
    }
    for (let i = 0; i < shown.length; i++) {
      const cell = shown[i]!;
      if (!changed[i] || !cell) continue;
      const strength = cell >> 16,
        slot = made[cell & 0xffff]! - 1;
      if (strength !== alpha) ctx.globalAlpha = (alpha = strength) / 8;
      ctx.drawImage(
        atlas,
        (slot % ACROSS) * gw,
        Math.floor(slot / ACROSS) * gh,
        gw,
        gh,
        (i % p.cols) * gw,
        Math.floor(i / p.cols) * gh,
        gw,
        gh,
      );
    }
    // only the scene alone and at rest is judged: a dissolve costs twice
    if (!to && began - scrolled >= 1500)
      cost += (performance.now() - began - cost) * 0.05;
    return true;
  }

  /** Where the lines of words lie, in cells, and how far each block has faded in. */
  function lines(cols: number): number[] {
    const box = canvas.getBoundingClientRect(),
      cell = box.width / cols,
      found: number[] = [];
    for (const { look, nodes } of words) {
      const there = Number(look.opacity);
      if (!there) continue;
      for (const node of nodes) {
        // text is measured by its lines, so the clearing follows their ragged ends
        range[node.nodeType === 3 ? "selectNodeContents" : "selectNode"](node);
        for (const line of range.getClientRects()) {
          if (!line.width || line.bottom < box.top || line.top > box.bottom)
            continue;
          found.push(
            (line.left - box.left) / cell,
            (line.right - box.left) / cell,
            (line.top - box.top) / cell,
            (line.bottom - box.top) / cell,
            there,
          );
        }
      }
    }
    return found;
  }

  /**
   * Clears the cells behind every line of words and fades the drawing back in
   * around them. The coral cell the story follows does not fade. The words
   * mostly stand still, so this is worked out anew only when a line has moved.
   */
  function hush(cols: number, rows: number): void {
    const found = lines(cols);
    if (
      cleared?.length === found.length &&
      found.every((value, i) => value === cleared![i])
    )
      return;
    cleared = found;
    shade.fill(8);
    coralShade.fill(8);
    const reach = QUIET + FADE;
    for (let n = 0; n < found.length; n += 5) {
      const [l, r, t, b, there] = found.slice(n, n + 5) as [
        number,
        number,
        number,
        number,
        number,
      ];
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
          const most =
            near < 0.15 ? 0 : Math.round(8 * ((near - 0.15) / 0.85) ** 1.3);
          const left = Math.round(8 - (8 - most) * there);
          if (left < shade[i]!) shade[i] = left;
          const coral = near < 0.15 ? Math.round(8 - 8 * there) : 8; // not faded
          if (coral < coralShade[i]!) coralShade[i] = coral;
        }
    }
    hidden = undefined;
    for (let i = 0; i < coralShade.length; i++) {
      if (coralShade[i]) continue;
      // two cells to each side and one above and below: shapes take their edges from there
      const x = i % cols;
      let unseen = true;
      for (let v = i - cols; v <= i + cols && unseen; v += cols)
        for (let u = Math.max(0, x - 2); u <= Math.min(cols - 1, x + 2); u++)
          if (coralShade[v - x + u]) unseen = false;
      if (unseen) (hidden ??= new Uint8Array(coralShade.length))[i] = 1;
    }
  }

  function emptyAtlas(height: number): void {
    atlas.width = ACROSS * cellWidth;
    atlas.height = height;
    ink.font = `700 ${cellWidth * 1.62}px "JetBrains Mono", monospace`;
    ink.textAlign = "center";
    made = new Uint16Array(palette.length << 8);
    glyphs = 0;
  }

  /** Empties the atlas and the canvas, after a change of size or theme. */
  function reset(): void {
    if (!painter) return;
    light = document.documentElement.dataset.theme === "light";
    palette = light ? PALETTES.light : PALETTES.dark;
    emptyAtlas(32 * 2 * cellWidth);
    const cells = painter.cols * painter.rows;
    shade = new Uint8Array(cells);
    coralShade = new Uint8Array(cells);
    shown = new Uint32Array(cells);
    changed = new Uint8Array(cells);
    cleared = undefined;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawn = undefined;
    draw(0.033);
  }

  function resize(): void {
    const dpr = Math.min(3, devicePixelRatio || 1);
    // whole cells that cover the box, about 26000 at most: on large screens they grow
    const width = Math.ceil(
      Math.max(
        Math.round(cellFor(host.clientWidth) * dpr),
        dpr * Math.sqrt((host.clientWidth * host.clientHeight) / 52000),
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
    // a fast scene stays at 60 for as long as drawing fits; once down to 30 it
    // stays there until the scene is left, so the rate never hops
    const lively = now - scrolled < 1500;
    if (!fast) {
      eager = true;
      cost = 0;
    } else if (cost > 13) eager = false;
    const full = lively || (fast && eager);
    if (now - then < 1000 / (full ? 60 : calm ? 15 : 30) - 3) return;
    const dt = Math.min(0.1, (now - then) / 1000);
    then = now;
    // paused and settled: no more frames until something happens
    if (!draw(dt) && now - woke > 1500) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  }

  function run(): void {
    const go = painter !== undefined && seen && !document.hidden;
    if (go && !frame) {
      then = woke = performance.now();
      frame = requestAnimationFrame(tick);
    } else if (!go && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  }

  function wake(): void {
    woke = performance.now();
    if (frame) return;
    run();
    // from rest the first frame is due at once
    then = woke - 1000 / 60;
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
      addEventListener("scroll", wake, { passive: true });
      // words can wrap anew while the grid of cells stays the same
      addEventListener("resize", () => {
        drawn = undefined;
        wake();
      });
      new MutationObserver(wake).observe(document.documentElement, {
        attributeFilter: ["data-motion"],
      });
      new MutationObserver(reset).observe(document.documentElement, {
        attributeFilter: ["data-theme"],
      });
    });
}
