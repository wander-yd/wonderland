// 把一圈一圈的輪廓連成光滑的形狀，洗手盆和馬桶都用它。
// A smooth skin over rings of points, for porcelain. No three.js here, so the bake can light it.
import { rgb } from '../shapes.js';

// An egg-shaped ring round [x, z], half as wide as a; front and back: how far it reaches towards +z and -z. k: 2 is an ellipse, more is squarer.
export function egg(x, z, a, front, back = front, k = 2, n = 36) {
  const e = v => Math.sign(v) * Math.abs(v) ** (2 / k); return Array.from({ length: n }, (_, i) => { const t = i / n * Math.PI * 2, s = Math.sin(t); return [x + a * e(Math.cos(t)), z + (s > 0 ? front : back) * e(s)]; });
}
// rings: [{ y, ring }] in the order that keeps the outside on the outside: upwards on the outside, inwards over the rim, downwards within. shut: closes the last ring in its middle; fine: with two more rings on the way there, for a wide flat top.
// as: [normal, shift], for a side that shows only when the piece has moved: its light is worked out as if it faced that way there.
export function loft(s, rings, mat, color, { shut = false, open = 0.03, as = null, fine = false } = {}) {
  if (fine) { const { y, ring } = rings.at(-1), m = [0, 1].map(k => ring.reduce((v, p) => v + p[k], 0) / ring.length); rings = [...rings, ...[0.66, 0.33].map(t => ({ y, ring: ring.map(p => p.map((v, k) => m[k] + (v - m[k]) * t)) }))]; }
  const g = s.group(mat), first = g.pos.length / 3, n = rings[0].ring.length, tint = rgb(color), P = rings.map(({ y, ring }) => ring.map(([x, z]) => [x, y, z])), sub = (a, b) => a.map((v, i) => v - b[i]);
  P.forEach((row, j) => row.forEach((p, i) => {
    const up = sub(P[Math.min(P.length - 1, j + 1)][i], P[Math.max(0, j - 1)][i]), on = sub(row[(i + 1) % n], row[(i + n - 1) % n]), c = [up[1] * on[2] - up[2] * on[1], up[2] * on[0] - up[0] * on[2], up[0] * on[1] - up[1] * on[0]], l = Math.hypot(...c) || 1, nor = c.map(v => v / l);
    g.pos.push(...p); g.nor.push(...as?.[0] ?? nor); g.uv.push(p[0], p[2]); g.col.push(...tint); g.mid.push(...p.map((v, q) => v + (as ? as[1][q] : nor[q] * open)));
  }));
  for (let j = 0; j + 1 < P.length; j++) for (let i = 0; i < n; i++) { const a = first + j * n + i, b = first + j * n + (i + 1) % n; g.idx.push(a, a + n, b + n, a, b + n, b); }
  if (shut) { const row = P.at(-1), last = first + (P.length - 1) * n, c = g.pos.length / 3, m = [0, 1, 2].map(k => row.reduce((v, p) => v + p[k], 0) / n); g.pos.push(...m); g.nor.push(0, shut === 'down' ? -1 : 1, 0); g.uv.push(m[0], m[2]); g.col.push(...tint); g.mid.push(m[0], m[1] + (shut === 'down' ? -open : open), m[2]); for (let i = 0; i < n; i++) g.idx.push(last + i, c, last + (i + 1) % n); }
}
