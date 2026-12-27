// node tests/width.mjs : whoever is wider than BODY (src/player.js) keeps clear of walls where there is room, gets through every gap the others get through, and arms give way to a wall.
import assert from 'node:assert/strict';
import { PEOPLE } from '../tools/contact.mjs';
const { wholeWorld } = await import('../tools/world.mjs'), { createPlayer, BODY } = await import('../src/player.js'), { groundOf } = await import('../src/people/ground.js'), { createNav } = await import('../src/life/nav.js');
const world = wholeWorld(), wide = { side: 0.36, deep: 0.27 }, nav = createNav(world), at = (x, y, z, facing = 0) => Object.assign(createPlayer(world, { x, y, z, facing }), { girth: wide });

// Put close to a wall they step away from it, no further than they are wide, and then stand still.
{
  const wall = { x0: 4, x1: 4.1, z0: 0, z1: 10, y0: 0, y1: 2.5 }, open = { solids: [wall], surfaces: [{ x0: 0, x1: 18, z0: 0, z1: 12, y: 0 }], ramps: [], blocks: [] }, stand = (solids, x, secs = 2) => { const p = createPlayer({ ...open, solids }, { x, y: 0, z: 5, facing: 0 }); p.girth = wide; for (let i = 0; i < secs * 60; i++) p.update(1 / 60, 0, 0, false); return p; };
  const p = stand([wall], 4.1 + BODY.half + 0.001); assert(Math.abs(p.x - 4.1 - wide.side) < 0.01 && p.speed < 0.01, `stands ${(p.x - 4.1).toFixed(3)} m from the wall`);
  const q = stand([wall, { ...wall, x0: 4.7, x1: 4.8 }], 4.45); assert(Math.abs(q.x - 4.4) < 0.01 && q.speed < 0.01, `not in the middle of a narrow passage: ${q.x.toFixed(3)}`);
  const plain = createPlayer({ ...open, solids: [wall] }, { x: 4.35, y: 0, z: 5 }); for (let i = 0; i < 60; i++) plain.update(1 / 60, 0, 0, false); assert.equal(plain.x, 4.35, 'somebody without a width moves by themselves');
}

// Through every door and every narrow place, along the way the residents take.
let ways = 0; const ends = [[7.68, 0, 4.32], [10.8, 0, 0.72], [9.5, 0, 7.4], [1.75, 0, 8.75], [15.5, 0, 9], [6.6, 0, 1.9], [6.96, 3, 1.68], [13.7, 3, 5], [16, 3, 6.3], [14.5, 3, 10], [3, 3, 9]].filter(([x, y, z]) => nav.free(x, y, z));
for (const a of ends) for (const b of ends) if (a !== b) {
  const [x, y, z] = a, p = at(x, y, z), path = nav.way(p, { x: b[0], y: b[1], z: b[2] }); if (!path) continue; ways++; let left = 60;
  while (path.length && left > 0) { const dx = path[0].x - p.x, dz = path[0].z - p.z, d = Math.hypot(dx, dz); if (d < 0.16) { path.shift(); continue; } p.update(1 / 30, dx / d, dz / d, false, 1.1); left -= 1 / 30; }
  assert(!path.length, `a wide person gets stuck at ${[p.x, p.y, p.z].map(v => v.toFixed(2))} between ${a} and ${b}`);
}
assert(ways > 40, `only ${ways} ways tried`);

// Beside a wall every arm stays on this side of it, at every facing, and hangs as before where nothing is near.
for (const P of PEOPLE) {
  const wall = { x0: -9, x1: -0.27, y0: 0, y1: 2.5, z0: -9, z1: 9 }, list = [wall], ground = Object.assign(() => 0, { near: () => list }), her = await P.make(ground, 1, { outfit: P.outfit }), hands = () => ['handL', 'handR', 'lowerArmL', 'lowerArmR'].map(n => { const m = her.motion.rig.bones[n].matrixWorld.elements; return m.slice(12, 15); });
  for (let f = 0; f < 8; f++) { her.place(0, 0, 0, f * Math.PI / 4); for (let i = 0; i < 40; i++) her.update(1 / 30); for (const [x] of hands()) assert(x > -0.27, `${P.id}: an arm is ${((-0.27 - x) * 100).toFixed(1)} cm in the wall, facing ${f * 45}°`); }
  const loose = async near => { const h = await P.make(Object.assign(() => 0, { near }), 0, { outfit: P.outfit }); h.place(0, 0, 0, 0); for (let i = 0; i < 40; i++) h.update(1 / 30); return h.motion.rig.bones.handL.matrixWorld.elements.join(); };
  assert.equal(await loose(() => [{ ...wall, x1: -3 }]), await loose(() => null), `${P.id}: a wall far away moves an arm`);
}
console.log(`width: a wide body keeps clear of walls, stays in the middle of narrow places, gets through on ${ways} ways, and no arm goes into a wall`);
