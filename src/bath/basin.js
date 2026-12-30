// 洗手盆的形狀：木櫃、石檯面、挖空的瓷盆和銅水龍頭。
// The washbasins as shapes: a cabinet with a stone top, a porcelain bowl that is hollow, and a brass tap. No three.js here, so the bake can light it.
// A basin is a line in `furniture` (k: 'basin', with an id) in src/layout.js. back: the wall it stands at, n or w.
import { egg, loft } from './loft.js';

const TOP = 0.1;                                                     // how far the stone is below the height in layout.js, which is that of the rim
const MOUTH = 0.165;
// Where the water runs: the mouth of the tap, the bottom of the bowl, and the handle for warm water, y from the floor it stands on.
export function tapOf({ r: [x, z, w, d], h, back }) {
  const west = back === 'w', deep = west ? w : d, m = west ? z + d / 2 : x + w / 2, at = (along, out, y) => west ? [x + out, y, m + along] : [m + along, y, z + out], top = h - TOP;
  return { at, deep, top, mouth: at(0, 0.05 + MOUTH, top + 0.2), drain: at(0, deep / 2 + 0.035, top + 0.03), hand: at(0.09, 0.05, top + 0.085) };
}
export function basinShapes(s, f, y, { white, brass, wood, dark, stone }) {
  const { r: [x, z, w, d], id, back } = f, { at, deep, top } = tapOf(f), X = x + w, Z = z + d, west = back === 'w', no = { shade: false }, wide = west ? d : w;
  // a box, along the wall from a to b and out from it from p to q
  const box = (a, b, p, q, y0, y1, mat, col, o = no) => { const u = at(a, p, 0), v = at(b, q, 0); s.box(Math.min(u[0], v[0]), y + y0, Math.min(u[2], v[2]), Math.max(u[0], v[0]), y + y1, Math.max(u[2], v[2]), mat, col, o); };
  s.box(x + 0.012, y + 0.07, z + 0.012, X - 0.012, y + top - 0.035, Z - 0.012, 'timber', wood); box(-wide / 2 + 0.03, wide / 2 - 0.03, 0.02, deep - 0.05, 0, 0.072, 'timber', dark);
  // doors with a frame each, and round knobs
  const n = Math.max(1, Math.round(wide / 0.45)), step = (wide - 0.05) / n;
  for (let i = 0; i < n; i++) {
    const a = -wide / 2 + 0.025 + step * i + 0.006, b = a + step - 0.012, lo = 0.1, hi = top - 0.06, bar = 0.045; box(a, b, deep - 0.014, deep - 0.004, lo, hi, 'timber', wood);
    for (const [p, q, u, v] of [[a, b, lo, lo + bar], [a, b, hi - bar, hi], [a, a + bar, lo + bar, hi - bar], [b - bar, b, lo + bar, hi - bar]]) box(p, q, deep - 0.005, deep + 0.004, u, v, 'timber', wood);
    const k = i % 2 ? a + 0.022 : b - 0.022, c = at(k, deep + 0.012, 0); s.puff(c[0] - 0.011, y + 0.46, c[2] - 0.011, c[0] + 0.011, y + 0.482, c[2] + 0.011, 'plain', brass, 2, 6);
  }
  box(-wide / 2 - 0.006, wide / 2 + 0.006, 0, deep + 0.012, top - 0.035, top, 'plain', stone); box(-wide / 2 - 0.006, wide / 2 + 0.006, 0, 0.014, top, top + 0.07, 'plain', stone);
  // The bowl: up on the outside, over a thin rim, down to the drain. In a narrow one the bowl is narrower too.
  const c = at(0, deep / 2 + 0.035, 0), A = Math.min(0.2, wide / 2 - 0.05), B = deep / 2 - 0.06, ring = (up, k, q = 2.4) => ({ y: y + top + up, ring: egg(c[0], c[2], (west ? B : A) * k, (west ? A : B) * k, undefined, q) });
  { const [p, q] = west ? [B, A] : [A, B], v = y + top + 0.0015, e = 0.95; s.face([c[0] - p * e, v, c[2] + q * e], [c[0] + p * e, v, c[2] + q * e], [c[0] + p * e, v, c[2] - q * e], [c[0] - p * e, v, c[2] - q * e], 'contact', 0xffffff, { uv: [[0, 0], [1, 0], [1, 1], [0, 1]], cell: 9 }); }      // the soft shadow under it
  loft(s, [ring(0, 0.62), ring(0.01, 0.68), ring(0.028, 0.79), ring(0.055, 0.895), ring(0.085, 0.97), ring(TOP - 0.004, 1), ring(TOP, 0.985), ring(TOP - 0.003, 0.955), ring(0.08, 0.92), ring(0.05, 0.8), ring(0.032, 0.6, 2.1), ring(0.026, 0.2, 2)], 'plain', white, { shut: true });
  s.lathe(c[0], c[2], [[0.021, y + top + 0.0265], [0.02, y + top + 0.03], [0.012, y + top + 0.031], [0, y + top + 0.028]], 'plain', brass, 14);
  // The tap: a pillar, a spout with a lip, and two handles that turn.
  const lathe = (a, prof) => { const p = at(a, 0.05, 0); s.lathe(p[0], p[2], prof.map(([r, u]) => [r, y + top + u]), 'plain', brass, 12); };
  lathe(0, [[0.026, 0], [0.026, 0.01], [0.014, 0.018], [0.013, 0.215], [0.016, 0.222], [0.01, 0.236], [0, 0.238]]); box(-0.0095, 0.0095, 0.05, 0.05 + MOUTH + 0.01, top + 0.196, top + 0.214, 'plain', brass); const lip = at(0, 0.05 + MOUTH, 0); s.lathe(lip[0], lip[2], [[0.011, y + top + 0.186], [0.011, y + top + 0.2]], 'plain', brass, 10);
  for (const e of [-0.09, 0.09]) {
    lathe(e, [[0.021, 0], [0.021, 0.008], [0.01, 0.014], [0.009, 0.06]]); const p = at(e, 0.05, 0);
    s.moving(`${e < 0 ? 'cold' : 'warm'}:${id}`, [p[0], y + top, p[2]], () => { lathe(e, [[0.013, 0.058], [0.015, 0.07], [0.012, 0.079], [0, 0.081]]); box(e - 0.03, e + 0.03, 0.045, 0.055, top + 0.064, top + 0.073, 'plain', brass); box(e - 0.005, e + 0.005, 0.02, 0.08, top + 0.064, top + 0.073, 'plain', brass); });
  }
}
