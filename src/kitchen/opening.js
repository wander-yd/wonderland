// 打開和關上廚房的櫃門、抽屜和焗爐。
// Opens and shuts the cupboards, drawers and the oven. Their shapes are in cupboards.js.
// What is inside is made a while after the house has opened, so that it doesn't make anybody wait; until then nothing opens.
//
//   const cupboards = createOpening({ list, moving, scene, prepare, heard })    list: `opens` of the kitchen's fixed shapes. prepare(): makes the inside, a promise of { group, moves, daily(on) }
//   cupboards.set(q, open)     q: one of cupboards.list: { id, kind, open, now: where its handle is, ... }
//   cupboards.step(dt, bodies, plain)   bodies: everybody, as in src/player.js. plain: whether the house has its everyday colours
import { readData, write } from '../kept.js';
import { smooth } from '../maths.js';

// 可以改：開和關各要幾秒。BODY 是門會離身體多遠（公尺），BACK 是讓開時每秒退幾公尺。
const OPEN = { door: 0.85, drawer: 0.75, oven: 1.1 }, SHUT = { door: 0.6, drawer: 0.5, oven: 0.8 }, BODY = { door: 0.27, drawer: 0.29, oven: 0.38 }, BACK = 1.05;
const SOON = 6, HERE = { x: 9, z: 7 };                                // seconds after the start, or as soon as you are close to the kitchen
export const recall = store => { const o = readData('cupboards', store); return Array.isArray(o) ? o : []; };

// The foot of a front when it is open by a share k: [x0, z0, x1, z1].
export function footOf(q, k) {
  const [[ax, , az], [bx, , bz]] = q.line, [wx, , wz] = q.way;
  if (q.kind === 'door') { const a = q.turn[1] * k, c = Math.cos(a), s = Math.sin(a), dx = bx - ax, dz = bz - az; return [ax, az, ax + dx * c + dz * s, az - dx * s + dz * c]; }
  const out = q.kind === 'oven' ? (q.hi[1] - q.lo[1]) * Math.sin(Math.hypot(...q.turn) * k) : Math.hypot(...q.shift) * k; return [ax + wx * out, az + wz * out, bx + wx * out, bz + wz * out];
}
const toLine = ([a, b, c, d], x, z) => { const dx = c - a, dz = d - b, t = Math.max(0, Math.min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a - dx * t, z - b - dz * t); };
// Whether two of them are in each other's way: when both stand open, or while one opens beside the other. NEAR leaves room for the knobs.
const NEAR = 0.03, dots = (q, k) => { const [a, b, c, d] = footOf(q, k), [ax, , az] = q.line[0], [bx, , bz] = q.line[1], out = [], lines = q.kind === 'door' ? [[a, b, c, d]] : [[a, b, c, d], [ax, az, a, b], [bx, bz, c, d]]; for (const [x, z, X, Z] of lines) for (let i = 0; i <= 12; i++) out.push([x + (X - x) * i / 12, z + (Z - z) * i / 12]); return out; };
const met = new Map();
export function clash(a, b) {
  if (a.lo[1] > b.hi[1] - 0.01 && a.kind !== 'oven' || b.lo[1] > a.hi[1] - 0.01 && b.kind !== 'oven' || [0, 2].some(i => a.wide.lo[i] > b.wide.hi[i] || b.wide.lo[i] > a.wide.hi[i])) return false; if (Math.abs(a.way[0] * b.way[0] + a.way[2] * b.way[2]) < 0.5) return true;      // round a corner: one stands before the other
  const name = [a.id, b.id].sort().join();
  if (!met.has(name)) met.set(name, [[a, b], [b, a]].some(([p, q]) => { const still = dots(p, 1); return [0.25, 0.5, 0.75, 1].some(k => { const mine = dots(q, k); return still.some(([x, z]) => mine.some(([u, v]) => Math.hypot(x - u, z - v) < NEAR)); }); }));
  return met.get(name);
}

export function createOpening({ list, moving, prepare, heard = () => {}, store }) {
  let inside = null, asked = null, time = 0, tinted = null; const was = recall(store);
  for (const q of list) Object.assign(q, { open: false, k: 0, t: 1, from: 0, now: [...q.hand], age: 9 });
  const keep = () => write('cupboards', list.filter(q => q.open).map(q => q.id), store);
  const pose = q => {
    const a = q.turn.map(v => v * q.k), b = q.shift.map(v => v * q.k), front = moving.get(q.id), back = moving.get('in:' + q.id);
    front.turn(...a); front.shift(...b); back.turn(...q.turn.map((v, i) => a[i] - v)); back.shift(...q.shift.map((v, i) => b[i] - v)); back.show(q.k > 0);
    if (q.kind === 'drawer') q.now.splice(0, 3, ...q.hand.map((v, i) => v + b[i])); else { const [x0, z0, x1, z1] = footOf(q, q.k), share = q.kind === 'door' ? q.along : 0.5, t = Math.hypot(...q.turn) * q.k, up = q.hand[1] - q.lo[1]; q.now.splice(0, 3, x0 + (x1 - x0) * share, q.kind === 'oven' ? q.lo[1] + up * Math.cos(t) + 0.06 * Math.sin(t) : q.hand[1], z0 + (z1 - z0) * share); if (q.kind === 'oven') { const out = up * Math.sin(t) + 0.06 * Math.cos(t); q.now[0] = q.hand[0] + q.way[0] * (out - 0.06); q.now[2] = q.hand[2] + q.way[2] * (out - 0.06); } }
  };
  for (const q of list) { const [[ax, , az], [bx, , bz]] = q.line; q.along = Math.min(1, Math.hypot(q.hand[0] - ax, q.hand[2] - az) / Math.hypot(bx - ax, bz - az)); }
  const load = () => asked ??= prepare().then(made => {
    inside = made; moving.add([made]); for (const q of list) { if (was.includes(q.id)) { q.open = true; q.k = 1; } pose(q); }
  }).catch(e => { console.warn('The cupboards stay shut:', e); });
  const all = {
    list, load, get ready() { return !!inside; },
    set(q, open = !q.open) {
      if (!inside || open === q.open) return; q.open = open; q.from = q.k; q.t = 0; q.age = 0; keep();
      if (open) for (const o of list) if (o !== q && o.open && clash(o, q)) all.set(o, false);
    },
    reset() { for (const q of list) all.set(q, false); },
    step(dt, bodies, plain) {
      if (!inside) { if ((time += dt) > SOON || bodies[0] && bodies[0].x > HERE.x && bodies[0].z < HERE.z && bodies[0].y < 1) load(); return; }
      if (plain !== tinted) inside.daily(tinted = plain);
      let any = false;
      for (const q of list) {
        q.age += dt; const to = q.open ? 1 : 0;
        if (q.k !== to) { q.t = Math.min(1, q.t + dt / (q.open ? OPEN : SHUT)[q.kind]); q.k = q.from + (to - q.from) * smooth(q.t); if (q.t === 1) { q.k = to; if (!to) heard(q.kind === 'drawer' ? 'shove' : 'knock', q.hand); } pose(q); }
        if (!q.k) continue; any = true;
        const foot = footOf(q, q.open ? Math.min(1, q.k + 0.3) : q.k), [wx, , wz] = q.way, [ax, , az] = q.line[0], body = BODY[q.kind];
        for (const p of bodies) {
          if (Math.abs(p.y - (q.lo[1] > 3 ? 3 : 0)) > 0.4) continue; const d = toLine(foot, p.x, p.z), before = (p.x - ax) * wx + (p.z - az) * wz; if (before < 0) continue;
          // Whoever stands there steps back while it opens. Once it is open, somebody who walks into it pushes it shut.
          const near = d < body || q.kind !== 'door' && d < 0.5 && (p.x - foot[0]) * wx + (p.z - foot[1]) * wz < body && inBetween(q.line, p, body); if (!near) continue;
          if (q.open && q.age < 1.2) { const v = Math.min(BACK, (body - Math.min(d, body)) * 9 + 0.15) * Math.exp(12 * dt); p.vx = wx * v; p.vz = wz * v; }      // as a speed, so that the feet step along; the body eases it off again (src/player.js)
          else if (q.open && Math.hypot(p.wx ?? 0, p.wz ?? 0) > 0.3) all.set(q, false);
        }
      }
      inside.group.visible = any;
    },
  };
  return all;
}
// Whether p stands within the width of the front, give or take.
const inBetween = ([[ax, , az], [bx, , bz]], p, more) => { const l = Math.hypot(bx - ax, bz - az), u = ((p.x - ax) * (bx - ax) + (p.z - az) * (bz - az)) / l; return u > -more && u < l + more; };
