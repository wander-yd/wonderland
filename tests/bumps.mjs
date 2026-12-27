// node tests/bumps.mjs : whatever is drawn in the house and in every look is in somebody's way or gets stepped on (src/bumps.js), and goes away with its look.
import assert from 'node:assert/strict';
import '../tools/clipping.mjs';                                             // first: it makes the models load in Node
const { wholeWorld, wear, takeOff } = await import('../tools/world.mjs'), { bumps } = await import('../src/bumps.js'), { shapesOf } = await import('../src/room/shapes-of.js'), { createPlayer } = await import('../src/player.js');
const world = wholeWorld(), lists = ['blocks', 'solids', 'camBlocks', 'surfaces', 'flats'], sizes = () => lists.map(k => world[k].length).join(), left = (shapes, name) => { const b = bumps(shapes, world), all = [...b.solids, ...b.surfaces]; assert.equal(all.length, 0, `${name}: ${all.length} drawn things have no shape to bump into, such as ${JSON.stringify(all[0])}`); };
left(world.house, 'the house'); left(world.house.kitchen.fixed, 'the kitchen');

// Every look, put on and taken off again.
let looks = 0, most = 0; const bare = sizes();
for (const at of ['game', 'room', 'daisy', 'meta', 'bedroom']) for (const { id } of (await import(`../src/${at}/styles.js`)).styles) {
  const look = await import(`../src/${at}/${id}.js`), t = performance.now(), put = wear(world, look); most = Math.max(most, performance.now() - t); left(shapesOf(look), `${at}/${id}`); looks++;
  takeOff(world, put); assert.equal(sizes(), bare, `${at}/${id} leaves something behind`);
}

// Somebody who walks at them stops, wherever they come from. [what, where it is, how high the floor is]
for (const [what, [x, y, z], ways] of [['the mantel', [7.45, 0, 7.7], [[-1, 0]]], ['the floor lamp by the sofa', [11.1, 0, 5.75], [[1, 0], [-1, 0], [0, 1]]], ['the floor lamp upstairs', [12.7, 3, 4.6], [[1, 0], [0, 1], [0, -1]]]]) for (const [dx, dz] of ways) {
  const p = createPlayer(world); Object.assign(p, { x: x - dx * 0.95, y, z: z - dz * 0.95 }); if (p.blocked(p.x, p.z, p.y)) continue; let near = 9; for (let i = 0; i < 120; i++) { p.update(1 / 60, dx, dz, false); near = Math.min(near, Math.max(Math.abs(p.x - x), Math.abs(p.z - z))); } assert(near > 0.25, `one walks into ${what}: ${near.toFixed(2)} m from its middle`);
}
// Along a wall with frames and curtains nobody gets caught.
{ const p = createPlayer(world); Object.assign(p, { x: 12.6, y: 3, z: 11.6 }); if (!p.blocked(p.x, p.z, p.y)) { for (let i = 0; i < 30; i++) p.update(1 / 60, 1, 0.4, false); assert(p.x > 12.9, 'caught on a curtain'); } }
console.log(`bumps: the house and ${looks} looks have a shape for everything drawn, the slowest look takes ${most.toFixed(0)} ms`);
