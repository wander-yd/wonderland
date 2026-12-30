// Metachan 房間的佈置：楓庭茶室。
// Maple tea room: an indoor maple, plants, and a small table with cake for two.
import { curtainShapes } from '../curtains/cloth.js';
import { shapeKit, no } from '../room/kit.js';
import { F, ZC, Z0, Z1, roof, quad, lining, daybed, pouf, round, tube } from './parts.js';
export const id = 'maple', zh = '楓庭茶室';
export const blocks = [{ r: [0.13, 5.6, 1.12, 2.5], h: 0.5 }, { r: [1.6, 5.62, 0.62, 0.62], h: 1.6, round: true }, { r: [2.12, 7.24, 0.7, 0.7], h: 0.72, round: true }, { r: [2.97, 7.49, 0.42, 0.42], h: 0.45 }, { r: [1.56, 7.45, 0.42, 0.42], h: 0.45 }];
export const seats = [{ at: [0.75, 5.98], h: 0.56, facing: 0, look: [0, 4.55, 7.1], pose: 'lie', zh: '床' }, { at: [3.18, 7.7], h: 0.45, facing: -1.75, look: [0.3, 4.0, 7.3], pose: 'sit', zh: '茶桌' }];
// Metachan sits at the west side of the tea table; the east seat is yours. The table is in the way of getting up, so she stands on the rug.
export const metachan = { at: [1.77, 7.66], facing: 1.75, h: 0.45, wide: 0.42, deep: 0.42, step: 0, y: 0.012, block: [1.5, 7.4, 0.55, 0.55], stand: { at: [3.55, 6.75], other: [4.15, 6.6], facing: Math.PI / 2 } };
const W = [1, 0.78, 0.52];
export const lamps = [{ at: [2.47, 1.85, 7.55], p: 1.5, c: W, k: 'paper' }, { at: [3.9, 2.5, ZC], p: 1.5, c: W, k: 'none' }, { at: [2.3, 0.35, 5.95], p: 0.35, c: W, k: 'none' }, { at: [0.75, 1.9, ZC], p: 0.45, c: W, k: 'none' }];
export const fill = [0.36, 0.3, 0.23];               // light from all round, for the small things in props()
// 窗簾，可以拉上（src/curtains）。改完跑 npm run bake。
export const curtains = [{ id: 'maple', along: 'z', at: 0.235, room: 1, x: [5.67, 8.03], y: [0.58, 2.22], lean: 0.17, open: 0.4, deep: 0.026, mat: 'linen', wall: 0.105, reach: 1.6, cols: [0xfffaf0, 0xf1e8d6], rod: 0xc79a4e }];
export function build(s) {
  const k = shapeKit(s), { box, puff, legs } = k, wh = 0xf6efe0, mp = 0xc98d56;
  quad(s, [[0.12, F + 0.012, Z0], [5.03, F + 0.012, Z0], [5.03, F + 0.012, Z1], [0.12, F + 0.012, Z1]], [0, 1, 0], 'floor', 0xc99664, { cell: 0.2 });
  for (const d of ['n', 's']) { lining(s, d, 0.13, 5.03, 0, null, 'plaster', 0xf3ecd9); const z = d === 'n' ? Z0 : Z1, e = d === 'n' ? 1 : -1; for (let y = 0; y < 0.98; y += 0.16) box(1.25, y, Math.min(z, z + e * 0.025), 5.03, y + 0.148, Math.max(z, z + e * 0.025), 'timber', 0xb9c4a2, no); box(1.25, 0.96, Math.min(z, z + e * 0.09), 5.03, 0.99, Math.max(z, z + e * 0.09), 'oak', mp, no); }
  daybed(s, k, mp, 0xfaf6ea, 0x93a57c, [[6.02, 0xffffff, 0.3, 0.42], [6.12, 0xd08a45, 0.2, 0.74]]);
  // sheer curtains at the window
  for (const c of curtains) curtainShapes(s, c);
  // lawn-green rug on the open floor, tea table, two seats without backs
  round(s, 3.55, 6.75, 0.95, 'wool', 0x8ba36a, 0.03);
  s.lathe(2.47, 7.59, [[0.2, F + 0.012], [0.18, F + 0.04], [0.03, F + 0.07], [0.03, F + 0.68], [0.12, F + 0.69], [0.36, F + 0.69], [0.36, F + 0.72], [0.18, F + 0.72], [0.001, F + 0.72]], 'oak', 0xf0e2c8, 36);
  pouf(k, 3.18, 7.7, 0.21, 0.45, 0xd08a45, s); pouf(k, 1.77, 7.66, 0.21, 0.45, 0xf6ecd6, s);
  // the maple's tub
  s.lathe(1.92, 5.95, [[0.2, F + 0.012], [0.26, F + 0.4], [0.23, F + 0.4], [0.22, F + 0.36], [0.001, F + 0.36]], 'plain', 0xe8dcc4, 32);
}
export function props(T, k) {
  const { mat, add, cyl, ball, box, G, pot, cup } = k, F3 = 3, bark = mat(0x7a5a42);
  // maple: branches first, then leaves around their ends
  let sd = 11; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, tips = [];
  const B = [1.92, 0.36, 5.95]; tube(T, k, [B, [1.97, 0.9, 6.0], [1.92, 1.4, 6.02], [2.0, 1.75, 6.06]], 0.032, bark, 20);
  const inside = p => { p[0] = Math.min(3.1, Math.max(1.35, p[0])); p[2] = Math.max(5.72, p[2]); p[1] = Math.min(roof(p[0]) - 0.25, p[1]); return p; };
  for (let i = 0; i < 13; i++) { const a = i * 2.4, r = 0.45 + rnd() * 0.4, y0 = 1.05 + i * 0.055, s0 = [1.95, y0, 6.02], e = inside([1.98 + Math.cos(a) * r, y0 + 0.55 + rnd() * 0.45, 6.08 + Math.sin(a) * r * 0.75]), m = [(s0[0] + e[0]) / 2, y0 + 0.2, (s0[2] + e[2]) / 2]; tube(T, k, [s0, m, e], 0.011, bark, 12); tips.push(e, [(m[0] + e[0]) / 2, (m[1] + e[1]) / 2 + 0.05, (m[2] + e[2]) / 2]); }
  // five-pointed leaves as one mesh per colour
  const sh = new T.Shape(), P = 5; for (let i = 0; i <= P * 2; i++) { const a = -2.35 + i / (P * 2) * 4.7 + Math.PI / 2, r = i % 2 ? [0, 1, 0, 0.92, 0, 0.92, 0, 1][i] ?? 0.8 : 0.36, x = Math.cos(a) * r, y = Math.sin(a) * r; i ? sh.lineTo(x, y) : sh.moveTo(x, y); } sh.closePath();
  const leaf = new T.ShapeGeometry(sh); [0xd9632e, 0xe88b35, 0xc4452c, 0xf0ab48].forEach((col, q) => { const m = mat(col, { side: T.DoubleSide, emissive: col, emissiveIntensity: 0.16 }); for (let i = 0; i < 190; i++) { const t = tips[(i * 4 + q) % tips.length], p = inside([t[0] + (rnd() - 0.5) * 0.42, t[1] + (rnd() - 0.5) * 0.3, t[2] + (rnd() - 0.5) * 0.4]), l = add(leaf, m, ...p); l.scale.setScalar(0.036 + rnd() * 0.022); l.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6); } });
  for (let i = 0; i < 9; i++) { const l = add(leaf, mat([0xd9632e, 0xe88b35][i % 2], { side: T.DoubleSide }), 2.0 + rnd() * 1.1, 0.036, 5.8 + rnd() * 0.8); l.scale.setScalar(0.045); l.rotation.set(-Math.PI / 2, 0, rnd() * 6); }
  // cake stand, strawberry cake with one slice out, tea for two
  const wt = mat(0xfaf6ee), cr = mat(0xfffbf2), red = mat(0xd23a34, { emissive: 0xd23a34, emissiveIntensity: 0.12 }), sp = mat(0xecc98a), gold = mat(0xd9ae55), y = 0.72, X = 2.45, Z = 7.62;
  cyl(X, y, Z, 0.07, 0.02, 0.05, wt); cyl(X, y + 0.05, Z, 0.02, 0.02, 0.04, wt); cyl(X, y + 0.09, Z, 0.15, 0.155, 0.01, wt);
  const wedge = (h, m, y0, r = 0.12) => { const q = add(new T.CylinderGeometry(r, r, h, 40, 1, false, 2.0, 5.4), m, X, y0 + h / 2, Z); return q; }; wedge(0.035, sp, y + 0.1, 0.117); wedge(0.012, cr, y + 0.135); wedge(0.035, sp, y + 0.147, 0.117); wedge(0.022, cr, y + 0.182);
  for (const a of [2.0, 2.0 + 5.4]) { const w = add(new T.PlaneGeometry(0.12, 0.1), mat(0xf4dfb4, { side: T.DoubleSide }), X + Math.sin(a) * 0.06, y + 0.15, Z + Math.cos(a) * 0.06); w.rotation.y = a + Math.PI / 2 + Math.PI; }
  for (let i = 0; i < 7; i++) { const a = 2.25 + i * 0.8; ball(X + Math.sin(a) * 0.085, y + 0.222, Z + Math.cos(a) * 0.085, 0.018, 0.024, 0.018, red); }
  for (const [px, pz] of [[2.7, 7.55], [2.21, 7.5]]) { cyl(px, y, pz, 0.06, 0.07, 0.008, wt); cup(px, y + 0.008, pz, mat(0xffffff)); } pot(2.6, y, 7.8, wt, 0.9);
  // plants on the ledge and hanging
  const gr = mat(0x6f9455, { side: T.DoubleSide }), gd = mat(0x4f7a48, { side: T.DoubleSide }), tp = mat(0xc77f55);
  const bush = (x, y0, z, r, n, m, drop = 0) => { for (let i = 0; i < n; i++) { const a = i * 2.4, u = rnd(), q = add(new T.SphereGeometry(1, 8, 6), i % 3 ? m : gd, x + Math.cos(a) * r * u, y0 + rnd() * r * 1.2 - drop * u * u, z + Math.sin(a) * r * u); q.scale.set(0.035, 0.008, 0.02); q.rotation.set(rnd() * 2, a, rnd() * 2); } };
  for (const [x, z, r] of [[3.35, 8.06, 0.09], [3.7, 8.07, 0.07], [4.3, 5.64, 0.09], [3.6, 5.64, 0.07]]) { cyl(x, 0.99, z, 0.045, 0.06, 0.1, x === 3.7 ? wt : tp); bush(x, 1.1, z > 7 ? z - 0.03 : z + 0.03, r, 60, gr); }
  for (const [x, z, h] of [[3.0, 7.8, 2.35]]) { cyl(x, h, z, 0.07, 0.1, 0.12, wt); for (let i = 0; i < 3; i++) { const a = i * 2.094; tube(T, k, [[x + Math.cos(a) * 0.1, h + 0.12, z + Math.sin(a) * 0.1], [x + Math.cos(a) * 0.05, h + 0.4, z + Math.sin(a) * 0.05], [x, roof(x) - 0.02, z]], 0.003, wt, 6); } bush(x, h + 0.12, z, 0.2, 170, gr, 0.75); }
}
