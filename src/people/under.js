// 量出床、沙發和枕頭實際有多高，讓躺下的人知道身體下面是什麼。
// How high everything drawn is along the middle of a seat: mattress, blanket, pillow, backrest. src/people/resting.js lays people on it.
//
//   const under = createUnder(world)          under(seat) => LONG heights over the floor of the seat's storey, STEP apart
import { FLOOR_Y } from '../layout.js';
import { FROM, STEP, LONG } from './resting.js';

const RUN = 64;      // triangles looked at together: a run that is nowhere near the seat is left out at once
const WAYS = [-0.07, 0, 0.07], LIGHT = /^(glow|flame|fire|glass)$/;      // three lines side by side, metres

// The drawn heights under a seat, over the floor of its storey, every STEP along its middle. Kept until the furniture changes.
export function createUnder(world) {
  const known = new Map(), runs = new WeakMap(); let had = [];
  // Where each run of triangles is: x0, x1, z0, z1. For the house while it loads, for a room's look when somebody first lies down in it.
  function boxes(g) {
    let all = runs.get(g); if (all) return all; const { pos, idx } = g; all = new Float32Array(Math.ceil(idx.length / 3 / RUN) * 4);
    for (let r = 0; r * 4 < all.length; r++) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = r * RUN * 3, end = Math.min(idx.length, i + RUN * 3); i < end; i++) { const x = pos[idx[i] * 3], z = pos[idx[i] * 3 + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; } all.set([x0, x1, z0, z1], r * 4); }
    runs.set(g, all); return all;
  }
  for (const { groups } of world.drawn ?? []) for (const mat in groups) if (!LIGHT.test(mat)) boxes(groups[mat]);
  function look(seat) {
    const y0 = seat.y ?? FLOOR_Y[seat.f], sn = Math.sin(seat.facing), c = Math.cos(seat.facing), n = WAYS.length, high = new Float32Array(LONG * n).fill(-9), top = seat.h + 0.75, cx = seat.x ?? seat.at[0], cz = seat.z ?? seat.at[1], x = [0, 0, 0], y = [0, 0, 0], z = [0, 0, 0];
    for (const { groups, without } of world.drawn ?? []) for (const mat in groups) {
      if (LIGHT.test(mat)) continue; const { pos, idx } = groups[mat], where = boxes(groups[mat]), gone = without?.filter(p => p.mat === mat).map(p => p.corners);
      for (let r = 0; r * 4 < where.length; r++) if (where[r * 4] < cx + 1.4 && where[r * 4 + 1] > cx - 1.4 && where[r * 4 + 2] < cz + 1.4 && where[r * 4 + 3] > cz - 1.4) for (let t = r * RUN * 3, end = Math.min(idx.length, t + RUN * 3); t < end; t += 3) {
        let a = idx[t] * 3; x[0] = pos[a] - cx; z[0] = pos[a + 2] - cz; y[0] = pos[a + 1] - y0;
        for (let k = 1; k < 3; k++) { a = idx[t + k] * 3; x[k] = pos[a] - cx; y[k] = pos[a + 1] - y0; z[k] = pos[a + 2] - cz; }
        if (Math.min(y[0], y[1], y[2]) > top || Math.max(y[0], y[1], y[2]) < 0 || Math.min(x[0], x[1], x[2]) > 1.4 || Math.max(x[0], x[1], x[2]) < -1.4 || Math.min(z[0], z[1], z[2]) > 1.4 || Math.max(z[0], z[1], z[2]) < -1.4) continue;
        if (gone?.some(([p, q]) => t >= p && t < q)) continue;
        const u0 = x[0] * sn + z[0] * c, u1 = x[1] * sn + z[1] * c, u2 = x[2] * sn + z[2] * c, v0 = x[0] * c - z[0] * sn, v1 = x[1] * c - z[1] * sn, v2 = x[2] * c - z[2] * sn, all = (u1 - u0) * (v2 - v0) - (u2 - u0) * (v1 - v0); if (Math.abs(all) < 1e-9) continue;      // upright ones have nothing on top
        const i0 = Math.max(0, Math.ceil((Math.min(u0, u1, u2) - FROM) / STEP)), i1 = Math.min(LONG - 1, Math.floor((Math.max(u0, u1, u2) - FROM) / STEP)); if (i0 > i1) continue;
        for (let j = 0; j < n; j++) for (let i = i0; i <= i1; i++) {
          const u = FROM + i * STEP - u0, v = WAYS[j] - v0, k = (u * (v2 - v0) - (u2 - u0) * v) / all, m = ((u1 - u0) * v - u * (v1 - v0)) / all; if (k < -1e-6 || m < -1e-6 || k + m > 1.000001) continue;
          const h = y[0] + k * (y[1] - y[0]) + m * (y[2] - y[0]); if (h < top && h > high[i * n + j]) high[i * n + j] = h;
        }
      }
    }
    return Float32Array.from({ length: LONG }, (_, i) => { const a = high[i * n], b = high[i * n + 1], c = high[i * n + 2]; return Math.max(Math.min(a, b), Math.min(Math.max(a, b), c)); });      // the middle one of the three, so that a seam or a fold says nothing
  }
  return seat => {
    const now = (world.drawn ?? []).flatMap(d => [d.groups, d.without]); if (now.length !== had.length || now.some((d, i) => d !== had[i])) { known.clear(); had = now; }
    const key = [seat.x ?? seat.at[0], seat.z ?? seat.at[1], seat.y ?? FLOOR_Y[seat.f], seat.h, seat.facing].map(v => v.toFixed(2)).join(); if (!known.has(key)) { if (known.size > 40) known.clear(); known.set(key, look(seat)); } return known.get(key);
  };
}
