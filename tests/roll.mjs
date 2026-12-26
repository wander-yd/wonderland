// node tests/roll.mjs : the floor sofa of the lounge. You lie down wherever you stand on it, roll every way without leaving it
// or going through somebody, end on your back, and get up beside where you ended.
import assert from 'node:assert/strict';
import { buildWorld, furnish } from '../src/world.js';
import { createPlayer } from '../src/player.js';
import { createCamera } from '../src/camera.js';
import { createRest } from '../src/rest.js';
import { heightOf } from '../src/roll.js';
import { seats } from '../src/layout.js';
import { upstairs } from '../src/room/shapes-of.js';
import * as look from '../src/game/lounge.js';

const world = buildWorld(), put = furnish(upstairs(look.blocks)), mine = upstairs(look.seats); for (const k in put) world[k].push(...put[k]); seats.push(...mine);
const lens = { position: { set() {} }, lookAt() {} }, player = createPlayer(world), camera = createCamera(lens, world), rest = createRest(world, player, camera), pad = mine.find(s => s.pad), [x0, z0, x1, z1] = pad.pad, NO = { x: 0, z: 0 };
let far = 0; const ends = s => [[0, 0], [1.55, 1.55]].map(([a]) => [s.at[0] + Math.sin(s.facing) * a, s.at[1] + Math.cos(s.facing) * a]);
const run = (t, go = NO) => { for (let i = 0; i < t * 60; i++) {
  const s = rest.seat, was = s && { at: [...s.at], roll: s.roll, mid: [s.at[0] + Math.sin(s.facing) * 0.775, s.at[1] + Math.cos(s.facing) * 0.775] }; if (!rest.update(1 / 60, Math.hypot(go.x, go.z) > 0.2, go)) player.update(1 / 60, go.x, go.z, false);
  if (rest.seat && was) { const q = rest.seat; far += Math.hypot(q.at[0] + Math.sin(q.facing) * 0.775 - was.mid[0], q.at[1] + Math.cos(q.facing) * 0.775 - was.mid[1]); for (const [x, z] of ends(q)) assert(x > x0 && x < x1 && z > z0 && z < z1, `off the pad at ${x.toFixed(2)}, ${z.toFixed(2)}`); if (!rest.up) assert(Math.abs(q.roll - was.roll) < 0.2, 'jerks'); }
} }, lie = (x, z) => { Object.assign(player, { x, y: look.blocks[0].h, z, vx: 0, vz: 0, vy: 0 }); run(0.1); assert.equal(rest.near, pad, `nowhere to lie at ${x}, ${z}`); assert(rest.sit()); run(1.2); assert.equal(rest.share, 1); };

Object.assign(player, { x: 4.1, y: 0, z: 1.8 }); run(1.2, { x: -1, z: 0 }); assert(Math.abs(player.y - look.blocks[0].h) < 1e-6 && player.x < 3, 'cannot walk onto it');
for (const [x, z] of [[2.3, 1.75], [3.3, 0.5], [3.4, 3.1], [2.6, 3.2]]) {
  lie(x, z); assert(Math.hypot(rest.seat.at[0] + 0.775 - x, rest.seat.at[1] - z) < 1.1, 'lies down far away'); assert.equal(pad.at[0], 1.6, 'the seat itself moved');
  let all = 0; for (let a = 0; a < 8; a++) { const go = { x: Math.sin(a * Math.PI / 4), z: Math.cos(a * Math.PI / 4) }; far = 0; run(2.5, go); assert(rest.seat && !rest.up, 'a push gets you up'); all += far; }
  assert(all > 6, `hardly rolls: ${all.toFixed(1)} m in eight directions`);      // some of them end at an edge
  run(3); assert(Math.abs(Math.sin(rest.seat.roll)) < 0.01 && Math.cos(rest.seat.roll) > 0.99 && !rest.seat.rolling, 'does not end on the back');
  const s = rest.seat, mid = [s.at[0] + Math.sin(s.facing) * 0.775, s.at[1] + Math.cos(s.facing) * 0.775]; assert(rest.stand()); run(1.5); assert(!rest.seat && Math.hypot(player.x - mid[0], player.z - mid[1]) < 0.05 && !player.blocked(player.x, player.z, player.y), 'does not get up where you are');
}
// A roll and the way it goes belong together: to your left the left side goes down first. And getting up halfway round.
lie(2.3, 1.75); { const s = rest.seat, r = s.roll; run(0.3, { x: 0, z: -1 }); assert(s.roll < r && s.at[1] < 1.75); run(0.25, { x: 0, z: -1 }); rest.stand(); run(1.5); assert(!rest.seat); }
// Somebody lies there: you stop beside them.
const other = mine.find(s => s.flat && s.at[1] > 2); other.taken = 'daisy'; lie(2.4, 1.2); run(4, { x: 0, z: 1 }); assert(Math.abs(rest.seat.at[1] - other.at[1]) > 0.3, 'rolls through somebody'); run(2, { x: 0, z: -1 }); assert(Math.abs(rest.seat.at[1] - other.at[1]) > 0.7, 'sticks to somebody'); other.taken = null;
// On your back, through your own eyes, you look at the screen overhead, and past it no further than before once you are up.
{ rest.stand(); run(1.5); camera.zoom = 0; lie(2.4, 1.8); run(1); assert(camera.pitch < -0.8 && camera.pitch > -1.3, `looks up by ${camera.pitch.toFixed(2)}`); camera.look(0, -9); assert(camera.pitch < -1.2); rest.stand(); run(1.5); camera.look(0, -9); assert.equal(camera.pitch, -0.9); camera.zoom = 3.4; }
assert(Math.abs(heightOf(0) - 0.12) < 1e-9 && heightOf(Math.PI / 2) > 0.19);
console.log('floor sofa: lies down anywhere on it, rolls every way and stays on it');
