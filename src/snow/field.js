// 可以堆高、拍平、挖空的雪：一格一格的數字，記住每一點在雪裏多深或離雪多遠。
// Snow that can be heaped, patted and hollowed out, as numbers. No drawing here, so the tests can use it.
// One number per point of a grid: how far inside (+) or outside (-) the snow it is, in cells. A cone is added, a ball taken away, patting makes every number the middle of its neighbours.
// It lies on the drawn ground and only comes out where something was heaped, so a place nobody touched costs nothing.
//
//   const field = createField({ ground })     ground(x, z): how high the snow there is by itself
//   field.heap(x, z), field.dig(x, y, z, within), field.pat(x, y, z)     one stroke of the shovel each, in metres of the house. true when something changed
//   field.top(x, z, under)     how high the snow is there, the highest below `under`
//   field.meet(o, d)           where a look from o in direction d meets the snow, or null
//   field.mesh(id)             one block of the grid as triangles { pos, idx, nor, rough }
//   field.touched              the blocks that changed since you last emptied it
//   field.floor(x, z, feet)    how high somebody stands there, or -9
//   field.blocks()             what of it stands in the way, for world.solids
//   field.open(x, y, z, n)     how much sky a point sees, 0 to 1
//   field.keep(), field.put(text)     for the browser's memory
import { GROUND_Y } from '../world.js';
import { clamp } from '../maths.js';

// 可以改：PLACE 是可以堆雪的地方：從哪裏開始（x、z）、多寬、多深、最高堆多高（公尺）。
export const PLACE = { x: 10.5, z: 12.9, w: 9.5, d: 6.5, h: 3.4 };
// 可以改：一鏟雪堆多高（RISE）、雪堆的坡多陡（SLOPE）、挖一下挖多大（BITE，半徑）、拍一下拍多大（PALM，半徑）。單位是公尺。
export const RISE = 0.24, SLOPE = 1.4, BITE = 0.36, PALM = 0.62;
// 可以改：從旁邊或裏面挖的時候，頭上至少留多厚的雪（公尺），這樣屋頂不會破。
export const ROOF = 0.3;
export const CELL = 0.125, FLOOR = 0.05;                                 // FLOOR: so much snow is always left over the ground, so that the floor of a hut has its own light
const LOWEST = GROUND_Y + 0.26;                                          // up to here snow is walked on, above it is a wall
const LIM = 4, Q = 127 / LIM, B = 16, WIDE = 0.8, LOW = 0.25, UNDER = 0.07;           // LIM: how many cells the numbers reach. WIDE: how far round a shovelful spreads. LOW: how far the grid goes below y = 0. UNDER: untouched snow lies so far below the drawn ground
const MUCH = 6 * Q;                                                      // a stroke that takes less than this is not worth making
const COL = 2;                                                           // a column that stands in the way is so many cells wide
const FOOT = 0.14;                                                       // so much over LOWEST the foot of a wall may stick out without holding anybody up
const HEAD = GROUND_Y + 1.7;                                             // over this nobody walks in a passage: there a wall leans in to become the roof

export function createField({ ground, place = PLACE }) {
  const { x: X0, z: Z0 } = place, Y0 = -LOW, X = Math.round(place.w / CELL) + 1, Y = Math.round((place.h + LOW) / CELL) + 1, Z = Math.round(place.d / CELL) + 1;
  const V = new Int8Array(X * Y * Z), rough = new Uint8Array(X * Y * Z), base = new Float32Array(X * Z), at = (i, j, k) => i + X * (k + Z * j), set = v => Math.round(clamp(v * Q, -127, 127));
  const CX = Math.ceil(X / B), CY = Math.ceil(Y / B), CZ = Math.ceil(Z / B), touched = new Set();
  for (let k = 0; k < Z; k++) for (let i = 0; i < X; i++) base[i + X * k] = ground(X0 + i * CELL, Z0 + k * CELL);
  const plain = n => { const j = Math.floor(n / (X * Z)); return set((base[n % (X * Z)] - UNDER - Y0) / CELL - j); };
  function clear() { for (let n = 0; n < V.length; n++) V[n] = plain(n); rough.fill(255); for (let id = 0; id < CX * CY * CZ; id++) touched.add(id); it.empty = true; it.stamp++; }
  const mark = (i0, i1, j0, j1, k0, k1) => { const f = (v, m) => clamp(Math.floor(v / B), 0, m - 1); for (let c = f(j0 - 2, CY); c <= f(j1 + 2, CY); c++) for (let b = f(k0 - 2, CZ); b <= f(k1 + 2, CZ); b++) for (let a = f(i0 - 2, CX); a <= f(i1 + 2, CX); a++) touched.add(a + CX * (b + CZ * c)); };
  // Goes over the points round a place and lets f give the new number (in cells) from the old one and the place.
  function each(x, y, z, r, f, up = r, dry = false) {
    const lo = (v, o) => Math.max(0, Math.floor((v - o) / CELL)), hi = (v, o, m) => Math.min(m - 1, Math.ceil((v - o) / CELL)), i0 = lo(x - r, X0), i1 = hi(x + r, X0, X), j0 = lo(y - up, Y0), j1 = hi(y + up, Y0, Y), k0 = lo(z - r, Z0), k1 = hi(z + r, Z0, Z); let any = false, much = 0;
    for (let j = j0; j <= j1; j++) for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) { const n = at(i, j, k), v = set(f(V[n] / Q, X0 + i * CELL, Y0 + j * CELL, Z0 + k * CELL, n, i, j, k)); if (v !== V[n]) { if (dry) much += Math.max(0, V[n]) - Math.max(0, v); else { V[n] = v; any = true; } } }
    if (dry) return much > MUCH; if (any) { mark(i0, i1, j0, j1, k0, k1); it.empty = false; it.stamp++; } return any;
  }
  // The place ends softly, and nothing grows through its lid.
  const edge = (x, z) => Math.min(x - X0, X0 + place.w - x, z - Z0, Z0 + place.d - z), LID = 2.6;
  const blend = (a, b, s) => { const t = Math.max(0, s - Math.abs(a - b)) / s; return Math.max(a, b) + t * t * s / 4; };
  // The number at any point, between the corners of its cell, in cells.
  function value(x, y, z) {
    const u = (x - X0) / CELL, v = (y - Y0) / CELL, w = (z - Z0) / CELL, i = Math.floor(u), j = Math.floor(v), k = Math.floor(w); if (i < 0 || k < 0 || i >= X - 1 || k >= Z - 1 || j >= Y - 1) return -LIM; if (j < 0) return LIM;
    const a = u - i, b = v - j, c = w - k, n = at(i, j, k), s = X, t = X * Z, l = (p, q, m) => p + (q - p) * m; return l(l(l(V[n], V[n + 1], a), l(V[n + s], V[n + s + 1], a), c), l(l(V[n + t], V[n + t + 1], a), l(V[n + t + s], V[n + t + s + 1], a), c), b) / Q;
  }
  const inside = (x, z) => x > X0 + 0.3 && x < X0 + place.w - 0.3 && z > Z0 + 0.3 && z < Z0 + place.d - 0.3;
  function top(x, z, under = Infinity) {
    if (x < X0 || z < Z0 || x > X0 + place.w || z > Z0 + place.d) return -9; let was = -LIM;
    for (let y = Math.min(under, Y0 + (Y - 1) * CELL - 0.001); y > Y0; y -= CELL) { const v = value(x, y, z); if (v > 0 && was <= 0) { return Math.min(under, y + CELL * v / (v - was || 1)); } was = v; } return -9;
  }
  const topping = () => { const known = new Map(); return (n, a, e) => { let t = known.get(n); if (t === undefined) known.set(n, t = top(a, e)); return t; }; };      // the height of a column before a stroke, looked up once
  const lumps = (x, y, z) => 0.5 * Math.sin(x * 21 + 2 * Math.sin(z * 13)) * Math.sin(z * 19 + 1.7 * Math.sin(y * 15 + x * 7)) + 0.5 * Math.sin(y * 27 + x * 9 + z * 11);
  // Every number becomes the middle of its neighbours. firm: how much of the roughness goes.
  function soften(x, y, z, r, much, firm = 0) {
    const old = V.slice(), T = X * Z; return each(x, y, z, r, (o, a, b, c, n, i, j, k) => {
      const w = 1 - Math.hypot(a - x, b - y, c - z) / r; if (w <= 0 || !i || !j || !k || i === X - 1 || j === Y - 1 || k === Z - 1) return o; rough[n] = Math.round(rough[n] * (1 - Math.min(1, w * 1.6) * firm)); let t = 0;
      for (let q = -T; q <= T; q += T) for (let v = -X; v <= X; v += X) t += old[n + q + v - 1] + old[n + q + v] + old[n + q + v + 1]; return Math.max(o + (t / 27 / Q - o) * Math.min(1, w * much), Math.min(o, (base[i + X * k] + FLOOR - b) / CELL)); });
  }
  // Thorns that two strokes leave between them break off. The rim of a thin wall has more snow round it than a thorn, so walls and roofs stay.
  function trim(x, y, z, r) {
    const T = X * Z; for (let go = 0; go < 2; go++) { const old = V.slice(); each(x, y, z, r, (o, a, b, c, n, i, j, k) => {
      if (o <= 0 || !i || !j || !k || i === X - 1 || j === Y - 1 || k === Z - 1 || (base[i + X * k] + FLOOR - b) / CELL > -1) return o; let many = 0, t = 0; for (let q = -T; q <= T; q += T) for (let v = -X; v <= X; v += X) for (let h = -1; h < 2; h++) { const e = old[n + q + v + h]; t += e; if (e > 0) many++; } return many < 8 ? Math.min(o, t / 27 / Q) : o; }); }
  }
  // What hangs in the air and touches nothing falls to dust.
  const seen = new Uint8Array(V.length), heap = new Int32Array(V.length);
  function fall() {
    const T = X * Z; seen.fill(0); let many = 0; for (let n = 0; n < T; n++) if (V[n] > 0) { seen[n] = 1; heap[many++] = n; }
    const go = m => { if (V[m] > 0 && !seen[m]) { seen[m] = 1; heap[many++] = m; } }; while (many) { const n = heap[--many], i = n % X, k = Math.floor(n / X) % Z; if (i) go(n - 1); if (i < X - 1) go(n + 1); if (k) go(n - X); if (k < Z - 1) go(n + X); if (n >= T) go(n - T); if (n < V.length - T) go(n + T); }
    for (let n = T; n < V.length; n++) if (V[n] > 0 && !seen[n]) { V[n] = set(-1); const j = Math.floor(n / T), k = Math.floor(n / X) % Z, i = n % X; mark(i, i, j, j, k, k); }
  }
  const it = {
    V, touched, place, stamp: 0, empty: true, value, top, inside, clear,
    // A shovelful: everything round the spot rises a little, and what is too steep fills up to the slope that loose snow keeps.
    heap(x, z, high = RISE) {
      if (!inside(x, z)) return false; const own = Math.max(top(x, z), ground(x, z)); if (own > LID - 0.15) return false; const y = Math.min(LID, own + high), c = 1 / Math.hypot(1, SLOPE), foot = Math.min(ground(x, z), own) - 0.1, wide = Math.max((y - foot) / SLOPE + 0.2, WIDE), tops = topping();
      return each(x, (y + foot) / 2, z, wide, (o, a, b, e, n, i, j, k) => { const r = Math.hypot(a - x, e - z), was = Math.max(tops(i + X * k, a, e), base[i + X * k]), up = Math.min(LID, was + high * Math.max(0, 1 - (r / WIDE) ** 2) ** 1.5) - b, cone = Math.max((y - b - r * SLOPE) * c, r < WIDE && b > was - 0.1 ? up * 0.75 : -1) / CELL + 0.30 * lumps(a, b, e); if (cone > o - 0.5) rough[n] = 255; return blend(o, Math.min(cone, (edge(a, e) * SLOPE - 0.15 + base[i + X * k] - b) * c / CELL), 1); }, (y - foot) / 2 + 0.3);
    },
    // How far from its middle the next heap would reach over the ground.
    wide(x, z, high = RISE) { return Math.max(0.6, (Math.min(LID, Math.max(top(x, z), ground(x, z)) + high) - ground(x, z)) / SLOPE); },
    // dry: only says whether it would be worth it.
    // Takes a ball of snow away, but never the ground. within: whoever digs stands inside, then a shell is left between them and the air outside. Or the way a digger outside faces, [x, y, z]. Without it the stroke goes through, and makes a door or a window.
    dig(x, y, z, within = false, r = BITE, dry = false) {
      const tops = topping(), high = (i, k) => { const p = clamp(i, 0, X - 1), q = clamp(k, 0, Z - 1); return Math.max(tops(p + X * q, X0 + p * CELL, Z0 + q * CELL), base[p + X * q]); };
      const shell = (b, i, k) => (high(i, k) - b) / Math.hypot(1, (high(i + 1, k) - high(i - 1, k)) / 2 / CELL, (high(i, k + 1) - high(i, k - 1)) / 2 / CELL);      // how far it is to the air outside, as if the slope went on straight
      // Dug from outside, the slope that faces the digger opens, and the others keep their shell: a door never tears the side of the hill.
      const away = (i, k) => { const a = high(i - 1, k) - high(i + 1, k), b = high(i, k - 1) - high(i, k + 1), l = Math.hypot(a, b); return l < 0.02 ? 1 : clamp(((a * within[0] + b * within[2]) / l + 0.9) / 0.4); }, kept = Array.isArray(within) ? away : () => within ? 1 : 0;
      let hold = 0; const bite = () => each(x, y, z, r + 0.35, (o, a, b, e, n, i, j, k) => { const ball = (r - Math.hypot(a - x, b - y, e - z)) / CELL; if (ball < -2) return o; const left = Math.min(o, Math.max((base[i + X * k] + FLOOR - b) / CELL, (hold = kept(i, k)) ? (ROOF * hold - shell(b, i, k)) / CELL : -LIM)); if (ball > -1 && !dry) rough[n] = Math.min(rough[n], 120); return Math.max(-blend(-o, ball, 1.2), left); }, r + 0.35, dry); if (dry) return bite();
      const any = bite(); if (any) { if (within !== true) soften(x, y, z, r + 0.2, 0.5); trim(x, y, z, r + 0.3); fall(); } return any;
    },
    // The flat of the shovel: smooth and firm.
    pat(x, y, z, r = PALM) { return soften(x, y, z, r, 2, 0.6); },
    meet([x, y, z], [dx, dy, dz], far = 9) { let was = -LIM; for (let s = 0; s < far; s += 0.06) { const v = value(x + dx * s, y + dy * s, z + dz * s); if (v > 0 && was <= 0 && s) { const t = s - 0.06 * v / (v - was); return { at: [x + dx * t, y + dy * t, z + dz * t], far: t }; } was = v; } return null; },
    // Whether the sun, which stands that way, gets here: 0 to 1.
    sunny(x, y, z, [a, b, c]) { let free = 1; const l = Math.hypot(a, b, c); for (const s of STEPS) { const k = s * 1.5 / l; free = Math.min(free, clamp(0.5 - 0.9 * value(x + a * k, y + b * k, z + c * k))); if (!free || y + b * k > LID + 0.3) break; } return free; },
    // Looks up and to the sides through the numbers. n: the way the surface faces. rough: fewer looks, for weak devices.
    open(x, y, z, [nx, ny, nz], rough = false) {
      let sum = 0, all = 0; for (const [a, b, c, w] of rough ? FEW : WAYS) { const lean = a * nx + b * ny + c * nz; let dx = a, dy = b, dz = c; if (lean < 0) { dx -= 1.6 * lean * nx; dy -= 1.6 * lean * ny; dz -= 1.6 * lean * nz; } let free = 1; all += w; if (dy < 0.05) { sum += 0; continue; }
        for (const s of STEPS) { const v = value(x + nx * 0.1 + dx * s, y + ny * 0.1 + dy * s, z + nz * 0.1 + dz * s); free = Math.min(free, clamp(0.5 - 0.9 * v)); if (!free || v < -3.9 && s > 1) break; } sum += free * w; }
      return sum / all;
    },
    // How high the snow under somebody's feet is, where it is no higher than a step and more than the ground. Or -9.
    floor(x, z, feet) { if (it.empty || x < X0 || z < Z0 || x > X0 + place.w || z > Z0 + place.d) return -9; const eye = feet + 0.36; if (value(x, eye, z) > 0) return -9; const h = top(x, z, eye), n = Math.round((x - X0) / CELL) + X * Math.round((z - Z0) / CELL); return h < LOWEST + 0.05 && h > base[n] - UNDER * 0.4 ? h : -9; },
    // Whether there is snow overhead.
    roofed: (x, z, feet) => { const h = it.empty ? -9 : top(x, z); return h > GROUND_Y + 1.2 && h > feet + 0.4; },
    // What stands in the way: columns, joined where neighbours are alike. What is lower than a step is left to floor().
    // Each side ends where the snow really ends, not at the edge of its column: else a passage as wide as a door leaves half a metre, and nobody finds the way in.
    blocks() {
      // How far the snow reaches from the middle of the outermost columns to their edge, 0 to 1. n: the first point in the middle; side, step: how to get to the edge and to the next point; the furthest counts.
      const reach = (n, side, step, m, j0, j1) => { let far = 0; for (let j = j0; j <= j1; j++) for (let q = 0; q <= m * COL; q++) { const p = n + q * step + j * X * Z, a = V[p], b = V[p + side]; if (a > 0) { if (b > 0) return 1; far = Math.max(far, a / (a - b)); } } return far; };
      const W = Math.floor((X - 1) / COL), D = Math.floor((Z - 1) / COL), runs = new Array(W * D), out = [], STEP = 0.125;
      for (let k = 0; k < D; k++) for (let i = 0; i < W; i++) {
        const c = i * COL + 1, e = k * COL + 1, low = LOWEST, list = []; let from = null; for (let j = 0; j < Y; j++) { const solid = V[at(c, j, e)] > 0, y = Y0 + j * CELL; if (solid && from === null) from = y; if (!solid && from !== null) { if (y - CELL > low) list.push([from, y - CELL]); from = null; } }
        runs[i + W * k] = list.map(([a, b]) => [Math.floor(a / STEP) * STEP, Math.floor(b / STEP) * STEP].join()).join(';');
      }
      const done = new Uint8Array(W * D); for (let k = 0; k < D; k++) for (let i = 0; i < W; i++) {
        const r = runs[i + W * k]; if (!r || done[i + W * k]) continue; let w = 1, d = 1; while (i + w < W && runs[i + w + W * k] === r && !done[i + w + W * k]) w++; grow: while (k + d < D) { for (let q = 0; q < w; q++) if (runs[i + q + W * (k + d)] !== r || done[i + q + W * (k + d)]) break grow; d++; }
        for (let q = 0; q < d; q++) for (let p = 0; p < w; p++) done[i + p + W * (k + q)] = 1; for (const s of r.split(';')) { const [y0, y1] = s.split(',').map(Number), a = i * COL, b = a + w * COL, c = k * COL, e = c + d * COL, j0 = Math.ceil((Math.max(y0, Math.min(y1, LOWEST + FOOT)) - Y0) / CELL), j1 = Math.round((Math.min(y1, Math.max(y0, HEAD)) - Y0) / CELL), less = (...at) => 1 - reach(...at, j0, j1);
          out.push({ kind: 'heap', solid: true, cam: true, x0: X0 + (a + less(at(a + 1, 0, c), -1, X, d)) * CELL, x1: X0 + (b - less(at(b - 1, 0, c), 1, X, d)) * CELL, z0: Z0 + (c + less(at(a, 0, c + 1), -X, 1, w)) * CELL, z1: Z0 + (e - less(at(a, 0, e - 1), X, 1, w)) * CELL, y0, y1, yA: y1, yB: y1 }); }
      } return out;
    },
    // One block as triangles (surface nets): one corner per cell that the surface goes through.
    mesh(id) {
      const a = id % CX, b = Math.floor(id / CX) % CZ, c = Math.floor(id / CX / CZ), pos = [], nor = [], idx = [], rou = [], S = B + 1, w = (i, j, k) => i + S * (k + S * j), I0 = a * B - 1, J0 = c * B - 1, K0 = b * B - 1, T = X * Z; mark3.fill(-1); let out = false;
      const g = (i, j, k) => V[at(i, j, k)];
      for (let j = 0; j < S; j++) for (let k = 0; k < S; k++) for (let i = 0; i < S; i++) {
        const x = I0 + i, y = J0 + j, z = K0 + k; if (x < 0 || y < 0 || z < 0 || x >= X - 1 || y >= Y - 1 || z >= Z - 1) continue; const n = at(x, y, z);
        const v0 = V[n], v1 = V[n + 1], v2 = V[n + X], v3 = V[n + X + 1], v4 = V[n + T], v5 = V[n + T + 1], v6 = V[n + T + X], v7 = V[n + T + X + 1], m = (v0 > 0) + (v1 > 0) + (v2 > 0) + (v3 > 0) + (v4 > 0) + (v5 > 0) + (v6 > 0) + (v7 > 0); if (!m || m === 8) continue;
        let sx = 0, sy = 0, sz = 0, q = 0; const e = (p, r, ox, oy, oz, ax) => { if ((p > 0) === (r > 0)) return; const t = p / (p - r); sx += ox + (ax === 0 ? t : 0); sy += oy + (ax === 1 ? t : 0); sz += oz + (ax === 2 ? t : 0); q++; };
        e(v0, v1, 0, 0, 0, 0); e(v2, v3, 0, 0, 1, 0); e(v4, v5, 0, 1, 0, 0); e(v6, v7, 0, 1, 1, 0); e(v0, v2, 0, 0, 0, 2); e(v1, v3, 1, 0, 0, 2); e(v4, v6, 0, 1, 0, 2); e(v5, v7, 1, 1, 0, 2); e(v0, v4, 0, 0, 0, 1); e(v1, v5, 1, 0, 0, 1); e(v2, v6, 0, 0, 1, 1); e(v3, v7, 1, 0, 1, 1);
        const px = X0 + (x + sx / q) * CELL, py = Y0 + (y + sy / q) * CELL, pz = Z0 + (z + sz / q) * CELL, h = CELL * 0.9; const c = x + X * z; if (py > Math.max(base[c], base[c + 1], base[c + X], base[c + X + 1]) - UNDER * 0.6) out = true; mark3[w(i, j, k)] = pos.length / 3; pos.push(px, py, pz); rou.push(rough[n] / 255);
        let nx = value(px - h, py, pz) - value(px + h, py, pz), ny = value(px, py - h, pz) - value(px, py + h, pz), nz = value(px, py, pz - h) - value(px, py, pz + h); const l = Math.hypot(nx, ny, nz) || 1; nor.push(nx / l, ny / l, nz / l);
      }
      if (!out) return null;                                             // nothing but untouched snow, which the ground hides
      const quad = (p, q, r, s, f) => { if (p < 0 || q < 0 || r < 0 || s < 0) return; f ? idx.push(p, q, r, p, r, s) : idx.push(p, r, q, p, s, r); };
      for (let j = 1; j < S; j++) for (let k = 1; k < S; k++) for (let i = 1; i < S; i++) {
        const x = I0 + i, y = J0 + j, z = K0 + k; if (x >= X - 1 || y >= Y - 1 || z >= Z - 1) continue; const o = g(x, y, z) > 0, M = (a, b, c) => mark3[w(a, b, c)];
        if (o !== g(x + 1, y, z) > 0) quad(M(i, j, k), M(i, j, k - 1), M(i, j - 1, k - 1), M(i, j - 1, k), !o); if (o !== g(x, y + 1, z) > 0) quad(M(i, j, k), M(i - 1, j, k), M(i - 1, j, k - 1), M(i, j, k - 1), !o); if (o !== g(x, y, z + 1) > 0) quad(M(i, j, k), M(i, j - 1, k), M(i - 1, j - 1, k), M(i - 1, j, k), !o);
      }
      return { pos, nor, idx, rough: rou };
    },
    all: () => [...Array(CX * CY * CZ).keys()],
    // Only what differs from untouched snow, as runs of equal steps, 16 steps per number: a hut is about 20 KB.
    keep() {
      if (it.empty) return null; const bytes = [], q = (v, n) => v === plain(n) ? 0 : 1 + Math.round((v + 127) / 254 * 30); let was = -1, many = 0; const end = () => { while (many > 0) { const n = Math.min(many, 255); bytes.push(was, n); many -= n; } };
      for (let n = 0; n < V.length; n++) { const s = q(V[n], n) * 4 + (V[n] === plain(n) ? 0 : Math.round(rough[n] / 85)); if (s === was) many++; else { end(); was = s; many = 1; } } end(); let s = ''; for (const v of bytes) s += String.fromCharCode(v); return btoa(s);
    },
    put(text) {
      let s; try { s = atob(text); } catch { return false; } let n = 0; for (let i = 0; i + 1 < s.length; i += 2) n += s.charCodeAt(i + 1); if (n !== V.length) return false; clear(); n = 0;
      for (let i = 0; i + 1 < s.length; i += 2) { const v = s.charCodeAt(i), many = s.charCodeAt(i + 1), q = v >> 2; for (let m = 0; m < many; m++, n++) if (q) { V[n] = Math.round((q - 1) / 30 * 254 - 127); rough[n] = (v & 3) * 85; } } it.empty = false; it.stamp++; return true;
    },
  };
  const mark3 = new Int32Array((B + 1) ** 3); clear(); touched.clear(); return it;
}
const STEPS = [0.1, 0.19, 0.28, 0.37, 0.46, 0.55, 0.65, 0.75, 0.85, 0.96, 1.08, 1.2, 1.35, 1.5, 1.65, 1.8, 2];
// Up, and leaning over all round, with how much each counts.
const WAYS = [[0, 1, 0, 1.4], ...[0, 1, 2, 3, 4, 5].map(i => { const a = i * Math.PI / 3 + 0.3; return [Math.cos(a) * 0.75, 0.66, Math.sin(a) * 0.75, 1]; })];
const FEW = WAYS.filter((_, i) => !i || i % 2);
