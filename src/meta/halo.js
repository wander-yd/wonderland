// Metachan 房間的佈置：天光。
// Quiet light: pale alder, a bed in an arch under the window, a ring of light over open floor.
import { shapeKit, no } from '../room/kit.js';
import { F, ZC, Z0, Z1, roof, quad, lining, cross, daybed, pouf, round, torus, tube } from './parts.js';
export const id = 'halo', zh = '天光';
export const blocks = [{ r: [0.13, 5.6, 1.12, 2.5], h: 0.5 }, { r: [1.45, 7.79, 3.0, 0.33], h: 0.49 },
  { r: [1.24, 5.57, 0.1, 0.28], h: 2.6 }, { r: [1.24, 7.85, 0.1, 0.28], h: 2.6 }, { r: [1.24, 5.57, 0.1, 2.56], y: 2.35, h: 0.7 }];
// Metachan's own stool, in front of the arch: she faces the door, with room around her for open wings.
export const metachan = { at: [1.95, 6.85], facing: Math.PI / 2, h: 0.45, wide: 0.42, deep: 0.42, step: 0.36, y: 0.012, block: [1.72, 6.55, 0.9, 0.6] };
export const seats = [{ at: [0.75, 5.98], h: 0.56, facing: 0, look: [0, 4.55, 7.1], pose: 'lie', zh: '床' }, { at: [3.8, 7.9], h: 0.49, facing: -2.5, look: [0.6, 4.15, 6.5], pose: 'sit', zh: '長凳' }];
const SUN = [1, 0.86, 0.66], DAY = [0.86, 0.92, 1];
export const lamps = [
  ...[1.8, 2.8, 3.8, 4.7].flatMap(x => [5.8, 7.9].map(z => ({ at: [x, 2.72, z], p: 0.42, c: SUN, k: 'none' }))),
  { at: [3.1, 1.98, ZC], p: 0.75, c: SUN, k: 'none' }, { at: [0.7, 2.2, 5.95], p: 0.4, c: SUN, k: 'none' }, { at: [0.7, 2.2, 7.75], p: 0.4, c: SUN, k: 'none' }];
export const fill = [0.36, 0.33, 0.29];               // light from all round, for the small things in props()
const HW = 1.0, SP = 1.35;
const edge = z => SP + Math.sqrt(Math.max(0, HW * HW - (z - ZC) ** 2));
export function build(s) {
  const k = shapeKit(s), { box, puff, legs } = k, al = 0xe0c49c, pale = 0xf0e4cf;
  quad(s, [[0.12, F + 0.012, Z0], [5.03, F + 0.012, Z0], [5.03, F + 0.012, Z1], [0.12, F + 0.012, Z1]], [0, 1, 0], 'floor', 0xd9c09a, { cell: 0.2 });
  // upright boards, with a ledge that hides the light
  for (const d of ['n', 's']) {
    const z = d === 'n' ? Z0 : Z1, e = d === 'n' ? 1 : -1; lining(s, d, 1.3, 5.03, 0, 2.5, 'plaster', 0xd3b387, { cell: 0.14 }); lining(s, d, 1.3, 5.03, 2.5, null, 'plaster', 0xfaf3e6);
    for (let x = 1.42; x < 5; x += 0.12) { const a = Math.min(z + e * 0.012, z + e * 0.03), b = Math.max(z + e * 0.012, z + e * 0.03); box(x, 0.02, a, x + 0.03, 2.5, b, 'timber', 0xe9d1ab, { shade: false, cell: 0.25 }); }
    const a = Math.min(z, z + e * 0.1), b = Math.max(z, z + e * 0.1); box(1.3, 2.5, a, 5.03, 2.54, b, 'timber', pale, no);
  }
  cross(s, 1.24, 1.34, HW, edge, 'plaster', 0xfbf5e9, 0xf6e6c8);
  lining(s, 'n', 0.13, 1.24, 0, null, 'plaster', 0xfaf3e6); lining(s, 's', 0.13, 1.24, 0, null, 'plaster', 0xfaf3e6);
  daybed(s, k, al, 0xfbfaf5, 0xf1ece0, [[6.02, 0xffffff, 0.3, 0.42], [6.12, 0xe9d9b2, 0.2, 0.72]]);
  puff(0.12, 0.36, 7.35, 1.25, 0.57, 7.85, 'wool', 0xd9bd7c, 8, 14);
  round(s, 3.1, ZC, 0.92, 'wool', 0xf7f1e4, 0.03); 
  // long bench on the south side, and a seat without a back
  legs(1.5, 7.82, 4.4, 8.1, 0, 0.38, 0.05, al); box(1.45, 0.38, 7.79, 4.45, 0.42, 8.12, 'oak', 0xecd6b0);
  pouf(k, 1.95, 6.85, 0.21, 0.45, 0xf4ecdc, s);
  puff(3.3, 0.41, 7.8, 4.3, 0.49, 8.1, 'wool', 0xf4ecdc, 6, 12);
}
export function props(T, k) {
  const { mat, add, cyl, ball, box } = k, gold = mat(0xd9ae55, { roughness: 0.35 }), glow = new T.MeshBasicMaterial({ color: new T.Color(2.6, 2.15, 1.35) }), white = mat(0xf7f3ea);
  const pts = [[1.35, 0.02, ZC - HW]]; for (let y = 0.3; y < SP; y += 0.35) pts.push([1.35, y, ZC - HW]); for (let i = 0; i <= 24; i++) { const a = Math.PI * (1 - i / 24); pts.push([1.35, SP + Math.sin(a) * HW, ZC + Math.cos(a) * HW]); } for (let y = SP - 0.35; y > 0.1; y -= 0.35) pts.push([1.35, y, ZC + HW]); pts.push([1.35, 0.02, ZC + HW]);
  tube(T, k, pts, 0.013, gold, 200);
  // the ring lamp
  torus(T, k, 3.1, 2.12, ZC, 0.42, 0.02, glow); torus(T, k, 3.1, 2.14, ZC, 0.42, 0.024, gold);
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; tube(T, k, [[3.1 + Math.cos(a) * 0.42, 2.14, ZC + Math.sin(a) * 0.42], [3.1 + Math.cos(a) * 0.2, 2.8, ZC + Math.sin(a) * 0.2], [3.1, roof(3.1), ZC]], 0.003, gold, 12); }
  // on the bench: candles, a jar with bare branches
  const wax = mat(0xfbf3df), fl = new T.MeshBasicMaterial({ color: new T.Color(2.6, 1.7, 0.7) });
  for (const [x, h] of [[2.75, 0.2], [2.88, 0.13], [2.63, 0.1]]) { cyl(x, 0.42, 7.97, 0.045, 0.05, 0.012, gold); cyl(x, 0.432, 7.97, 0.026, 0.026, h, wax); ball(x, 0.432 + h + 0.03, 7.97, 0.009, 0.026, 0.009, fl); }
  const jar = add(new T.LatheGeometry([[0.05, 0], [0.1, 0.07], [0.1, 0.16], [0.045, 0.25], [0.055, 0.28]].map(p => new T.Vector2(...p)), 32), white, 1.85, 0.42, 7.96); white.side = T.DoubleSide;
  const twig = mat(0xb59a78), bud = mat(0xfffaf0);
  for (let i = 0; i < 8; i++) { const a = i * 2.4, dx = Math.cos(a) * 0.26, dz = -Math.abs(Math.sin(a)) * 0.22 + 0.04, h = 0.6 + (i % 3) * 0.16, X = 1.85, Y = 0.66, Z = 7.96; tube(T, k, [[X, Y, Z], [X + dx * 0.35, Y + h * 0.5, Z + dz * 0.3], [X + dx, Y + h, Z + dz]], 0.004, twig, 14); for (let j = 1; j < 7; j++) { const t = 0.35 + j * 0.1; ball(X + dx * t * t + Math.sin(i + j) * 0.03, Y + h * t, Z + dz * t * t, 0.013, 0.018, 0.013, bud); } }
}
