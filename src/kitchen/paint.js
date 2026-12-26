// 廚房的花紋，用算式畫。
// The kitchen's painters, as sums, like ../paint.js.
import { noise, fine, cell } from '../paint.js';

// 0 at a, 1 at b, smooth between; a may be the larger
const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const warm = (v, w) => [v * (1 + w), v, v * (1 - w)];

// Each painter returns [red, green, blue, height], 0 to 1, and repeats seamlessly.
function wood(u, v) {
  const t = v * 11 + 0.9 * Math.sin(Math.PI * 2 * (u + noise(u, v, 1, 4, 5))) * noise(u, v, 1, 3, 6) + 0.35 * fine(u, v, 3, 9, 8), saw = t - Math.floor(t), ring = saw * saw * step(1, 0.86, saw) * (0.4 + 0.6 * noise(u, v, 2, 7, 2));
  const streak = fine(u, v, 3, 64, 3), pore = step(0.78, 0.95, noise(u, v, 22, 256, 7)) * (0.3 + 0.5 * saw);
  return [...warm(0.93 - 0.26 * ring + 0.24 * (streak - 0.5) - 0.14 * pore + 0.12 * (noise(u, v, 1, 5, 11) - 0.5), 0.03 * ring), 0.8 - 0.3 * ring - 0.45 * pore];
}
function marble(u, v) {
  const a = u + 0.13 * (fine(u, v, 3, 3, 1) - 0.5), b = v + 0.13 * (fine(u, v, 3, 3, 9) - 0.5), line = (n, k, w) => Math.max(0, 1 - Math.abs(fine(a, b, n, n + 1, k) - 0.5) * w);
  const vein = line(2, 7, 26) ** 2 * 0.24 * noise(u, v, 5, 5, 3) + line(5, 12, 20) ** 2 * 0.1 * noise(u, v, 4, 4, 6);
  return [...warm(0.97 - vein - 0.07 * fine(u, v, 4, 4, 15), 0.012 - vein * 0.05), 1];
}
function floorTile(u, v) {
  const x = u * 4, y = v * 4, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, id = cell(i * 5 + j * 11 + 2), rough = fine(u, v, 22, 22, 3);
  const e = Math.min(a, 1 - a, b, 1 - b) + 0.012 * (noise(u, v, 40, 40, 5) - 0.5), on = step(0.014, 0.032, e), pit = step(0.74, 0.86, noise(u, v, 70, 70, 6)) * 0.5;
  const c = warm((0.8 + 0.2 * (id - 0.5) + 0.26 * (rough - 0.5) - 0.12 * pit) * (0.86 + 0.14 * step(0.02, 0.09, e)), 0.05 * (cell(i * 7 + j * 3 + 40) - 0.4));
  return [...c.map((q, k) => q * on + [0.5, 0.47, 0.43][k] * (1 - on) * (0.85 + 0.3 * rough)), on * (0.62 + 0.3 * step(0.02, 0.12, e) + 0.12 * (rough - 0.5) - 0.2 * pit)];
}
function wallTile(u, v) {                                   // hand-made and glazed, no two quite level
  const y = v * 8, j = Math.floor(y), x = u * 4 + (j % 2) * 0.5, i = Math.floor(x) % 4, a = x - Math.floor(x), b = y - j, k = i * 13 + j * 29;
  const e = Math.min(Math.min(a, 1 - a) * 2, b, 1 - b) + 0.03 * (noise(u, v, 30, 30, 4) - 0.5), on = step(0.035, 0.09, e), tone = 0.9 + 0.12 * (cell(k + 9) - 0.5) + 0.06 * (fine(u, v, 9, 9, 2) - 0.5);
  return [...warm(tone * on + 0.74 * (1 - on), 0.015 + 0.03 * (cell(k + 77) - 0.5)), on * (0.55 + 0.25 * step(0.05, 0.2, e) + 0.22 * (cell(k + 200) - 0.5) * (a - 0.5) + 0.16 * (cell(k + 300) - 0.5) * (b - 0.5) + 0.08 * noise(u, v, 11, 11, 8))];
}
function cloth(u, v) {                                      // over one thread, under the next
  const x = u * 24, y = v * 24, i = Math.floor(x), j = Math.floor(y), a = Math.sin((x - i) * Math.PI), b = Math.sin((y - j) * Math.PI), over = (i + j) % 2, h = over ? a * (0.45 + 0.55 * b) : b * (0.45 + 0.55 * a);
  return [...warm(0.66 + 0.32 * h + 0.1 * (cell(over ? i * 3 + 7 : j * 5 + 90) - 0.5), 0), h];
}
const PAINT = { 'k-wood': wood, 'k-marble': marble, 'k-floor': floorTile, 'k-glaze': wallTile, 'k-cloth': cloth };
export function fill(name, w, h) {
  const d = new Uint8Array(w * h * 4), paint = PAINT[name];
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++) for (const c of paint((x + 0.5) / w, (y + 0.5) / h)) d[i++] = 255 * Math.min(1, Math.max(0, c));
  return d;
}
