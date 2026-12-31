// Metachan 房間的佈置：星軌。
// The orrery room: after Eise Eisinga's living room, a blue ceiling with golden orbits.
import { curtainShapes } from '../curtains/cloth.js';
import { smooth } from '../maths.js';
import { lookThrough } from './telescope.js';
import { shapeKit, no } from '../room/kit.js';
import { F, ZC, Z0, Z1, roof, quad, lining, cross, daybed, pouf, round, torus, tube } from './parts.js';
export const id = 'orbit', zh = '星軌';
export const blocks = [{ r: [0.13, 5.6, 1.12, 2.5], h: 0.5 }, { r: [1.6, 7.72, 1.5, 0.4], h: 0.78 }, { r: [1.8, 5.67, 0.5, 0.5], h: 1.3, prop: true, round: true }, { r: [3.5, 7.47, 0.5, 0.5], h: 0.45 },
  { r: [1.28, 5.57, 0.12, 0.33], h: 2.6 }, { r: [1.28, 7.8, 0.12, 0.33], h: 2.6 }, { r: [1.28, 5.57, 0.12, 2.56], y: 1.95, h: 1.1 }];
// Metachan's own stool, under the orbits: she faces the door, with room around her for open wings.
export const metachan = { at: [3.05, 6.85], facing: Math.PI / 2, h: 0.45, wide: 0.42, deep: 0.42, step: 0.36, y: 0.031, block: [2.82, 6.55, 0.9, 0.6] };
export const seats = [{ at: [0.75, 5.98], h: 0.56, facing: 0, look: [0, 4.55, 7.1], pose: 'lie', zh: '床' }, { at: [3.75, 7.72], h: 0.45, facing: -2.7, look: [2.7, 5.25, 6.75], pose: 'sit', zh: '星軌下的矮凳' }];
const W = [1, 0.7, 0.4];
export const lamps = [{ at: [3.0, 1.95, ZC], p: 2.3, c: W, k: 'none' }, { at: [1.85, 1.15, 7.85], p: 0.8, c: W, k: 'none' }, { at: [0.75, 1.75, 5.9], p: 0.7, c: W, k: 'none' }, { at: [4.3, 2.2, ZC], p: 0.7, c: W, k: 'none' }];
export const fill = [0.24, 0.21, 0.2];               // light from all round, for the small things in props()
const HW = 0.95, H = 1.95;
// 床簾，可以拉上（src/curtains）。改完跑 npm run bake。
export const curtains = [{ id: 'orbit', along: 'z', at: 1.275, room: 1, x: [ZC - HW, ZC + HW], y: [0.02, H + 0.02], open: 0.34, deep: 0.026, cols: [0xe9dcc0, 0xd6c7a6], bed: true }];
export function build(s) {
  const k = shapeKit(s), { box, puff, legs } = k, blue = 0x2f4a7c, deep = 0x2a4270, oak = 0x9a6f48;
  quad(s, [[0.12, F + 0.012, Z0], [5.03, F + 0.012, Z0], [5.03, F + 0.012, Z1], [0.12, F + 0.012, Z1]], [0, 1, 0], 'floor', 0x8a6546, { cell: 0.2 });
  for (const d of ['n', 's']) {
    const z = d === 'n' ? Z0 : Z1, e = d === 'n' ? 1 : -1, bx = (x0, y0, x1, y1, t, c) => box(x0, y0, Math.min(z, z + e * t), x1, y1, Math.max(z, z + e * t), 'timber', c, no);
    lining(s, d, 1.4, 5.03, 0.9, null, 'plaster', 0x5c78a8); bx(1.4, 0, 5.03, 0.9, 0.03, deep); bx(1.4, 0.9, 5.03, 0.94, 0.05, 0xc39a4c); bx(1.4, 0, 5.03, 0.12, 0.045, deep);
    for (let x = 1.5; x < 4.9; x += 0.6) bx(x, 0.2, Math.min(x + 0.5, 4.98), 0.82, 0.045, 0x34528a);
  }
  // the cupboard bed: painted front, square opening, curtains
  cross(s, 1.28, 1.4, HW, () => H, 'timber', deep, 0x34528a);
  for (const [a, b] of [[Z0 + 0.06, ZC - HW - 0.07], [ZC + HW + 0.07, Z1 - 0.06]]) for (const [u, v] of [[0.12, 0.95], [1.05, 1.95]]) box(1.4, u, a, 1.415, v, b, 'timber', 0x3a5b96, no);
  box(1.36, H + 0.02, Z0 + 0.02, 1.47, H + 0.1, Z1 - 0.02, 'timber', 0xc39a4c, no);
  for (const x of [0.13]) { lining(s, 'n', x, 1.28, 0, null, 'timber', oak); lining(s, 's', x, 1.28, 0, null, 'timber', oak); }
  daybed(s, k, 0x6e4b30, 0xf6efe0, 0x2d4674, [[6.02, 0xfaf5e8, 0.3, 0.42], [6.14, 0xc79a4e, 0.2, 0.74]]);
  // gathered curtains
  for (const c of curtains) curtainShapes(s, c);
  round(s, 3.0, ZC, 0.95, 'wool', 0x33507f, 0.025); round(s, 3.0, ZC, 0.86, 'wool', 0xcba65a, 0.028); round(s, 3.0, ZC, 0.835, 'wool', 0x33507f, 0.031);
  legs(1.65, 7.75, 3.05, 8.09, 0, 0.74, 0.05, 0x6e4b30); box(1.6, 0.74, 7.72, 3.1, 0.78, 8.12, 'oak', 0x8a6040); 
  pouf(k, 3.05, 6.85, 0.21, 0.45, 0xe5d6b4, s);
  pouf(k, 3.75, 7.72, 0.25, 0.44, 0xe5d6b4, s);
}
// The skin of the celestial globe: the net of its circles and figures of joined stars, so that one sees it turn.
function heavens() {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 1024; c.height = 512; g.fillStyle = '#2b4a86'; g.fillRect(0, 0, 1024, 512); g.strokeStyle = 'rgba(220,190,110,.4)'; g.lineWidth = 2;
  for (let i = 0; i < 12; i++) { g.beginPath(); g.moveTo(i * 85.33, 0); g.lineTo(i * 85.33, 512); g.stroke(); } for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(0, i * 85.33); g.lineTo(1024, i * 85.33); g.stroke(); } g.strokeStyle = '#e6c878'; g.lineWidth = 5; g.beginPath(); for (let x = 0; x <= 1024; x += 16) g.lineTo(x, 256 + 66 * Math.sin(x / 163)); g.stroke();
  const figures = [[[60, 150], [105, 165], [140, 190], [180, 200], [190, 245], [245, 250], [255, 205], [180, 200]], [[330, 300], [365, 340], [350, 390], [420, 380], [410, 320], [330, 300]], [[480, 130], [515, 175], [550, 135], [590, 180], [625, 140]], [[660, 330], [710, 310], [750, 345], [800, 335], [840, 380], [815, 410]], [[850, 120], [900, 170], [955, 160], [900, 170], [890, 235]]];
  for (const f of figures) { g.strokeStyle = 'rgba(240,226,180,.85)'; g.lineWidth = 4; g.beginPath(); f.forEach(p => g.lineTo(...p)); g.stroke(); g.fillStyle = '#fff6d8'; for (const [x, y] of f) { g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); } } return c;
}
export function props(T, k) {
  const { mat, add, cyl, ball, box, tex, G, part, use } = k, gold = mat(0xdcb055, { roughness: 0.35 }), F3 = 3;
  // painted ceiling: seen from below, orbits centred over the rug
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1068; const g = c.getContext('2d'), X0 = 0.12, X1 = 5.03, sx = 2048 / (X1 - X0), sy = 1068 / (Z1 - Z0), cx = (3.0 - X0) * sx, cy = 534;
  g.fillStyle = '#23417a'; g.fillRect(0, 0, 2048, 1068); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${20 + i % 40},${50 + i % 30},${120 + i % 40},.10)`; g.fillRect((i * 769) % 2048, (i * 431) % 1068, 60, 12); }
  g.strokeStyle = '#e8bf63'; g.fillStyle = '#f0cd78';
  [0.24, 0.42, 0.62, 0.86, 1.2, 1.62, 2.05].forEach((r, i) => { g.lineWidth = i === 3 ? 7 : 4.5; g.beginPath(); g.ellipse(cx, cy, r * sx, r * sy, 0, 0, 7); g.stroke(); const n = 24 + i * 8; g.lineWidth = 2.5; for (let j = 0; j < n; j++) { const a = j / n * 6.283, q = r - (j % 6 ? 0.025 : 0.05); g.beginPath(); g.moveTo(cx + Math.cos(a) * r * sx, cy + Math.sin(a) * r * sy); g.lineTo(cx + Math.cos(a) * q * sx, cy + Math.sin(a) * q * sy); g.stroke(); } const a = 2.2 + i * 1.35; g.beginPath(); g.arc(cx + Math.cos(a) * r * sx, cy + Math.sin(a) * r * sy, 11 + (i % 3) * 5, 0, 7); g.fill(); });
  for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; g.beginPath(); g.moveTo(cx + Math.cos(a - 0.07) * 0.1 * sx, cy + Math.sin(a - 0.07) * 0.1 * sy); g.lineTo(cx + Math.cos(a) * (i % 2 ? 0.17 : 0.21) * sx, cy + Math.sin(a) * (i % 2 ? 0.17 : 0.21) * sy); g.lineTo(cx + Math.cos(a + 0.07) * 0.1 * sx, cy + Math.sin(a + 0.07) * 0.1 * sy); g.fill(); } g.beginPath(); g.arc(cx, cy, 0.11 * sx, 0, 7); g.fill();
  const star = (x, y, r) => { g.beginPath(); for (let j = 0; j < 8; j++) { const a = j * Math.PI / 4, q = j % 2 ? r * 0.3 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); }; for (let i = 0; i < 120; i++) star((i * 1237 + 91) % 2048, (i * 677 + 40) % 1068, 4 + (i * 7) % 8);
  const nx = 40, nz = 20, pos = [], uv = [], nor = [], ix = [], l = Math.hypot(0.36, 1);
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = X0 + (X1 - X0) * i / nx, z = Z0 + (Z1 - Z0) * j / nz; pos.push(x, F3 + roof(x) - 0.012, z); nor.push(0.36 / l, -1 / l, 0); uv.push(i / nx, 1 - j / nz); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; ix.push(a, a + 1, b + 1, a, b + 1, b); }
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geo.setIndex(ix);
  const m = new T.Mesh(geo, mat(0xffffff, { map: tex(c), side: T.DoubleSide, emissive: 0xffffff, emissiveIntensity: 0.22 })); G.add(m);
  // hanging orrery with a lit sun
  const Y = 2.0, X = 3.0; ball(X, Y, ZC, 0.085, 0.085, 0.085, new T.MeshBasicMaterial({ color: new T.Color(2.6, 1.9, 0.9) })); cyl(X, Y + 0.08, ZC, 0.006, 0.006, roof(X) - Y - 0.08, gold);
  // each planet goes round on its own ring, the inner ones faster
  [[0.2, 0.18, 0.022, 0xd8cfc0, 1], [0.3, -0.12, 0.03, 0x6fa0c8, 3], [0.4, 0.1, 0.026, 0xc4694a, 5.1], [0.53, -0.06, 0.05, 0xe0b98a, 0.2]].forEach(([r, tip, b, col, a]) => {
    const turn = new T.Group(), ring = new T.Mesh(new T.TorusGeometry(r, 0.005, 10, 72), gold), ball = new T.Mesh(new T.SphereGeometry(b, 20, 14), mat(col));
    ring.rotation.x = Math.PI / 2; ball.position.set(r, 0, 0); ring.updateMatrix(); ball.updateMatrix(); turn.add(ring, ball); turn.position.set(X, F3 + Y, ZC); turn.rotation.order = 'ZYX'; turn.rotation.set(0, a, tip);
    turn.userData.move = t => { turn.rotation.y = a + t * 0.055 / Math.sqrt(r); }; G.add(turn);
  });
  // telescope
  const br = mat(0xc99a45, { roughness: 0.3 }), wd = mat(0x6e4b30), tx = 2.05, tz = 5.92; for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.4; tube(T, k, [[tx, 1.05, tz], [tx + Math.cos(a) * 0.13, 0.52, tz + Math.sin(a) * 0.13], [tx + Math.cos(a) * 0.25, 0.01, tz + Math.sin(a) * 0.25]], 0.014, wd, 6); }
  const t = new T.Group(), tubeOf = (r, len, x, q) => { const n = new T.Mesh(new T.CylinderGeometry(r, r, len, 28), q); n.rotation.z = Math.PI / 2; n.position.x = x; n.updateMatrix(); return n; }; const holder = [tubeOf(0.045, 0.5, -0.12, mat(0xf3ead8)), tubeOf(0.052, 0.05, -0.38, br), tubeOf(0.034, 0.3, 0.26, br), tubeOf(0.022, 0.1, 0.44, br)];
  t.position.set(tx, F3 + 1.13, tz); t.rotation.set(0, -0.35, -0.42); t.add(...holder); G.add(t); lookThrough(k, { at: [2.3, 1.0, 6.02], eye: [2.45, 0.95, 6.06] }); ball(tx, 1.08, tz, 0.035, 0.035, 0.035, br);
  // on the table: lamp, celestial globe, books
  cyl(1.85, 0.78, 7.94, 0.07, 0.06, 0.02, br); cyl(1.85, 0.8, 7.94, 0.01, 0.01, 0.25, br); add(new T.CylinderGeometry(0.075, 0.13, 0.17, 32, 1, true), new T.MeshBasicMaterial({ color: new T.Color(1.6, 1.15, 0.65), side: T.DoubleSide }), 1.85, 1.12, 7.94);
  cyl(2.75, 0.78, 7.93, 0.075, 0.03, 0.05, wd); const globe = part(2.75, 0.97, 7.93, () => { ball(2.75, 0.97, 7.93, 0.125, 0.125, 0.125, mat(0xffffff, { map: tex(heavens()) })); stars(); }, true); const q = torus(T, k, 2.75, 0.97, 7.93, 0.15, 0.006, br); q.rotation.set(0, 0.5, 0); torus(T, k, 2.75, 0.97, 7.93, 0.15, 0.006, br);
  function stars() { for (let i = 0; i < 26; i++) { const a = i * 2.4, y = 1 - 2 * (i + 0.5) / 26, r = Math.sqrt(1 - y * y); ball(2.75 + Math.cos(a) * r * 0.125, 0.97 + y * 0.125, 7.93 + Math.sin(a) * r * 0.125, 0.005, 0.005, 0.005, gold); } }
  // A push, and it goes round slower and slower: two and a half times in all.
  use({ id: 'globe', icon: 'globe', zh: () => '轉星球儀', at: [2.75, 0.97, 7.93], size: 0.15, steps: 1, long: 9, stay: 0.3, sound: () => 'slide', hand: t => [2.75 - 0.1 + 0.18 * smooth(t, 0, 0.3), 0.99, 7.93 - 0.13], run: t => { globe.rotation.y = 15.708 * (1 - (1 - t / 9) ** 3); } });
  [[0xe8dcc0], [0x7c2f2a], [0xb98f45]].forEach(([col], i) => { const b = box(2.28, 0.78 + i * 0.035, 7.93, 0.28, 0.033, 0.2, mat(col)); b.rotation.y = i * 0.13 - 0.1; });
}
