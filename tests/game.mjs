// node tests/game.mjs : every look of the game room. Lumo still finds his place there and a way to it, also when the
// room changes around him; the way from the living room to the pet corner stays open; the screens can be drawn at any time.
import assert from 'node:assert/strict';
import { buildWorld, furnish } from '../src/world.js';
import { createPlayer } from '../src/player.js';
import { createMind, SPOTS } from '../src/lumo/mind.js';
import { styles } from '../src/game/styles.js';
import { upstairs } from '../src/room/shapes-of.js';
import * as games from '../src/game/games.js';

const spot = SPOTS.find(s => s.id === 'pool'), world = buildWorld(), mind = createMind(world, { random: () => 0.5 }); let put = null;
for (const { id, zh } of styles) {
  const look = await import(`../src/game/${id}.js`); assert.equal(look.id, id); assert.equal(look.zh, zh); assert.equal(look.floor, 0);
  for (const list of [look.blocks, look.seats, look.lamps]) for (const b of list) assert.equal(b.f, 0, `${id}: something is on the wrong floor`);
  Object.assign(mind.me, { x: 4.7, y: 1.2, z: 1.2, down: 0 });       // where the cabinets, the desk and the shelves are
  for (const k in put) world[k].splice(-put[k].length || Infinity); put = furnish(upstairs(look.blocks)); for (const k in put) world[k].push(...put[k]);
  mind.learn(); assert(mind.air.free(mind.me.x, mind.me.y, mind.me.z, 0.3), `${id}: Lumo is stuck in something`);
  assert(mind.air.free(...spot.at), `${id}: Lumo's place is taken`); assert(mind.air.way([9.3, 1.3, 7.6], spot.at), `${id}: Lumo can't get there`);
  const p = createPlayer(world); for (let i = 0; i <= 40; i++) { const t = i / 40, x = 5.6 - 1.1 * t, z = 3.8 + 2.2 * t; assert(!p.blocked(x, z, 0), `${id}: the way to the pet corner is blocked at ${x.toFixed(1)}, ${z.toFixed(1)}`); }
}
// The games run on numbers alone, so a canvas that writes nothing down is enough.
const g = new Proxy({}, { get: (o, k) => k in o ? o[k] : (...a) => { for (const v of a) if (typeof v === 'number') assert(Number.isFinite(v), `${String(k)} got ${v}`); return { addColorStop() {} }; }, set: (o, k, v) => { o[k] = v; return true; } });
for (const [name, draw] of Object.entries(games)) for (const t of [0, 0.4, 7.77, 123.4, 86400]) assert.doesNotThrow(() => draw(g, 256, 256, t), name);
console.log(`game room: ${styles.length} looks, Lumo and the way through are fine, ${Object.keys(games).length} games play`);
