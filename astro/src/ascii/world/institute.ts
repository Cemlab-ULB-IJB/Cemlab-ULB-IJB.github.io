/** The Institut Jules Bordet, from the ground at its near corner: ray-cast boxes, with healthy cells for windows. */
import { clear, Hue as H, SX, SY } from "../render.ts";
import { clamp, hash, sm, stage, type Scene } from "./common.ts";

// Camera and plan are fitted to a photograph, 468 x 313: focal length, centre, horizon, eye height.
const F = 290,
  CX = 234,
  HORIZON = 254,
  EYE = 3.5;
// x runs along the entrance facade, z along the side facade, y is up; the near corner is at 0, 0
const SIN = Math.sin(0.707),
  COS = Math.cos(0.707);
/** Camera: 30 units in front of the corner, which stands 3.6 left of the middle. */
const EX = 3.6 * COS - 30 * SIN,
  EZ = -3.6 * SIN - 30 * COS;

const BLOCK = 0,
  CORE = 1,
  CANOPY = 2,
  LOBBY = 3,
  PYLON = 4;
/** Four storeys from the canopy to the roof. */
const ROOF = 28.3,
  STOREY = 3.7;
const BOXES: [number, number, number, number, number, number, number][] = [
  // kind, x0, x1, y0, y1, z0, z1
  [CANOPY, -2, 72, 9.6, 13.2, -2, 22],
  [BLOCK, 0, 38.4, ROOF - 4 * STOREY, ROOF, 0, 9.4],
  [LOBBY, 1.5, 76, 0, 10.2, 13.4, 17],
  // dark stair cores, set back, between the wings
  [CORE, 1, 2, 0, ROOF - 1, 9.4, 17],
  [BLOCK, 0, 12, 0, ROOF, 17, 51],
  [CORE, 1, 2, 0, ROOF - 1, 51, 58],
  [BLOCK, 0, 12, 0, ROOF, 58, 71],
  [CORE, 38.4, 44.6, 10.2, ROOF - 1, 2, 9],
  [BLOCK, 44.6, 76, ROOF - 5 * STOREY, ROOF, 0, 9.4],
];

/** A point of the reference view, `depth` units ahead, as building x and z. */
const ahead = (u: number, depth: number): [number, number] => {
  const side = ((u - CX) / F) * depth;
  return [EX + side * COS + depth * SIN, EZ - side * SIN + depth * COS];
};
const [PX, PZ] = ahead(54, 25.4);
BOXES.push([PYLON, PX - 2.1, PX + 2.1, 0, 11.2, PZ - 0.4, PZ + 0.4]);

/** Where a building point lands on the reference view, seen from (ex, ey, ez). */
const project = (
  x: number,
  y: number,
  z: number,
  ex = EX,
  ey = EYE,
  ez = EZ,
): [number, number] => {
  const dx = x - ex,
    dz = z - ez,
    d = dx * SIN + dz * COS;
  return [CX + ((dx * COS - dz * SIN) * F) / d, HORIZON - ((y - ey) * F) / d];
};
/** The box of the reference view that the whole building fills. */
const SEEN = BOXES.flatMap(([, x0, x1, y0, y1, z0, z1]) =>
  [x0, x1].flatMap((x) =>
    [y0, y1].flatMap((y) => [z0, z1].map((z) => project(x, y, z))),
  ),
);
const LEFT = Math.min(...SEEN.map((p) => p[0])),
  RIGHT = Math.max(...SEEN.map((p) => p[0])),
  TOP = Math.min(...SEEN.map((p) => p[1])),
  BOTTOM = Math.max(...SEEN.map((p) => p[1]));

/** Width of a window cell. */
const CELL = 2.4;

const frac = (x: number) => x - Math.floor(x);

export function institute(): Scene {
  const st = stage();
  const scene: Scene = (f, t, vw) => {
    clear(f);
    const s = st(f, vw),
      n = s.narrow,
      k = s.k;
    // reference pixels to screen units: the building fills its part of the window
    const S =
        0.88 *
        Math.min(
          ((n ? 0.96 : 0.54) * s.W) / (RIGHT - LEFT),
          ((n ? 0.42 : 0.72) * s.H) / (BOTTOM - TOP),
        ),
      ox = (n ? 0.5 : 0.695) * s.W - ((LEFT + RIGHT) / 2) * S,
      oy = (n ? 0.29 : 0.48) * s.H - ((TOP + BOTTOM) / 2) * S;
    const ex = EX + s.px * 1.5 * COS,
      ez = EZ - s.px * 1.5 * SIN,
      ey = EYE - s.py * 0.5;
    const px = 1 / (F * S * SX); // one sample, per unit of depth
    // how high it stands so far, as the scene arrives
    const front = (vw.rise ?? 1) * ROOF;
    const lamp = 0.86 + 0.1 * Math.sin(t * 0.9);

    function set(
      at: number,
      z: number,
      lum: number,
      hue: number,
      id: number,
      cov = 1,
    ) {
      f.z[at] = z;
      f.lum[at] = lum;
      f.hue[at] = hue;
      f.id[at] = id;
      f.cov[at] = cov;
    }

    /** A window: a healthy cell with its nucleus; a few are lit, and those change slowly. */
    function pane(
      at: number,
      d: number,
      a: number,
      b: number,
      u: number,
      v: number,
    ) {
      // cells settle into their places as the scene arrives
      const key = hash(a, b),
        here = sm(0, 0.07, k - 0.02 - 0.1 * key);
      const x = (u - 0.5) / 0.42,
        y = frac((v - 0.5) / 0.5),
        r = x * x * x * x + y * y;
      if (r < here * here && Math.sin(t * 0.09 + key * 47) > 0.9)
        return set(at, d, 0.75 * lamp, H.amber, -1);
      set(at, d, 4 * x * x + 4 * y * y < here ? 0.3 : 0, H.teal, 1);
    }

    for (let b = 0; b < BOXES.length; b++) {
      const [kind, x0, x1, y0, full, z0, z1] = BOXES[b]!,
        y1 = Math.min(full, front);
      if (y1 <= y0) continue;
      // the samples the box can cover
      let l = 1e9,
        r = -1e9,
        top = 1e9,
        bottom = -1e9;
      for (let c = 0; c < 8; c++) {
        const [a, b] = project(
            c & 1 ? x1 : x0,
            c & 4 ? y1 : y0,
            c & 2 ? z1 : z0,
            ex,
            ey,
            ez,
          ),
          u = ox + a * S,
          v = oy + b * S;
        l = Math.min(l, u);
        r = Math.max(r, u);
        top = Math.min(top, v);
        bottom = Math.max(bottom, v);
      }
      const i0 = Math.max(0, Math.floor(l * SX)),
        i1 = Math.min(f.w - 1, Math.ceil(r * SX)),
        j0 = Math.max(0, Math.floor((top * SY) / 2)),
        j1 = Math.min(f.h - 1, Math.ceil((bottom * SY) / 2));
      for (let j = j0; j <= j1; j++) {
        const dy = (HORIZON - (((j + 0.5) * 2) / SY - oy) / S) / F,
          ty0 = (y0 - ey) / dy,
          ty1 = (y1 - ey) / dy;
        for (let i = i0; i <= i1; i++) {
          const side = (((i + 0.5) / SX - ox) / S - CX) / F,
            dx = SIN + side * COS,
            dz = COS - side * SIN;
          // slab test; the depth ahead is the ray's parameter
          const tx = ((dx > 0 ? x0 : x1) - ex) / dx,
            tz = ((dz > 0 ? z0 : z1) - ez) / dz,
            ty = Math.min(ty0, ty1),
            d = Math.max(tx, ty, tz);
          if (
            d <= 0 ||
            d > Math.min(((dx > 0 ? x1 : x0) - ex) / dx, Math.max(ty0, ty1)) ||
            d > ((dz > 0 ? z1 : z0) - ez) / dz
          )
            continue;
          const at = j * f.w + i;
          if (d >= f.z[at]!) continue;
          const x = ex + dx * d,
            y = ey + dy * d,
            z = ez + dz * d,
            face = d === tz ? 2 : d === tx ? 0 : 1,
            // across the face, and how near its edges
            a = face === 0 ? z : x,
            a0 = face === 0 ? z0 : x0,
            a1 = face === 0 ? z1 : x1,
            line = d * px * 1.7,
            rim = face !== 1 && (a - a0 < line * 0.6 || a1 - a < line * 0.6),
            roof = face !== 1 && y1 - y < line * 1.3;
          // `cov` 0 leaves the paper bare on the light ground, where ink is shadow
          if (kind === BLOCK) {
            if (roof || a - a0 < line * 0.6) set(at, d, 1, H.pale, -1);
            else {
              // storeys counted from the roof: a pale band over a ribbon of dark glass
              const down = (full - y) / STOREY,
                v = frac(down);
              // the lowest band is thin: dark glass sets the canopy off as one slab
              if (v < (down < 3 ? 0.5 : 0.1)) {
                if (face === 2) set(at, d, 1, H.pale, 1, 0);
                else set(at, d, 0.62, H.slate, 1);
              } else
                pane(
                  at,
                  d,
                  Math.floor(a / CELL) + b * 31 + face,
                  Math.floor(down),
                  frac(a / CELL),
                  frac((v - 0.5) / 0.5),
                );
            }
          } else if (kind === CORE) {
            set(at, d, frac(y / 1.8) < 0.3 ? 0.22 : 0.04, H.slate, 1);
          } else if (kind === CANOPY) {
            if (face === 1) {
              // the glowing soffit, with its rows of linear lights
              const light = frac(x / 12) < 0.4 && frac(z / 6) < 0.35;
              set(at, d, (light ? 1 : 0.55) * lamp, H.amber, -1);
            } else {
              const edge = y1 - y < line || y - y0 < line || rim;
              set(at, d, 1, H.pale, edge ? -1 : 1, edge ? 1 : 0);
            }
          } else if (kind === LOBBY) {
            const mullion = frac(a / 3.2) < 0.2 || y > 9,
              // round lamps hanging behind the glass
              cell = Math.floor(a / 3.2),
              lx = (frac(a / 3.2) - 0.58) * 3.2,
              ly = y - 7 - 1.4 * (hash(cell, face) - 0.5),
              glow = lx * lx + ly * ly;
            if (mullion) set(at, d, 0, H.slate, 1, 0);
            else if (glow < 0.5) set(at, d, 1, H.pale, -1);
            else set(at, d, (0.35 + 0.05 * y) * lamp, H.amber, -1);
          } else {
            // the sign: a louvred slab, its name on the upper part
            if (face === 1 || roof || rim) set(at, d, 0.8, H.slate, -1);
            else if (y < 7 && j % SY === 1) set(at, d, 0.3, H.slate, -1);
            else set(at, d, 0, H.slate, 1, 0);
          }
        }
      }
    }

    // the lawns and the lobby's light on the paving, sparse, fading with distance
    for (
      let j = Math.max(0, Math.ceil(((oy + HORIZON * S) * SY) / 2));
      j < f.h;
      j++
    ) {
      const dy = (HORIZON - (((j + 0.5) * 2) / SY - oy) / S) / F,
        d = -ey / dy;
      if (!(d > 0) || d > 90) continue;
      for (let i = 0; i < f.w; i++) {
        const at = j * f.w + i;
        if (f.z[at]! < 1e8) continue;
        const side = (((i + 0.5) / SX - ox) / S - CX) / F,
          x = ex + (SIN + side * COS) * d,
          z = ez + (COS - side * SIN) * d,
          far =
            clamp(1.6 - d / 55) *
            (vw.rise ?? 1) *
            (n
              ? 1 - sm(0.52, 0.72, (j * 2) / SY / s.H)
              : sm(0.3, 0.55, (i + 0.5) / SX / s.W));
        if (far <= 0.05) continue;
        const lawn =
          (x > -5 && z < 0.11 * x - 12.2) || (x < -12 && z > -4 + 0.4 * x);
        if (lawn) {
          if (hash(Math.floor(x * 3), Math.floor(z * 3)) < 0.25)
            set(at, d, 0.42 * far, H.teal, -1, far);
        } else if (x > 4 && z > -14 && frac(z / 2) < 0.3)
          set(at, d, 0.5 * far * sm(-14, 12, z), H.amber, -1, far);
      }
    }

    /** Writes one row of letters, with bare cells around it, centred on a building point. */
    function write(text: string, x: number, y: number, z: number) {
      if (y + 1 > front) return;
      const [u, v] = project(x, y, z, ex, ey, ez),
        col = Math.round(ox + u * S - text.length / 2),
        row = Math.floor((oy + v * S) / 2);
      if (row < 0 || row >= f.rows) return;
      for (let c = -1; c <= text.length; c++)
        if (col + c >= 0 && col + c < f.cols)
          f.stamp[row * f.cols + col + c] = text.charCodeAt(c) || 32;
    }
    write("Institut Jules Bordet", 22, 11.3, -2);
    write("Jules", PX, 9.7, PZ - 0.4);
    write("Bordet", PX, 8.2, PZ - 0.4);
  };
  scene.calm = true;
  return scene;
}
