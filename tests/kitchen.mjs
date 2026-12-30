// The fridge: you can get to it, its door has room to swing, and nobody is shut in behind it. The cupboards, drawers and the oven: a hand gets to each, it opens without going through anything, and two never stand in each other.
import assert from 'node:assert/strict';
import './setup/bare.mjs';
import { buildWorld } from '../src/world.js';
import { createPlayer } from '../src/player.js';
import { buildKitchen, fridge, openLeaf, swingPoint } from '../src/kitchen/kitchen.js';

const world = buildWorld(), p = createPlayer(world), k = buildKitchen(), [x, z] = fridge.front;
assert(!p.blocked(x + 0.35, z + 0.5, 0), 'no room to stand in front of the fridge');
for (const g of Object.values(k.door.groups)) for (let v = 0; v < g.pos.length; v += 30) {
  const q = swingPoint([g.pos[v], g.pos[v + 1], g.pos[v + 2]]);
  assert(q[0] > 12.07, `the open door goes ${(12.07 - q[0]).toFixed(3)} m into the wall`);
}
const past = createPlayer({ ...world, solids: [...world.solids, openLeaf] });
assert(!past.blocked(12.75, 1.3, 0), 'the open door leaves no room to stand'); assert(past.blocked(12.2, 1.2, 0));
for (const n of ['fixed', 'small', 'cold', 'door']) for (const [m, g] of Object.entries(k[n].groups)) assert(g.pos.every(Number.isFinite) && g.nor.every(Number.isFinite), `broken shape in ${n} ${m}`);

const { Euler, Vector3 } = await import('three'), { clash, footOf } = await import('../src/kitchen/opening.js'), { buildNooks, burners } = await import('../src/kitchen/kitchen.js'), nooks = buildNooks(), { opens, moves, groups } = k.fixed, hard = [...k.fixed.occluders.filter(o => !o.hollow), ...k.door.occluders];
for (const [m, g] of Object.entries(nooks.groups)) assert(g.pos.every(Number.isFinite) && g.nor.every(Number.isFinite), `broken shape in the cupboards: ${m}`);
assert.equal(new Set(opens.map(q => q.id)).size, opens.length); assert(opens.length > 30);
for (const hand of [...opens.map(q => q.hand), ...burners.map(q => q.hand)]) {
  let free = false; for (let a = 0; a < 6.28; a += 0.2) for (const d of [0.4, 0.55, 0.7, 0.85]) free ||= !p.blocked(hand[0] + Math.sin(a) * d, hand[2] + Math.cos(a) * d, 0); assert(free, 'nobody can stand at ' + hand);
}
for (const q of opens) {
  const front = moves.find(m => m.id === q.id), inner = nooks.moves.find(m => m.id === 'in:' + q.id); assert(front && inner, q.id + ' has no front or no inside'); assert(q.line && q.way && q.lo.every((v, i) => v < q.hi[i]), q.id);
  const corners = new Set(); for (const { mat, idx } of front.parts) for (const i of idx) corners.add(groups[mat].pos.slice(i * 3, i * 3 + 3).map(v => v.toFixed(3)).join());
  for (const share of [0.2, 0.4, 0.6, 0.8, 1]) {
    const e = new Euler(...q.turn.map(v => v * share)), v = new Vector3(); for (const c of corners) {
      v.set(...c.split(',').map((n, i) => n - front.hinge[i])).applyEuler(e); const at = v.toArray().map((n, i) => n + front.hinge[i] + q.shift[i] * share); assert(at[1] > 0.004, `${q.id} goes into the floor`);
      const hit = [...hard, ...opens.filter(o => o !== q)].find(b => at.every((n, i) => n > b.lo[i] + 0.012 && n < b.hi[i] - 0.012)); assert(!hit, `${q.id} at ${share} goes through ${hit?.id ?? JSON.stringify(hit)}: ${at.map(n => n.toFixed(3))}`);
      if (share === 1) assert(at.every((n, i) => n > q.wide.lo[i] - 0.03 && n < q.wide.hi[i] + 0.03), `${q.id}: its open box is too small: ${at} ${JSON.stringify(q.wide)}`);
    }
    const f = footOf(q, share); assert(f.every(Number.isFinite));
  }
  for (const o of opens) assert.equal(clash(q, o), clash(o, q));
}
console.log(`kitchen: the fridge can be reached and its door swings free, and so do ${opens.length} cupboards and drawers`);
