// 聲音怎麼傳到耳朵：從門口繞過來、隔牆變悶、每個房間有自己的回音。
// How a sound gets to the ears. Rooms are joined where no wall stands between them; a sound takes the shortest way through those openings,
// quieter with every metre and duller with every bend, and seems to come from the first opening on the way. Walls let a little of the low part through.
// The openings are found in the walls of the house, so nothing here has to change when src/layout.js does.
//
//   const ways = createWays(world);
//   ways.heard([x, y, z] of the ears, [x, y, z] of the sound)   { gain: 0 to 1, tone: the highest pitch let through in Hz, from: [x, y, z] it seems to come from }
//   ways.space(x, y, z)                                          the room whose air is there, 'out' for outdoors
import * as L from '../layout.js';

// 可以改：REACH 是離多遠會小一半（公尺），BEND 是轉彎會悶多少，LEAK 是牆漏過來多少，SHUT 是大門隔掉多少。
const REACH = 2.6, BEND = 0.95, LEAK = 0.1, SHUT = 0.3;
const CLEAR = 14000, MOST = 9000, LOW = 260, EAR = 1.3, CELL = 0.1, FAR = 6, STEPS = [0.05, 0.2, 0.35, 0.5, 0.65, 0.8, 0.95];
const within = (r, x, z) => x >= r[0] && x < r[0] + r[2] && z >= r[1] && z < r[1] + r[3];
const away = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

const HOUSE = [0, 0, L.SIZE.w, L.SIZE.d], ROOMS = [0, 1].map(f => L.rooms.filter(r => r.f === f));
const roomOn = (f, x, z) => { for (const r of ROOMS[f]) if (within(r.r, x, z)) return r.id; }, downstairs = (x, z) => roomOn(0, x, z) ?? 'out';
const onFloor = (f, x, z) => !within(HOUSE, x, z) ? 'out' : f && L.slabs.some(r => within(r, x, z)) ? roomOn(1, x, z) ?? 'out' : f && L.ceilings.some(c => within(c.r, x, z)) ? 'living' : downstairs(x, z);
export const space = (x, y, z) => onFloor(y > 1.9 ? 1 : 0, x, z);

// Every opening: { a, b: the rooms, p, q: its ends, shut: whether a front door is in it }.
export function openings(world) {
  const walls = world.camBlocks.filter(b => ['wall', 'glass', 'stone'].includes(b.kind)), found = [], low = new Set(L.rooms.filter(r => r.f === 0).map(r => r.id));
  for (const f of [0, 1]) {
    const y = L.FLOOR_Y[f] + EAR, near = walls.filter(b => b.y0 < y && b.y1 > y), blocked = (x, z) => near.some(b => x > b.x0 - 0.01 && x < b.x1 + 0.01 && z > b.z0 - 0.01 && z < b.z1 + 0.01);
    const nx = Math.round(L.SIZE.w / CELL), nz = Math.round(L.SIZE.d / CELL), grid = Array.from({ length: nx * nz }, (_, i) => onFloor(f, (i % nx + 0.5) * CELL, (Math.floor(i / nx) + 0.5) * CELL)), cell = (i, j) => i < 0 || j < 0 || i >= nx || j >= nz ? 'out' : grid[j * nx + i];
    for (const alongX of [true, false]) {
      const [along, across] = alongX ? [nx, nz] : [nz, nx];
      for (let i = 0; i <= across; i++) {
        let run = null; const line = i * CELL, end = () => { if (run && run.to - run.from > 0.25) { const at = c => alongX ? [c, y, line] : [line, y, c]; found.push({ a: run.a, b: run.b, p: at(run.from), q: at(run.to), shut: run.a === 'out' || run.b === 'out' }); } run = null; };
        for (let j = 0; j < along; j++) {
          const c = (j + 0.5) * CELL, a = alongX ? cell(j, i - 1) : cell(i - 1, j), b = alongX ? cell(j, i) : cell(i, j);
          // The open middle of the house belongs to the rooms below it, which are joined down there already.
          if (a === b || f && low.has(a) && low.has(b) || (alongX ? blocked(c, line) : blocked(line, c))) { end(); continue; }
          if (run?.a !== a || run.b !== b) { end(); run = { a, b, from: c - CELL / 2 }; } run.to = c + CELL / 2;
        }
        end();
      }
    }
  }
  return found;
}

export function createWays(world) {
  const from = new Map(); for (const o of openings(world)) for (const [here, next] of [[o.a, o.b], [o.b, o.a]]) { if (!from.has(here)) from.set(here, []); from.get(here).push({ next, ...o }); }
  // The point of an opening that lies nearest to the straight line.
  const through = ({ p, q }, a, b) => { let best = null, least = Infinity; for (const t of STEPS) { const m = [0, 1, 2].map(i => p[i] + (q[i] - p[i]) * t), d = away(m, a) + away(m, b); if (d < least) { least = d; best = m; } } return best; };
  const turned = (u, v) => u ? Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1] + u[2] * v[2]))) : 0;
  function way(ear, src) {
    const goal = space(...src), start = space(...ear), seen = [start]; let best = null;
    (function go(room, at, len, bend, dir, first, shut) {
      const v = src.map((c, i) => c - at[i]), d = Math.hypot(...v) || 0.01;
      if (best && len + d + bend * 2.5 + shut * 12 >= best.cost) return;
      if (room === goal) { const b = bend + turned(dir, v.map(c => c / d)); const cost = len + d + b * 2.5 + shut * 12; if (!best || cost < best.cost) best = { len: len + d, bend: b, shut, from: first ?? src, cost }; return; }
      if (seen.length > FAR) return;
      for (const o of from.get(room) ?? []) {
        if (seen.includes(o.next)) continue; const m = through(o, at, src), w = m.map((c, i) => c - at[i]), l = Math.hypot(...w) || 0.01, u = l > 0.3 ? w.map(c => c / l) : null;
        seen.push(o.next); go(o.next, m, len + l, bend + (u ? turned(dir, u) : 0), u ?? dir, first ?? (l > 0.3 ? m : null), shut + (o.shut ? 1 : 0)); seen.pop();
      }
    })(start, ear, 0, 0, null, null, 0);
    return best;
  }
  function heard(ear, src, reach = REACH) {
    const w = way(ear, src), wall = LEAK / (1 + (away(ear, src) / reach) ** 2) * (space(...ear) === 'out' ? 0.5 : 1); if (!w) return { gain: wall, tone: LOW, from: src };
    const door = SHUT ** w.shut, straight = !w.bend && w.len < away(ear, src) + 0.01;
    return { gain: Math.max(wall, door * Math.exp(-0.32 * w.bend) / (1 + (w.len / reach) ** 2)), tone: Math.max(LOW, (straight ? CLEAR : MOST) * Math.exp(-BEND * w.bend - 0.05 * w.len) * 0.09 ** w.shut), from: w.from };
  }
  return { heard, way, space };
}

// 可以改：每種房間的回音，[幾秒, 多大聲]。
export const ECHOES = { tiled: [0.55, 0.3], small: [0.25, 0.1], soft: [0.28, 0.07], big: [0.95, 0.17] };
const TILED = new Set(['kitchen', 'toilet', 'bath', 'ensuite']), LIVED = new Set(['game', 'petnook', 'books', 'daisy', 'reserved', 'lotus', 'bedroom', 'private']);
// Which echo a room has: tiles ring, rooms full of books and beds swallow it, the open middle of the house is large.
export function echoOf(id) { if (id === 'out') return null; if (TILED.has(id)) return 'tiled'; if (LIVED.has(id)) return 'soft'; const r = L.rooms.find(r => r.id === id); return r && r.r[2] * r.r[3] > 15 || id === 'stairs' || id === 'balcony' ? 'big' : 'small'; }
