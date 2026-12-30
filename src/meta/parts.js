// Metachan 房間三種佈置共用的零件。
// Shared pieces for Metachan's three looks. Room: x 0.12-5.03, z 5.57-8.13.
import { rgb } from '../shapes.js';
export const F = 3, no = { shade: false }, ZC = 6.85, Z0 = 5.57, Z1 = 8.13;
export const roof = x => 2.6 + x * 0.36;
// a quad that always looks towards n
export function quad(s, p, n, mat, col, o = {}) {
  const u = p[1].map((v, i) => v - p[0][i]), v = p[3].map((q, i) => q - p[0][i]), c = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  s.face(...(c[0] * n[0] + c[1] * n[1] + c[2] * n[2] < 0 ? [p[1], p[0], p[3], p[2]] : p), mat, col, o);
}
// lining along a long wall, up to a level line or to the roof
export function lining(s, side, x0, x1, y0, y1, mat, col, o = {}) {
  const z = side === 'n' ? Z0 + 0.012 : Z1 - 0.012, n = [0, 0, side === 'n' ? 1 : -1], top = x => y1 ?? roof(x);
  quad(s, [[x0, F + y0, z], [x1, F + y0, z], [x1, F + top(x1), z], [x0, F + top(x0), z]], n, mat, col, { cell: 0.14, ...o });
}
// a wall across the room at x0..x1 with an opening; edge(z) is the opening's top, or null outside it
export function cross(s, x0, x1, hw, edge, mat, col, inner) {
  const zs = []; const N = 44; for (let i = 0; i <= N; i++) zs.push(ZC - hw + 2 * hw * i / N);
  const top0 = roof(x0), top1 = roof(x1), tint = rgb(col);
  for (const [a, b] of [[Z0, ZC - hw], [ZC + hw, Z1]]) {
    quad(s, [[x1, F, a], [x1, F, b], [x1, F + top1, b], [x1, F + top1, a]], [1, 0, 0], mat, col, { cell: 0.14 });
    quad(s, [[x0, F, a], [x0, F, b], [x0, F + top0, b], [x0, F + top0, a]], [-1, 0, 0], mat, col, { cell: 0.2 });
    s.occluders.push({ lo: [x0, F, a], hi: [x1, F + top0, b], col: tint });
  }
  for (const [z, d] of [[ZC - hw, 1], [ZC + hw, -1]]) quad(s, [[x0, F, z], [x1, F, z], [x1, F + edge(z), z], [x0, F + edge(z), z]], [0, 0, d], mat, inner ?? col, { cell: 0.12 });
  for (let i = 0; i < N; i++) {
    const a = zs[i], b = zs[i + 1], ya = edge(a), yb = edge(b);
    quad(s, [[x1, F + ya, a], [x1, F + yb, b], [x1, F + top1, b], [x1, F + top1, a]], [1, 0, 0], mat, col, { cell: 0.2 });
    quad(s, [[x0, F + ya, a], [x0, F + yb, b], [x0, F + top0, b], [x0, F + top0, a]], [-1, 0, 0], mat, col, { cell: 0.2 });
    quad(s, [[x0, F + ya, a], [x1, F + ya, a], [x1, F + yb, b], [x0, F + yb, b]], [0, -1, 0], mat, inner ?? col, { cell: 0.2 });
    s.occluders.push({ lo: [x0, F + Math.max(ya, yb), a], hi: [x1, F + top0, b], col: tint });
  }
}
export function daybed(s, k, base, sheet, cover, pillows) {
  const { box, puff } = k;
  box(0.13, 0, 5.6, 1.2, 0.3, 8.1, 'timber', base); 
  puff(0.15, 0.27, 5.63, 1.21, 0.5, 8.07, 'linen', sheet, 9, 16);
  s.cover(F + 0.5, () => puff(0.13, 0.32, 6.5, 1.24, 0.545, 8.1, 'wool', cover, 9, 18));
  pillows.forEach(([z, c, w = 0.28, x = 0.45], i) => puff(x - 0.2, 0.46, z - w, x + 0.32, 0.7 - i * 0.02, z + w * 0.7, i % 2 ? 'wool' : 'linen', c, 3.6, 12));
}
export function pouf(k, x, z, r, h, c, s) { s.lathe(x, z, [[r * 0.93, F + 0.013], [r, F + 0.06], [r, F + h - 0.07], [r * 0.95, F + h - 0.025], [r * 0.8, F + h], [0.001, F + h + 0.008]], 'wool', c, 40); }
// round rug
export function round(s, x, z, r, mat, col, y = 0.02) { s.lathe(x, z, [[r, F + 0.012], [r, F + y], [r * 0.66, F + y], [r * 0.33, F + y], [0.001, F + y]], mat, col, 48); }
export function torus(T, k, x, y, z, r, t, m, tip = 0) { const q = k.add(new T.TorusGeometry(r, t, 12, 72), m, x, y, z); q.rotation.x = Math.PI / 2 + tip; return q; }
export function tube(T, k, pts, r, m, n = 80) { const q = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], F + p[1], p[2]))), n, r, 8), m); k.G.add(q); return q; }
