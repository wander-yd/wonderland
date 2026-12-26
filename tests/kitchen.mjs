// The fridge: you can get to it, its door has room to swing, and nobody is shut in behind it.
import assert from 'node:assert/strict';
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
console.log('kitchen: the fridge can be reached and its door swings free');
