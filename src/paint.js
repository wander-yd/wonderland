// 木紋、石紋、布紋，全部用算式畫，沒有圖檔。
// What the house is made of, as sums: every painter gives the colour at one point, from 0 to 1. No canvas and no three.js here,
// so that a worker (painter.js) can paint while the page goes on.
let seed = 5;
export const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const noiseGrid = Float32Array.from({ length: 4096 }, rnd);
// Repeating noise from 0 to 1. a and b say how many cells fit in one repeat.
export function noise(u, v, a, b, k = 0) {
  const x = u * a, y = v * b, i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, s = f * f * (3 - 2 * f), t = g * g * (3 - 2 * g);
  const at = (m, n) => noiseGrid[(((m % a + a) % a) * 57 + ((n % b + b) % b) * 131 + k * 709) & 4095];
  return (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t;
}
export const fine = (u, v, a, b, k) => noise(u, v, a, b, k) * 0.55 + noise(u, v, a * 2, b * 2, k + 1) * 0.3 + noise(u, v, a * 4, b * 4, k + 2) * 0.15;

export const cell = i => noiseGrid[i & 4095];

const grain = (u, v, k) => { const w = fine(u, v, 3, 24, k), r = noise(u, v, 4, 96, k + 9); return 0.74 + 0.2 * w + 0.1 * r - (noise(u, v, 2, 60, k + 4) > 0.86 ? 0.12 : 0); };
function boards(rows, joint, tone) {
  return (u, v) => {
    const r = Math.floor(v * rows), f = v * rows - r, off = noiseGrid[r * 7 + 3], b = Math.floor((u + off) * 2), e = ((u + off) * 2) % 1;
    const id = noiseGrid[(r * 31 + (b % 2) * 17 + 5) & 4095], gap = Math.min(f, 1 - f) * joint, end = Math.min(e, 1 - e) * 90;
    return grain((u + id) % 1, v, r % 5) * (1 - tone + tone * 2 * id) * (0.42 + 0.58 * Math.min(1, gap)) * (0.6 + 0.4 * Math.min(1, end));
  };
}
function stones(u, v) {
  const n = 9; let a = 9, b = 9, id = 0, dx = 0, dy = 0;
  const wu = u + 0.05 * (noise(u, v, 13, 13, 3) - 0.5), wv = v + 0.05 * (noise(u, v, 13, 13, 6) - 0.5), i = Math.floor(wu * n), j = Math.floor(wv * n);
  for (let p = -1; p <= 1; p++) for (let q = -1; q <= 1; q++) {
    const h = ((i + p + n) % n) * 13 + ((j + q + n) % n) * 97, x = i + p + 0.15 + 0.7 * noiseGrid[h] - wu * n, y = (j + q + 0.15 + 0.7 * noiseGrid[h + 500] - wv * n) * 1.35, d = Math.hypot(x, y);
    if (d < a) { b = a; a = d; id = h; dx = x; dy = y; } else if (d < b) b = d;
  }
  const edge = Math.min(1, (b - a) * 8), t = 0.55 + 0.4 * noiseGrid[id + 1000], warm = noiseGrid[id + 1500] * 0.12, s = (0.86 + 0.28 * (fine(u, v, 16, 16, 2) - 0.5) - dy * 0.22 + dx * 0.05) * t * (0.5 + 0.5 * edge);
  return [s * (1 + warm), s, s * (1 - warm)].map(c => Math.min(1, Math.max(0, c)));
}
const plaid = (u, v) => {
  const band = t => { const k = t % 1; return k < 0.36 ? 0 : k < 0.42 ? 2 : k < 0.62 ? 1 : k < 0.66 ? 3 : k < 0.86 ? 1 : k < 0.92 ? 2 : 0; }, pal = [[0.55, 0.2, 0.15], [0.86, 0.78, 0.64], [0.23, 0.2, 0.17], [0.85, 0.62, 0.3]];
  const a = pal[band(u * 2)], b = pal[band(v * 2)], w = 0.9 + 0.1 * Math.sin((u + v) * 402); return a.map((c, i) => (c + b[i]) / 2 * w);
};
function rug(u, v) {
  const e = Math.min(u, 1 - u, v, 1 - v), k = 0.88 + 0.12 * Math.sin(v * 512 * 1.6) * Math.sin(u * 512 * 0.8), a = [0.82, 0.74, 0.6], b = [0.5, 0.25, 0.19], d = [0.33, 0.3, 0.28];
  const m = Math.abs((u * 9) % 1 - 0.5) + Math.abs((v * 9) % 1 - 0.5), z = Math.abs((u * 24) % 1 - 0.5) + Math.abs((v * 24) % 1 - 0.5);
  const c = e < 0.015 ? d : e < 0.075 ? (z < 0.34 ? a : b) : e < 0.09 ? d : m < 0.16 ? b : m < 0.24 ? d : m > 0.78 ? [0.7, 0.52, 0.36] : a, w = k * (0.8 + 0.3 * fine(u, v, 40, 40, 2)); return c.map(q => Math.min(1, q * w));
}
// A wine red rug from Persia: a border of flowers, a medallion in the middle and vines between. One repeat is the whole rug.
const persian = (u, v) => {
  const wine = [0.40, 0.20, 0.19], ink = [0.29, 0.26, 0.28], sand = [0.64, 0.56, 0.46], rust = [0.50, 0.35, 0.27], sage = [0.42, 0.43, 0.40];
  const e = Math.min(u, 1 - u, v, 1 - v), w = (0.86 + 0.14 * Math.sin(v * 820) * Math.sin(u * 410)) * (0.78 + 0.34 * fine(u, v, 30, 30, 2)), out = c => c.map(q => Math.min(1, q * w));
  const flower = (a, b, n) => { const x = ((a * n) % 1 + 1) % 1 - 0.5, y = ((b * n) % 1 + 1) % 1 - 0.5, r = Math.hypot(x, y), t = Math.atan2(y, x); return r < 0.09 ? 2 : r < 0.19 + 0.08 * Math.cos(t * 6) ? 1 : 0; };
  if (e < 0.012) return out(ink); if (e < 0.022) return out(sand); if (e < 0.032) return out(ink);
  if (e < 0.105) { const along = e === u || e === 1 - u ? v : u, across = (e - 0.032) / 0.073, k = flower(along, across / 13.7, 13.7); return out(k === 2 ? rust : k ? sand : ink); }
  if (e < 0.116) return out(sand); if (e < 0.126) return out(rust); if (e < 0.134) return out(sand);
  const x = Math.abs(u - 0.5), y = Math.abs(v - 0.5), t = Math.atan2(y, x), r = Math.hypot(x, y), m = r / (1 + 0.09 * Math.cos(t * 16));
  if (m < 0.05) return out(sand); if (m < 0.09) return out(rust); if (m < 0.10) return out(sand);
  if (m < 0.165) { const k = Math.cos(t * 16) * 0.5 + 0.5; return out(k > 0.62 && m > 0.115 && m < 0.15 ? sand : ink); } if (m < 0.176) return out(sand);
  const c = Math.hypot(0.366 - x, 0.366 - y) / (1 + 0.08 * Math.cos(Math.atan2(0.366 - y, 0.366 - x) * 16)); if (c < 0.15) return out(c > 0.14 ? sand : flower(x, y, 15) ? sage : ink);
  const vine = Math.abs(Math.sin(x * 38 + 1.2 * Math.sin(y * 38)) - Math.sin(y * 38)) < 0.13, k = flower(x + 0.013, y + 0.013, 12.1); return out(k === 2 ? rust : k ? sand : vine ? rust : wine);
};
// A meadow in early autumn: short grass laid down in soft strokes, hardly lighter or darker than each other, so that the eye can rest on it; here and there one yellow leaf.
const meadow = (u, v) => {
  let c = 0.80 + 0.10 * fine(u, v, 7, 7, 5) + 0.05 * fine(u, v, 30, 30, 8), warm = 0; const n = 26;
  for (let k = 0; k < 2; k++) {
    const x = u * n + k * 0.37, y = v * n + k * 0.71, i = Math.floor(x), j = Math.floor(y);
    for (let p = -1; p <= 1; p++) for (let q = -1; q <= 1; q++) {
      const h = ((i + p + n) % n) * 41 + ((j + q + n) % n) * 223 + k * 991, t = 1.2 + 0.9 * (cell(h) - 0.5), dx = x - i - p - cell(h + 100), dy = y - j - q - cell(h + 200), a = dx * Math.cos(t) + dy * Math.sin(t), b = dy * Math.cos(t) - dx * Math.sin(t);
      if (Math.abs(a) < 0.8 && Math.abs(b) < 0.09 * (1 - (a / 0.8) ** 2)) c = 0.80 + 0.16 * cell(h + 500);
      if (cell(h + 700) < 0.022) { const l = dx * Math.cos(h) + dy * Math.sin(h), m = dy * Math.cos(h) - dx * Math.sin(h); if (Math.abs(l) < 0.62 && Math.abs(m) < 0.27 * (1 - (l / 0.62) ** 2)) { c = 0.98; warm = 0.5 + 0.5 * cell(h + 800); } }
    }
  }
  return warm ? [1, 0.80 - 0.1 * warm, 0.45] : [c, c, c * 0.98];
};
const nap = (u, v) => { const n = fine(u, v, 5, 5, 3); return 0.74 + 0.3 * n * n + 0.06 * noise(u, v, 90, 90, 4); }, hide = (u, v) => 0.74 + 0.26 * fine(u, v, 6, 6, 8) - (Math.abs(noise(u, v, 34, 34, 2) - 0.5) < 0.05 ? 0.07 : 0);
export const PAINT = {                                       // [metres per repeat, painter, width, height]
  plaster: [1.6, (u, v) => 0.93 + 0.07 * fine(u, v, 12, 12, 1)], siding: [1.6, boards(8, 9, 0.16), 512, 512], timber: [1.6, (u, v) => grain(u, v, 2) * (0.88 + 0.12 * noise(u, v, 3, 5, 8)), 256, 512],
  oak: [1.6, (u, v) => grain(u, v, 6), 256, 512], floor: [2, boards(12, 14, 0.24), 512, 512], ceiling: [2, boards(12, 10, 0.14), 512, 512], stone: [1.9, stones, 512, 512],
  tile: [1.2, (u, v) => { const a = (u * 4) % 1, b = (v * 4) % 1, e = Math.min(a, 1 - a, b, 1 - b); return (e < 0.018 ? 0.55 : 0.84) + 0.16 * (fine(u, v, 10, 10, 3) - 0.3) + (noiseGrid[(Math.floor(u * 4) * 5 + Math.floor(v * 4) * 11) & 4095] - 0.5) * 0.08; }],
  wool: [0.4, (u, v) => 0.78 + 0.16 * fine(u, v, 30, 30, 1) + 0.06 * Math.sin(u * 201) * Math.sin(v * 201)], linen: [0.4, (u, v) => 0.84 + 0.16 * noise(u, v, 64, 64, 3)],
  plaid: [0.42, plaid], felt: [0.5, (u, v) => 0.86 + 0.14 * fine(u, v, 40, 40, 5)], marble: [1.4, (u, v) => 0.95 - 0.16 * Math.max(0, 1 - 14 * Math.abs(fine(u, v, 4, 4, 7) - 0.5))],
  leaf: [0.3, (u, v) => 0.55 + 0.45 * noise(u, v, 24, 24, 2)], tatami: [0.5, (u, v) => 0.86 + 0.1 * Math.sin(v * 402) + 0.04 * noise(u, v, 9, 60, 1)], snow: [3, (u, v) => 0.93 + 0.07 * fine(u, v, 20, 20, 4)],
  meadow: [2.6, meadow, 512, 512], rug: [1, rug, 512, 512], persian: [1, persian, 1024, 1024], velvet: [0.7, nap], leather: [0.6, hide],
};
// All points of one picture, as bytes.
export function fill(name, w, h) {
  const f = PAINT[name][1], d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
    const v = f((x + 0.5) / w, 1 - (y + 0.5) / h), p = typeof v === 'number' ? [v, v, v] : v;
    d[i] = p[0] * 255; d[i + 1] = p[1] * 255; d[i + 2] = p[2] * 255; d[i + 3] = 255;
  }
  return d;
}
