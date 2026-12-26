// node tools/crown.mjs : lays a smooth piece over the top of the head where a model's hair ends in a knot of tiny folded triangles, which show as
// specks from above. Done once for the files below (marked `crown`); a new head of hair with specks on its crown can be added to the list. Then npm run pack.
import { readFileSync, writeFileSync } from 'node:fs';
const LIST = [['src/lotus/six/her.json', 0.032], ['src/lotus/six/her-gown.json', 0.032], ['src/metachan/base.json', 0.024]];      // file, radius of the piece in metres
const RINGS = 10, WAYS = 40, LIP = 0.0003;
const open = s => { const b = Buffer.from(s, 'base64'); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); }, shut = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');

// Least squares: the coefficients c with sum(c[k] * row[k]) nearest to y.
function fit(rows, ys) {
  const n = rows[0].length, A = Array.from({ length: n }, (_, i) => [...Array.from({ length: n }, (_, j) => rows.reduce((s, r) => s + r[i] * r[j], 0)), rows.reduce((s, r, q) => s + r[i] * ys[q], 0)]);
  for (let i = 0; i < n; i++) { let p = i; for (let j = i; j < n; j++) if (Math.abs(A[j][i]) > Math.abs(A[p][i])) p = j; [A[i], A[p]] = [A[p], A[i]]; for (let j = 0; j < n; j++) if (j !== i) { const f = A[j][i] / A[i][i]; for (let k = i; k <= n; k++) A[j][k] -= f * A[i][k]; } }
  return A.map((r, i) => r[n] / r[i]);
}

for (const [file, R] of LIST) {
  const data = JSON.parse(readFileSync(file)); if (data.crown) { console.log(file, 'is done'); continue; }
  const p = data.parts.find(q => q.name === 'hair'), packed = new Uint16Array(open(p.pos)), n = packed.length / 3, Index = n < 65536 ? Uint16Array : Uint32Array, idx = new Index(open(p.idx)), P = i => [0, 1, 2].map(c => p.lo[c] + packed[i * 3 + c] / 65535 * (p.hi[c] - p.lo[c])), pts = Array.from({ length: n }, (_, i) => P(i));
  const top = pts.reduce((a, b) => b[1] > a[1] ? b : a), [cx, cy, cz] = top, near = []; for (let t = 0; t < idx.length; t += 3) { const T = [0, 1, 2].map(k => pts[idx[t + k]]); if (T.some(v => Math.hypot(v[0] - cx, v[2] - cz) < R * 2 && v[1] > cy - 0.05)) near.push([t, T]); }
  // The highest hair over a spot, and the corner of it that lies nearest.
  const over = (x, z) => { let y = -Infinity, at = 0; for (const [t, [a, b, c]] of near) { const d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]); if (Math.abs(d) < 1e-14) continue; const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d, v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d; if (u < 0 || v < 0 || u + v > 1) continue; const h = u * a[1] + v * b[1] + (1 - u - v) * c[1]; if (h > y) { y = h; at = idx[t]; } } return [y, at]; };
  const row = (x, z) => { x /= R; z /= R; const r = x * x + z * z; return [1, x, z, x * x, z * z, x * z, r * r, r * x, r * z]; }, rows = [], ys = [];
  for (let k = 0; k < 10; k++) for (let j = 0; j < WAYS; j++) { const r = R * (0.85 + k * 0.06), a = j / WAYS * 2 * Math.PI, x = Math.sin(a) * r, z = Math.cos(a) * r, [y] = over(cx + x, cz + z); if (y > cy - 0.05) { rows.push(row(x, z)); ys.push(y); } }
  const c = fit(rows, ys), high = (x, z) => row(x, z).reduce((s, v, i) => s + v * c[i], 0), off = Math.max(...rows.map((r, i) => Math.abs(r.reduce((s, v, k) => s + v * c[k], 0) - ys[i])));
  // The knot goes, down to a centimetre below the new piece.
  const keep = []; let gone = 0; for (let t = 0; t < idx.length; t += 3) { const inside = [0, 1, 2].every(k => { const v = pts[idx[t + k]], x = v[0] - cx, z = v[2] - cz; return Math.hypot(x, z) < R * 0.9 && v[1] > high(x, z) - 0.01; }); if (inside) gone++; else keep.push(idx[t], idx[t + 1], idx[t + 2]); }
  // Its colour, its place in the picture and its bones come from the hair just outside, one corner for all, so that no seam of the picture crosses it.
  const like = over(cx, cz + R * 1.05)[1], add = [], norm = [], more = [], e = 1e-4;
  for (let k = 0; k <= RINGS; k++) for (let j = 0; j < (k ? WAYS : 1); j++) { const r = R * k / RINGS, a = j / WAYS * 2 * Math.PI, x = Math.sin(a) * r, z = Math.cos(a) * r, dx = (high(x + e, z) - high(x - e, z)) / 2 / e, dz = (high(x, z + e) - high(x, z - e)) / 2 / e, l = Math.hypot(dx, 1, dz); add.push([cx + x, high(x, z) + LIP, cz + z]); norm.push(-dx / l, 1 / l, -dz / l); }
  const at = (k, j) => n + (k ? 1 + (k - 1) * WAYS + j % WAYS : 0); for (let k = 0; k < RINGS; k++) for (let j = 0; j < WAYS; j++) { more.push(at(k, j), at(k + 1, j), at(k + 1, j + 1)); if (k) more.push(at(k, j), at(k + 1, j + 1), at(k, j + 1)); }
  const grow = (key, T, w, f) => { const a = new T(open(p[key])), b = new T((n + add.length) * w); b.set(a); for (let i = 0; i < add.length; i++) for (let q = 0; q < w; q++) b[(n + i) * w + q] = f(a, i, q); p[key] = shut(b); }, same = w => (a, i, q) => a[like * w + q];
  const hi = p.hi.map((v, q) => Math.max(v, ...add.map(a => a[q]))); const all = new Uint16Array((n + add.length) * 3); [...pts, ...add].forEach((v, i) => v.forEach((x, q) => { all[i * 3 + q] = Math.round((x - p.lo[q]) / (hi[q] - p.lo[q]) * 65535); })); p.hi = hi; p.pos = shut(all);
  grow('nor', Int8Array, 3, (_, i, q) => Math.round(norm[i * 3 + q] * 127)); grow('uv', Uint16Array, 2, same(2)); grow('col', Uint8Array, 3, same(3)); grow('joint', Uint8Array, 4, same(4)); grow('weight', Uint8Array, 4, same(4));
  p.idx = shut(new (n + add.length < 65536 ? Uint16Array : Uint32Array)([...keep, ...more])); data.crown = true; writeFileSync(file, JSON.stringify(data)); console.log(file, `${gone} triangles out, ${more.length / 3} in, off by at most ${(off * 1000).toFixed(2)} mm at the edge`);
}
