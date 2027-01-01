/**
 * Glyph choice by shape. SHAPES holds, for each character of CHARS, the share of
 * ink in its 2x3 blocks (two digits each), measured once from JetBrains Mono 700.
 */
export const CHARS =
  " .'`,-_:;~^\"=+*/\\()<>ivxcosenazTLJYVuXCOUqpdbPgmwQ#%&8@M$";
const SHAPES =
  "000000000000000004040707131203030000100700000000000003032405000016160000000000002323040410100707" +
  "040410112306000030300000191916160000242406060000030340400000040439390000050543430000003628162300" +
  "360016280023172241020622221702412206000937320002090032380200141422311821050542410808060640411212" +
  "060647291314060646461313060639421515060651411314070747451010060642521616090934331818323221210505" +
  "240043041620093314431711252530300505252440390808050542421313262638381112282643121314282843431313" +
  "252543431313070747491535070749473515072647491516260749471615343051291000070749522135100755551313" +
  "060655541212282843431434242549470808371837470817261952391816282846461514262755593016343450501010" +
  "353141471818";

// each block is stretched by its own darkest glyph, partly by the darkest of all
const raw = Array.from(CHARS, (_, g) =>
  Array.from({ length: 6 }, (_, i) =>
    Number(SHAPES.slice(g * 12 + i * 2, g * 12 + i * 2 + 2)),
  ),
);
const most = [0, 1, 2, 3, 4, 5].map((i) => Math.max(...raw.map((v) => v[i]!)));
const top = Math.max(...most);
const V = Float32Array.from(
  raw.flatMap((v) => v.map((x, i) => x / (most[i]! * 0.6 + top * 0.4))),
);

const Q = 9;
/** The character code for each quantised shape already looked up. */
const seen = new Uint8Array(Q ** 6);

/** The character code whose ink best matches six values in 0..1. */
export function match(s: ArrayLike<number>): number {
  let key = 0;
  for (let i = 0; i < 6; i++) {
    const q = (s[i]! * (Q - 1) + 0.5) | 0;
    key = key * Q + (q > Q - 1 ? Q - 1 : q);
  }
  let code = seen[key]!;
  if (code) return code;
  let best = Infinity;
  for (let g = 0; g < CHARS.length; g++) {
    let d = 0;
    for (let i = 0, k = key; i < 6; i++, k = (k / Q) | 0) {
      const e = V[g * 6 + 5 - i]! - (k % Q) / (Q - 1);
      d += e * e;
    }
    if (d < best) {
      best = d;
      code = CHARS.charCodeAt(g);
    }
  }
  seen[key] = code;
  return code;
}
