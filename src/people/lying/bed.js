// 一張床的高低起伏，一公分一格：床墊、枕頭，還有床邊的牆和床頭板。
// A whole bed as a grid of heights, one centimetre apart, read from what is drawn. In the frame of the seat: x across, z along towards the feet, so that the head end is at -z.
//
//   const bed = yield* bedOf(near, seat)      near: from src/people/under.js
//     bed.H, bed.height(x, z)          metres over the floor; -9 where there is nothing
//     bed.walls                        hard things that stand up beside it, [{ x or z, side, top }]: the free space is on the side `side`
//     bed.edges                        where the mattress ends, the same way, without a top
//     bed.pillow                       { x, z } the middle of the nearest pillow, or null, and mid: x between two pillows, or the middle of a single one;  bed.flat: how high the mattress is
export const CELL = 0.01, NX = 161, NZ = 231, X0 = -0.8, Z0 = -0.45, N = NX * NZ;      // the grid: 1.6 m across, 2.3 m long, from 45 cm behind the seat's middle on
import { clamp } from '../../maths.js';
const SOFT = /^(wool|linen|fur|cloth|cushion|pillow|felt|plush|cotton|silk|velvet)/;
const WALL = 0.02, WX = 95, WZ = 145;                // a coarser and larger grid for what stands beside it

// The value of a grid at a place, between its points.
export function read(G, x, z) {
  const a = Math.min(NX - 1.001, Math.max(0, (x - X0) / CELL)), b = Math.min(NZ - 1.001, Math.max(0, (z - Z0) / CELL)), i = Math.floor(a), j = Math.floor(b), s = a - i, t = b - j, k = j * NX + i;
  return (G[k] * (1 - s) + G[k + 1] * s) * (1 - t) + (G[k + NX] * (1 - s) + G[k + NX + 1] * s) * t;
}
export const outside = (x, z) => x < X0 || z < Z0 || x > X0 + (NX - 1) * CELL || z > Z0 + (NZ - 1) * CELL;
// Draws a triangle into the grid: put(k, height) for each point it covers.
export function paint(x, y, z, put, edge = 1e-3) {
  const d = (x[1] - x[0]) * (z[2] - z[0]) - (x[2] - x[0]) * (z[1] - z[0]); if (Math.abs(d) < 1e-12) return;
  const i0 = Math.max(0, Math.ceil((Math.min(x[0], x[1], x[2]) - X0) / CELL)), i1 = Math.min(NX - 1, Math.floor((Math.max(x[0], x[1], x[2]) - X0) / CELL)), j0 = Math.max(0, Math.ceil((Math.min(z[0], z[1], z[2]) - Z0) / CELL)), j1 = Math.min(NZ - 1, Math.floor((Math.max(z[0], z[1], z[2]) - Z0) / CELL));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const a = X0 + i * CELL - x[0], b = Z0 + j * CELL - z[0], s = (a * (z[2] - z[0]) - (x[2] - x[0]) * b) / d, t = ((x[1] - x[0]) * b - a * (z[1] - z[0])) / d;
    if (s >= -edge && t >= -edge && s + t <= 1 + edge) put(j * NX + i, y[0] + s * (y[1] - y[0]) + t * (y[2] - y[0]));
  }
}

export function* bedOf(near, seat) {
  const H = new Float32Array(N).fill(-9), high = new Float32Array(WX * WZ).fill(-9), top = seat.h + 0.75, hard = [];
  yield* near(seat, top, (mat, z, y, x) => {
    const soft = SOFT.test(mat), most = seat.h + (soft ? 0.4 : 0.12); paint(x, y, z, (k, h) => { if (h < most && h > H[k]) H[k] = h; });
    if (!soft && Math.max(...y) > seat.h) hard.push([...x, ...y, ...z]);
  });
  const mids = []; for (let z = 0.4; z < 1.2; z += 0.05) for (let x = -0.4; x <= 0.4; x += 0.05) { const h = read(H, x, z); if (h > 0.05) mids.push(h); } mids.sort((a, b) => a - b); const flat = mids[mids.length >> 1] ?? seat.h;
  // Points 2 cm apart on everything hard, between 12 and 60 cm over the mattress.
  yield; let some = 0; const from = flat + 0.12, to = flat + 0.6; for (const [a0, a1, a2, h0, h1, h2, b0, b1, b2] of hard) {
    if (Math.max(h0, h1, h2) < from || Math.min(h0, h1, h2) > to) continue; const long = Math.max(Math.hypot(a1 - a0, h1 - h0, b1 - b0), Math.hypot(a2 - a1, h2 - h1, b2 - b1), Math.hypot(a0 - a2, h0 - h2, b0 - b2)), n = Math.min(400, Math.ceil(long / (WALL * 0.8))); if ((some += n * n) > 30000) { some = 0; yield; }
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const s = i / n, t = j / n, h = h0 + (h1 - h0) * s + (h2 - h0) * t; if (h < from || h > to) continue; const a = Math.floor((a0 + (a1 - a0) * s + (a2 - a0) * t) / WALL + WX / 2), b = Math.floor((b0 + (b1 - b0) * s + (b2 - b0) * t - MID) / WALL + WZ / 2); if (a >= 0 && b >= 0 && a < WX && b < WZ && h > high[b * WX + a]) high[b * WX + a] = h; }
  }
  yield; const bed = { seat, H, flat, height: (x, z) => outside(x, z) ? -9 : read(H, x, z), walls: wallsOf(high), edges: edgesOf(H, flat), pillow: null }; bed.pillow = pillowIn(bed); return bed;
}
const MID = 0.7;                                     // the middle of the bed, seen from the seat's

// At the head end, the foot end and both sides: the nearest thing in every row, and a plane there if at least a third of the rows meet something.
function wallsOf(high) {
  const out = [], X = a => (a + 0.5 - WX / 2) * WALL, Z = b => (b + 0.5 - WZ / 2) * WALL + MID, cx = WX >> 1, cz = WZ >> 1;
  const find = (rows, first, way, end, at) => {
    const d = []; for (let r = -rows; r < rows; r++) for (let n = first; n !== end; n += way) { const h = high[at(r, n)]; if (h > 0) { d.push([n, h]); break; } }
    if (d.length < rows * 2 / 3) return null; d.sort((p, q) => (p[0] - q[0]) * way); return { n: d[Math.floor(d.length * 0.1)][0], top: Math.max(...d.map(p => p[1])) };
  };
  const along = (r, n) => n * WX + cx + r, across = (r, n) => (cz + r) * WX + n, a = Math.round(0.45 / WALL), b = Math.round(0.7 / WALL), c = Math.round(0.3 / WALL);
  let f = find(a, cz - b, -1, -1, along); if (f) out.push({ z: Z(f.n) + WALL / 2, side: 1, top: f.top }); f = find(a, cz + b, 1, WZ, along); if (f) out.push({ z: Z(f.n) - WALL / 2, side: -1, top: f.top });
  f = find(b, cx - c, -1, -1, across); if (f) out.push({ x: X(f.n) + WALL / 2, side: 1, top: f.top }); f = find(b, cx + c, 1, WX, across); if (f) out.push({ x: X(f.n) - WALL / 2, side: -1, top: f.top });
  return out;
}
// Where the mattress ends at both sides and at the foot, as wallsOf gives them: nobody sleeps with a foot over the edge.
function edgesOf(H, flat) {
  const on = (x, z) => Math.abs(read(H, x, z) - flat) < 0.12, out = [], end = (rows, most, at) => { const d = rows.map(r => { let n = 0; while (n < most && at(r, n)) n += 0.01; return n; }).sort((a, b) => a - b), n = d[Math.floor(d.length * 0.3)]; return n < most - 0.02 && n > 0.2 ? n : null; };
  const rows = []; for (let z = 0.5; z < 1.3; z += 0.05) rows.push(z); const cols = []; for (let x = -0.3; x <= 0.3; x += 0.05) cols.push(x);
  for (const side of [-1, 1]) { const n = end(rows, 0.79, (z, n) => on(side * n, z)); if (n) out.push({ x: side * n, side: -side }); }
  const n = end(cols, 1.1, (x, n) => on(x, 0.7 + n)); if (n) out.push({ z: 0.7 + n, side: -1 }); return out;
}
const mean = list => list.reduce((s, c) => s + c[0], 0) / list.length;
// The middle of the pillow that is nearest to the middle of the seat, so that a head doesn't lie between two of them. Two that touch are told apart by their width: one is seldom wider than 75 cm.
function pillowIn({ height, flat }) {
  const cols = []; for (let x = -0.6; x <= 0.6; x += 0.02) { let n = 0, sum = 0, all = 0; for (let z = Z0; z < 0.35; z += 0.02) { const h = height(x, z); all += clamp(h - flat, 0, 0.3); if (h > flat + 0.045 && h < flat + 0.3) { n++; sum += z; } } if (n > 6) cols.push([x, sum / n, all]); }
  const runs = []; for (const c of cols) { const r = runs.at(-1); if (r && c[0] - r.at(-1)[0] < 0.05) r.push(c); else runs.push([c]); }
  let best = null; for (const r of runs) { const from = r[0][0], wide = r.at(-1)[0] - from, n = Math.max(1, Math.round(wide / 0.62)); if (wide < 0.2) continue; for (let i = 0; i < n; i++) { const x = from + wide * (i + 0.5) / n, part = r.filter(c => Math.abs(c[0] - x) < wide / n / 2); if (Math.abs(x) < 0.42 && (!best || Math.abs(x) < Math.abs(best.x))) best = { x, z: part.reduce((s, c) => s + c[1], 0) / part.length }; } }
  if (!best) return null; const wide = runs.filter(r => r.at(-1)[0] - r[0][0] >= 0.2), mids = [];
  for (const [i, r] of wide.entries()) { const from = r[0][0], w = r.at(-1)[0] - from, n = Math.max(1, Math.round(w / 0.62)); for (let k = 1; k < n; k++) { const by = from + w * k / n, near = r.filter(c => Math.abs(c[0] - by) < 0.18), low = Math.min(...near.map(c => c[2])); mids.push(mean(near.filter(c => c[2] < low * 1.03))); } if (wide[i + 1]) mids.push((r.at(-1)[0] + wide[i + 1][0][0]) / 2); }
  best.mid = mids.length ? mids.reduce((a, b) => Math.abs(b) < Math.abs(a) ? b : a) : best.x; return best;
}

// The same bed for somebody drawn k times as big, in their own metres.
export function resizedBed(bed, k) {
  const far = w => ({ ...w, top: (w.top ?? 0) / k, ...w.x !== undefined ? { x: w.x / k } : { z: w.z / k } });
  return { ...bed, k, real: bed, flat: bed.flat / k, height: (x, z) => bed.height(x * k, z * k) / k, walls: bed.walls.map(far), edges: bed.edges.map(far), pillow: bed.pillow && { x: bed.pillow.x / k, z: bed.pillow.z / k, mid: bed.pillow.mid / k } };
}
