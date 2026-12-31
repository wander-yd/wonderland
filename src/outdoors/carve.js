// 把一塊石頭一刀一刀削出來：平的面、斜的邊、上面蓋着的雪。
// Rock as a sculptor makes it: a block, cut flat by a few planes, then every sharp edge taken off by a narrow plane of its own. That narrow side catches the light, and that is what makes stone look hard and heavy
// instead of like crumpled paper. Everything here is a convex body: planes in, faces out. No three.js.
//
//   carve(planes, bevel)     planes: [nx, ny, nz, d], the body is where n . p <= d     gives [{ n, ring: [[x, y, z], ...], edge }]
//   triangles(faces, put)    put(p, n, face) for every corner
//   snowOn(ring, thick, put, over)  a soft cushion on a flat top: put(p, n)
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = v => { const l = Math.hypot(...v) || 1; return v.map(c => c / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], EPS = 1e-6;

function cutOut(planes, size = 20) {
  let faces = []; for (let k = 0; k < 3; k++) for (const s of [-1, 1]) { const n = [0, 0, 0], u = [0, 0, 0]; n[k] = s; u[(k + 1) % 3] = 1; const v = cross(n, u); faces.push({ n, from: -1, ring: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => n.map((c, i) => size * (c + a * u[i] + b * v[i]))) }); }
  planes.forEach(([a, b, c, d], from) => {
    const n = [a, b, c], next = [], rim = [];
    for (const f of faces) {
      const out = f.ring.map(p => dot(n, p) - d); if (out.every(v => v <= EPS)) { next.push(f); continue; } const ring = [];
      f.ring.forEach((p, i) => { const j = (i + 1) % f.ring.length, q = f.ring[j], s = out[i], t = out[j]; if (s <= EPS) ring.push(p); if (s <= EPS !== t <= EPS) { const k = s / (s - t), m = p.map((v, w) => v + (q[w] - v) * k); ring.push(m); rim.push(m); } });
      if (ring.length > 2) next.push({ ...f, ring });
    }
    if (rim.length) {                                                      // the new side, its corners in order round its middle
      const m = [0, 1, 2].map(i => rim.reduce((s, p) => s + p[i], 0) / rim.length), u = unit(cross(n, Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), v = cross(n, u), turn = p => Math.atan2(dot([p[0] - m[0], p[1] - m[1], p[2] - m[2]], v), dot([p[0] - m[0], p[1] - m[1], p[2] - m[2]], u));
      const ring = []; for (const p of rim.map(p => [turn(p), p]).sort((p, q) => p[0] - q[0]).map(p => p[1])) if (!ring.some(q => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 1e-4)) ring.push(p); if (ring.length > 2) next.push({ n, from, ring });
    }
    faces = next;
  });
  return faces;
}
export function carve(planes, bevel = 0) {
  planes = planes.map(([a, b, c, d]) => { const l = Math.hypot(a, b, c); return [a / l, b / l, c / l, d / l]; }); if (!bevel) return cutOut(planes).map(f => ({ ...f, edge: false }));
  const faces = cutOut(planes), more = [], key = p => p.map(v => Math.round(v * 2000)).join();
  const had = new Map(); for (const f of faces) f.ring.forEach((p, i) => { const q = f.ring[(i + 1) % f.ring.length], [a, b] = [key(p), key(q)], k = a < b ? a + '|' + b : b + '|' + a, o = had.get(k); if (!o) { had.set(k, { f, p, q }); return; } if (dot(o.f.n, f.n) > 0.8) return; const n = unit(o.f.n.map((v, w) => v + f.n[w])); more.push([...n, Math.max(dot(n, p), dot(n, q)) - bevel]); });
  return cutOut([...planes, ...more]).map(f => ({ ...f, edge: f.from >= planes.length }));
}
export function triangles(faces, put) { for (const f of faces) for (let i = 1; i + 1 < f.ring.length; i++) for (const p of [f.ring[0], f.ring[i], f.ring[i + 1]]) put(p, f.n, f); }

// Snow that lies on a flat top hangs over its rim a little and is round everywhere. The ring goes round as carve() gives it, seen from above against the clock.
export function snowOn(ring, thick, put, over = 0.04) {
  const n = ring.length, m = [0, 1, 2].map(i => ring.reduce((s, p) => s + p[i], 0) / n), away = ring.map((p, i) => { const a = ring[(i + n - 1) % n], b = ring[(i + 1) % n], u = unit([p[0] - a[0], 0, p[2] - a[2]]), v = unit([b[0] - p[0], 0, b[2] - p[2]]), w = unit([-(u[2] + v[2]), 0, u[0] + v[0]]); return dot(w, [p[0] - m[0], 0, p[2] - m[2]]) < 0 ? w.map(c => -c) : w; });
  const rows = [[over * 0.6, -0.07, 0.9, -0.3], [over * 1.5, thick * 0.4, 1, 0.25], [-thick * 0.45, thick * 0.92, 0.45, 1]].map(([o, y, side, up]) => ring.map((p, i) => [[p[0] + away[i][0] * o, p[1] + y, p[2] + away[i][2] * o], unit([away[i][0] * side, up, away[i][2] * side])])), top = [[m[0], m[1] + thick, m[2]], [0, 1, 0]];
  const tri = (...c) => { for (const [p, q] of c) put(p, q); };
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; for (let r = 0; r < 2; r++) { const [a, b, c, d] = [rows[r][i], rows[r][j], rows[r + 1][j], rows[r + 1][i]]; tri(a, b, c); tri(a, c, d); } tri(rows[2][i], rows[2][j], top); }
}
