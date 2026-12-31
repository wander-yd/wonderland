// Lotus 房間的佈置：黑鳳蝶書房。
// One way the room can look: study. Loaded only while it is in use.
import { smooth } from '../maths.js';
import { pour } from './pour.js';
import { shapeKit, no } from './kit.js';

export const id = 'study', zh = '黑鳳蝶書房';
// What you bump into, as in layout.js (all upstairs).
export const blocks = [
  { r: [0.16, 8.92, 0.74, 1.56], h: 0.75 }, { r: [1.03, 9.48, 0.46, 0.46], h: 0.5 }, { r: [1.2, 8.27, 1.4, 0.35], h: 2.15 }, { r: [0.17, 10.69, 2.11, 1.17], h: 0.54 },
  { r: [2.7, 8.55, 0.98, 0.87], h: 0.5, back: 'n' }, { r: [2.06, 9.44, 0.64, 0.6], h: 0.52 }, { r: [3.4, 11.28, 1.5, 0.58], h: 1.85 }, { r: [1, 9, 3, 1.75], h: 0.02, k: 'rug' },
  { r: [3.0, 9.1, 0.4, 0.62], h: 1.4, k: 'lotus' },
];
export const seats = [
  { at: [1.27, 9.72], h: 0.52, facing: -Math.PI / 2, look: [0.2, 4.15, 9.75], pose: 'sit', zh: '書桌前' },
  { at: [0.5, 11.28], h: 0.54, facing: Math.PI / 2, look: [4.6, 4.5, 10.4], pose: 'lie', zh: '床' },
];
// Lotus's own place: the velvet armchair, and the rug in front of it.
export const lotus = { at: [3.2, 9.13], y: 0.02, h: 0.455, facing: 0, pose: 'sit', back: 0.34, step: 0.43 };
// c is the colour of the light; kind 'none' has no lamp to see.
export const lamps = [{ at: [0.42, 1.2, 9.3], p: 1.5, c: [1, 0.66, 0.36], k: 'none' }, { at: [3.0, 1.55, 8.65], p: 2, c: [1, 0.66, 0.36], k: 'floor' }, { at: [2.5, 2.1, 10], p: 0.8, c: [1, 0.66, 0.36], k: 'pendant' }];
export const fill = [0.22, 0.16, 0.11];               // light from all round, for the small things in props()

// The big pieces, which take part in the baked light.
export function build(s) {
  const { F, box, puff, legs, wardrobe } = shapeKit(s);
  const dk = 0x4a3427, md = 0x5b402f;
  wardrobe(dk, md, 0xc79a4e);
  // panelling below the windows
  for (const [x0, z0, x1, z1] of [[0.12, 8.27, 5.0, 8.29], [0.12, 8.29, 0.14, 11.88], [0.12, 11.86, 3.4, 11.88]]) { box(x0, 0, z0, x1, 0.62, z1, 'timber', dk, no); }
  box(0.12, 0.62, 8.27, 5.0, 0.66, 8.31, 'timber', md, no); box(0.12, 0.62, 8.29, 0.16, 0.66, 11.88, 'timber', md, no);
  for (let z = 8.7; z < 11.8; z += 0.45) box(0.14, 0.05, z, 0.152, 0.62, z + 0.05, 'timber', md, no);
  s.box(1.0, F, 9.0, 4.0, F + 0.015, 10.75, 'wool', 0x5a1f2b, no); s.face([1, F + 0.02, 10.75], [4, F + 0.02, 10.75], [4, F + 0.02, 9.0], [1, F + 0.02, 9.0], 'rug', 0x94655c, { uv: [[0, 0], [1.5, 0], [1.5, 1], [0, 1]], cell: 0.2 });
  // desk under the west window
  legs(0.2, 8.98, 0.86, 10.42, 0, 0.7, 0.06, dk); box(0.16, 0.7, 8.92, 0.9, 0.75, 10.48, 'oak', 0x6b4a34); box(0.2, 0.5, 8.98, 0.86, 0.7, 9.4, 'timber', md);
  legs(1.05, 9.5, 1.47, 9.92, 0, 0.44, 0.04, dk); puff(1.03, 0.42, 9.48, 1.49, 0.52, 9.94, 'wool', 0x5a1f2b, 5); box(1.44, 0.5, 9.52, 1.48, 1.0, 9.9, 'timber', dk, no);
  // bookcase on the north wall
  const X0 = 1.2, X1 = 2.6, h = 2.15; box(X0, 0, 8.29, X1, h, 8.53, 'timber', dk);
  for (let j = 0; j < 6; j++) { const y = j * 0.42; box(X0, y, 8.29, X1, y + 0.03, 8.62, 'timber', md, no); if (j < 5) for (let i = 0; i < 2; i++) { const a = X0 + 0.03 + i * 0.7, u = s.rnd(); s.face([a, F + y + 0.03, 8.56], [a + 0.65, F + y + 0.03, 8.56], [a + 0.65, F + y + 0.38, 8.56], [a, F + y + 0.38, 8.56], 'books', 0xffffff, { uv: [[u, 0], [u + 0.47, 0], [u + 0.47, 1], [u, 1]] }); } }
  for (const a of [X0, 1.885, X1 - 0.03]) box(a, 0, 8.29, a + 0.03, h, 8.62, 'timber', md, no);
  // bed along the south wall, headboard to the west
  box(0.17, 0, 10.72, 0.24, 1.0, 11.84, 'timber', dk); box(0.24, 0.06, 10.75, 2.25, 0.26, 11.82, 'timber', md);
  puff(0.24, 0.2, 10.75, 2.25, 0.47, 11.82, 'linen', 0xe2d8c4, 9, 14); s.cover(3.47, () => puff(0.85, 0.26, 10.71, 2.28, 0.54, 11.85, 'wool', 0x57232f, 8, 16)); puff(0.3, 0.4, 10.95, 0.72, 0.6, 11.6, 'linen', 0xece3d0, 3.6);
  s.cover(3.47, () => puff(1.6, 0.3, 10.69, 2.1, 0.57, 11.86, 'wool', 0x3b3a40, 8, 12));
  // velvet armchair and the board table
  const v = 0x4c2430, cx = 3.2, cz = 9.0; puff(cx - 0.42, 0.1, cz - 0.4, cx + 0.42, 0.42, cz + 0.4, 'wool', v, 6); puff(cx - 0.4, 0.15, cz - 0.45, cx + 0.4, 1.02, cz - 0.22, 'wool', v, 5); for (const e of [-1, 1]) puff(cx + e * 0.38 - 0.1, 0.12, cz - 0.4, cx + e * 0.38 + 0.1, 0.62, cz + 0.4, 'wool', v, 5); puff(cx - 0.29, 0.36, cz - 0.24, cx + 0.29, 0.5, cz + 0.42, 'wool', 0x56293a, 5);
  legs(2.1, 9.44, 2.66, 10.0, 0.02, 0.48, 0.05, dk); box(2.06, 0.48, 9.4, 2.7, 0.52, 10.04, 'oak', 0x6b4a34);
}

// How the game on the board goes on: which man (in the list below), and the square he goes to.
const MOVES = [[5, 4, 4], [11, 2, 3], [1, 2, 2], [9, 6, 5]], men = [];
// The small things, made when the page opens.
export function props(THREE, kit) {
  const { F, G, tex, mat, add, cyl, ball, box, cup, butterfly, part, use } = kit;
  const br = mat(0xc79a4e, { roughness: 0.35, metalness: 0.3 });
  cyl(0.4, 0.75, 9.15, 0.075, 0.065, 0.02, br); cyl(0.4, 0.77, 9.15, 0.013, 0.013, 0.3, br); const sh = add(new THREE.CapsuleGeometry(0.055, 0.17, 6, 18), new THREE.MeshBasicMaterial({ color: 0x2c6b49 }), 0.44, 1.11, 9.15); sh.rotation.x = Math.PI / 2;
  const gl = box(0.45, 1.06, 9.15, 0.07, 0.008, 0.22, new THREE.MeshBasicMaterial({ color: 0xffe0a0 })); gl.name = 'g';
  // screen, turned towards the chair
  const c = document.createElement('canvas'); c.width = 512; c.height = 300; const g = c.getContext('2d'); g.fillStyle = '#10141f'; g.fillRect(0, 0, 512, 300); for (let i = 0; i < 15; i++) { let x = 24 + (i * 7 % 4) * 22; for (let j = 0; j < 4; j++) { const w = 24 + (i * 37 + j * 53) % 80; g.fillStyle = ['#7fc7d9', '#c9b27a', '#b98ad0', '#8a93a8'][(i + j) % 4]; g.fillRect(x, 20 + i * 18, w, 7); x += w + 10; } }
  const m = new THREE.Group(); const fr = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.38, 0.025), mat(0x17171a)), sc = new THREE.Mesh(new THREE.PlaneGeometry(0.59, 0.35), new THREE.MeshBasicMaterial({ map: tex(c) })); sc.position.z = 0.014; m.add(fr, sc); m.position.set(0.38, F + 1.06, 9.78); m.rotation.y = Math.PI / 2; G.add(m); box(0.37, 0.75, 9.78, 0.03, 0.16, 0.05, mat(0x17171a)); box(0.38, 0.75, 9.78, 0.18, 0.012, 0.24, mat(0x17171a)); box(0.68, 0.75, 9.76, 0.14, 0.018, 0.42, mat(0x26262b));
  const bk = [0x7a2e22, 0x2e4637, 0x2b3c55]; bk.forEach((k, i) => { const q = box(0.45, 0.75 + i * 0.035, 10.27, 0.2, 0.033, 0.27, mat(k)); q.rotation.y = i * 0.12; });
  // board left mid-game. Each time one man goes on by one square, light and dark in turn, and after the last they go back.
  const b = document.createElement('canvas'); b.width = b.height = 256; const h = b.getContext('2d'); for (let i = 0; i < 64; i++) { h.fillStyle = ((i >> 3) + i) % 2 ? '#3a261b' : '#d8bd8c'; h.fillRect((i % 8) * 32, (i >> 3) * 32, 32, 32); }
  const bm = mat(0xffffff, { map: tex(b) }), e = mat(0x2e1e15); add(new THREE.BoxGeometry(0.42, 0.025, 0.42), [e, e, bm, e, e, e], 2.32, 0.533, 9.7);
  [[0, 1, 1], [2, 0, 1], [3, 2, 1], [5, 1, 1], [6, 0, 1], [4, 3, 1], [1, 6, 0], [3, 5, 0], [4, 7, 0], [6, 6, 0], [7, 5, 0], [2, 4, 0]].forEach(([i, j, w], n) => { const x = 2.32 - 0.184 + i * 0.0525, z = 9.7 - 0.184 + j * 0.0525, q = mat(w ? 0xefe4cc : 0x1c1719), t = n % 3 === 0 ? 0.085 : 0.055; const make = () => { cyl(x, 0.546, z, 0.018, 0.009, t, q); ball(x, 0.546 + t, z, 0.013, 0.013, 0.013, q); }, goes = MOVES.findIndex(m => m[0] === n); if (goes < 0) make(); else men[goes] = { man: part(x, 0.546, z, make), x, z, t, to: [MOVES[goes][1], MOVES[goes][2]].map((v, k) => [2.32, 9.7][k] - 0.184 + v * 0.0525) }; });
  const now = (k, on, t) => { const { x, z, to, man } = men[k], w = on ? smooth(t, 0.15, 0.75) : 1 - smooth(t, 0.15, 0.75); man.position.set(x + (to[0] - x) * w, F + 0.546 + 0.05 * Math.sin(w * Math.PI), z + (to[1] - z) * w); };
  use({ id: 'chess-study', icon: 'chess', zh: n => n === MOVES.length ? '把棋擺回去' : '下一步棋', at: [2.32, 0.6, 9.7], size: [0.2, 0.06, 0.2], steps: MOVES.length + 1, long: 1, stay: 0.75, sound: () => null, later: [[0.75, 'wood']],
    hand: (t, n) => { const { man, t: tall } = men[Math.max(0, Math.min(t > 0 ? n - 1 : n, men.length - 1))]; return [man.position.x, man.position.y - F + tall * 0.85, man.position.z]; }, grip: 0.7, palm: () => 'down',
    run(t, n) { const back = n > MOVES.length; men.forEach((_, k) => now(k, !back && n % (MOVES.length + 1) > k, back || k === n - 1 ? t : 1)); } });
  const wh = mat(0x232326, { roughness: 0.35 }); cup(2.62, 0.52, 9.5, wh); pour(THREE, kit, { id: 'tea-study', pot: [2.62, 0.52, 9.74, wh, 0.75], cup: [2.62, 0.52, 9.5] });
  // framed drawing
  const f = box(0.155, 1.2, 8.82, 0.03, 0.62, 0.56, mat(0x2a1e18)); f.name = 'f'; const p = add(new THREE.PlaneGeometry(0.48, 0.54), mat(0xffffff, { map: tex(butterfly(512, '#e9dfc8')) }), 0.173, 1.51, 8.82); p.rotation.y = Math.PI / 2;
}
