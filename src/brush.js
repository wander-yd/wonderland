// 油畫筆觸：把木紋、石紋、布紋用一筆一筆的顏料再畫一次。
// Paints a texture of paint.js once more with a brush. Each stroke has one colour, taken from under its middle, so small detail
// becomes a dab of paint, as in a painted film. The fourth channel is how high the paint lies; the light catches on it (painted.js).
// Sums only, like paint.js, so that a worker can do it.
import { PAINT, cell, noise } from './paint.js';

// 可以改：每種材質的筆觸：[一筆多長, 多寬（米）, 吃掉多少原來的細節 0 到 1, 每一筆的顏色差多少, 筆的方向多亂（0 是順著木紋）]。
const BRUSH = {
  plaster: [0.6, 0.2, 0.9, 0.035, 1.4], siding: [0.6, 0.09, 0.5, 0.05, 0], timber: [0.7, 0.07, 0.85, 0.07, 0], oak: [0.7, 0.07, 0.85, 0.06, 0], floor: [0.7, 0.08, 0.55, 0.06, 0], ceiling: [0.7, 0.08, 0.55, 0.05, 0],
  stone: [0.2, 0.09, 0.45, 0.07, 1.2], tile: [0.2, 0.08, 0.5, 0.05, 1], wool: [0.16, 0.05, 0.9, 0.05, 1.2], linen: [0.16, 0.05, 0.9, 0.05, 1.2], felt: [0.16, 0.05, 0.8, 0.06, 1], velvet: [0.24, 0.09, 0.9, 0.08, 1.3], leather: [0.24, 0.09, 0.9, 0.08, 1.3],
  leaf: [0.06, 0.03, 0.8, 0.1, 1.2], rug: [0.02, 0.009, 0.5, 0.07, 0.5], persian: [0.02, 0.009, 0.5, 0.07, 0.5],
};
export const hasBrush = name => name in BRUSH;

// Patterns get quieter under the brush: carpets fade a little, everything else comes closer to one tone.
const CARPET = [0.42, 0.29, 0.25], quiet = (c, name) => name === 'rug' || name === 'persian' ? c.map((v, i) => v * 0.82 + CARPET[i] * 0.18) : c.map(v => 0.8 + (v - 0.8) * (name === 'stone' ? 0.95 : 0.6));
const once = v => ((v % 1) + 1) % 1, wrap = (i, n) => ((i % n) + n) % n, clamp = v => Math.min(1, Math.max(0, v));

// The painter: gives red, green, blue and the height of the paint at one point of the repeat.
export function brushed(name) {
  const [size, f] = PAINT[name], [long, wide, own, uneven, turn] = BRUSH[name], under = (u, v) => { const c = f(u, v); return quiet(typeof c === 'number' ? [c, c, c] : c, name); };
  const L = long / size, W = wide / size, reach = turn ? Math.ceil(L / W * 0.75) : 1;
  // Two layers, wide strokes first: [how many along, how many across, how big].
  const layers = [[Math.max(2, Math.round(1.25 / L)), Math.max(3, Math.round(1.25 / W)), 1.3], [Math.max(2, Math.round(1 / L)), Math.max(3, Math.round(0.8 / W)), 0.9]];
  return (u, v) => {
    let best = -1, atU = u, atV = v, id = 0, h = 0.5;
    layers.forEach(([n, m, k], q) => {
      const i0 = Math.floor(u * n), j0 = Math.floor(v * m);
      for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - reach; j <= j0 + reach; j++) {
        const s = wrap(i, n) * 157 + wrap(j, m) * 311 + q * 1777, top = q + cell(s + 333); if (top < best) continue;
        const a = (cell(s + 2503) - 0.5) * (turn ? 2 * turn : 0.1), cu = (i + cell(s)) / n, cv = (j + cell(s + 1201)) / m, x = u - cu, y = v - cv, c = Math.cos(a), t = Math.sin(a);
        const along = (x * c + y * t) / (L * 0.72 * k), across = (y * c - x * t) / (W * 0.62 * k); if (Math.abs(across) > 1.05 || Math.abs(along) > 1.2) continue;
        // The hairs of the brush leave ragged ends.
        const hair = cell(s * 7 + Math.floor((across + 1.2) * 9)); if (Math.abs(along) > 0.8 + 0.35 * hair - 0.25 * across * across || Math.abs(across) > 0.9 + 0.1 * noise(u, v, 61, 61, 3)) continue;
        best = top; atU = cu; atV = cv; id = s; h = 0.28 + 0.44 * hair + 0.24 * (1 - Math.abs(across)) - 0.1 * along;
      }
    });
    const a = under(u, v), b = best < 0 ? a : under(once(atU), once(atV)), light = 1 + (cell(id * 3 + 91) - 0.5) * uneven * 2 + (h - 0.5) * uneven * 0.9, warm = (cell(id * 5 + 17) - 0.5) * uneven * 0.8;
    return [...[0, 1, 2].map(i => clamp((a[i] * (1 - own) + b[i] * own) * light * (1 + warm * (1 - i)))), clamp(h)];
  };
}
// All points of one picture, as bytes.
export function fill(name, w, h) {
  const f = brushed(name), d = new Uint8Array(w * h * 4);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++) for (const c of f((x + 0.5) / w, 1 - (y + 0.5) / h)) d[i++] = c * 255;
  return d;
}
