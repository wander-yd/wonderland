// 遊戲室的一種佈置：影音休息室，有大電視和可以躺的地板沙發。
// One way the game room can look: a lounge with a big television. The sofa is the floor: one big low cushion to half lie on
// against the backs, to lie down on anywhere and to roll about on. Two bean bags, a console with controllers, and popcorn. What is on the television: tv.js.
import { curtainShapes } from '../curtains/cloth.js';
import { gameKit, lights, down, no } from './kit.js';
import { tv, show } from './tv.js';
export { floor } from './kit.js';
export const id = 'lounge', zh = '影音休息室';
export const TV = { at: [4.965, 1.42, 1.5], w: 2.24, h: 1.26, out: [-1, 0, 0] }, FLUSH = TV.at[0];              // the middle of the screen, which faces west
export const SLOT = [4.70, 0.18, 1.4];      // the front of the console under the television, where a disc goes in
export const DISCS = [4.09, 1.108, 0.31];      // the pile on the case (src/things/discs.js)
// A second screen hangs over the floor sofa and leans towards the face of whoever lies on their back there. It shows the same.
// out: where its picture faces. up: which way is up on it. most: how far from it the lens may go, which is almost down to the cushions. It is away while you watch YouTube on the other one, as it would hang in between.
const lean = Math.hypot(0.95, 1.82), out = [-0.95 / lean, -1.82 / lean, 0], shown = () => tv.over && tv.tube.at !== 'TV';
export const OVER = { at: [2.55, 2.32, 1.77], w: 1.9, h: 1.07, out, up: [out[1], -out[0], 0], most: 2.15 }; const above = () => tv.on && shown() ? OVER.at : null;
const E = Math.PI / 2, SOFA = [0.8, 1.77, 2.74], FLAT = [1.285, 2.255], BAGS = [[1.15, 4.0], [2.98, 3.96]], to = ([x, z]) => Math.atan2(TV.at[0] - x, TV.at[2] - z);
const PAD = { x0: 0.16, z0: 0.24, x1: 3.56, z1: 3.32, h: 0.15 };
// The pad is low enough to walk on. All the rest is more than BODY.step above it, so nobody climbs on by accident.
export const blocks = down([
  { r: [PAD.x0, PAD.z0, PAD.x1 - PAD.x0, PAD.z1 - PAD.z0], h: PAD.h, k: 'pad' }, { r: [0.16, 0.28, 0.44, 3.0], h: 0.62, back: 'w' }, { r: [4.66, 0.2, 0.36, 2.6], h: 0.46 },
  { r: [0.16, 3.4, 0.44, 0.44], h: 0.56 }, { r: [2.12, 3.56, 0.4, 0.4], h: 0.56 }, ...BAGS.map(([x, z]) => ({ r: [x - 0.38, z - 0.38, 0.76, 0.76], h: 0.56 })), { r: [3.62, 0.14, 0.62, 0.32], h: 1.1 },
  { r: [2.06, 0.8, 0.98, 1.94], y: 2.04, h: 0.56, k: 'screen' },
]);
// above: what you look at there instead, if it is on. flat: where the others lie down; you lie down on the pad instead, anywhere.
// tv: from here you see the television, and can switch it. pad: where one can roll about (src/roll.js).
const seat = (at, o) => ({ at, look: TV.at, pose: 'lounge', tv: true, facing: E, ...o });
export const seats = down([
  ...SOFA.map((z, i) => seat([0.98, z], { h: PAD.h, lean: 46, mirror: i === 1, zh: '地板沙發' })), ...FLAT.map(z => seat([2.2, z], { h: PAD.h, lean: 74, flat: true, above, zh: '地板沙發' })), ...BAGS.map(at => seat([at[0] + Math.sin(to(at)) * 0.05, at[1] + Math.cos(to(at)) * 0.05], { h: 0.3, lean: 36, floor: true, facing: to(at), soft: 1.3, zh: '懶骨頭' })),
  seat([1.6, 1.77], { h: PAD.h, pose: 'lie', above, pad: [0.95, PAD.z0, PAD.x1, PAD.z1], zh: '地板沙發' }),
]);
const WARM = [1, 0.66, 0.36], PALE = [0.62, 0.74, 1], bow = (a, b, n, sag) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return [a[0] + (b[0] - a[0]) * t, a[1] - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; });
export const strings = [...bow([0.17, 2.6, 0.2], [0.17, 2.6, 1.5], 12, 0.1), ...bow([0.17, 2.6, 1.5], [0.17, 2.6, 3.3], 18, 0.14), ...bow([0.17, 2.6, 3.3], [0.17, 2.6, 5.1], 18, 0.14)];
export const lamps = down([
  { at: [0.4, 0.98, 3.62], p: 1.7, c: WARM, k: 'none' }, { at: [0.5, 2.3, 1.4], p: 1.1, c: WARM, k: 'none' }, { at: [0.6, 2.3, 4.3], p: 0.8, c: WARM, k: 'none' }, { at: [4.2, 1.45, 1.5], p: 1.5, c: PALE, k: 'none' },
  { at: [3.93, 1.75, 0.6], p: 0.6, c: WARM, k: 'none' }, { at: [2.6, 2.4, 2.2], p: 1.5, c: WARM, k: 'none' }, { at: [4.4, 2.4, 4.2], p: 1.0, c: WARM, k: 'none' },
]);
export const fill = [0.2, 0.18, 0.2];

// 窗簾，可以拉上（src/curtains）。改完跑 npm run bake。
const heavy = { f: 0, room: 1, deep: 0.03, cols: [0x7d3f42, 0x5e2f34], rod: 0xb08a4c };
export const curtains = [{ id: 'lounge-north', at: 0.235, lean: 0.2, lit: 0.72, x: [1.3, 3.56], y: [0.03, 2.42], open: 0.56, ...heavy }, { id: 'lounge-west', along: 'z', at: 0.235, lean: 0.12, lit: 0.3, x: [1.16, 3.7], y: [0.6, 2.42], open: 0.6, ...heavy }];
export function build(s) {
  const k = gameKit(s), { box, puff, paint, ceiling, ground, panel, stand } = k, oat = 0xcdbfa8, oat2 = 0xdccfb9, walnut = 0x5a3d2b, dark = 0x2a211e, rust = 0xb2603c, teal = 0x3f6f73, ochre = 0xc9973f;
  paint(0x47566a); ceiling(0x6b5140, 0x4a382c); ground(0x9a7658, 'floor', 0x4a382c); panel(walnut, 'timber'); for (let x = 0.6; x < 3.9; x += 0.48) box(x, 0.03, 5.108, x + 0.012, 1.08, 5.116, 'plain', dark, no);
  // upright slats behind the television
  { const c = stand(5.024, 1.56, -1); c.box(-1.43, 0, 0, 1.43, 2.66, 0.012, 'plain', dark, no); for (let u = -1.42; u < 1.4; u += 0.062) for (const [low, high] of u > -1.21 && u < 1.06 ? [[0.02, 0.78], [2.06, 2.65]] : [[0.02, 2.65]]) c.box(u, low, 0.01, u + 0.036, high, 0.034, 'timber', 0x8a5f40, no); }      // none behind the television: seen from the front their sides are thinner than a hair, and can come through its picture as fine lines (tests/game.mjs)
  // the low cabinet, with an open middle for the console
  { const c = stand(5.0, 1.5, -1); c.box(-1.3, 0.08, 0.02, 1.3, 0.12, 0.34, 'timber', walnut); c.box(-1.3, 0.42, 0.02, 1.3, 0.46, 0.35, 'oak', 0x7a5238); for (const u of [-1.3, -0.46, 0.43, 1.27]) c.box(u, 0.1, 0.02, u + 0.03, 0.43, 0.34, 'timber', walnut, no); c.box(-1.28, 0.1, 0.02, 1.28, 0.43, 0.04, 'plain', dark, no); for (const e of [-1, 1]) for (let i = 0; i < 13; i++) { const u = e * 0.86 - 0.39 + i * 0.0605; c.box(u, 0.13, 0.322, u + 0.04, 0.41, 0.34, 'timber', 0x8a5f40, no); } for (const u of [-1.24, 1.2]) c.box(u, 0, 0.05, u + 0.04, 0.09, 0.3, 'timber', dark, no); }
  // the big rug, showing all round
  box(0.14, 0, 0.18, 3.86, 0.014, 3.56, 'wool', 0x7d4a3a, no); box(0.14, 0.014, 0.18, 3.8, 0.017, 3.5, 'wool', 0xd3bf9c, no); box(0.14, 0.017, 0.18, 3.74, 0.02, 3.44, 'wool', 0x9b5c44, no);
  // the floor sofa: nine wide cushions side by side, low soft backs along the wall, and loose cushions between the seats
  { const { x0, z0, x1, z1, h } = PAD, w = (x1 - x0) / 3, d = (z1 - z0) / 3; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) puff(x0 + i * w - 0.004, 0.012, z0 + j * d - 0.004, x0 + (i + 1) * w + 0.004, h + 0.012, z0 + (j + 1) * d + 0.004, 'wool', (i + j) % 2 ? oat : 0xc6b69c, 13, 18); }
  for (const z of SOFA) { puff(0.15, 0.08, z - 0.485, 0.6, 0.72, z + 0.485, 'wool', oat2, 4.5, 16); puff(0.4, 0.13, z - 0.36, 0.84, 0.41, z + 0.36, 'wool', oat2, 3.4, 16); }
  for (const [z, c] of [[0.36, teal], [1.285, rust], [2.255, ochre], [3.2, teal]]) puff(0.5, 0.17, z - 0.18, 0.74, 0.52, z + 0.18, 'wool', c, 3, 14);
  // flat pillows for those who lie down, and a thin blanket over the foot
  FLAT.forEach((z, i) => puff(1.4, 0.13, z - 0.24, 1.76, 0.255, z + 0.24, 'linen', [0xf0e8da, 0xe0d2bb][i], 4, 14)); puff(2.95, 0.05, 0.225, 3.6, 0.178, 1.1, 'wool', teal, 12, 16);
  // bean bags: a heavy bottom and a high back away from the television
  BAGS.forEach(([x, z], i) => { const a = to([x, z]), bx = x - Math.sin(a) * 0.27, bz = z - Math.cos(a) * 0.27, c = [teal, rust][i]; puff(x - 0.43, 0.01, z - 0.43, x + 0.43, 0.33, z + 0.43, 'wool', c, 2.7, 16); puff(bx - 0.34, 0.06, bz - 0.34, bx + 0.34, 0.8, bz + 0.34, 'wool', c, 2.4, 16); });
  // the small round table with the lamp
  s.lathe(0.4, 3.62, [[0.13, 0.012], [0.13, 0.03], [0.02, 0.04], [0.02, 0.46], [0.22, 0.47], [0.22, 0.5], [0.001, 0.5]], 'timber', walnut, 28);
  // a stool for the popcorn, between the bean bags
  s.lathe(2.32, 3.76, [[0.17, 0.012], [0.19, 0.05], [0.19, 0.27], [0.2, 0.28], [0.2, 0.305], [0.001, 0.305]], 'timber', walnut, 28);
  // a narrow case with games beside the window
  { const c = stand(3.93, 0.14, 0); c.box(-0.31, 0, 0, 0.31, 1.1, 0.02, 'timber', dark); for (const u of [-0.31, 0.285]) c.box(u, 0, 0, u + 0.025, 1.1, 0.32, 'timber', walnut); for (let j = 0; j < 4; j++) c.box(-0.31, j * 0.358, 0, 0.31, j * 0.358 + 0.026, 0.325, 'timber', walnut, no); const COL = [0xb2603c, 0x3f6f73, 0xc9973f, 0xe6dccb, 0x6b4a78, 0x38445f]; for (let j = 0; j < 3; j++) { let u = -0.275; while (u < (j === 1 ? 0.02 : 0.22)) { const t = 0.018 + s.rnd() * 0.012, h = 0.2 + s.rnd() * 0.05; c.box(u, j * 0.358 + 0.026, 0.07, u + t, j * 0.358 + 0.026 + h, 0.29, 'plain', COL[Math.floor(s.rnd() * 6)], no); u += t + 0.002; } } }
  // heavy curtains
  for (const c of curtains) curtainShapes(s, c);
}

// The television hangs on an arm: turned, it comes off the wall as far as its corner needs. TV.at and TV.out follow, so whoever looks at it looks the right way.
export function aim(degrees) { const a = degrees * Math.PI / 180, off = Math.abs(Math.sin(a)) * (TV.w + 0.05) / 2; TV.at[0] = FLUSH - off; TV.out = [-Math.cos(a), 0, Math.sin(a)]; return { a, off }; }

export function props(T, k) {
  const { G, mat, tex, add, cyl, ball, cup } = k, L = lights(T, k), ink = mat(0x17161a), grey = mat(0x3b3a40), white = mat(0xe9e6df), brass = mat(0xb08a4c), [, Y, Z] = TV.at;
  const put = (g, geo, m, x, y, z, r = [0, 0, 0]) => { const q = new T.Mesh(geo, m); q.position.set(x, y, z); q.rotation.set(...r); g.add(q); return q; };
  const pad = (x, y, z, m, turn, tip = 0) => { const p = new T.Group(); p.position.set(x, y, z); p.rotation.set(tip, turn, 0, 'YXZ'); G.add(p); put(p, new T.CapsuleGeometry(0.024, 0.075, 6, 12), m, 0, 0.026, 0, [0, 0, E]); for (const e of [-1, 1]) { put(p, new T.CapsuleGeometry(0.017, 0.045, 6, 10), m, e * 0.055, 0.02, 0.028, [E - 0.2, 0, -e * 0.25]); put(p, new T.CylinderGeometry(0.009, 0.009, 0.012, 10), ink, e * 0.026, 0.053, 0.008); } };
  // the television: a thin dark frame, and the picture with its light
  const set = new T.Group(), arm = new T.Group(), picture = show(T, k, tv, TV.w, TV.h), wall = new T.Group(); for (const g of [set, arm, wall]) { g.userData.live = true; G.add(g); } wall.position.set(FLUSH, Y, Z); wall.rotation.y = -E; wall.add(picture.wall, picture.floor);
  put(set, new T.BoxGeometry(TV.w + 0.05, TV.h + 0.05, 0.035), ink, 0, 0, -0.0195).name = 'tv'; set.add(picture.group); arm.position.set(FLUSH + 0.035, Y, Z); put(arm, new T.BoxGeometry(0.02, 0.3, 0.3), ink, 0, 0, 0); const bar = put(arm, new T.BoxGeometry(1, 0.07, 0.09), ink, 0, 0, 0); let turned = null;
  const hang = () => { if (turned === tv.turn) return; turned = tv.turn; const { a, off } = aim(turned); set.position.set(TV.at[0], Y, Z); set.rotation.y = a - E; arm.visible = off > 0; bar.scale.x = off || 1; bar.position.x = -off / 2; }; hang();
  picture.wall.position.z = -0.026; picture.floor.rotation.x = -E; picture.floor.position.set(0, 0.026 - Y, 1.95);
  // the screen overhead, on four thin cables from the ceiling
  const hung = [];
  { const g = new T.Group(), n = new T.Vector3(...OVER.out), up = new T.Vector3(...OVER.up); g.matrix.makeBasis(new T.Vector3(0, 0, 1), up, n).setPosition(...OVER.at); g.matrix.decompose(g.position, g.quaternion, g.scale);
    const face = picture.second(OVER.w, OVER.h), back = new T.Mesh(new T.BoxGeometry(OVER.w + 0.05, OVER.h + 0.05, 0.03), ink); back.position.z = -0.017; g.add(back, face); g.userData.live = true; G.add(g);
    hung.push(g); const cables = new T.Group(); cables.userData.live = true; G.add(cables); hung.push(cables);
    for (const e of [-1, 1]) for (const v of [-1, 1]) { const x = OVER.at[0] + up.x * v * 0.5, y = OVER.at[1] + up.y * v * 0.5; put(cables, new T.CylinderGeometry(0.004, 0.004, 2.79 - y, 8), grey, x, (2.79 + y) / 2, OVER.at[2] + e * 0.85); } }
  // on the cabinet: a long speaker, the console, controllers, a plant
  add(new T.BoxGeometry(0.09, 0.065, 1.1), grey, 4.83, 0.4935, Z); add(new T.BoxGeometry(0.004, 0.045, 1.06), ink, 4.783, 0.4935, Z); add(new T.BoxGeometry(0.2, 0.06, 0.34), white, 4.8, 0.152, Z - 0.1); add(new T.BoxGeometry(0.202, 0.012, 0.342), ink, 4.8, 0.152, Z - 0.1); L.bar(4.697, 0.152, Z + 0.02, 0.004, 0.006, 0.05, [0.5, 1.4, 2]); add(new T.BoxGeometry(0.18, 0.07, 0.22), grey, 4.8, 0.157, Z + 0.25);
  pad(4.76, 0.46, 0.72, white, -E + 0.3); pad(4.77, 0.46, 0.55, mat(0xb2603c), -E - 0.25); cyl(4.83, 0.46, 2.6, 0.06, 0.075, 0.12, white); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.04 + (i % 3) * 0.025, q = ball(4.83 + Math.cos(a) * r, 0.66 + (i % 4) * 0.035, 2.6 + Math.sin(a) * r, 0.02, 0.085, 0.045, mat(i % 2 ? 0x4f7a55 : 0x3c6347)); q.rotation.set(Math.sin(a) * 0.5, a, -Math.cos(a) * 0.5); }
  // on the stool: popcorn and two cups
  { const x = 2.3, z = 3.76, y = 0.291; cyl(x - 0.06, y + 0.014, z, 0.055, 0.088, 0.085, mat(0xc24a3c)); for (let i = 0; i < 46; i++) { const a = i * 2.4, r = 0.078 * Math.sqrt(i / 46); ball(x - 0.06 + Math.cos(a) * r, y + 0.1 + 0.032 * (1 - (r / 0.08) ** 2) + (i % 3) * 0.004, z + Math.sin(a) * r, 0.013, 0.011, 0.013, mat(i % 3 ? 0xfff0c8 : 0xf2d58a)); } cup(x + 0.12, y + 0.014, z + 0.07, mat(0x3f6f73)); cup(x + 0.11, y + 0.014, z - 0.06, mat(0xc9973f)); }
add(new T.BoxGeometry(0.042, 0.016, 0.15), ink, 4.77, 0.468, 2.32).rotation.y = 0.3;
  // the lamp on the round table, with a cup beside it
  cyl(0.4, 0.5, 3.62, 0.06, 0.045, 0.025, brass); cyl(0.4, 0.52, 3.62, 0.008, 0.008, 0.24, brass); add(new T.CylinderGeometry(0.075, 0.13, 0.17, 32, 1, true), new T.MeshBasicMaterial({ color: new T.Color(1.7, 1.02, 0.5), side: T.DoubleSide }), 0.4, 0.82, 3.62); L.halo(0.42, 0.82, 3.62, 1.1, 1.1, E, [0.2, 0.11, 0.045]);
  // two posters of films nobody has made, west of the north window, and one by the bean bag
  const poster = (cols, title, draw) => { const c = document.createElement('canvas'); c.width = 300; c.height = 430; const g = c.getContext('2d'), q = g.createLinearGradient(0, 0, 0, 430); cols.forEach((v, i) => q.addColorStop(i / (cols.length - 1), v)); g.fillStyle = q; g.fillRect(0, 0, 300, 430); draw(g); g.fillStyle = '#fff3dc'; g.font = 'bold 27px Georgia, serif'; g.textAlign = 'center'; g.fillText(title, 150, 398); return mat(0xffffff, { map: tex(c) }); }, disc = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }, tri = (g, x, y, w, h) => { g.beginPath(); g.moveTo(x, y - h); g.lineTo(x + w, y); g.lineTo(x - w, y); g.fill(); };
  const train = poster(['#0b1a34', '#33507c', '#c98a5a'], 'THE LAST TRAIN', g => { g.fillStyle = '#f2f5ff'; disc(g, 205, 92, 38); g.fillStyle = '#16233f'; tri(g, 70, 300, 120, 170); tri(g, 210, 300, 130, 130); g.fillStyle = '#0c1326'; g.fillRect(0, 296, 300, 14); g.fillRect(40, 262, 260, 32); g.fillStyle = '#ffcf7d'; for (let i = 0; i < 8; i++) g.fillRect(58 + i * 30, 270, 17, 12); });
  const foxes = poster(['#1b1f55', '#7a5aa6', '#f0a27a'], 'TWO FOXES', g => { g.fillStyle = '#eef2ff'; g.beginPath(); g.ellipse(150, 380, 230, 90, 0, 0, 7); g.fill(); for (const [x, c] of [[100, '#ef7f45'], [198, '#8fa3d8']]) { g.fillStyle = c; tri(g, x, 312, 38, 90); disc(g, x, 218, 30); tri(g, x - 19, 208, 12, 34); tri(g, x + 19, 208, 12, 34); g.fillStyle = '#fff3e4'; disc(g, x, 230, 13); } g.fillStyle = '#ffd98a'; disc(g, 150, 110, 16); });
  for (const [m, x] of [[train, 0.48], [foxes, 0.98]]) { add(new T.BoxGeometry(0.43, 0.6, 0.02), ink, x, 1.72, 0.138); add(new T.PlaneGeometry(0.4, 0.57), m, x, 1.72, 0.1495); }
  // on the case: a small old television and a pile of discs
  add(new T.BoxGeometry(0.24, 0.2, 0.18), mat(0xc9973f), 3.85, 1.2, 0.32); add(new T.PlaneGeometry(0.15, 0.13), mat(0x26353a), 3.83, 1.205, 0.411); for (const y of [1.17, 1.22]) { const q = cyl(3.94, y, 0.412, 0.012, 0.012, 0.012, ink); q.rotation.x = E; } for (const e of [-1, 1]) { const q = cyl(3.85 + e * 0.035, 1.29, 0.3, 0.003, 0.003, 0.16, brass); q.rotation.z = -e * 0.45; } for (let i = 0; i < 4; i++) add(new T.BoxGeometry(0.15, 0.016, 0.19), mat([0xb2603c, 0xe6dccb, 0x3f6f73, 0x38445f][i]), DISCS[0], DISCS[1] + i * 0.017, DISCS[2]).rotation.y = i * 0.13;
  L.done(); return t => { hang(); for (const g of hung) g.visible = shown(); picture.tick(t); };
}
