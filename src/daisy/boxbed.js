// Daisy 房間的佈置：窗邊簾子床。
// One way Daisy's room can look: a built-in bed behind curtains, with the west window inside it.
import { curtainShapes } from '../curtains/cloth.js';
import { daisyKit, herThings, no, WINE, CRIMSON, WALNUT as dk, WALNUT2 as md, BRASS } from './kit.js';
export const id = 'boxbed', zh = '窗邊簾子床';
export const blocks = [{ r: [0.13, 0.13, 1.2, 2.63], h: 0.58 }, { r: [0.13, 2.76, 1.2, 0.76], h: 2.34 }, { r: [2.0, 0.16, 1.35, 0.55], h: 0.75 }, { r: [2.35, 0.75, 0.42, 0.42], h: 0.5 }, { r: [2.52, 2.57, 0.92, 0.9], h: 0.5, back: 's' }];
export const seats = [
  { at: [0.68, 0.5], h: 0.6, facing: 0, look: [-2, 4.35, 2.4], pose: 'lie', zh: '簾子床' }, { at: [2.98, 2.92], h: 0.5, facing: Math.PI, look: [2.5, 4.35, -1], pose: 'sit', soft: 0.8, zh: '扶手椅' },
  { at: [2.57, 0.97], h: 0.51, facing: Math.PI, look: [2.5, 4.3, -1], pose: 'sit', zh: '書桌前' },
];
const W = [1, 0.64, 0.34];
export const lamps = [{ at: [0.5, 1.75, 0.5], p: 1.7, c: W, k: 'none' }, { at: [0.75, 1.95, 1.9], p: 0.8, c: W, k: 'none' }, { at: [3.12, 1.11, 0.4], p: 1.3, c: W, k: 'table' }, { at: [2.12, 1.45, 3.22], p: 1.4, c: W, k: 'floor' }, { at: [2.9, 2.5, 1.9], p: 0.45, c: W, k: 'none' }];
export const fill = [0.24, 0.17, 0.13];
// 床簾，可以拉上（src/curtains）。改完跑 npm run bake。
export const curtains = [{ id: 'boxbed', along: 'z', at: 1.36, room: 1, x: [0.2, 2.71], y: [0.36, 2.09], open: 0.36, deep: 0.026, rod: BRASS, wall: 0.03, cols: [0x6f2239, 0x541a2c], bed: true }];
export function build(s) {
  const { box, puff, legs, paint, books, wainscot, rug, chair } = daisyKit(s);
  paint(0x9c8c8a); wainscot(0.82, dk, md);
  // the bed box: base with drawers, posts, lintel, lid
  box(0.15, 0, 0.15, 1.3, 0.36, 2.74, 'timber', dk);
  for (let i = 0; i < 3; i++) { const z = 0.2 + i * 0.85; box(1.3, 0.06, z, 1.318, 0.3, z + 0.78, 'timber', md, no); box(1.318, 0.17, z + 0.32, 1.335, 0.19, z + 0.46, 'plain', BRASS, no); }
  box(0.145, 0.36, 0.15, 0.16, 0.82, 2.74, 'timber', md, no);
  box(1.22, 0.36, 0.13, 1.33, 2.12, 0.25, 'timber', md); box(1.22, 0.36, 2.66, 1.33, 2.12, 2.78, 'timber', md);
  box(1.2, 2.12, 0.13, 1.35, 2.34, 3.51, 'timber', md); box(0.13, 2.34, 0.13, 1.4, 2.4, 3.52, 'timber', dk); box(1.35, 2.15, 0.13, 1.365, 2.18, 3.51, 'timber', dk, no); box(1.35, 2.28, 0.13, 1.365, 2.31, 3.51, 'timber', dk, no);
  box(0.13, 0.36, 2.74, 1.3, 2.34, 2.79, 'timber', dk);
  puff(0.17, 0.3, 0.17, 1.24, 0.58, 2.72, 'linen', 0xe2d8cc, 9, 14); s.cover(3.58, () => { puff(0.15, 0.38, 0.95, 1.29, 0.66, 2.74, 'wool', WINE, 8, 18); puff(0.14, 0.42, 0.86, 1.3, 0.665, 1.16, 'linen', 0xe2d8cc, 6, 12); });
  puff(0.28, 0.5, 0.24, 1.0, 0.76, 0.66, 'linen', 0xece3d8, 3.6, 12); puff(0.44, 0.55, 0.17, 0.92, 0.9, 0.36, 'wool', 0x4a3a44, 3.4, 12); s.cover(3.58, () => puff(0.13, 0.44, 2.05, 1.32, 0.7, 2.5, 'wool', 0x3f353c, 8, 14));
  for (const c of curtains) curtainShapes(s, c);
  // cupboard and books beside it
  box(0.13, 0, 2.79, 1.2, 2.34, 3.52, 'timber', dk); for (const [a, b] of [[2.83, 3.14], [3.17, 3.48]]) box(1.2, 0.08, a, 1.315, 0.98, b, 'timber', md, no); for (const z of [3.09, 3.2]) box(1.315, 0.5, z, 1.335, 0.62, z + 0.02, 'plain', BRASS, no);
  for (const y of [1.0, 1.37, 1.74, 2.1]) box(1.1, y, 2.79, 1.33, y + 0.03, 3.52, 'timber', md, no); box(1.1, 0, 3.49, 1.33, 2.12, 3.52, 'timber', md, no); box(1.1, 0, 2.77, 1.33, 2.12, 2.81, 'timber', md, no);
  for (const y of [1.03, 1.4, 1.77]) books('e', 1.27, 2.81, 3.49, y, y + 0.31);
  // desk at the north window
  legs(2.05, 0.2, 3.3, 0.68, 0, 0.7, 0.05, dk); box(2.0, 0.7, 0.17, 3.35, 0.745, 0.72, 'oak', 0x7a553a); box(2.05, 0.56, 0.2, 3.3, 0.7, 0.66, 'timber', md, no); chair(2.36, 0.76, 0.42, 0.42, dk, WINE, 's');
  rug(1.6, 1.15, 4.0, 2.75, 0x5a1f2b, 0x9c6a62);
  // a chair for whoever keeps her company
  const v = 0x5c4a52, x = 2.98, z = 3.0; puff(x - 0.44, 0.1, z - 0.42, x + 0.44, 0.42, z + 0.44, 'wool', v, 6); puff(x - 0.42, 0.15, z + 0.22, x + 0.42, 1.0, z + 0.47, 'wool', v, 5); for (const e of [-1, 1]) puff(x + e * 0.38 - 0.1, 0.12, z - 0.42, x + e * 0.38 + 0.1, 0.62, z + 0.44, 'wool', v, 5); puff(x - 0.29, 0.36, z - 0.44, x + 0.29, 0.5, z + 0.26, 'wool', 0x67545d, 5); puff(x - 0.2, 0.47, z + 0.06, x + 0.2, 0.8, z + 0.25, 'wool', CRIMSON, 3.4);
}
export function props(THREE, k) {
  const { mat, cyl, ball, box, cup, add } = k, br = mat(BRASS), H = herThings(THREE, k);
  // sconce inside the bed, two cups and an open book on the desk (never on the bed: people get under that blanket)
  cyl(0.24, 1.62, 0.5, 0.02, 0.02, 0.1, br); const sh = cyl(0.3, 1.68, 0.5, 0.075, 0.05, 0.12, new THREE.MeshBasicMaterial({ color: 0xffd9a0 })); sh.name = 's';
  cup(2.62, 0.745, 0.4, mat(0x2b2529)); cup(2.76, 0.745, 0.5, mat(0xb9b0a8));
  for (const s of [-1, 1]) { const p = box(3.02 + s * 0.075, 0.765, 0.5, 0.145, 0.014, 0.2, mat(0xe9dfc8)); p.rotation.z = -s * 0.12; }
  for (const [i, c] of [0x4c2430, 0x2e4637, 0x2b3c55].entries()) { const q = box(2.2, 0.745 + i * 0.034, 0.42, 0.2, 0.032, 0.27, mat(c)); q.rotation.y = i * 0.16; }
  H.boots(4.35, 3.32, Math.PI + 0.2); H.hoodie(4.32, 1.75, 3.45, Math.PI);
}
