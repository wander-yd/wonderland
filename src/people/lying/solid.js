// 身體連衣服的外形，做成一格一格的距離表：任何一點離表面多遠、往哪邊出去。
// The body with its clothes as a table of distances: how far a point is from the surface, and which way is out. Made from what is drawn, so new clothes and other people's models need nothing.
//
//   const s = yield* solidOf(corners of triangles, [x0, y0, z0, x1, y1, z1])      s(x, y, z, out) => the distance, below 0 inside; out: the way out
const FAR = 5;                                      // outside, distances are known up to so many cells

export function* solidOf(tris, [x0, y0, z0, x1, y1, z1], cell = 0.018) {
  // No larger than what is there. Outside of it nothing is in the way.
  const lo = [9, 9, 9], hi = [-9, -9, -9]; for (let t = 0; t < tris.length; t++) { if (t % 150000 === 149999) yield; const k = t % 3; if (tris[t] < lo[k]) lo[k] = tris[t]; if (tris[t] > hi[k]) hi[k] = tris[t]; } const more = cell * (FAR + 2); x0 = Math.max(x0, lo[0] - more); y0 = Math.max(y0, lo[1] - more); z0 = Math.max(z0, lo[2] - more); x1 = Math.min(x1, hi[0] + more); y1 = Math.min(y1, hi[1] + more); z1 = Math.min(z1, hi[2] + more); if (!(x1 > x0 && y1 > y0 && z1 > z0)) return () => 9; yield;
  const A = Math.ceil((x1 - x0) / cell) + 1, B = Math.ceil((y1 - y0) / cell) + 1, C = Math.ceil((z1 - z0) / cell) + 1, S = A * B, n = S * C, wall = new Uint8Array(n);
  for (let t = 0; t < tris.length; t += 9) {
    if (t % 13500 === 0) yield; const ax = tris[t], ay = tris[t + 1], az = tris[t + 2], bx = tris[t + 3] - ax, by = tris[t + 4] - ay, bz = tris[t + 5] - az, cx = tris[t + 6] - ax, cy = tris[t + 7] - ay, cz = tris[t + 8] - az, m = Math.max(1, Math.ceil(Math.sqrt(Math.max(bx * bx + by * by + bz * bz, cx * cx + cy * cy + cz * cz, (bx - cx) ** 2 + (by - cy) ** 2 + (bz - cz) ** 2)) / (cell * 0.7)));
    for (let u = 0; u <= m; u++) for (let v = 0; v <= m - u; v++) { const i = Math.round((ax + (bx * u + cx * v) / m - x0) / cell), j = Math.round((ay + (by * u + cy * v) / m - y0) / cell), k = Math.round((az + (bz * u + cz * v) / m - z0) / cell); if (i >= 0 && j >= 0 && k >= 0 && i < A && j < B && k < C) wall[k * S + j * A + i] = 1; }
  }
  // Openings such as a collar are closed: the walls grow, what can be reached from outside is outside, and outside comes back as far as the walls had grown, but not through a real one.
  const NEAR = [-1, 1, -A, A, -S, S], list = new Int32Array(n), fat = new Uint8Array(n), out = new Uint8Array(n); let some = 0; yield;      // list: the walls, and one cell more on every side
  // The rim of the table is always outside, so that every other cell has all its neighbours.
  for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) wall[j * A + i] = wall[(C - 1) * S + j * A + i] = 0; for (let k = 0; k < C; k++) { for (let i = 0; i < A; i++) wall[k * S + i] = wall[k * S + S - A + i] = 0; for (let j = 0; j < B; j++) wall[k * S + j * A] = wall[k * S + j * A + A - 1] = 0; } yield;
  const grow = q => { if (!fat[q]) { fat[q] = 1; list[some++] = q; } }; for (let q = 0; q < n; q++) { if (wall[q]) { grow(q); for (const d of NEAR) grow(q + d); } if (q % 80000 === 79999) yield; } yield;
  // Fills whole rows at a time. The rim is cut off first.
  const rows = [], row = q => { const s = q - q % A; let a = q, b = q; while (a > s && !fat[a - 1] && !out[a - 1]) a--; while (b < s + A - 1 && !fat[b + 1] && !out[b + 1]) b++; for (let p = a; p <= b; p++) out[p] = 1; rows.push(a, b); }, open = q => !fat[q] && !out[q];
  for (let k = 0; k < C; k++) for (let j = 0; j < B; j++) { const q = k * S + j * A; if (!j && k % 8 === 7) yield; if (!j || !k || j === B - 1 || k === C - 1) for (let i = 0; i < A; i++) { if (open(q + i)) row(q + i); } else { if (open(q)) row(q); if (open(q + A - 1)) row(q + A - 1); } } yield;
  for (let r = 0; rows.length; r++) { if (r % 200 === 199) yield; const b = rows.pop(), a = rows.pop(), j = Math.floor(a / A) % B; for (let p = a; p <= b; p++) { if (j && open(p - A)) row(p - A); if (j < B - 1 && open(p + A)) row(p + A); if (p >= S && open(p - S)) row(p - S); if (p < n - S && open(p + S)) row(p + S); } }
  yield; const rim = q => { const i = q % A, j = (q - i) / A % B; return !i || !j || q < S || i === A - 1 || j === B - 1 || q >= n - S; }; for (let c = 0; c < some; c++) { const q = list[c]; if (c % 12000 === 11999) yield; if (wall[q]) continue; if (rim(q)) { out[q] = 2; continue; } for (const d of NEAR) if (out[q + d] === 1) { out[q] = 2; break; } }
  // The distance to the nearest cell of the other kind spreads from the surface, each cell learning from its neighbour which one that is.
  const D = new Float32Array(n).fill(FAR * cell); yield; const from = new Int32Array(n); yield; const wait = new Uint8Array(n); yield; for (let q = 0; q < n; q++) { if (!out[q]) D[q] = -9; if (q % 150000 === 149999) yield; } yield;
  for (const outside of [true, false]) {
    let now = [], next = []; const tell = (q, src) => { const i = q % A - src % A, j = Math.floor(q / A) % B - Math.floor(src / A) % B, k = Math.floor(q / S) - Math.floor(src / S), d = (Math.sqrt(i * i + j * j + k * k) - 0.5) * cell; if (outside ? d < D[q] - 1e-6 : -d > D[q] + 1e-6) { D[q] = outside ? d : -d; from[q] = src; if (!wait[q]) { wait[q] = 1; next.push(q); } } };
    for (let c = 0; c < some; c++) { if (c % 4000 === 3999) yield; const q = list[c]; if (rim(q)) continue; for (const d of NEAR) if (!out[q] !== !out[q + d]) { if (!out[q] !== outside) tell(q, q + d); else if (!rim(q + d)) tell(q + d, q); } }
    for (let r = 0; next.length;) { [now, next] = [next, []]; for (const q of now) wait[q] = 0; yield; for (const q of now) { if (++r % 3000 === 0) yield; for (const d of NEAR) if (!out[q + d] !== outside && !rim(q + d)) tell(q + d, from[q]); } } yield;
  }
  return (x, y, z, o) => {
    const a = (x - x0) / cell, b = (y - y0) / cell, c = (z - z0) / cell; if (!(a >= 1 && b >= 1 && c >= 1 && a < A - 2 && b < B - 2 && c < C - 2)) return 9;
    const i = Math.floor(a), j = Math.floor(b), k = Math.floor(c), u = a - i, v = b - j, w = c - k, q = k * S + j * A + i, d0 = D[q], d1 = D[q + 1], d2 = D[q + A], d3 = D[q + A + 1], d4 = D[q + S], d5 = D[q + S + 1], d6 = D[q + S + A], d7 = D[q + S + A + 1];
    const e0 = d0 + (d1 - d0) * u, e1 = d2 + (d3 - d2) * u, e2 = d4 + (d5 - d4) * u, e3 = d6 + (d7 - d6) * u, f0 = e0 + (e1 - e0) * v, f1 = e2 + (e3 - e2) * v;
    if (o) { const gx = ((d1 - d0) * (1 - v) + (d3 - d2) * v) * (1 - w) + ((d5 - d4) * (1 - v) + (d7 - d6) * v) * w, gy = (e1 - e0) * (1 - w) + (e3 - e2) * w, gz = f1 - f0, l = Math.hypot(gx, gy, gz) || 1; o[0] = gx / l; o[1] = gy / l; o[2] = gz / l; } return f0 + (f1 - f0) * w;
  };
}
