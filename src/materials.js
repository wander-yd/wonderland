// Every texture is painted here when the page opens, so there are no image files.
// Each one repeats seamlessly; SIZE says how many metres one repeat covers.
import * as THREE from 'three';

let seed = 5;
const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const N = 256, noiseGrid = Float32Array.from({ length: 4096 }, rnd);
// Repeating noise from 0 to 1. a and b say how many cells fit in one repeat.
export function noise(u, v, a, b, k = 0) {
  const x = u * a, y = v * b, i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, s = f * f * (3 - 2 * f), t = g * g * (3 - 2 * g);
  const at = (m, n) => noiseGrid[(((m % a + a) % a) * 57 + ((n % b + b) % b) * 131 + k * 709) & 4095];
  return (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t;
}
export const fine = (u, v, a, b, k) => noise(u, v, a, b, k) * 0.55 + noise(u, v, a * 2, b * 2, k + 1) * 0.3 + noise(u, v, a * 4, b * 4, k + 2) * 0.15;

export const cell = i => noiseGrid[i & 4095];

function pixels(w, h, f) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'), d = g.createImageData(w, h);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
    const v = f((x + 0.5) / w, 1 - (y + 0.5) / h), p = typeof v === 'number' ? [v, v, v] : v;
    d.data[i] = p[0] * 255; d.data[i + 1] = p[1] * 255; d.data[i + 2] = p[2] * 255; d.data[i + 3] = 255;
  }
  g.putImageData(d, 0, 0); return c;
}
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
function books() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#1c130d'; g.fillRect(0, 0, 1024, 256);
  const pal = ['#7a2e22', '#2e4637', '#2b3c55', '#8a6a34', '#5a3a28', '#c8b48c', '#6e2f3c', '#3c3a36', '#a4622f'];
  for (let x = 0; x < 1018;) {
    if (rnd() < 0.05) { x += 20 + rnd() * 30; continue; }
    const w = Math.min(1024 - x, 12 + rnd() * 20), h = 165 + rnd() * 80; g.fillStyle = pal[rnd() * pal.length | 0]; g.fillRect(x, 256 - h, w - 1, h);
    g.fillStyle = 'rgba(255,255,255,.13)'; g.fillRect(x + 1, 256 - h, 2, h); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x + w - 4, 256 - h, 3, h);
    g.fillStyle = 'rgba(226,190,110,.75)'; const y = 256 - h + 18 + rnd() * 20; g.fillRect(x + 3, y, w - 8, 3); g.fillRect(x + 3, y + 26, w - 8, 3); if (rnd() < 0.5) g.fillRect(x + 3, 232, w - 8, 3);
    x += w;
  }
  return c;
}
function picture() {                                  // hills, pines and a lake
  const c = document.createElement('canvas'); c.width = 512; c.height = 360; const g = c.getContext('2d'), s = g.createLinearGradient(0, 0, 0, 220);
  s.addColorStop(0, '#8d9aa0'); s.addColorStop(1, '#e8cfa4'); g.fillStyle = s; g.fillRect(0, 0, 512, 360);
  [['#8b8f8e', 130, 60], ['#66706c', 165, 40], ['#46554c', 195, 26]].forEach(([k, y, a], i) => { g.fillStyle = k; g.beginPath(); g.moveTo(0, 360); for (let x = 0; x <= 512; x += 4) g.lineTo(x, y - a * Math.abs(Math.sin(x * 0.008 * (i + 1) + i * 2)) - noise(x / 512, 0.3, 24, 4, i) * 14); g.lineTo(512, 360); g.fill(); });
  g.fillStyle = '#a9b3ad'; g.beginPath(); g.ellipse(290, 290, 210, 46, 0, 0, 7); g.fill(); g.fillStyle = '#d9c7a0'; g.fillRect(200, 280, 170, 5); g.fillStyle = '#2f3f35';
  for (let i = 0; i < 26; i++) { const x = i < 15 ? rnd() * 170 : 380 + rnd() * 130, y = 265 + rnd() * 80, h = 60 + rnd() * 70; for (let j = 0; j < 4; j++) { g.beginPath(); g.moveTo(x, y - h + j * h * 0.18); g.lineTo(x - h * (0.09 + j * 0.05), y - h + (j + 1.6) * h * 0.22); g.lineTo(x + h * (0.09 + j * 0.05), y - h + (j + 1.6) * h * 0.22); g.fill(); } }
  return c;
}
function rug() {
  return pixels(512, 512, (u, v) => {
    const e = Math.min(u, 1 - u, v, 1 - v), k = 0.88 + 0.12 * Math.sin(v * 512 * 1.6) * Math.sin(u * 512 * 0.8), a = [0.82, 0.74, 0.6], b = [0.5, 0.25, 0.19], d = [0.33, 0.3, 0.28];
    const m = Math.abs((u * 9) % 1 - 0.5) + Math.abs((v * 9) % 1 - 0.5), z = Math.abs((u * 24) % 1 - 0.5) + Math.abs((v * 24) % 1 - 0.5);
    const c = e < 0.015 ? d : e < 0.075 ? (z < 0.34 ? a : b) : e < 0.09 ? d : m < 0.16 ? b : m < 0.24 ? d : m > 0.78 ? [0.7, 0.52, 0.36] : a, w = k * (0.8 + 0.3 * fine(u, v, 40, 40, 2)); return c.map(q => Math.min(1, q * w));
  });
}
const PAINT = {                                       // [metres per repeat, painter, width, height]
  plaster: [1.6, (u, v) => 0.93 + 0.07 * fine(u, v, 12, 12, 1)], siding: [1.6, boards(8, 9, 0.16), 512, 512], timber: [1.6, (u, v) => grain(u, v, 2) * (0.88 + 0.12 * noise(u, v, 3, 5, 8)), 256, 512],
  oak: [1.6, (u, v) => grain(u, v, 6), 256, 512], floor: [2, boards(12, 14, 0.24), 512, 512], ceiling: [2, boards(12, 10, 0.14), 512, 512], stone: [1.9, stones, 512, 512],
  tile: [1.2, (u, v) => { const a = (u * 4) % 1, b = (v * 4) % 1, e = Math.min(a, 1 - a, b, 1 - b); return (e < 0.018 ? 0.55 : 0.84) + 0.16 * (fine(u, v, 10, 10, 3) - 0.3) + (noiseGrid[(Math.floor(u * 4) * 5 + Math.floor(v * 4) * 11) & 4095] - 0.5) * 0.08; }],
  wool: [0.4, (u, v) => 0.78 + 0.16 * fine(u, v, 30, 30, 1) + 0.06 * Math.sin(u * 201) * Math.sin(v * 201)], linen: [0.4, (u, v) => 0.84 + 0.16 * noise(u, v, 64, 64, 3)],
  plaid: [0.42, plaid], felt: [0.5, (u, v) => 0.86 + 0.14 * fine(u, v, 40, 40, 5)], marble: [1.4, (u, v) => 0.95 - 0.16 * Math.max(0, 1 - 14 * Math.abs(fine(u, v, 4, 4, 7) - 0.5))],
  leaf: [0.3, (u, v) => 0.55 + 0.45 * noise(u, v, 24, 24, 2)], tatami: [0.5, (u, v) => 0.86 + 0.1 * Math.sin(v * 402) + 0.04 * noise(u, v, 9, 60, 1)], snow: [3, (u, v) => 0.93 + 0.07 * fine(u, v, 20, 20, 4)],
  books: [1, books], picture: [1, picture], rug: [1, rug],
};
const OWN = new Set(['books', 'picture', 'rug']);

// The page opens with rough textures and paints the fine ones one per frame.
const waiting = [];
export const later = paint => waiting.push(paint);
export const paintNext = () => { waiting.shift()?.(); return waiting.length; };
export const clock = { flicker: { value: 1 }, dots: { value: 1 } };     // dots: how large soft points are drawn, for a picture of another size than the screen
// Reads the baked light: three parts lamp and sky colour, one part fire.
export function lit(material, range) {
  material.onBeforeCompile = s => {
    s.uniforms.flicker = clock.flicker;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 light; varying vec4 vLight;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLight = light;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vLight; uniform float flicker;')
      .replace('#include <color_fragment>', `#include <color_fragment>\nvec4 e = vLight * vLight * ${range.toFixed(1)};\ndiffuseColor.rgb *= e.rgb + e.a * flicker * vec3(1.0, 0.45, 0.17);`);
  };
  return material;
}
export function createMaterial(name, range, sharp) {
  if (name === 'glass') return new THREE.MeshBasicMaterial({ color: 0x9fc3e6, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide });
  if (name === 'contact') {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (const [at, a] of [[0, 0.62], [0.5, 0.5], [0.72, 0.22], [1, 0]]) r.addColorStop(at, `rgba(30,16,8,${a})`); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  }
  if (name === 'glow') return new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(4, 3.4, 2.6) });
  const m = new THREE.MeshBasicMaterial({ vertexColors: true });
  if (name === 'shade') { m.color.setRGB(2.1, 1.6, 1.1); m.side = THREE.DoubleSide; return m; }
  if (name === 'metal') m.side = THREE.DoubleSide;
  const p = PAINT[name];
  if (p) {
    const own = OWN.has(name), t = new THREE.CanvasTexture(own ? p[1]() : pixels(16, 16, p[1]));
    if (!own) waiting.push(() => { t.dispose(); t.image = pixels(p[2] ?? N, p[3] ?? N, p[1]); t.needsUpdate = true; });
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.setScalar(1 / p[0]); t.anisotropy = sharp; m.map = t;
  }
  return lit(m, range);
}
