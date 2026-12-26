// node tests/bath.mjs : the tubs are hollow and closed, the water fits in them, and you fit too.
import assert from 'node:assert/strict';
import { furniture, seats, FLOOR_Y } from '../src/layout.js';
import { buildHouse } from '../src/house.js';
import { buildWorld } from '../src/world.js';
import { Shapes } from '../src/shapes.js';
import { createPlayer } from '../src/player.js';
import { tubShapes, insetAt, outline, basinOf, spoutOf } from '../src/bath/tub.js';

const tubs = furniture.filter(f => f.k === 'tub'), house = buildHouse(buildWorld()); assert.equal(tubs.length, 2); assert(house.groups.plain);
for (const f of tubs) {
  const { r: [x, z, w, d], h, id } = f, y = FLOOR_Y[f.f], s = new Shapes(); tubShapes(s, f, y, 0xffffff, 0xc79a4e); const g = s.groups.plain, at = i => g.pos.slice(i * 3, i * 3 + 3);
  assert(g.pos.every(Number.isFinite) && g.nor.every(Number.isFinite), `${id}: a broken shape`);
  for (let i = 0; i < g.idx.length; i += 3) { const [a, b, c] = [0, 1, 2].map(k => at(g.idx[i + k])), u = b.map((v, k) => v - a[k]), v = c.map((q, k) => q - a[k]), n = g.nor.slice(g.idx[i] * 3, g.idx[i] * 3 + 3), dot = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2]; assert(dot > -1e-9, `${id}: a face looks the wrong way`); }
  for (let v = 0; v < g.pos.length; v += 3) assert(g.pos[v] > x - 0.001 && g.pos[v] < x + w + 0.001 && g.pos[v + 2] > z - 0.001 && g.pos[v + 2] < z + d + 0.001, `${id}: sticks out`);
  // Nothing in the middle above the bottom, and no light is stopped there.
  const mid = [x + w / 2, y + h * 0.6, z + d / 2]; assert(!s.occluders.some(o => mid.every((v, k) => v > o.lo[k] && v < o.hi[k])), `${id}: not hollow`);
  // The higher the water, the wider it may be; it never reaches the outside.
  let was = 1; for (let up = 0.1; up < h - 0.05; up += 0.02) { const i = insetAt(h, up); assert(i <= was + 1e-9 && i > 0.06 && i < 0.27, `${id}: the water does not fit at ${up}`); was = i; }
  assert.equal(outline(x, z, x + w, z + d, 0).length, outline(x, z, x + w, z + d, 0.2).length);
  const { mouth } = spoutOf(f), b = basinOf(f); assert(mouth[0] > b.x0 - 0.1 && mouth[0] < b.x1 + 0.1 && mouth[2] > b.z0 - 0.1 && mouth[2] < b.z1 + 0.1 && mouth[1] > h, `${id}: the tap misses the tub`);
  // Your back, your hips and your feet are inside, and you look at the tap.
  const seat = seats.find(q => q.tub === id), way = [Math.sin(seat.facing), Math.cos(seat.facing)]; assert(seat, `${id}: no seat`);
  for (const a of [-0.2, 0, 0.8]) { const p = [seat.at[0] + way[0] * a, seat.at[1] + way[1] * a]; assert(p[0] > x + 0.1 && p[0] < x + w - 0.1 && p[1] > z + 0.1 && p[1] < z + d - 0.1, `${id}: ${a} m along you are outside the tub`); }
  assert((mouth[0] - seat.at[0]) * way[0] + (mouth[2] - seat.at[1]) * way[1] > 0.5, `${id}: your back is at the tap`);
}
// You jump in, stand on the bottom with your feet under water, wade about, and jump out again. Nobody stays on the rim.
const world = buildWorld(), dt = 1 / 60; let ways = 0;
for (const f of tubs) {
  const b = world.solids.find(q => q.k === 'tub' && q.x0 === f.r[0]), mx = (b.x0 + b.x1) / 2, mz = (b.z0 + b.z1) / 2, floor = FLOOR_Y[f.f];
  for (const [x, z, dx, dz] of [[b.x0 - 0.3, mz, 1, 0], [b.x1 + 0.3, mz, -1, 0], [mx, b.z0 - 0.3, 0, 1], [mx, b.z1 + 0.3, 0, -1]]) {
    const p = createPlayer(world), run = (n, a, c) => { for (let i = 0; i < n; i++) p.update(dt, a, c, false); }, dry = () => p.y === floor; Object.assign(p, { x, z, y: floor }); if (p.blocked(x, z, floor)) continue; ways++;
    run(60, dx, dz); assert(dry(), `${f.id}: you walk into the tub without a jump`); p.moves.jump(); run(40, dx, dz); run(90, 0, 0);
    const wet = () => p.y === b.hollow.y && p.x > b.x0 + 0.15 && p.x < b.x1 - 0.15 && p.z > b.z0 + 0.15 && p.z < b.z1 - 0.15; assert(wet(), `${f.id}: after the jump you stand at ${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)}`); assert(b.y1 - p.y > 0.4);
    const at = [p.x, p.z]; for (const s of [1, -1]) { run(90, dz * s, dx * s); assert(wet()); } run(90, -dx, -dz); assert(wet(), 'you walk through the side'); assert(at.length); p.moves.jump(); run(60, -dx, -dz); run(30, 0, 0); assert(dry(), `${f.id}: you can't get out`);
  }
}
assert(ways >= 3); console.log(`bath: both tubs are hollow, the water fits, and so do you, sitting or standing (${ways} ways in and out)`);
