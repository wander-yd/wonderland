// Daisy 房間的佈置：暗梅色房間。
// One way Daisy's room can look: a dark plum room between a small bar and a library.
// A bar-height counter with stools at the north window, books around the bed, low warm lamps.
import { daisyKit, herThings, no, WINE, CRIMSON, BRASS } from './kit.js';
export const id = 'den', zh = '暗梅色房間';
// What you bump into, as in layout.js (all upstairs).
const STOOLS = [2.2, 2.82, 3.44], SZ = 0.86;
export const blocks = [
  { r: [0.13, 0.13, 0.33, 0.75], h: 2.3 }, { r: [0.13, 2.74, 0.33, 0.78], h: 2.3 }, { r: [0.15, 0.98, 2.0, 1.65], h: 0.42 }, { r: [1.6, 0.13, 2.4, 0.46], h: 1.05 },
  ...STOOLS.map(x => ({ r: [x - 0.18, SZ - 0.18, 0.36, 0.36], h: 0.76 })), { r: [1.3, 3.12, 1.0, 0.4], h: 1.6, prop: true }, { r: [2.72, 2.62, 0.88, 0.88], h: 0.46, back: 's' },
];
export const seats = [
  ...STOOLS.map(x => ({ at: [x, SZ], h: 0.77, facing: Math.PI, look: [2.5 + (x - 2.82) * 0.5, 4.45, -1.2], pose: 'sit', zh: '高腳椅' })),
  { at: [3.16, 2.98], h: 0.47, facing: Math.PI, look: [2.4, 4.0, 0.2], pose: 'sit', zh: '閱讀椅' },
  { at: [0.72, 1.95], h: 0.46, facing: Math.PI / 2, look: [2.6, 4.2, 0], pose: 'lie', zh: '床' },
];
const W = [1, 0.58, 0.28], MOON = [0.45, 0.62, 1];
const line = (a, b, n, sag) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return [a[0] + (b[0] - a[0]) * t, 3 + a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; });
export const strings = line([0.48, 2.27, 3.4], [0.48, 2.27, 0.25], 30, 0.06);
// c is the colour of the light; kind 'none' has no lamp to see.
export const lamps = [
  { at: [2.3, 1.78, 0.42], p: 0.85, c: W, k: 'pendant' }, { at: [3.34, 1.78, 0.42], p: 0.85, c: W, k: 'pendant' }, { at: [3.82, 1.4, 3.26], p: 0.95, c: W, k: 'floor' },
  { at: [0.62, 1.62, 0.6], p: 0.42, c: W, k: 'none' }, { at: [0.62, 1.62, 3.0], p: 0.42, c: W, k: 'none' }, { at: [3.6, 1.5, 1.8], p: 0.22, c: W, k: 'none' }, { at: [0.6, 1.5, 1.8], p: 0.16, c: MOON, k: 'none' }, { at: [2.6, 1.6, 1.3], p: 0.16, c: MOON, k: 'none' },
];
export const fill = [0.16, 0.11, 0.1];               // light from all round, for the small things in props()

// The big pieces, which take part in the baked light.
export function build(s) {
  const { F, box, puff, paint, boards, wainscot, caseW, books } = daisyKit(s), blk = 0x2a2427, dk = 0x3a2a26, md = 0x4c3730;
  paint(0x4c3a4a); boards(0x4b3a36, 0x5e463b); wainscot(0.76, 0x30252b, 0x3d2f35);
  // books on both sides of the bed, joined above the window
  caseW(0.13, 0.86, 0.45, 2.3, dk, md, 6); caseW(2.74, 3.52, 0.45, 2.3, dk, md, 6); box(0.13, 2.13, 0.86, 0.43, 2.3, 2.74, 'timber', dk); box(0.13, 2.3, 0.13, 0.48, 2.34, 3.52, 'timber', md, no);
  // low bed under the west window
  box(0.15, 0.04, 0.98, 2.15, 0.18, 2.63, 'oak', 0x4a3329); for (let i = 0; i < 4; i++) box(0.2, 0.012, 1.05 + i * 0.48, 2.05, 0.05, 1.13 + i * 0.48, 'timber', 0x2f211a, no);
  puff(0.17, 0.14, 1.03, 2.05, 0.4, 2.58, 'linen', 0x7d7078, 9, 16); 
  s.cover(3.4, () => { puff(0.75, 0.2, 0.99, 2.1, 0.48, 2.62, 'wool', 0x443a44, 7, 18); puff(1.3, 0.24, 0.96, 1.83, 0.515, 2.65, 'wool', 0x9c1b43, 8, 16); });
  puff(0.2, 0.34, 1.1, 0.62, 0.6, 1.76, 'linen', 0x5d505a, 3.6, 12); puff(0.2, 0.34, 1.84, 0.62, 0.6, 2.5, 'linen', 0x5d505a, 3.6, 12); puff(0.5, 0.38, 1.5, 0.72, 0.68, 1.95, 'wool', 0xb03a60, 3.4, 12);
  // the counter: 1.05 m high along the window, with books low against the wall and room for knees
  box(1.58, 1.0, 0.13, 4.0, 1.05, 0.6, 'oak', 0x6a4232); box(1.6, 0.93, 0.15, 3.98, 1.0, 0.56, 'timber', dk); for (const x of [1.61, 3.92]) box(x, 0.012, 0.15, x + 0.05, 0.93, 0.56, 'timber', dk);
  box(1.66, 0.012, 0.15, 3.92, 0.76, 0.24, 'timber', blk); for (const y of [0.08, 0.41, 0.74]) box(1.66, y, 0.15, 3.92, y + 0.025, 0.33, 'timber', md, no); for (const x of [2.4, 3.16]) box(x, 0.08, 0.15, x + 0.025, 0.76, 0.33, 'timber', md, no);
  for (const [a, b] of [[1.67, 2.39], [2.43, 3.15], [3.19, 3.91]]) for (const y of [0.105, 0.435]) books('s', 0.29, a, b, y, y + 0.29);
  box(1.66, 0.2, 0.5, 3.92, 0.225, 0.525, 'plain', BRASS, no);
  // three stools with a low back, seat at 0.76 m
  for (const x of STOOLS) {
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const w = 0.012, [p, q, u, v] = [x + a * 0.17, SZ + b * 0.17, x + a * 0.12, SZ + b * 0.12]; s.hexa([[p - w, F + 0.012, q - w], [p + w, F + 0.012, q - w], [p + w, F + 0.012, q + w], [p - w, F + 0.012, q + w], [u - w, F + 0.69, v - w], [u + w, F + 0.69, v - w], [u + w, F + 0.69, v + w], [u - w, F + 0.69, v + w]], 'plain', 0x1b181b); }
    for (const e of [-1, 1]) { box(x - 0.155, 0.25, SZ + e * 0.152 - 0.008, x + 0.155, 0.268, SZ + e * 0.152 + 0.008, 'plain', BRASS, no); box(x + e * 0.152 - 0.008, 0.25, SZ - 0.155, x + e * 0.152 + 0.008, 0.268, SZ + 0.155, 'plain', BRASS, no); }
    puff(x - 0.19, 0.68, SZ - 0.19, x + 0.19, 0.78, SZ + 0.19, 'wool', WINE, 3.4, 14); for (const e of [-1, 1]) box(x + e * 0.13 - 0.01, 0.72, SZ + 0.165, x + e * 0.13 + 0.01, 0.95, SZ + 0.185, 'plain', 0x1b181b, no); puff(x - 0.18, 0.88, SZ + 0.145, x + 0.18, 1.06, SZ + 0.205, 'wool', WINE, 5, 12);
  }
  // the reading chair
  const v = 0x5a2431, x = 3.16, z = 3.04; puff(x - 0.42, 0.1, z - 0.42, x + 0.42, 0.4, z + 0.44, 'wool', v, 6); puff(x - 0.42, 0.15, z + 0.22, x + 0.42, 0.95, z + 0.46, 'wool', v, 5); for (const e of [-1, 1]) puff(x + e * 0.37 - 0.09, 0.12, z - 0.42, x + e * 0.37 + 0.09, 0.62, z + 0.44, 'wool', v, 5); puff(x - 0.29, 0.34, z - 0.44, x + 0.29, 0.47, z + 0.26, 'wool', 0x682c3a, 5); for (const a of [-0.34, 0.3]) for (const b of [-0.34, 0.34]) box(x + a, 0.012, z + b, x + a + 0.04, 0.12, z + b + 0.04, 'timber', blk, no);
  puff(x - 0.45, 0.6, z - 0.2, x - 0.27, 0.645, z + 0.2, 'wool', 0x443a44, 6);
  // clothes rail
  for (const x of [1.3, 2.28]) { box(x, 0.012, 3.3, x + 0.022, 1.62, 3.322, 'plain', 0x151316, no); box(x, 0.012, 3.12, x + 0.022, 0.035, 3.5, 'plain', 0x151316, no); } box(1.3, 1.6, 3.3, 2.302, 1.622, 3.322, 'plain', 0x151316, no);
  // round rug
  s.lathe(3.1, 1.85, [[0.86, F + 0.012], [0.85, F + 0.02], [0, F + 0.022]], 'wool', 0x6b2438, 44); s.lathe(3.1, 1.85, [[0.72, F + 0.023], [0, F + 0.026]], 'wool', 0x372d35, 44);
}

// The small things, made when the page opens.
export function props(THREE, k) {
  const { mat, add, cyl, ball, box, cup } = k, H = herThings(THREE, k), br = mat(BRASS), paper = mat(0xe9dfc8), T = 1.05;
  // record player at the end of the counter
  box(1.9, T, 0.36, 0.42, 0.08, 0.34, mat(0x4a3329)); cyl(1.85, T + 0.08, 0.36, 0.146, 0.146, 0.01, mat(0x141216)); cyl(1.85, T + 0.09, 0.36, 0.05, 0.05, 0.002, mat(CRIMSON)); cyl(2.06, T + 0.08, 0.25, 0.016, 0.016, 0.035, br); const arm = box(2.025, T + 0.11, 0.34, 0.009, 0.009, 0.19, br); arm.rotation.y = -0.35;
  // a book left open under the light, one closed, two cups
  for (const s of [-1, 1]) { const p = box(2.83 + s * 0.072, T + 0.008, 0.4, 0.14, 0.013, 0.2, paper); p.rotation.z = -s * 0.1; } const bm = box(2.84, T + 0.02, 0.4, 0.012, 0.004, 0.24, mat(CRIMSON)); bm.rotation.y = 0.15;
  cup(2.55, T, 0.34, mat(0x2b2529)); cup(3.24, T, 0.4, mat(0xbdb4ac)); for (const [i, c] of [0x4c2430, 0x2f3d38, 0x3a3548].entries()) { const q = box(3.72, T + i * 0.034, 0.36, 0.2, 0.032, 0.27, mat(c)); q.rotation.y = i * 0.17 - 0.1; }
  // brass picture lights over the books, and a book on the arm of the chair
  for (const z of [0.5, 3.13]) { box(0.5, 2.2, z, 0.1, 0.012, 0.02, br); const l = cyl(0.55, 2.16, z, 0.024, 0.024, 0.36, new THREE.MeshBasicMaterial({ color: 0xe0a860 })); l.position.y = 5.18; l.rotation.x = Math.PI / 2; }
  const q = box(2.79, 0.645, 2.98, 0.13, 0.03, 0.19, mat(0x7d1838)); q.rotation.y = 0.2;
  // the rail: the long hoodie, and plain things behind it
  H.hoodie(2.38, 1.66, 3.2, Math.PI - 0.95); for (const [x, c, h] of [[1.42, 0x51444c, 0.85], [1.52, 0x2d282d, 0.95], [1.62, 0x6b1f36, 0.8], [1.72, 0x7d7078, 0.75]]) { const o = add(new THREE.TorusGeometry(0.02, 0.003, 6, 12), mat(0x9a9498), x, 1.61, 3.311); o.name = 'h'; box(x, 1.57 - h, 3.311, 0.045, h, 0.4, mat(c)); }
  H.boots(4.35, 3.32, Math.PI + 0.2);
}
