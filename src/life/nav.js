// 替自己走動的角色找路，繞過家具、穿過門、上樓梯。
// The way from one spot to another through the house, for those who walk about on their own: up the stairs, through the doors, round the furniture.
// It asks the same questions as the player's own body (src/player.js), so whatever stops you stops them. No drawing here, so the tests can use it.
import { createPlayer, BODY, reach } from '../player.js';
import { outdoors, SIZE } from '../layout.js';
import { clamp } from '../maths.js';

const G = 0.15, ROOM = BODY.half + 0.01, EASY = 0.4, MOST = 26000;      // metres: the grid, what they keep from walls at the least, and what they like to keep
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export function createNav(world) {
  const feet = createPlayer({ surfaces: world.surfaces, ramps: world.ramps, solids: [], get hill() { return world.hill; } }), [X0, Z0, X1, Z1] = outdoors.bounds;
  let cells = new Map(), known = new Map(), count = -1, stamp;
  // What stands near each square metre. Furniture comes and goes with the looks of the rooms: clear() after a change that keeps the number the same, or a new world.stamp (snowballs, src/snow/balls.js).
  function clear() { cells = new Map(); known = new Map(); count = world.solids.length; stamp = world.stamp; for (const b of world.solids) for (let i = Math.floor(b.x0 - 0.5); i <= b.x1 + 0.5; i++) for (let j = Math.floor(b.z0 - 0.5); j <= b.z1 + 0.5; j++) { const k = i * 1000 + j; cells.get(k)?.push(b) ?? cells.set(k, [b]); } }
  const tight = (x, z, y, r, low = reach(y)) => x < X0 + 1 || x > X1 - 1 || z < Z0 + 1 || z > Z1 - 1 || !!cells.get(Math.floor(x) * 1000 + Math.floor(z))?.some(b => x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1 && b.y1 > low && b.y0 < y + BODY.tall);
  // A passage in the snow is dug by hand, and as wide as the digger: a point of the grid that lies in its wall is moved over to where there is room, so that no way is missed only because the grid doesn't fall into it.
  // Among furniture points stay where they are: there the ways are to keep their distance.
  function beside(x, z, y) {
    const r = BODY.half + 0.002, low = reach(y), near = (cells.get(Math.floor(x) * 1000 + Math.floor(z)) ?? []).filter(b => x + r + G / 2 > b.x0 && x - r - G / 2 < b.x1 && z + r + G / 2 > b.z0 && z - r - G / 2 < b.z1 && b.y1 > low && b.y0 < y + BODY.tall);
    if (!near.some(b => b.kind === 'heap')) return null;
    const over = (at, a, b) => [0, ...near.flatMap(q => [q[a] - r - 0.001 - at, q[b] + r + 0.001 - at])].filter(d => Math.abs(d) <= G / 2).sort((p, q) => Math.abs(p) - Math.abs(q)), zs = over(z, 'z0', 'z1');
    let best = null, least = 9; for (const dx of over(x, 'x0', 'x1')) for (const dz of zs) { const d = Math.hypot(dx, dz); if (d >= least) continue; const f = feet.floorAt(x + dx, z + dz, y); if (Math.abs(f - y) < 0.3 && !tight(x + dx, z + dz, f, r)) { least = d; best = { x: x + dx, z: z + dz, y: f }; } } return best;
  }
  // One spot of the grid reached from height y: { x, y, z, cost }, or null where nobody can stand.
  function spot(i, j, y) {
    const x = i * G, z = j * G, floor = feet.floorAt(x, z, y); if (Math.abs(floor - y) > 0.3) return null;
    const k = (i + 400) * 4e6 + (j + 400) * 2000 + Math.round((floor + 1) * 10); let s = known.get(k); if (s === undefined) { const at = tight(x, z, floor, ROOM) ? beside(x, z, floor) : { x, z, y: floor }; known.set(k, s = at && { k, i, j, ...at, cost: tight(x, z, floor, EASY) ? 1.7 : 1 }); } return s;
  }
  // Whether one can walk straight from a to b.
  function straight(a, b, avoid) {
    const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(d / 0.07)); let y = a.y;
    for (let i = 1; i <= n; i++) { const x = a.x + (b.x - a.x) * i / n, z = a.z + (b.z - a.z) * i / n, f = feet.floorAt(x, z, y); if (Math.abs(f - y) > 0.3 || tight(x, z, f, ROOM) || avoid.some(q => Math.hypot(x - q.x, z - q.z) < q.r && Math.abs(q.y - f) < 1)) return false; y = f; }
    return Math.abs(y - b.y) < 0.35;
  }
  const fresh = () => { if (count !== world.solids.length || stamp !== world.stamp) clear(); };
  const nav = {
    clear,
    // The floor below, without the furniture.
    floor: (x, z, y) => feet.floorAt(x, z, y),
    // Whether one can stand here, with a little room to spare.
    free(x, y, z, r = ROOM) { fresh(); const f = feet.floorAt(x, z, y); return Math.abs(f - y) < 0.3 && !tight(x, z, f, r); },
    // For somebody at p who wants to go on by dx, dz and stands against the edge of something: the way along it, { x, z, pace }, or null where nothing holds them. A body moves along one axis at a time, so it is held until it is past the edge altogether.
    beside(p, dx, dz) {
      const free = (x, z) => nav.free(p.x + x, p.y, p.z + z, BODY.half), sx = Math.sign(dx), sz = Math.sign(dz), pace = v => clamp(Math.abs(v) * 8, 0.08, 0.3);
      if (Math.abs(dz) >= Math.abs(dx)) return Math.abs(dx) > 0.001 && !free(0, sz * 0.02) && free(sx * 0.01, 0) ? { x: sx, z: 0, pace: pace(dx) } : null;
      return Math.abs(dz) > 0.001 && !free(sx * 0.02, 0) && free(0, sz * 0.01) ? { x: 0, z: sz, pace: pace(dz) } : null;
    },
    // Whether nothing is in the way straight from a to b.
    open: (a, b) => { fresh(); return straight(a, b, []); },
    // The spots to walk through one after another, the last of them at `to`, or null. near: it is enough to come this close. avoid: people who stand about, { x, y, z, r }.
    way(from, to, { near = 0.25, avoid = [], most = MOST } = {}) {
      fresh(); const start = [], a = { x: from.x, y: from.y, z: from.z }, end = { x: to.x, y: to.y, z: to.z }; avoid = avoid.filter(q => Math.hypot(q.x - a.x, q.z - a.z) > q.r);
      if (straight(a, end, avoid)) return [end];
      const inside = p => p.x > 0 && p.x < SIZE.w && p.z > 0 && p.z < SIZE.d, home = inside(a) && inside(end);      // from room to room nobody goes through the forest
      const open = [], best = new Map(), left = s => Math.hypot(s.i * G - end.x, s.j * G - end.z) / G + Math.abs(s.y - end.y) * 1.5;
      const push = n => { let i = open.push(n) - 1; while (i) { const p = (i - 1) >> 1; if (open[p].f <= n.f) break; open[i] = open[p]; i = p; } open[i] = n; };
      const pop = () => { const top = open[0], n = open.pop(); if (open.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= open.length) break; if (c + 1 < open.length && open[c + 1].f < open[c].f) c++; if (open[c].f >= n.f) break; open[i] = open[c]; i = c; } open[i] = n; } return top; };
      const ci = Math.round(a.x / G), cj = Math.round(a.z / G);
      for (let r = 0; r <= 5 && !start.length; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (Math.max(Math.abs(i), Math.abs(j)) === r) { const s = spot(ci + i, cj + j, a.y); if (s) start.push(s); }
      for (const s of start) { const n = { s, g: Math.hypot(s.i * G - a.x, s.j * G - a.z) / G, from: null }; n.f = n.g + left(s); best.set(s.k, n.g); push(n); }
      let hit = null, seen = 0; const reach = Math.max(near, G * 0.8);
      while (open.length && seen++ < most) {
        const n = pop(), { s } = n; if (n.g > best.get(s.k)) continue;
        if (Math.hypot(s.i * G - end.x, s.j * G - end.z) <= reach && Math.abs(s.y - end.y) < 0.35) { hit = n; break; }
        for (const [di, dj] of AROUND) {
          const q = spot(s.i + di, s.j + dj, s.y); if (!q || home && !inside({ x: q.i * G, z: q.j * G }) || di && dj && (!spot(s.i + di, s.j, s.y) || !spot(s.i, s.j + dj, s.y))) continue;
          if (avoid.some(p => Math.abs(p.y - q.y) < 1 && Math.hypot(q.i * G - p.x, q.j * G - p.z) < p.r)) continue;
          const g = n.g + (di && dj ? Math.SQRT2 : 1) * q.cost; if (g >= (best.get(q.k) ?? Infinity) - 1e-9) continue;
          best.set(q.k, g); push({ s: q, g, f: g + left(q), from: n });
        }
      }
      if (!hit) return null;
      const all = []; for (let n = hit; n; n = n.from) all.unshift({ x: n.s.x, y: n.s.y, z: n.s.z });
      if (nav.free(end.x, end.y, end.z, BODY.half) && Math.hypot(all.at(-1).x - end.x, all.at(-1).z - end.z) < 0.3) all.push(end);
      // Straight lines instead of steps of the grid.
      const out = []; let at = a, i = 0; while (i < all.length) { let j = Math.min(all.length - 1, i + 40); while (j > i && !straight(at, all[j], avoid)) j--; out.push(at = all[j]); i = j + 1; } return out;
    },
    // How far it is to walk, or Infinity.
    far(from, to, o) { const w = nav.way(from, to, o); if (!w) return Infinity; let d = 0, p = from; for (const q of w) { d += Math.hypot(q.x - p.x, q.z - p.z); p = q; } return d; },
  };
  return nav;
}
