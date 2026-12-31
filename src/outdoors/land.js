// 屋外的地有多高、水在哪裏，從路線圖算出來。
// How high the ground is outside, and where the water is, worked out from map.js. Only numbers, no drawing. Heights are metres above the flat ground round the house.
//
//   land.y(x, z)       the firm ground, under water too
//   land.water(x, z)   null, or { what, level, deep, share, s, fx, fz }   share: 0 at the bank, 1 in the middle; s: metres along the brook; fx, fz: which way it flows, metres a second
//   land.trail(x, z)   { d, k }: metres to the middle of the nearest path, and which
//   land.shore(x, z)   { d, level }: metres to the nearest water, below 0 in it
//   land.at(x, z)      { y, path, wet }: the height, and how far path and water are, in one go: three times quicker than one after the other
import * as M from './map.js';
import { mix, clamp, smoothstep } from '../maths.js';

const CELL = 3, HALF = CELL * Math.SQRT1_2 + 1e-6;                       // the squares, metres wide, in which it is known which pieces of a line can be the nearest; from the middle of one to its corner
// A smooth line through points, one point about every `step` metres: [x, z, metres from its start].
export function curve(points, step = 0.4, ring = false) {
  const n = points.length, at = i => ring ? points[(i + n) % n] : points[clamp(i, 0, n - 1)], out = [];
  for (let i = 0; i < (ring ? n : n - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], m = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let k = 0; k < m; k++) { const t = k / m, f = j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3); out.push([f(0), f(1)]); }
  }
  out.push(ring ? out[0] : points[n - 1]); let s = 0; const line = out.map((p, i) => { if (i) s += Math.hypot(p[0] - out[i - 1][0], p[1] - out[i - 1][1]); return [p[0], p[1], s]; });
  line.long = s; line.cells = new Map(); line.flat = new Float64Array(line.length * 5);      // flat: for each piece where it starts, which way it runs, and its length squared
  for (let i = 1; i < line.length; i++) { const p = line[i - 1], q = line[i], dx = q[0] - p[0], dz = q[1] - p[1]; line.flat.set([p[0], p[1], dx, dz, dx * dx + dz * dz || 1e-9], i * 5); }
  return line;
}
// Which pieces of the line can be the nearest to anywhere in a square, and how far the line is from its middle. Worked out when somebody first asks there.
// A piece that is further from the middle than the nearest one by more than from corner to corner cannot be the nearest to any place in it.
function cellOf(line, i, j) {
  const x = (i + 0.5) * CELL, z = (j + 0.5) * CELL, far = new Float64Array(line.length); let d = 1e9;
  const f = line.flat; for (let k = 1, o = 5; k < line.length; k++, o += 5) { const dx = f[o + 2], dz = f[o + 3], u = x - f[o], v = z - f[o + 1], w = (u * dx + v * dz) / f[o + 4], t = w < 0 ? 0 : w > 1 ? 1 : w, ex = u - dx * t, ez = v - dz * t; far[k] = Math.sqrt(ex * ex + ez * ez); if (far[k] < d) d = far[k]; }
  const list = []; for (let k = 1; k < line.length; k++) if (far[k] <= d + 2 * HALF) list.push(k); return { d, list };
}
// The nearest place on a line: how far, on which side, how far along, and which way the line runs there. most: nothing further than this is looked for.
// Asked some hundred thousand times when the house opens: no Math.hypot (slow), only the pieces that can be the nearest are looked at, and only the nearest place is worked out to the end.
export function near(line, x, z, most = 1e9) {
  const best = { d: most, side: 0, s: 0, i: 1, t: 0, dx: 0, dz: 0 }, i = Math.floor(x / CELL), j = Math.floor(z / CELL), key = (i + 32768) * 65536 + j + 32768; let cell = line.cells.get(key); if (!cell) line.cells.set(key, cell = cellOf(line, i, j));
  if (cell.d - HALF >= most) return best;
  let least = most * most, at = 0, part = 0;
  const f = line.flat, list = cell.list;
  for (let n = 0; n < list.length; n++) {
    const k = list[n], o = k * 5, dx = f[o + 2], dz = f[o + 3], u = x - f[o], v = z - f[o + 1], w = (u * dx + v * dz) / f[o + 4], t = w < 0 ? 0 : w > 1 ? 1 : w, ex = u - dx * t, ez = v - dz * t, d = ex * ex + ez * ez;
    if (d < least) { least = d; at = k; part = t; }
  }
  if (at) { const p = line[at - 1], q = line[at], dx = q[0] - p[0], dz = q[1] - p[1], k = Math.sqrt(dx * dx + dz * dz || 1e-9); best.d = Math.sqrt(least); best.side = Math.sign(dx * (z - p[1]) - dz * (x - p[0])); best.s = mix(p[2], q[2], part); best.i = at; best.t = part; best.dx = dx / k; best.dz = dz / k; }
  return best;
}
// A table of [where, value]: the value in between.
export const along = (list, s) => { let i = 1; while (i < list.length - 1 && list[i][0] < s) i++; const [a, u] = list[i - 1], [b, v] = list[i]; return mix(u, v, clamp((s - a) / (b - a))); };

export function createLand() {
  const edge = curve(M.EDGE, 0.5), slopes = M.EDGE.map(([x, z, w]) => [near(edge, x, z).s, w]), brook = curve(M.BROOK), top = curve(M.TOP_BROOK), out = curve(M.OUTFLOW);
  const ways = { small: curve(M.SMALL, 0.4, true), ...Object.fromEntries(Object.entries(M.PATHS).map(([k, c]) => [k, curve(c)])) };
  const high = [[0, M.TOP - 0.1], [99, M.TOP - 0.1]], low = [[0, M.LEVELS.at(-1)[1]], [99, M.LEVELS.at(-1)[1]]], runs = [[brook, M.LEVELS, 'brook'], [top, high, 'top'], [out, low, 'out']];
  // 0 where the ground stays as it is today, 1 where it may roll.
  const free = (x, z) => { let v = 1; for (const [a, b, w, d, g] of M.LEVEL) v = Math.min(v, smoothstep(g * 0.4, g * 0.4 + 5, Math.hypot(Math.max(a - x, 0, x - a - w), Math.max(b - z, 0, z - b - d)))); return v; };
  const roll = (x, z) => 0.16 * Math.sin(x * 0.21 + 1.3 * Math.sin(z * 0.13)) + 0.13 * Math.sin(z * 0.27 + x * 0.09 + 2) + 0.05 * Math.sin(x * 0.55 + z * 0.4);
  // Where the waterfall comes down the edge stands a metre further back, so that only rock and water are seen there.
  // The lie of the land without water and paths: a little higher towards the hill, a little lower towards the pond.
  function raw(x, z) { const e = near(edge, x, z), notch = z < -24 ? smoothstep(1.95, 1.25, Math.abs(x - M.POOL[0])) : 0, rise = 0.42 * smoothstep(8, 24, -z) - 0.42 * smoothstep(24, 48, x * 0.5 + z); return M.TOP * smoothstep(0, 1, (e.side * e.d - notch) / along(slopes, e.s) + 0.5) + (rise + roll(x, z)) * free(x, z); }
  // Paths are levelled along their length, as real ones are dug into a slope. Where two meet both have the height of that place, otherwise there is a step.
  const meets = Object.entries(ways).filter(([k]) => k !== 'small').flatMap(([, c]) => [c[0], c[c.length - 1]]).map(p => [p[0], p[1], raw(p[0], p[1])]), join = (p, y) => { for (const [x, z, h] of meets) y = mix(h, y, smoothstep(0.3, 3, Math.hypot(p[0] - x, p[1] - z))); return y; };
  const graded = Object.fromEntries(Object.entries(ways).map(([k, c]) => { const h = c.map(p => raw(p[0], p[1])); return [k, c.map(p => { let s = 0, n = 0; for (let j = 0; j < c.length; j++) { const v = 1 - Math.abs(c[j][2] - p[2]) / 4; if (v > 0) { s += h[j] * v; n += v; } } return join(p, s / n); })]; }));
  const trail = (x, z, most = 1e9) => { let best = { d: most, y: 0, k: null }; for (const k in ways) { const n = near(ways[k], x, z, best.d); if (n.d < best.d) best = { d: n.d, k, y: mix(graded[k][n.i - 1], graded[k][n.i], n.t) }; } return best; };
  const round = ([x0, z0, a, b], x, z) => Math.hypot((x - x0) / a, (z - z0) / b);          // 1 at the shore
  function water(x, z) {
    const p = round(M.POOL, x, z), q = round(M.POND, x, z);
    if (p < 1) return { what: 'pool', level: M.LEVELS[0][1], share: 1 - p, deep: 1.25 * (1 - p * p), s: 0, fx: -0.05, fz: 0.12 };
    if (q < 1) return { what: 'pond', level: low[0][1], share: 1 - q, deep: 0.55 * (1 - q * q), s: 0, fx: 0.01, fz: 0.03 };
    for (const [line, list, what] of runs) { const n = near(line, x, z, M.WIDE); if (n.d < M.WIDE) { const e = 1 - (n.d / M.WIDE) ** 2, v = speed(list, n.s) * e; return { what, level: along(list, n.s), share: 1 - n.d / M.WIDE, deep: M.DEEP * e, s: n.s, fx: n.dx * v, fz: n.dz * v }; } }
    return null;
  }
  // Metres a second in the middle of the brook: quick at the small falls, slow between them.
  const speed = (list, s) => 0.35 + 4 * Math.abs(along(list, s + 0.3) - along(list, s - 0.3));
  function shore(x, z, most = 1e9) {
    const best = { d: most, level: 0 }; for (const [line, list] of runs) { const n = near(line, x, z, best.d + M.WIDE); if (n.d - M.WIDE < best.d) { best.d = n.d - M.WIDE; best.level = along(list, n.s); } }
    for (const [r, level] of [[M.POOL, M.LEVELS[0][1]], [M.POND, low[0][1]]]) { const d = (round(r, x, z) - 1) * Math.min(r[2], r[3]); if (d < best.d) { best.d = d; best.level = level; } } return best;
  }
  function height(x, z, t, s) {
    let h = raw(x, z); if (t.k) h = mix(t.y, h, smoothstep(0.7, 2, t.d));
    return mix(s.level + 0.2 * (1 - Math.exp(-s.d * 2.6)), h, smoothstep(0.12, mix(0.55, 2.4, free(x, z)), s.d));      // the bank starts at the water, as steep as the bed ends. Where level ground begins close by (the house, the place for snow houses) it is short and steep
  }
  const y = (x, z) => { const w = water(x, z); return w ? w.level - w.deep : height(x, z, trail(x, z, 2.1), shore(x, z, 2.5)); };
  const at = (x, z, most = 4) => { const t = trail(x, z, 2.1), s = shore(x, z, most), w = s.d < 0 ? water(x, z) : null; return { y: w ? w.level - w.deep : height(x, z, t, s), path: t.d, wet: s.d }; };
  return { y, at, water, trail, shore, raw, speed, ways, brook, top, out, edge, free };
}
