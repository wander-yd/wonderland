// 量出床、沙發和枕頭實際有多高，讓躺下的人知道身體下面是什麼。
// How high everything drawn is along the middle of a seat: mattress, blanket, pillow, backrest. src/people/resting.js lays people on it.
//
//   const under = createUnder(world)          under(seat) => LONG heights over the floor of the seat's storey, STEP apart, and .wall: how far ahead of the middle something upright behind it comes, at each of WALL heights over the seat, -9 for nothing; under.bed(seat) => the whole bed, or null while it is being measured
import { FLOOR_Y } from '../layout.js';
import { FROM, STEP, LONG, WALL } from './resting.js';
import { bedOf } from './lying/bed.js';
import { lapOf } from './seated/heights.js';
import { piece } from '../turns.js';

const RUN = 64;      // triangles looked at together: a run that is nowhere near the seat is left out at once
const WAYS = [-0.07, 0, 0.07], LIGHT = /^(glow|flame|fire|glass)$/, ROUND = 1.4;      // three lines side by side, metres; and how far round the seat is looked

// The drawn heights under a seat, over the floor of its storey, every STEP along its middle. Kept until the furniture changes.
export function createUnder(world) {
  const known = new Map(), works = new Map(), runs = new WeakMap(); let had = [];
  // Where each run of triangles is: x0, x1, z0, z1. For the house while it loads, for a room's look when somebody first lies down in it.
  function boxes(g) {
    let all = runs.get(g); if (all) return all; const { pos, idx } = g; all = new Float32Array(Math.ceil(idx.length / 3 / RUN) * 4);
    for (let r = 0; r * 4 < all.length; r++) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = r * RUN * 3, end = Math.min(idx.length, i + RUN * 3); i < end; i++) { const x = pos[idx[i] * 3], z = pos[idx[i] * 3 + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; } all.set([x0, x1, z0, z1], r * 4); }
    runs.set(g, all); return all;
  }
  for (const { groups } of world.drawn ?? []) for (const mat in groups) if (!LIGHT.test(mat)) boxes(groups[mat]);
  // Calls fn(material, u, y, v) for every triangle near a seat, three corners each, in the seat's own frame: u along it towards the feet, y over the floor, v across. The arrays are used again for the next one.
  // A generator, so that it can take turns with the picture.
  function* near(seat, top, fn) {
    let n = 0;
    const y0 = seat.y ?? FLOOR_Y[seat.f], sn = Math.sin(seat.facing), c = Math.cos(seat.facing), cx = seat.x ?? seat.at[0], cz = seat.z ?? seat.at[1], u = [0, 0, 0], y = [0, 0, 0], v = [0, 0, 0];
    for (const { groups, without } of world.drawn ?? []) for (const mat in groups) {
      if (LIGHT.test(mat)) continue; const { pos, idx } = groups[mat], where = boxes(groups[mat]), gone = without?.filter(p => p.mat === mat).map(p => p.corners);
      for (let r = 0; r * 4 < where.length; r++) if (where[r * 4] < cx + ROUND && where[r * 4 + 1] > cx - ROUND && where[r * 4 + 2] < cz + ROUND && where[r * 4 + 3] > cz - ROUND) { if (++n % 12 === 0) yield; for (let t = r * RUN * 3, end = Math.min(idx.length, t + RUN * 3); t < end; t += 3) {
        let x0 = 9, x1 = -9, z0 = 9, z1 = -9; for (let k = 0; k < 3; k++) { const a = idx[t + k] * 3, x = pos[a] - cx, z = pos[a + 2] - cz; y[k] = pos[a + 1] - y0; u[k] = x * sn + z * c; v[k] = x * c - z * sn; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
        if (Math.min(y[0], y[1], y[2]) > top || Math.max(y[0], y[1], y[2]) < 0 || x0 > ROUND || x1 < -ROUND || z0 > ROUND || z1 < -ROUND || gone?.some(([p, q]) => t >= p && t < q)) continue; fn(mat, u, y, v);
      } }
    }
  }
  function look(seat) {
    const n = WAYS.length, high = new Float32Array(LONG * n).fill(-9), top = seat.h + 0.75, walls = new Float32Array(WALL.length * n).fill(-9);
    // Where a triangle behind the seat crosses each of the three lines, seen from the side: how far ahead that comes at each height.
    const upright = (u, y, v) => {
      for (let j = 0; j < n; j++) { const p = []; for (let k = 0; k < 3; k++) { const a = v[k] - WAYS[j], b = v[(k + 1) % 3] - WAYS[j]; if (a > 0 === b > 0) continue; const f = a / (a - b), o = (k + 1) % 3; p.push([u[k] + (u[o] - u[k]) * f, y[k] + (y[o] - y[k]) * f]); }
        if (p.length < 2) continue; const [[u0, y0], [u1, y1]] = p[0][1] < p[1][1] ? p : [p[1], p[0]]; WALL.forEach((h, i) => { const f = (seat.h + h - y0) / (y1 - y0); if (f >= 0 && f <= 1) walls[i * n + j] = Math.max(walls[i * n + j], u0 + (u1 - u0) * f); }); }
    };
    for (const _ of near(seat, top, (mat, u, y, v) => {
      const [u0, u1, u2] = u, [v0, v1, v2] = v; if (Math.max(u0, u1, u2) < -0.12) upright(u, y, v);
      const all = (u1 - u0) * (v2 - v0) - (u2 - u0) * (v1 - v0); if (Math.abs(all) < 1e-9) return;      // upright ones have nothing on top
      const i0 = Math.max(0, Math.ceil((Math.min(u0, u1, u2) - FROM) / STEP)), i1 = Math.min(LONG - 1, Math.floor((Math.max(u0, u1, u2) - FROM) / STEP)); if (i0 > i1) return;
      for (let j = 0; j < n; j++) for (let i = i0; i <= i1; i++) {
        const u = FROM + i * STEP - u0, v = WAYS[j] - v0, k = (u * (v2 - v0) - (u2 - u0) * v) / all, m = ((u1 - u0) * v - u * (v1 - v0)) / all; if (k < -1e-6 || m < -1e-6 || k + m > 1.000001) continue;
        const h = y[0] + k * (y[1] - y[0]) + m * (y[2] - y[0]); if (h < top && h > high[i * n + j]) high[i * n + j] = h;
      }
    }));
    const middle = (a, b, c) => Math.max(Math.min(a, b), Math.min(Math.max(a, b), c)), wall = WALL.map((_, i) => middle(...walls.subarray(i * n, i * n + 3)));      // the middle one of the three, so that a seam or a fold says nothing
    return Object.assign(Float32Array.from({ length: LONG }, (_, i) => middle(high[i * n], high[i * n + 1], high[i * n + 2])), { wall });
  }
  // Kept until the furniture changes.
  const fresh = () => { const now = (world.drawn ?? []).flatMap(d => [d.groups, d.without]); if (now.length !== had.length || now.some((d, i) => d !== had[i])) { known.clear(); works.clear(); had = now; } }, keyOf = (seat, kind = '') => kind + [seat.x ?? seat.at[0], seat.z ?? seat.at[1], seat.y ?? FLOOR_Y[seat.f], seat.h, seat.facing].map(v => v.toFixed(2)).join();
  const kept = (seat, make) => { fresh(); const key = keyOf(seat); if (!known.has(key)) { if (known.size > 40) known.clear(); known.set(key, make(seat)); } return known.get(key); };
  // under.bed(seat): the same over the whole width, with what is hard beside it (src/people/lying/bed.js). That takes longer, so it is done in pieces: null until it is ready.
  // under.lap(seat): how high the furniture round somebody who sits there is, and what stands behind them (src/people/seated/heights.js). In pieces, too.
  function piecewise(seat, kind, make) {
    fresh(); const key = keyOf(seat, kind), had = known.get(key); if (had) return had; let work = works.get(key); if (!work) works.set(key, work = { out: null, job: function* () { work.out = yield* make(near, seat); }() });
    if (!piece(work.job)) return null; works.delete(key); if (known.size > 40) known.clear(); known.set(key, work.out); return work.out;
  }
  return Object.assign(seat => kept(seat, look), { bed: seat => piecewise(seat, 'bed', bedOf), lap: seat => piecewise(seat, 'lap', lapOf), near });
}
