// node tests/daisy.mjs : Daisy's place by the fire, without drawing.
// Checks that her place is free of furniture, your seats and Lumo's spots, that you can still walk round and reach every
// other seat there, that nothing jumps when she sits and gets up, and that she looks at you only from close by.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
registerHooks({ resolve: (s, c, next) => s === 'three' ? { url: new URL('../vendor/three/three.module.js', import.meta.url).href, shortCircuit: true } : next(s, c) });
const THREE = await import('three');
globalThis.fetch = async u => ({ ok: true, json: async () => { const d = JSON.parse(readFileSync(new URL(u))); for (const p of d.parts) p.map = null; return d; } });      // no pictures without a browser
THREE.TextureLoader.prototype.loadAsync = async () => new THREE.Texture();
const { place: P } = (await import('../src/daisy-home/person.js')).default, { createPlace } = await import('../src/place.js'), { createDaisy } = await import('../src/daisy-home/daisy.js'), { buildWorld } = await import('../src/world.js'), { seats } = await import('../src/layout.js');
const { SPOTS } = await import('../src/lumo/mind.js'), { createAir } = await import('../src/lumo/air.js'), { seatNear } = await import('../src/rest.js'), { createPlayer } = await import('../src/player.js');

const world = buildWorld(), items = world.blocks.filter(b => b.kind !== 'slab' && b.y1 > 0.2 && b.y0 < 1.7), all = seats.length, place = createPlace(world, P, 'daisy'), hers = place.block;
assert(seats.length === all - 1 && seats.every(s => s.f || Math.hypot(s.at[0] - P.x, s.at[1] - P.z) > 0.6), 'you can sit on her');
for (const s of SPOTS) assert(Math.hypot(Math.max(hers.x0 - s.at[0], 0, s.at[0] - hers.x1), Math.max(hers.z0 - s.at[2], 0, s.at[2] - hers.z1)) > 0.5, `Lumo's ${s.id} is hers`);
const air = createAir(world); for (const s of SPOTS) assert(air.free(s.at[0], s.at[1] + (s.land ? 0.79 : 0), s.at[2]), `Lumo can't get to ${s.id}`);

// From where you start, on foot, to every other seat by the fire, and round the sofas.
{
  const p = createPlayer(world), G = 0.1, key = (i, j) => i + j * 1000, seen = new Set([key(Math.round(p.x / G), Math.round(p.z / G))]), list = [[Math.round(p.x / G), Math.round(p.z / G)]], found = new Set();
  for (let n = 0; n < list.length; n++) { const [i, j] = list[n], s = seatNear(world, { x: i * G, y: 0, z: j * G }); if (s) found.add(s); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, z = j + b; if (seen.has(key(x, z)) || x < 52 || x > 119 || z < 31 || z > 118 || p.blocked(x * G, z * G, 0)) continue; seen.add(key(x, z)); list.push([x, z]); } }
  const near = seats.filter(s => !s.f && s.zh === '沙發'); assert(near.length === 6 && near.every(s => found.has(s)), 'a sofa can no longer be reached');
}

const her = await createDaisy(() => P.y, 1), v = n => her.bones[n].getWorldPosition(new THREE.Vector3()), own = b => b.k === 'sofa' && P.x > b.x0 && P.x < b.x1 && P.z > b.z0 && P.z < b.z1;
for (const level of ['high', 'medium', 'low']) {
  her.detail(level); her.place(P.x, P.y, P.z + P.step, P.facing); let before = null, jump = 0;
  const run = (t, who = null) => { for (let i = 0; i < t * 60; i++) {
    her.update(1 / 60, who); const now = Object.fromEntries(['head', 'hips', 'handL', 'handR', 'footL', 'footR', 'lowerLegL', 'lowerLegR'].map(n => [n, v(n)]));
    for (const n in now) {
      const q = now[n]; assert(Number.isFinite(q.x + q.y + q.z)); if (before) jump = Math.max(jump, q.distanceTo(before[n]) * 60);
      assert(q.x > hers.x0 - 0.05 && q.x < hers.x1 + 0.05 && q.z > hers.z0 && q.z < hers.z1 + 0.05, `${n} leaves her place`);
      for (const b of items) assert(own(b) || !(q.x > b.x0 && q.x < b.x1 && q.z > b.z0 && q.z < b.z1 && q.y > b.y0 && q.y < b.y1), `${n} is inside ${b.k ?? b.kind}`);
    }
    before = now;
  } };
  run(2); const eye = new THREE.Vector3(P.x - 1, 1.5, P.z + 1.4); run(1.5, eye); assert(her.gaze.yaw < -0.3, 'she does not look at you'); run(2, eye.clone().setZ(P.z + 5)); assert(Math.abs(her.gaze.yaw) < 0.05, 'she stares across the room');
  assert(her.sit(P)); run(3, eye); her.stand(); run(0.5, eye); her.again(); run(2); assert(her.share === 1); her.stand(); run(2); assert(!her.seated);
  assert(jump < 4, `${level}: ${jump.toFixed(1)} m/s`); console.log(`Daisy, ${level}: stands, looks, sits and gets up, fastest ${jump.toFixed(1)} m/s`);
}
place.free(); assert(seats.length === all && !world.blocks.includes(hers) && !world.solids.includes(hers), 'her place is not given back');
