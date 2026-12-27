// 衣服的花紋：每款一小塊可以一直重複的圖。
// The patterns: one small tile each, drawn when first worn. Only how strongly the ink covers the cloth is drawn, so any two colours can be chosen. S is the side of a tile.
import * as THREE from 'three';
const S = 256, TAU = Math.PI * 2;
// Draws something also over the edges, so that the tile repeats without a seam.
const round = (g, x, y, f, turn = 0) => { for (const a of [-S, 0, S]) for (const b of [-S, 0, S]) { g.save(); g.translate(x + a, y + b); g.rotate(turn); f(g); g.restore(); } };
const star = r => g => { g.beginPath(); for (let i = 0; i < 10; i++) { const q = i % 2 ? r * 0.45 : r, a = i / 10 * TAU - Math.PI / 2; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.fill(); };
const flower = r => g => { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; g.beginPath(); g.ellipse(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, r * 0.46, r * 0.34, a, 0, TAU); g.fill(); } g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(0, 0, r * 0.2, 0, TAU); g.fill(); g.restore(); };
const heart = r => g => { g.beginPath(); g.moveTo(0, r * 0.85); g.bezierCurveTo(-r * 1.5, -r * 0.2, -r * 0.7, -r * 1.15, 0, -r * 0.4); g.bezierCurveTo(r * 0.7, -r * 1.15, r * 1.5, -r * 0.2, 0, r * 0.85); g.fill(); };
const wing = r => g => { for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(s * r * 0.3, -r, s * r * 1.2, -r, s * r, -r * 0.1); g.bezierCurveTo(s * r * 0.8, r * 0.15, s * r * 0.3, r * 0.1, 0, 0); g.fill(); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(s * r * 0.8, r * 0.1, s * r * 0.75, r * 0.75, s * r * 0.35, r * 0.7); g.bezierCurveTo(s * r * 0.15, r * 0.6, s * r * 0.05, r * 0.3, 0, 0); g.fill(); } };
const strew = (g, list) => { for (const [x, y, f, turn] of list) round(g, x * S, y * S, f, turn); };
// 可以改：size 是一塊花紋在衣服上多大（公尺），ink 是花紋一開始的顏色。加一款就是加一行，名字的英文要加到 src/words/en.js。
export const PRINTS = {
  stripe: { zh: '橫條', size: 0.036, ink: '#f3efe8', draw: g => g.fillRect(0, 0, S, S * 0.42) },
  pin: { zh: '細直條', size: 0.024, ink: '#f3efe8', draw: g => g.fillRect(S * 0.42, 0, S * 0.14, S) },
  check: { zh: '格紋', size: 0.085, ink: '#f3efe8', draw: g => { g.globalAlpha = 0.3; g.fillRect(0, 0, S * 0.32, S); g.fillRect(0, 0, S, S * 0.32); g.globalAlpha = 0.85; g.fillRect(S * 0.64, 0, S * 0.04, S); g.fillRect(0, S * 0.64, S, S * 0.04); } },
  gingham: { zh: '方格', size: 0.030, ink: '#f3efe8', draw: g => { g.globalAlpha = 0.5; g.fillRect(0, 0, S / 2, S); g.fillRect(0, 0, S, S / 2); } },
  dots: { zh: '圓點', size: 0.046, ink: '#f3efe8', draw: g => strew(g, [[0.25, 0.25], [0.75, 0.75]].map(p => [...p, g => { g.beginPath(); g.arc(0, 0, S * 0.13, 0, TAU); g.fill(); }])) },
  stars: { zh: '星星', size: 0.095, ink: '#f4efdc', draw: g => strew(g, [[0.22, 0.24, star(26), 0.2], [0.70, 0.16, star(15), 0.6], [0.52, 0.58, star(32), -0.2], [0.10, 0.76, star(15), 0.1], [0.84, 0.80, star(22), 0.5]]) },
  flowers: { zh: '小花', size: 0.095, ink: '#f3e4e8', draw: g => strew(g, [[0.24, 0.26, flower(33), 0.2], [0.74, 0.20, flower(20), 0.7], [0.62, 0.66, flower(35), 1.0], [0.14, 0.74, flower(21), 0.4]]) },
  hearts: { zh: '愛心', size: 0.080, ink: '#f3e4e8', draw: g => strew(g, [[0.25, 0.25, heart(24), -0.2], [0.75, 0.75, heart(24), 0.2]]) },
  butterflies: { zh: '蝴蝶', size: 0.120, ink: '#dfe3f3', draw: g => strew(g, [[0.26, 0.28, wing(34), -0.4], [0.76, 0.22, wing(23), 0.5], [0.62, 0.72, wing(36), 0.25], [0.14, 0.78, wing(21), -0.8]]) },
};
const made = new Map();
const finish = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.flipY = false; return t; };
export function tile(id) { const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); g.fillStyle = '#fff'; PRINTS[id].draw(g); return c; }
export function printOf(id) { if (!made.has(id)) made.set(id, { ...PRINTS[id], texture: finish(tile(id)) }); return made.get(id); }
// Whether there is such a pattern now: one of ours, or a picture of the player's own that is here.
export const hasPrint = id => typeof id === 'string' && (Object.hasOwn(PRINTS, id) || made.has(id));
// A picture of the player's own (own-prints.js). size: how wide it lies on the cloth, in metres.
export function bringPrint(id, image, size = 0.16) {
  const c = document.createElement('canvas'), one = document.createElement('canvas'); c.width = image.width; c.height = image.height; c.getContext('2d').drawImage(image, 0, 0); one.width = one.height = 1; const g = one.getContext('2d'); g.drawImage(c, 0, 0, 1, 1);
  const [r, q, b, a] = g.getImageData(0, 0, 1, 1).data, mean = a > 127 ? new THREE.Color().setRGB(r / 255, q / 255, b / 255, THREE.SRGBColorSpace).toArray() : null; made.set(id, { picture: true, size, tall: image.height / image.width, mean, texture: finish(c) });
}
export function dropPrint(id) { made.get(id)?.texture.dispose(); made.delete(id); }
