// Lumo 可以飛到哪裏，怎麼繞過東西。
// Where Lumo can fly: the open rooms downstairs and the tall space of the living room. No drawing here, so the tests can use it.
// Bedrooms, bathrooms, the storage and the stairs are not his.
import { roofY, lamps } from '../layout.js';

export const ROOM = 0.36, TIGHT = 0.3;            // metres he keeps from things when choosing a way, and at the very least
// [x0, z0, x1, z1, highest]: living room, kitchen and dining, game room, pet corner, book room
export const AREAS = [[5.1, 3, 12, 10, 2.8], [6.6, 3.1, 11.9, 11.9, 9], [11.8, 0, 18, 12, 2.8], [0, 0, 5.3, 5.3, 2.8], [0, 5.2, 5.3, 8.1, 2.8], [0, 8.1, 5.1, 12, 2.8]];
const STAIRS = [8.4, 1, 12.1, 4.5];
const G = 0.3, NX = 60, NY = 19, NZ = 40, LOW = 0.42;       // the grid he plans on

export const inHome = (x, y, z) => y < 1.9 && AREAS.some(([a, b, c, d]) => x > a && x < c && z > b && z < d) && !(x > STAIRS[0] && z < STAIRS[3] && x < STAIRS[2]);

// also: things that are not in the world now but may be back, like someone who has gone out.
export function createAir(world, also = []) {
  const hang = lamps.filter(l => l.f === 0 && !l.out && ['pendant', 'chandelier', 'floor', 'table'].includes(l.k))
    .map(l => { const r = { chandelier: 0.6 }[l.k] ?? 0.2, [x, y, z] = l.at; return { x0: x - r, x1: x + r, z0: z - r, z1: z + r, y0: l.k === 'floor' ? 0 : y - 0.2, y1: l.k === 'floor' || l.k === 'table' ? y + 0.25 : 9, kind: 'lamp ' + l.k }; });
  const things = [...[...new Set([...world.blocks, ...world.solids.filter(b => b.kind === 'part'), ...also])].filter(b => b.kind !== 'hidden' && b.kind !== 'fence' && b.x1 > -0.5 && b.x0 < 18.5 && b.z1 > -0.5 && b.z0 < 12.5 && b.y0 < 6 && b.y1 > 0.05), ...hang];
  // The things near each square metre, so that a question about one spot is quick.
  const near = Array.from({ length: 18 * 12 }, (_, i) => { const x = i % 18, z = Math.floor(i / 18); return things.filter(b => b.x0 < x + 1.5 && b.x1 > x - 0.5 && b.z0 < z + 1.5 && b.z1 > z - 0.5); });
  const gap = (x, y, z, skip) => {
    let best = 9; if (x <= 0 || x >= 18 || z <= 0 || z >= 12) return 0;
    for (const b of near[Math.floor(z) * 18 + Math.floor(x)]) { if (skip?.(b)) continue; const dx = Math.max(b.x0 - x, 0, x - b.x1), dy = Math.max(b.y0 - y, 0, y - b.y1), dz = Math.max(b.z0 - z, 0, z - b.z1); best = Math.min(best, dx * dx + dy * dy + dz * dz); }
    return Math.min(Math.sqrt(best), y, roofY(x) - 0.3 - y);
  };
  const his = (x, y, z) => AREAS.some(([a, b, c, d, top]) => x > a && x < c && z > b && z < d && y < top) && !(x > STAIRS[0] && x < STAIRS[2] && z > STAIRS[1] && z < STAIRS[3]);
  // How far outside of his rooms this is, 0 within. In the stairs it is how far it is out of them.
  const astray = (x, y, z) => his(x, y, z) ? 0 : x > STAIRS[0] && x < STAIRS[2] && z > STAIRS[1] && z < STAIRS[3] ? Math.min(x - STAIRS[0], STAIRS[2] - x, z - STAIRS[1], STAIRS[3] - z) + 1e-3 : Math.min(...AREAS.map(([a, b, c, d, top]) => Math.hypot(Math.max(a - x, 0, x - c), Math.max(b - z, 0, z - d), Math.max(y - top, 0)))) + 1e-3;
  const free = (x, y, z, r = ROOM) => his(x, y, z) && gap(x, y, z) >= r;
  function clear(a, b, r = ROOM) {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.ceil(d / 0.1));
    for (let i = 1; i <= n; i++) { const k = i / n; if (!free(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, r)) return false; }
    return true;
  }

  const at = i => [((i % NX) + 0.5) * G, LOW + (Math.floor(i / NX) % NY) * G, (Math.floor(i / NX / NY) + 0.5) * G], open = new Uint8Array(NX * NY * NZ);
  for (let i = 0; i < open.length; i++) open[i] = free(...at(i)) ? 1 : 0;
  const cell = (x, y, z) => Math.min(NX - 1, Math.max(0, Math.floor(x / G))) + NX * (Math.min(NY - 1, Math.max(0, Math.round((y - LOW) / G))) + NY * Math.min(NZ - 1, Math.max(0, Math.floor(z / G))));
  function closest(p) {
    let best = -1, far = 1.6;
    const [cx, cy, cz] = [Math.floor(p[0] / G), Math.round((p[1] - LOW) / G), Math.floor(p[2] / G)];
    for (let k = -4; k <= 4; k++) for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) {
      const x = cx + i, y = cy + j, z = cz + k; if (x < 0 || y < 0 || z < 0 || x >= NX || y >= NY || z >= NZ) continue;
      const c = x + NX * (y + NY * z); if (!open[c]) continue; const q = at(c), d = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); if (d < far) { far = d; best = c; }
    }
    return best;
  }
  // A way from a to b as a list of points, straight where it can be. null if there is none.
  const cost = new Float32Array(open.length), from = new Int32Array(open.length);
  // shun: (p) => true where he would rather not be, such as between you and the camera. He goes round it, unless there is no other way.
  function way(a, b, shun = null) {
    const known = shun && new Map(), bad = shun ? c => { let v = known.get(c); if (v === undefined) known.set(c, v = shun(at(c))); return v; } : () => false, past = (p, q) => { const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / 0.15); for (let i = 1; i <= n; i++) if (shun(p.map((v, k) => v + (q[k] - v) * i / n))) return true; return false; };
    const good = (p, q) => clear(p, q) && !(shun && past(p, q));
    if (good(a, b)) return [b];
    const s = closest(a), e = closest(b); if (s < 0 || e < 0) return null;
    const goal = at(e), heap = [[0, s]], far = c => { const q = at(c); return Math.hypot(q[0] - goal[0], q[1] - goal[1], q[2] - goal[2]); };
    const push = n => { let i = heap.push(n) - 1; while (i && heap[(i - 1) >> 1][0] > n[0]) { heap[i] = heap[(i - 1) >> 1]; i = (i - 1) >> 1; } heap[i] = n; };
    const pop = () => { const top = heap[0], n = heap.pop(); if (heap.length) { let i = 0; for (;;) { let k = 2 * i + 1; if (k >= heap.length) break; if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++; if (heap[k][0] >= n[0]) break; heap[i] = heap[k]; i = k; } heap[i] = n; } return top; };
    cost.fill(Infinity); cost[s] = 0; from[s] = -1;
    while (heap.length) {
      const [, c] = pop(); if (c === e) break; const x = c % NX, y = Math.floor(c / NX) % NY, z = Math.floor(c / NX / NY);
      for (const [i, j, k] of STEPS) {
        const nx = x + i, ny = y + j, nz = z + k; if (nx < 0 || ny < 0 || nz < 0 || nx >= NX || ny >= NY || nz >= NZ) continue;
        const n = nx + NX * (ny + NY * nz); if (!open[n]) continue;
        const d = cost[c] + Math.hypot(i, j * 1.3, k) * (bad(n) ? 12 : 1); if (d < cost[n] - 1e-4) { cost[n] = d; from[n] = c; push([d + far(n) / G * 1.1, n]); }
      }
    }
    if (cost[e] === Infinity) return null;
    const pts = []; for (let c = e; c !== -1; c = from[c]) pts.push(at(c)); pts.reverse(); if (clear(pts.at(-1), b, TIGHT)) pts.push(b);
    const out = []; let here = a;                              // leave out the corners that are not needed
    for (let i = 0; i < pts.length;) { let j = pts.length - 1; while (j > i && !good(here, pts[j])) j--; out.push(here = pts[j]); i = j + 1; }
    return out;
  }
  return { free, clear, gap, astray, way, things };
}
const STEPS = []; for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) for (const k of [-1, 0, 1]) if ((i || j || k) && Math.abs(i) + Math.abs(j) + Math.abs(k) < 3) STEPS.push([i, j, k]);
