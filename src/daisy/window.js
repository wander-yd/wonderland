// Daisy 房間的佈置：雙人窗邊座。
// One way Daisy's room can look: a deep seat for two in the north window, with books on both sides.
import { daisyKit, herThings, no, WINE, CRIMSON, WALNUT as dk, WALNUT2 as md, BRASS } from './kit.js';
export const id = 'window', zh = '雙人窗邊座';
export const blocks = [{ r: [0.9, 0.13, 0.6, 0.52], h: 2.3 }, { r: [1.5, 0.13, 2.0, 0.75], h: 0.48 }, { r: [3.5, 0.13, 0.63, 0.53], h: 0.9 }, { r: [0.15, 2.45, 2.1, 1.07], h: 0.55 }, { r: [0.16, 0.95, 0.6, 1.25], h: 0.75 }, { r: [0.82, 1.27, 0.42, 0.42], h: 0.5 }, { r: [2.5, 3.0, 1.3, 0.52], h: 0.98 }];
export const seats = [
  { at: [2.0, 0.5], h: 0.5, facing: Math.PI / 2, look: [3.1, 4.2, -1.5], pose: 'sit', zh: '窗邊' }, { at: [2.98, 0.5], h: 0.5, facing: -Math.PI / 2, look: [1.9, 4.2, -1.5], pose: 'sit', zh: '窗邊' },
  { at: [0.6, 2.95], h: 0.5, facing: Math.PI / 2, look: [2.6, 4.3, 0], pose: 'lie', zh: '床' }, { at: [1.02, 1.48], h: 0.51, facing: -Math.PI / 2, look: [-1.5, 4.3, 1.75], pose: 'sit', zh: '書桌前' },
];
const W = [1, 0.68, 0.38];
export const lamps = [{ at: [1.72, 1.72, 0.5], p: 0.95, c: W, k: 'none' }, { at: [3.85, 1.27, 0.4], p: 1.1, c: W, k: 'table' }, { at: [0.42, 1.11, 1.15], p: 0.8, c: W, k: 'table' }, { at: [2.6, 2.35, 1.95], p: 1.5, c: W, k: 'paper' }];
export const fill = [0.3, 0.23, 0.17];
export function build(s) {
  const { box, puff, legs, paint, caseN, books, rug, chair, curtain } = daisyKit(s);
  paint(0x858f7e);
  // the nook: bookcases, a shelf across the top, a cushioned bench between
  caseN(0.9, 1.5, 0.62, 2.28, dk, md, 6); caseN(3.5, 4.1, 0.62, 0.86, dk, md, 2);
  box(0.86, 2.28, 0.13, 1.54, 2.34, 0.66, 'timber', md); box(3.48, 0.86, 0.13, 4.13, 0.9, 0.66, 'oak', 0x7a553a); box(1.5, 0, 0.13, 3.5, 0.36, 0.74, 'timber', dk);
  for (let i = 0; i < 3; i++) { const a = 1.53 + i * 0.66; box(a, 0.05, 0.74, a + 0.62, 0.08, 0.86, 'timber', md, no); books('s', 0.75, a + 0.02, a + 0.6, 0.06, 0.32); } for (const x of [1.5, 2.16, 2.82, 3.47]) box(x, 0, 0.74, x + 0.03, 0.36, 0.86, 'timber', md, no);
  box(1.48, 0.34, 0.13, 3.52, 0.38, 0.88, 'timber', md); puff(1.51, 0.36, 0.14, 3.49, 0.5, 0.87, 'wool', 0x4d5a44, 9, 18);
  puff(1.52, 0.48, 0.2, 1.72, 0.92, 0.74, 'wool', WINE, 3.6, 12); puff(1.68, 0.48, 0.34, 1.86, 0.82, 0.78, 'linen', 0xe0d5c2, 3.4, 12); puff(3.28, 0.48, 0.2, 3.48, 0.92, 0.74, 'wool', 0x4a3a44, 3.6, 12); puff(3.13, 0.48, 0.34, 3.31, 0.82, 0.78, 'wool', CRIMSON, 3.4, 12);
  puff(2.68, 0.43, 0.3, 3.12, 0.54, 0.9, 'wool', 0xcbb99e, 7, 12); box(2.73, 0.1, 0.885, 3.07, 0.47, 0.9, 'wool', 0xcbb99e, no);
  // desk under the west window
  legs(0.2, 1.0, 0.72, 2.16, 0, 0.7, 0.05, dk); box(0.16, 0.7, 0.95, 0.77, 0.745, 2.2, 'oak', 0x7a553a); chair(0.82, 1.27, 0.42, 0.42, dk, 0x4d5a44, 'e');
  // bed on the south wall
  box(0.15, 0, 2.45, 0.22, 1.02, 3.51, 'timber', md); box(0.22, 0.06, 2.48, 2.2, 0.28, 3.49, 'timber', dk); puff(0.22, 0.22, 2.48, 2.22, 0.5, 3.49, 'linen', 0xe2d8c4, 9, 14); s.cover(3.5, () => puff(0.85, 0.28, 2.44, 2.25, 0.57, 3.5, 'wool', 0x5b4650, 8, 16)); puff(0.28, 0.42, 2.64, 0.72, 0.64, 3.34, 'linen', 0xece3d0, 3.6); s.cover(3.5, () => puff(1.55, 0.33, 2.42, 2.05, 0.6, 3.505, 'wool', WINE, 8, 12));
  // wardrobe
  box(2.5, 0, 3.02, 3.8, 0.94, 3.5, 'timber', dk); box(2.47, 0.94, 2.99, 3.83, 0.98, 3.52, 'oak', 0x7a553a); for (let j = 0; j < 3; j++) for (const a of [2.54, 3.17]) { box(a, 0.08 + j * 0.285, 3.005, a + 0.59, 0.34 + j * 0.285, 3.02, 'timber', md, no); box(a + 0.23, 0.2 + j * 0.285, 2.985, a + 0.36, 0.22 + j * 0.285, 3.005, 'plain', BRASS, no); }
  rug(1.5, 1.05, 4.0, 2.4, 0x5a1f2b, 0xb08a76);
}
export function props(THREE, k) {
  const { mat, cyl, box, cup } = k, br = mat(BRASS), H = herThings(THREE, k);
  // two small reading lamps, a tray with two cups, a book left open
  for (const [x, e] of [[1.52, 1]]) { box(x + e * 0.02, 1.62, 0.5, 0.03, 0.12, 0.06, br); cyl(x + e * 0.1, 1.66, 0.5, 0.07, 0.045, 0.11, new THREE.MeshBasicMaterial({ color: 0xffd9a0 })); }
  box(2.48, 0.5, 0.5, 0.26, 0.018, 0.34, mat(0x3a281e)); cup(2.48, 0.518, 0.42, mat(0x2b2529)); cup(2.49, 0.518, 0.57, mat(0xcfc6bc));
  for (const s of [-1, 1]) { const p = box(3.72 + s * 0.075, 0.905, 0.52, 0.145, 0.014, 0.2, mat(0xe9dfc8)); p.rotation.z = -s * 0.12; }
  for (const [i, c] of [0x4c2430, 0x2e4637].entries()) { const q = box(0.42, 0.745 + i * 0.034, 1.75, 0.27, 0.032, 0.2, mat(c)); q.rotation.y = i * 0.16; }
  H.hoodie(4.32, 1.75, 3.45, Math.PI); H.boots(4.35, 3.32, Math.PI + 0.2);
}
