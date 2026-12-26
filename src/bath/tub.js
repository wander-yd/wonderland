// 浴缸的形狀和水龍頭。
// The bathtubs as shapes: a hollow shell with rounded corners, and a tap at one end. No three.js here, so the bake can light it.
// A tub is a line in `furniture` (k: 'tub') in src/layout.js. tap: the end the tap is on, n, s, e or w. The seat in it is a line in `seats`.
import { rgb } from '../shapes.js';
import { FLOOR_Y } from '../layout.js';

const ROUND = 0.2, FLOOR = 0.09;                                     // the radius of the corners, and how thick the bottom is
// The shell from the foot outside, over the rim, down to the bottom inside: [how far in from the edge, how high]. h: up to the rim.
const profile = h => [[0.05, 0], [0.03, 0.04], [0.012, 0.2], [0, h - 0.05], [0.003, h - 0.024], [0.014, h - 0.007], [0.032, h], [0.05, h - 0.007], [0.061, h - 0.024], [0.066, h - 0.06], [0.075, h * 0.66], [0.088, h * 0.44], [0.11, 0.2], [0.14, 0.14], [0.19, 0.105], [0.26, FLOOR], [0.33, FLOOR]];
// How far in from the edge the inside of the tub is, at a height: where the water ends.
export function insetAt(h, y) { const p = profile(h).slice(9); for (let i = 1; i < p.length; i++) if (y >= p[i][1]) { const [a, b] = [p[i - 1], p[i]]; return b[0] + (a[0] - b[0]) * Math.min(1, (y - b[1]) / (a[1] - b[1] || 1)); } return 0.26; }
// Once round a rectangle with round corners: points and the way out of each. The same number for every inset, so that rings can be joined.
export function outline(x0, z0, x1, z1, inset) {
  const r = Math.max(0.05, ROUND - inset), o = [], X0 = x0 + ROUND, X1 = x1 - ROUND, Z0 = z0 + ROUND, Z1 = z1 - ROUND, k = ROUND - inset - r;     // k: under a radius of 5 cm the corner itself moves in
  for (const [cx, cz, from] of [[X1 + k, Z1 + k, 0], [X0 - k, Z1 + k, 1], [X0 - k, Z0 - k, 2], [X1 + k, Z0 - k, 3]]) for (let i = 0; i <= 7; i++) { const a = (from + i / 7) * Math.PI / 2, c = Math.cos(a), s = Math.sin(a); o.push({ x: cx + c * r, z: cz + s * r, c, s }); }
  const cells = [], n = o.length; for (let i = 0; i < n; i++) { const a = o[i], b = o[(i + 1) % n]; cells.push(a); if (i % 8 === 7) { const m = Math.round((from8(i, X1 - X0, Z1 - Z0)) / 0.1); for (let j = 1; j < m; j++) { const t = j / m; cells.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, c: a.c, s: a.s }); } } }
  return cells;
}
const from8 = (i, w, d) => (i >> 3) % 2 ? d : w;                     // how long the straight side after this corner is

export const spoutOf = ({ r: [x, z, w, d], h, tap }) => {
  const [dx, dz] = { n: [0, 1], s: [0, -1], e: [-1, 0], w: [1, 0] }[tap], X = x + w / 2 - dx * (w / 2 - 0.032), Z = z + d / 2 - dz * (d / 2 - 0.032);
  return { at: [X, Z], way: [dx, dz], mouth: [X + dx * 0.17, h + 0.105, Z + dz * 0.17] };
};

// The room there is inside, for hair, ribbons and wings: they stay in it while they hang below the rim.
const basins = new Map();
export function basinOf(f) {
  if (!basins.has(f)) { const { r: [x, z, w, d], h } = f, y = FLOOR_Y[f.f], e = 0.15; basins.set(f, { x0: x + e, z0: z + e, x1: x + w - e, z1: z + d - e, y: y + FLOOR + 0.015, top: y + h + 0.02 }); }
  return basins.get(f);
}

export function tubShapes(s, f, y, white, brass) {
  const { r: [x, z, w, d], h } = f, g = s.group('plain'), tint = rgb(white), p = profile(h), first = g.pos.length / 3;
  const rings = p.map(([i]) => outline(x, z, x + w, z + d, i)), n = rings[0].length;
  p.forEach(([i, up], j) => {
    const a = p[Math.max(0, j - 1)], b = p[Math.min(p.length - 1, j + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), out = (b[1] - a[1]) / l, top = (b[0] - a[0]) / l;
    for (const q of rings[j]) { const nor = [q.c * out, top, q.s * out], at = [q.x, y + up, q.z]; g.pos.push(...at); g.nor.push(...nor); g.uv.push(q.x, q.z); g.col.push(...tint); g.mid.push(...at.map((v, k) => v + nor[k] * 0.03)); }
  });
  for (let j = 0; j + 1 < p.length; j++) for (let i = 0; i < n; i++) { const a = first + j * n + i, b = first + j * n + (i + 1) % n; g.idx.push(a, a + n, b + n, a, b + n, b); }
  const c = g.pos.length / 3, last = first + (p.length - 1) * n; g.pos.push(x + w / 2, y + FLOOR, z + d / 2); g.nor.push(0, 1, 0); g.uv.push(0, 0); g.col.push(...tint); g.mid.push(x + w / 2, y + FLOOR + 0.03, z + d / 2);
  for (let i = 0; i < n; i++) g.idx.push(last + i, c, last + (i + 1) % n);
  // What stops light: a thin bottom and four thin sides, so that it falls into the tub.
  const a = 0.038, b = 0.05, box = (x0, y0, z0, x1, y1, z1) => s.occluders.push({ lo: [x0, y + y0, z0], hi: [x1, y + y1, z1], col: tint }), X = x + w, Z = z + d, t = h - 0.04;
  box(x + 0.15, 0.03, z + 0.15, X - 0.15, FLOOR - 0.03, Z - 0.15); box(x + a, 0.03, z + 0.12, x + b, t, Z - 0.12); box(X - b, 0.03, z + 0.12, X - a, t, Z - 0.12); box(x + 0.12, 0.03, z + a, X - 0.12, t, z + b); box(x + 0.12, 0.03, Z - b, X - 0.12, t, Z - a);
  // The tap: a pillar on the rim, a spout over the water, and a handle on each side.
  const { at: [px, pz], way: [dx, dz] } = spoutOf(f), no = { shade: false }, bar = (u0, u1, v, y0, y1, half) => { const e = [px + dx * u0 + dz * (v - half), px + dx * u1 + dz * (v + half)], q = [pz + dz * u0 + dx * (v - half), pz + dz * u1 + dx * (v + half)]; s.box(Math.min(...e), y + y0, Math.min(...q), Math.max(...e), y + y1, Math.max(...q), 'plain', brass, no); };
  s.lathe(px, pz, [[0.03, y + h - 0.004], [0.03, y + h + 0.008], [0.015, y + h + 0.016], [0.015, y + h + 0.15], [0, y + h + 0.157]], 'plain', brass, 12);
  bar(0, 0.182, 0, h + 0.12, h + 0.142, 0.011); bar(0.158, 0.182, 0, h + 0.105, h + 0.125, 0.012);
  for (const e of [-0.11, 0.11]) { s.lathe(px + dz * e, pz + dx * e, [[0.02, y + h - 0.004], [0.02, y + h + 0.006], [0.01, y + h + 0.012], [0.01, y + h + 0.05], [0.017, y + h + 0.054], [0.017, y + h + 0.064], [0, y + h + 0.067]], 'plain', brass, 10); bar(-0.007, 0.007, e, h + 0.052, h + 0.062, 0.032); }
}
