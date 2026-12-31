// Wander 臥室的佈置：沒畫完的地圖。
// One way Wander's bedroom can look: an ordinary, lived-in room of someone who draws maps and never finishes them.
// Cream, warm gray and charcoal, with smoky gray-purple as the one colour, a little toast brown, and one thing he can't explain.
// Inside: x 12.07 to 17.88, z 7.47 to 11.88. Door: north, x 12.75 to 13.65, its leaf rests at x 13.67 to 14.57.
// Windows: south x 13.3 to 16.7 from 0.5, east z 8.7 to 10.7 from 0.7, west z 8.9 to 10.5 from 0.9, over the living room.
import { shapeKit, no } from '../room/kit.js';
import { drawMap } from './drawing.js';
import { drawPages, PAGES } from './notebook.js';
import { smooth } from '../maths.js';
export const id = 'maps', zh = '沒畫完的地圖';
export const blocks = [
  { r: [14.75, 7.49, 1.5, 0.64], h: 0.82 }, { r: [16.98, 7.52, 0.42, 0.34], h: 0.52, prop: true },                    // map chest, backpack
  { r: [16.42, 9.7, 1.44, 2.09], h: 0.5 }, { r: [15.94, 11.3, 0.4, 0.4], h: 0.5 },                      // bed, bedside
  { r: [13.4, 11.16, 2.1, 0.66], h: 0.75 }, { r: [14.2, 10.62, 0.44, 0.44], h: 0.48 },                  // desk, chair
  { r: [12.09, 8.75, 0.36, 1.8], h: 0.8 }, { r: [12.14, 10.98, 0.84, 0.84], h: 0.42 },                  // shelf, beanbag
];
// sheet: the notebook on the desk, to draw on. does: what Wander does there on their own, and how often (gestures of src/life/acts.js).
export const seats = [
  { at: [14.42, 10.84], h: 0.5, facing: 0, look: [14.6, 4.35, 14], pose: 'sit', zh: '書桌前', sheet: [14.45, 3.765, 11.4], does: [['draw', 70], ['think', 18], ['drink', 12]] },
  { at: [12.6, 11.36], h: 0.44, facing: 2.35, look: [15.8, 4.5, 7.5], pose: 'sit', soft: 1.3, zh: '懶骨頭', does: [['read', 60], ['think', 20], ['drink', 15], ['look', 5]] },
  { at: [17.14, 11.3], h: 0.56, facing: Math.PI, look: [15.7, 4.7, 7.5], pose: 'lie', zh: '床' },
];
const W = [1, 0.77, 0.53];
export const lamps = [{ at: [15.6, 2.5, 9.0], p: 2.7, c: W, k: 'paper' }, { at: [15.22, 1.11, 11.45], p: 0.8, c: W, k: 'table' }, { at: [16.14, 0.7, 11.5], p: 0.6, c: W, k: 'paper' }, { at: [12.3, 1.45, 10.78], p: 1.1, c: W, k: 'floor' }];
export const fill = [0.27, 0.23, 0.2];
const F = 3, N = 7.476, WEST = 12.076, SOUTH = 11.874, EAST = 17.874, roof = x => 2.6 + (18 - x) * 0.36;
const CREAM = 0xe6ddce, GRAY = 0xa79d94, CHAR = 0x453f42, PLUM = 0x766c80, MIST = 0xa39aa8, TOAST = 0xb87a45, WOOD = 0x8a7462, WOOD2 = 0x6b5a50, PAPER = 0xefe6d5;

export function build(s) {
  const { box, puff, legs } = shapeKit(s);
  walls(s);
  s.face([12.07, F + 0.011, 11.88], [17.88, F + 0.011, 11.88], [17.88, F + 0.011, 7.47], [12.07, F + 0.011, 7.47], 'floor', 0x9b8a7b, { cell: 0.22 });
  rug(s, box);
  // the sheets on the wall, the last ones still empty
  const sheet = (x0, y0, x1, y1, tip = 0, c = PAPER, z = N + 0.006) => { const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, at = (x, y) => [cx + (x - cx) - (y - cy) * tip, F + cy + (y - cy) + (x - cx) * tip, z]; s.face(at(x0, y0), at(x1, y0), at(x1, y1), at(x0, y1), 'linen', c, { cell: 0.16 }); };
  sheet(14.72, 1.06, 16.28, 2.3); sheet(16.2, 1.22, 16.72, 1.94, -0.03, 0xe9dfcd, N + 0.009); sheet(16.68, 1.62, 17.16, 2.26, 0.04, 0xf1eadc, N + 0.007); sheet(17.24, 1.92, 17.62, 2.42, -0.06, 0xece3d3);
  // map chest: wide flat drawers, one left open
  box(14.77, 0.06, 7.49, 16.23, 0.8, 8.08, 'timber', WOOD); box(14.75, 0.78, 7.48, 16.25, 0.82, 8.13, 'oak', 0xa08974); box(14.83, 0, 7.53, 16.17, 0.06, 8.02, 'timber', CHAR, no);
  for (let i = 0; i < 5; i++) { const y = 0.09 + i * 0.137, out = i === 3 ? 0.14 : 0; if (out) { box(14.84, y + 0.02, 8.08, 16.16, y + 0.05, 8.08 + out, 'timber', WOOD2, no); box(14.88, y + 0.05, 8.08, 16.1, y + 0.085, 8.07 + out, 'linen', PAPER, no); } box(14.81, y, 8.08 + out, 16.19, y + 0.124, 8.1 + out, 'timber', 0x988270, no); for (const x of [15.12, 15.76]) box(x, y + 0.05, 8.1 + out, x + 0.12, y + 0.07, 8.118 + out, 'plain', CHAR, no); }
  // bed: low, with the covers pushed back
  box(16.42, 0.05, 9.72, 17.86, 0.24, 11.74, 'timber', WOOD); box(16.4, 0, 11.735, 17.87, 0.86, 11.75, 'timber', WOOD2);
  puff(16.44, 0.2, 9.74, 17.85, 0.47, 11.74, 'linen', CREAM, 9, 14);
  s.cover(3.47, () => { puff(16.4, 0.26, 9.69, 17.87, 0.55, 10.98, 'wool', GRAY, 8, 18); puff(16.38, 0.3, 10.8, 17.87, 0.6, 11.1, 'linen', 0xd9d0c4, 4, 14); puff(16.38, 0.29, 9.68, 17.88, 0.59, 10.2, 'wool', PLUM, 8, 16); });
  puff(16.62, 0.42, 11.28, 17.26, 0.62, 11.7, 'linen', 0xf0e9dd, 3.6, 12); puff(17.2, 0.44, 11.22, 17.74, 0.68, 11.68, 'wool', CHAR, 3.2, 12);
  // books for a bedside table
  [[0x5d5563, 0.36, 0.08], [0xbfb3a2, 0.33, 0.07], [0x7f6a58, 0.36, 0.09], [0x6d7c80, 0.32, 0.07], [0xd3c8b7, 0.34, 0.08], [0x4b4448, 0.31, 0.06]].reduce((y, [c, w, h], i) => { const x = 15.96 + (0.36 - w) / 2 + (i % 2) * 0.012, z = 11.32 + (0.36 - w) / 2; box(x, y, z, x + w, y + h, z + w * 0.96, 'plain', c, no); return y + h + 0.01; }, 0);
  // the long desk under the window
  legs(13.45, 11.2, 15.45, 11.74, 0, 0.7, 0.05, CHAR); box(13.4, 0.7, 11.16, 15.5, 0.75, 11.75, 'oak', 0xa08974); box(13.5, 0.58, 11.22, 14.0, 0.7, 11.74, 'timber', WOOD, no);
  legs(14.22, 10.64, 14.62, 11.04, 0, 0.44, 0.035, CHAR); puff(14.19, 0.42, 10.61, 14.65, 0.5, 11.07, 'wool', MIST, 6); for (const x of [14.22, 14.585]) box(x, 0.48, 10.62, x + 0.035, 0.95, 10.65, 'timber', CHAR, no); box(14.21, 0.74, 10.612, 14.63, 0.94, 10.64, 'timber', WOOD, no);
  shelf(s, box);
  // beanbag
  puff(12.14, 0, 10.98, 12.98, 0.46, 11.82, 'wool', 0x857a86, 2.8, 16); puff(12.12, 0.14, 11.32, 12.72, 0.82, 11.86, 'wool', 0x857a86, 2.6, 14); puff(12.2, 0.42, 11.42, 12.6, 0.78, 11.72, 'wool', CREAM, 3.4, 10);
  // hooks for the jacket
  box(16.9, 1.6, 7.476, 17.78, 1.68, 7.5, 'timber', WOOD2, no); for (const x of [17.02, 17.34, 17.66]) box(x - 0.01, 1.6, 7.5, x + 0.01, 1.63, 7.56, 'plain', CHAR, no);
}

// Warm white, and one smoky wall for the map, with doors and windows left out.
function walls(s) {
  const q = (a, b, c, d, col) => s.face(a, b, c, d, 'plaster', col, { cell: 0.22 }), pale = 0xebe4da, smoke = 0x9b949f;
  const n = (x0, x1, y0, y1) => q([x0, F + y0, N], [x1, F + y0, N], [x1, F + (y1 ?? roof(x1)), N], [x0, F + (y1 ?? roof(x0)), N], smoke); n(12.07, 12.75, 0); n(12.75, 13.65, 2.1); n(13.65, 17.88, 0);
  const z = SOUTH, b = (x0, x1, y0, y1) => q([x1, F + y0, z], [x0, F + y0, z], [x0, F + (y1 ?? roof(x0)), z], [x1, F + (y1 ?? roof(x1)), z], pale); b(12.07, 13.3, 0); b(16.7, 17.88, 0); b(13.3, 16.7, 0, 0.5); b(13.3, 16.7, 2.4);
  const side = (x, e, z0, z1, y0, y1) => { const [a, c] = e ? [z1, z0] : [z0, z1]; q([x, F + y0, a], [x, F + y0, c], [x, F + y1, c], [x, F + y1, a], pale); };
  const h = roof(12.07), g = roof(17.88); side(WEST, 1, 7.47, 8.9, 0, h); side(WEST, 1, 10.5, 11.88, 0, h); side(WEST, 1, 8.9, 10.5, 0, 0.9); side(WEST, 1, 8.9, 10.5, 2, h);
  side(EAST, 0, 7.47, 8.7, 0, g); side(EAST, 0, 10.7, 11.88, 0, g); side(EAST, 0, 8.7, 10.7, 0, 0.7); side(EAST, 0, 8.7, 10.7, 2.1, g);
}
// A rug like a hill on a map: each layer is one height line, and a stitched path crosses it.
function rug(s, box) {
  const edge = (a, k) => k * (1 + 0.11 * Math.sin(a * 2 + 0.6) + 0.07 * Math.sin(a * 3 + 2) + 0.035 * Math.sin(a * 5)), layers = [[1, 0x5a525c], [0.93, 0x8c8291], [0.74, 0xa39a9f], [0.55, 0xbab0ab], [0.36, 0xcfc5b8], [0.18, 0xe4dac9]], n = 48;
  layers.forEach(([k, col], j) => {
    const cx = 14.65 + (1 - k) * 0.3, cz = 9.42 - (1 - k) * 0.14, y = F + 0.016 + j * 0.0035, at = (i, r) => { const a = -i / n * Math.PI * 2, e = edge(a, k) * r; return [cx + Math.cos(a) * e * 1.22, y, cz + Math.sin(a) * e * 0.82]; };
    const rings = Math.max(1, Math.ceil(k * 5)); for (let r = 0; r < rings; r++) for (let i = 0; i < n; i++) s.face(at(i, r / rings), at(i, (r + 1) / rings), at(i + 1, (r + 1) / rings), at(i + 1, r / rings), 'wool', col, { cell: 0.5 });
  });
  const on = (x, z) => layers.findLastIndex(([k]) => { const X = (x - 14.65 - (1 - k) * 0.3) / 1.22, Z = (z - 9.42 + (1 - k) * 0.14) / 0.82; return Math.hypot(X, Z) < edge(Math.atan2(Z, X), k); });
  for (let i = 0; i < 24; i++) { const t = i / 23, x = 13.62 + t * 2.0, z = 9.12 + 0.34 * Math.sin(t * 6.5) + t * 0.42, y = 0.019 + on(x, z) * 0.0035; if (y > 0.018) box(x - 0.028, y - 0.004, z - 0.009, x + 0.028, y, z + 0.009, 'wool', TOAST, no); }
}
// Low shelf under the inside window: books, boxes, rolled sheets, and room on top for what he brings home.
function shelf(s, box) {
  const x0 = 12.09, x1 = 12.45, z0 = 8.75, z1 = 10.55, col = WOOD; box(x0, 0, z0, x0 + 0.1, 0.78, z1, 'timber', WOOD2); box(x0, 0.77, z0 - 0.01, x1 + 0.01, 0.8, z1 + 0.01, 'oak', 0xa08974);
  for (const y of [0.03, 0.4]) box(x0, y, z0, x1, y + 0.025, z1, 'timber', col, no); for (let i = 0; i <= 3; i++) { const z = z0 + (z1 - z0 - 0.025) * i / 3; box(x0, 0, z, x1, 0.77, z + 0.025, 'timber', col, no); }
  const pal = [0x5d5563, 0xbfb3a2, 0x7f6a58, 0x6d7c80, 0xd3c8b7, 0x4b4448, 0x8d80a0, 0xa58d74], cell = i => z0 + 0.03 + i * 0.592;
  const row = (i, y, from, to) => { let z = cell(i) + from; while (z < cell(i) + to) { const w = 0.018 + s.rnd() * 0.024, h = 0.2 + s.rnd() * 0.1; box(x0 + 0.1, y, z, x0 + 0.27 + s.rnd() * 0.05, y + h, z + w - 0.002, 'plain', pal[Math.floor(s.rnd() * 8)], no); z += w; } };
  row(0, 0.425, 0, 0.55); row(1, 0.425, 0, 0.3); row(2, 0.055, 0.12, 0.55); row(1, 0.055, 0, 0.5);
  box(x0 + 0.1, 0.055, cell(0) + 0.03, x1 - 0.03, 0.31, cell(0) + 0.5, 'linen', 0xb9aea2, no); box(x1 - 0.03, 0.2, cell(0) + 0.2, x1 - 0.02, 0.24, cell(0) + 0.33, 'plain', CHAR, no);
  box(x0 + 0.1, 0.425, cell(2) + 0.04, x1 - 0.04, 0.64, cell(2) + 0.5, 'linen', 0x6f6675, no); box(x1 - 0.04, 0.52, cell(2) + 0.2, x1 - 0.03, 0.57, cell(2) + 0.34, 'plain', PAPER, no);
}

export function props(THREE, k) {
  const { mat, add, cyl, ball, box, cup, tex, G, part, use } = k, char = mat(CHAR), paper = mat(PAPER), brass = mat(0xb08a4e, { roughness: 0.35 }), plum = mat(PLUM), toast = mat(TOAST), cream = mat(CREAM), gray = mat(GRAY), stone = [0x8f8a86, 0x6f6a70, 0xb3a898].map(c => mat(c));
  const put = (g, geo, m, x, y, z, turn) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); if (turn) q.rotation.set(...turn); g.add(q); return q; };
  const roll = (x, y, z, r, l, turn, m = paper) => { const q = add(new THREE.CylinderGeometry(r, r, l, 18), m, x, y, z); q.rotation.set(...turn); return q; };
  // the map: one drawing over all sheets, and on past them
  const map = add(new THREE.PlaneGeometry(3.24, 1.767, 26, 14), mat(0xffffff, { map: tex(drawMap()), transparent: true }), 16.24, 1.78, N + 0.013); map.renderOrder = 1;
  for (const [x, y, m] of [[14.76, 2.26, char], [16.24, 2.26, char], [14.76, 1.1, char], [16.24, 1.1, char], [16.47, 1.9, plum], [16.92, 2.22, toast], [17.43, 2.38, plum], [15.38, 1.65, toast]]) ball(x, y, N + 0.02, 0.011, 0.011, 0.011, m);
  // on the chest: rolled sheets in a pot, a compass, a glass to look closer with
  cyl(14.95, 0.82, 7.72, 0.075, 0.085, 0.2, mat(0x6d7c80)); [[-0.03, 0, 0.08], [0.03, 0.02, -0.1], [0, -0.03, 0.02], [0.035, -0.02, -0.16]].forEach(([a, b, t], i) => roll(14.95 + a, 1.07, 7.72 + b, 0.016 + i % 2 * 0.006, 0.42 + i * 0.03, [b * 2, 0, t], i === 1 ? mat(0xd3c8b7) : paper));
  // the compass: taken up, its needle swings and comes to rest towards the north
  { const at = [15.42, 0.82, 7.86], shell = part(...at, () => { cyl(...at, 0.045, 0.045, 0.016, brass); cyl(at[0], at[1] + 0.016, at[2], 0.038, 0.038, 0.002, cream); }), needle = part(at[0], at[1] + 0.0195, at[2], () => { box(at[0], at[1] + 0.0195, at[2] - 0.015, 0.006, 0.002, 0.03, plum); box(at[0], at[1] + 0.0195, at[2] + 0.015, 0.006, 0.002, 0.03, gray); });
    const lift = t => { const w = smooth(t, 0.1, 1) * (1 - smooth(t, 5, 6)); return [at[0], at[1] + 0.36 * w, at[2] + 0.2 * smooth(w, 0.15, 1)]; };
    use({ id: 'compass', icon: 'compass', zh: () => '看指南針', at, size: [0.08, 0.05, 0.08], steps: 1, long: 6.1, stay: 6, grip: 0.25, palm: t => t > 0.35 && t < 5.4 ? 'up' : 'down', sound: () => 'click', later: [[5.95, 'latch']], hand: t => { const [x, y, z] = lift(t); return [x, y + 0.012 * (1 - smooth(t, 0.2, 0.8) * (1 - smooth(t, 5.2, 5.8))), z]; },
      run(t, n) { const p = lift(t), s = Math.max(0, t - 0.15); shell.position.set(p[0], 3 + p[1], p[2]); needle.position.set(p[0], 3 + p[1] + 0.0195, p[2]); needle.rotation.y = n && t < 6.1 ? 1.5 * Math.sin(s * 4.6) * Math.exp(-s * 0.95) : 0; } }); }
  const ring = add(new THREE.TorusGeometry(0.042, 0.005, 8, 28), char, 15.78, 0.827, 7.8); ring.rotation.x = Math.PI / 2; const grip = cyl(15.86, 0.822, 7.85, 0.008, 0.008, 0.1, char); grip.rotation.set(0, -0.56, Math.PI / 2);
  const loose = add(new THREE.PlaneGeometry(0.42, 0.3), mat(0xe9dfcd, { side: THREE.DoubleSide }), 15.62, 0.824, 7.84); loose.rotation.set(-Math.PI / 2, 0, 0.2);
  desk();
  finds();
  jacket(17.34, 1.6, 7.52); backpack(17.19, 7.7); shoes(17.62, 7.72);
  // paper sails under the roof, turning a little in the warm air
  const X = 14.35, Z = 9.75, top = roof(X) + 0.02, tones = [0x6f6678, 0x877e8d, 0x5c5466, 0xa09a9f, 0x747e81]; cyl(X, 2.88, Z, 0.003, 0.003, top - 2.88, char);
  const sail = (l, w, curl) => { const g = new THREE.PlaneGeometry(w, l, 4, 16), v = g.attributes.position; for (let i = 0; i < v.count; i++) { const t = 0.5 - v.getY(i) / l, u = v.getX(i) / w * 2, wide = Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.08)) ** 0.75; v.setXYZ(i, u * w / 2 * wide + 0.07 * Math.sin(t * 4 + curl), -t * l, 0.06 * Math.sin(t * 5 + curl * 2) + 0.03 * u * u * wide); } g.computeVertexNormals(); return g; };
  const mobile = new THREE.Group(); mobile.position.set(X, F + 2.88, Z); mobile.userData.move = t => { mobile.rotation.y = 0.4 * Math.sin(t * 0.11) + t * 0.02; mobile.rotation.z = 0.02 * Math.sin(t * 0.5); };
  for (let i = 0; i < 9; i++) { const a = i * 0.69, r = 0.16 + i * 0.045, l = 0.66 - i * 0.04; put(mobile, sail(l, 0.16 - i * 0.006, i), mat(tones[i % 5]), Math.sin(a) * r, -0.02 - i * 0.012, Math.cos(a) * r, [0, a, 0]); put(mobile, new THREE.CylinderGeometry(0.003, 0.003, r, 6), char, Math.sin(a) * r / 2, -0.006 - i * 0.006, Math.cos(a) * r / 2, [0, a, 0]).rotateX(Math.PI / 2); }
  mobile.children.forEach(q => q.updateMatrix()); G.add(mobile);

  function desk() {
    // a notebook left open, with a small sketch of the way out
    const c = document.createElement('canvas'); c.width = 512; c.height = 352; const picture = tex(c); drawPages(c.getContext('2d'), 0, 0);
    const n = box(14.45, 0.75, 11.4, 0.36, 0.014, 0.25, char), page = add(new THREE.PlaneGeometry(0.34, 0.234), mat(0xffffff, { map: picture }), 14.45, 0.7655, 11.4); page.rotation.set(-Math.PI / 2, 0, Math.PI + 0.1); n.rotation.y = 0.1;
    // Turning a page: the sheet goes over from the right to the left; below it the next one shows at once, on the left when it lies down.
    // The sheet carries the old sketch on top and the new writing underneath.
    const c2 = document.createElement('canvas'); c2.width = 512; c2.height = 352; const both = tex(c2), over = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI); drawPages(c2.getContext('2d'), 0, 0);
    const sheet = part(14.45, 0.7665, 11.4, () => { for (const back of [false, true]) { const g = new THREE.PlaneGeometry(0.17, 0.234), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, u.getX(i) / 2 + (back ? 0 : 0.5)); const q = add(g, mat(0xffffff, { map: both }), 14.365, 0.7665 - (back ? 0.0004 : 0), 11.4); q.rotation.set(-Math.PI / 2, 0, Math.PI); if (back) { q.quaternion.premultiply(over); for (let i = 0; i < u.count; i++) g.attributes.normal.setZ(i, -1); }      // lit as it lies when it has gone over
       } }); sheet.rotation.order = 'YXZ'; let shows = '0,0', carries = '0,0';
    const show = (left, right) => { if (shows === (shows = left + ',' + right)) return; drawPages(c.getContext('2d'), left, right); picture.needsUpdate = true; };
    const carry = (under, top) => { if (carries === (carries = under + ',' + top)) return; drawPages(c2.getContext('2d'), under, top); both.needsUpdate = true; };
    use({ id: 'notebook', icon: 'book', zh: n => n === PAGES - 1 ? '翻回第一頁' : '翻一頁', at: [14.45, 0.77, 11.4], size: [0.17, 0.05, 0.13], steps: PAGES, long: 1.6, stay: 1.5, grip: 0.7, palm: () => 'down', sound: () => null, later: [[0.3, 'page']],
      hand: t => { const a = Math.PI * smooth(t, 0.2, 1.45); return [14.45 - Math.cos(a) * 0.165, 0.775 + Math.sin(a) * 0.165, 11.33]; },
      run(t, n) { const now = n % PAGES, was = (n + PAGES - 1) % PAGES, a = smooth(t, 0.2, 1.45); sheet.visible = n > 0 && t < 1.55; carry(now, was); sheet.rotation.set(0, 0.1, -Math.PI * a); show(t < 1.5 && n ? was : now, now); } });
    roll(14.2, 0.757, 11.34, 0.005, 0.15, [Math.PI / 2, 0, 0.5], plum); cup(14.82, 0.75, 11.42, mat(0xc08a57)); cyl(14.82, 0.79, 11.42, 0.036, 0.036, 0.002, mat(0x3c2a22));
    cyl(13.55, 0.75, 11.68, 0.035, 0.04, 0.1, gray); [0x453f42, 0x7d7090, 0xb87a45, 0xd3c8b7].forEach((q, i) => roll(13.55 + Math.sin(i * 1.7) * 0.018, 0.86, 11.68 + Math.cos(i * 1.7) * 0.018, 0.004, 0.17, [Math.cos(i * 1.7) * 0.16, 0, -Math.sin(i * 1.7) * 0.16], mat(q)));
    [[0x6d7c80, 0.27], [0xd3c8b7, 0.25], [0x5d5563, 0.23]].forEach(([q, w], i) => { box(13.78, 0.75 + i * 0.032, 11.6, w, 0.03, 0.19, mat(q)).rotation.y = i * 0.14 - 0.1; });
    // headphones, lying where he took them off
    const h = new THREE.Group(), pad = mat(0x5a5356); put(h, new THREE.TorusGeometry(0.085, 0.009, 10, 32, Math.PI), char, 0, 0.012, 0, [-Math.PI / 2, 0, 0]); for (const e of [-1, 1]) { put(h, new THREE.CylinderGeometry(0.036, 0.036, 0.026, 24), char, e * 0.085, 0.036, 0.012, [0, 0, Math.PI / 2]); put(h, new THREE.CylinderGeometry(0.034, 0.03, 0.018, 24), pad, e * 0.064, 0.036, 0.012, [0, 0, e * Math.PI / 2]); }
    h.position.set(13.95, F + 0.75, 11.36); h.rotation.y = 0.5; G.add(h);
  }
  function finds() {
    // what he brings home, each with a small label
    const x = 12.29, y = 0.8, tag = z => { const q = box(12.42, y, z, 0.004, 0.03, 0.045, paper); q.rotation.z = 0.3; };
    ball(x, y + 0.035, 8.92, 0.055, 0.036, 0.07, stone[0]); ball(x + 0.03, y + 0.022, 9.03, 0.035, 0.023, 0.03, stone[2]); tag(8.95);
    cyl(x, y, 9.24, 0.05, 0.05, 0.13, mat(0xa9b6b4)); cyl(x, y + 0.13, 9.24, 0.042, 0.042, 0.022, mat(0x9a7a58)); for (let i = 0; i < 5; i++) ball(x + 0.02 * Math.sin(i * 2.4) + 0.034, y + 0.02 + i * 0.018, 9.24 + 0.028 * Math.cos(i * 2.4), 0.014, 0.01, 0.014, stone[i % 3]); tag(9.24);
    for (let j = 0; j < 7; j++) for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + j * 0.45, r = 0.034 * Math.sin(Math.PI * (j + 1.2) / 8.4); const q = ball(x + Math.cos(a) * r, y + 0.012 + j * 0.0145, 9.47 + Math.sin(a) * r, 0.014, 0.006, 0.012, mat(0x74594a)); q.rotation.set(0, -a, 0.5); } tag(9.47);
    const f = new THREE.PlaneGeometry(0.05, 0.24, 2, 12), v = f.attributes.position; for (let i = 0; i < v.count; i++) { const t = v.getY(i) / 0.24 + 0.5; v.setXYZ(i, v.getX(i) * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.86)), v.getY(i) + 0.12, 0.05 * t * t); } f.computeVertexNormals(); cyl(x, y, 9.7, 0.026, 0.02, 0.07, mat(0x6f6675)); const q = add(f, mat(0xc4bbc6, { side: THREE.DoubleSide }), x, y + 0.045, 9.7); q.rotation.y = 1.2; tag(9.7);
    // the one he can't explain: it does not touch the shelf. Its label is still empty.
    cyl(x, y, 9.98, 0.06, 0.055, 0.012, char); const g = new THREE.IcosahedronGeometry(0.036, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = [p.getX(i), p.getY(i), p.getZ(i)], w = 1 + 0.13 * Math.sin(a[0] * 90 + a[1] * 70) + 0.09 * Math.sin(a[2] * 110); p.setXYZ(i, a[0] * w, a[1] * w * 1.35, a[2] * w); } g.computeVertexNormals();
    const odd = new THREE.Group(); put(odd, g, mat(0x59696b), 0, 0, 0); put(odd, new THREE.TorusGeometry(0.037, 0.003, 6, 24), mat(0x82798c), 0, 0.004, 0, [1.2, 0.2, 0]); odd.children.forEach(m => m.updateMatrix()); odd.position.set(x, F + y + 0.1, 9.98); odd.userData.move = t => { odd.position.y = F + y + 0.1 + 0.009 * Math.sin(t * 0.9); odd.rotation.y = t * 0.16; }; G.add(odd); tag(9.98);
    box(x, y, 10.32, 0.19, 0.035, 0.26, mat(0x5d5563)); box(x + 0.01, y + 0.035, 10.31, 0.17, 0.03, 0.24, mat(0xbfb3a2)); cyl(x, y + 0.065, 10.32, 0.03, 0.045, 0.05, cream); for (let i = 0; i < 9; i++) { const a = i * 2.4; const l = ball(x + Math.cos(a) * 0.035, y + 0.15 + i % 3 * 0.018, 10.32 + Math.sin(a) * 0.035, 0.014, 0.045, 0.008, mat(0x7c8a78)); l.rotation.set(Math.sin(a) * 0.5, a, -Math.cos(a) * 0.5); }
  }
  function jacket(x, y, z) {                          // light gray, with a dark collar and its hood hanging down
    const g = new THREE.Group(), cloth = mat(0xb9afa6), fold = mat(0x9d938b), inner = mat(0xe0d7ca);
    const piece = (pts, m, d, at, b = 0.018) => { const s = new THREE.Shape(); s.moveTo(...pts[0]); s.splineThru(pts.slice(1).concat([pts[0]]).map(p => new THREE.Vector2(...p))); put(g, new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 4, curveSegments: 6 }), m, 0, 0, at); };
    const flat = (pts, m, at) => put(g, new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), { depth: 0.005, bevelEnabled: false }), m, 0, 0, at);
    piece([[-0.06, -0.03], [0.06, -0.03], [0.17, -0.08], [0.2, -0.3], [0.21, -0.66], [0, -0.68], [-0.21, -0.66], [-0.2, -0.3], [-0.17, -0.08]], cloth, 0.05, 0.02);
    for (const e of [-1, 1]) { const m = p => p.map(([a, b]) => [a * e, b]); piece(m([[0.15, -0.08], [0.21, -0.12], [0.27, -0.34], [0.3, -0.58], [0.23, -0.6], [0.19, -0.38]]), cloth, 0.045, 0.012, 0.022); piece(m([[0.295, -0.59], [0.235, -0.61], [0.235, -0.65], [0.295, -0.63]]), fold, 0.03, 0.02, 0.01); flat(m([[0.08, -0.46], [0.17, -0.46], [0.17, -0.58], [0.08, -0.58]]), fold, 0.09); flat(m([[0.015, -0.12], [0.05, -0.1], [0.036, -0.67], [0.012, -0.67]]), fold, 0.09); }
    flat([[-0.013, -0.12], [0.013, -0.12], [0.011, -0.68], [-0.011, -0.68]], inner, 0.0905); piece([[0, 0.02], [0.085, -0.02], [0.115, -0.1], [0.06, -0.19], [0, -0.22], [-0.06, -0.19], [-0.115, -0.1], [-0.085, -0.02]], char, 0.03, 0.075, 0.02); piece([[0, -0.015], [0.05, -0.04], [0.07, -0.1], [0.03, -0.155], [0, -0.17], [-0.03, -0.155], [-0.07, -0.1], [-0.05, -0.04]], inner, 0.008, 0.115, 0.006);
    g.position.set(x, F + y, z); G.add(g);
  }
  function backpack(x, z) {                           // charcoal, with straps and the cat-toast charm
    const g = new THREE.Group(), strap = mat(0x6b6266), block = (w, h, d, m, a, b, c, r = 0.05) => { const s = new THREE.Shape(), W = w / 2 - r, H = h / 2 - r; s.absarc(W, H, r, 0, Math.PI / 2); s.absarc(-W, H, r, Math.PI / 2, Math.PI); s.absarc(-W, -H, r, Math.PI, Math.PI * 1.5); s.absarc(W, -H, r, Math.PI * 1.5, Math.PI * 2); const e = Math.min(0.03, d * 0.4); return put(g, new THREE.ExtrudeGeometry(s, { depth: d - e * 2, bevelEnabled: true, bevelSize: e, bevelThickness: e, bevelOffset: -e, bevelSegments: 5, curveSegments: 6 }), m, a, b, c - d / 2 + e); };
    block(0.36, 0.46, 0.19, char, 0, 0.24, 0, 0.1); block(0.28, 0.2, 0.08, mat(0x524b4f), 0, 0.15, 0.11); block(0.33, 0.13, 0.16, mat(0x524b4f), 0, 0.41, 0.03, 0.06);
    for (const e of [-0.09, 0.09]) { put(g, new THREE.BoxGeometry(0.022, 0.2, 0.006), strap, e, 0.33, 0.116); put(g, new THREE.BoxGeometry(0.03, 0.022, 0.01), gray, e, 0.29, 0.12); put(g, new THREE.BoxGeometry(0.018, 0.13, 0.004), strap, e + 0.004, 0.17, 0.153, [0.05, 0, e]); } put(g, new THREE.TorusGeometry(0.035, 0.008, 8, 18, Math.PI), strap, 0, 0.475, 0);
    // the charm: a slice of toast with ears and a face
    const c = new THREE.Group(), crust = mat(0xbd7c43), crumb = mat(0xf4e4c8), slice = (w, h, m, d, at) => { const s = new THREE.Shape(); s.moveTo(-w, -h); s.lineTo(w, -h); s.lineTo(w, h * 0.5); s.lineTo(w * 0.95, h * 1.35); s.lineTo(w * 0.42, h * 0.92); s.lineTo(-w * 0.42, h * 0.92); s.lineTo(-w * 0.95, h * 1.35); s.lineTo(-w, h * 0.5); put(c, new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 3 }), m, 0, 0, at); };
    slice(0.025, 0.021, crust, 0.012, 0); slice(0.0195, 0.0155, crumb, 0.002, 0.0145); for (const e of [-1, 1]) put(c, new THREE.SphereGeometry(0.0028, 8, 6), char, e * 0.0095, 0, 0.0205); put(c, new THREE.SphereGeometry(0.0018, 8, 6), crust, 0, -0.005, 0.0205); put(c, new THREE.TorusGeometry(0.008, 0.0015, 6, 14), brass, 0, 0.033, 0.006); put(c, new THREE.BoxGeometry(0.004, 0.035, 0.003), brass, 0, 0.055, 0.006);
    c.position.set(0.045, 0.235, 0.152); c.rotation.z = -0.08; g.add(c); g.position.set(x, F, z); g.rotation.set(-0.12, -0.25, 0, 'YXZ'); g.position.y = F + 0.01; G.add(g);
  }
  function shoes(x, z) {
    for (const [a, b, turn] of [[-0.055, 0, 0.1], [0.075, 0.04, -0.22]]) { const g = new THREE.Group(), body = mat(0xcfc5b8), panel = mat(0x8c8480), sole = mat(0xe4dccf); const part = (m, w, h, d, X, Y, Z) => { const s = new THREE.SphereGeometry(1, 20, 14); s.scale(w, h, d); put(g, s, m, X, Y, Z); };
      put(g, new THREE.BoxGeometry(0.088, 0.026, 0.27), sole, 0, 0.013, 0); part(sole, 0.047, 0.026, 0.05, 0, 0.018, 0.128); part(body, 0.045, 0.046, 0.1, 0, 0.047, 0.055); part(panel, 0.044, 0.062, 0.07, 0, 0.06, -0.065); part(char, 0.03, 0.012, 0.045, 0, 0.117, -0.062); for (let i = 0; i < 4; i++) put(g, new THREE.BoxGeometry(0.044, 0.005, 0.009), sole, 0, 0.099 - i * 0.006, 0.0 + i * 0.022, [0.35, 0, 0]);
      g.position.set(x + a, F + 0.012, z + b); g.rotation.y = turn; G.add(g); }
  }
}
