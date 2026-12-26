// node tests/unseen.mjs : somebody sits on a sofa, gets up while nobody looks, and goes home. There they sit in their own place, not on that sofa, and they are not hidden while you look at them.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
registerHooks({ resolve: (s, c, next) => s === 'three' ? { url: new URL('../vendor/three/three.module.js', import.meta.url).href, shortCircuit: true } : next(s, c) });
const THREE = await import('three'), kept = new Map();
globalThis.fetch = async u => ({ ok: true, json: async () => { const d = JSON.parse(readFileSync(new URL(u))); for (const p of d.parts) p.map = null; return d; } });      // no pictures without a browser
THREE.TextureLoader.prototype.loadAsync = async () => new THREE.Texture();
globalThis.localStorage = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) };
const { buildWorld, furnish } = await import('../src/world.js'), { upstairs } = await import('../src/room/shapes-of.js'), { createPlayer } = await import('../src/player.js'), { seats } = await import('../src/layout.js');
const { PEOPLE } = await import('../src/people/all.js'), { createPlace } = await import('../src/place.js'), study = await import('../src/room/study.js'), halo = await import('../src/meta/halo.js');
const world = buildWorld(); for (const l of [study, halo]) { const put = furnish(upstairs(l.blocks)); for (const k in put) world[k].push(...put[k]); }
const lens = new THREE.PerspectiveCamera(62, 1, 0.06, 150), scene = new THREE.Scene(), tracer = { lamp: () => 0.1, cast: () => ({ t: 0 }) }, player = createPlayer(world, undefined, 'you'), camera = { eye: 1.5, dist: 0 }, common = { scene, lens, tracer, world };
const places = Object.fromEntries(PEOPLE.filter(p => p.place).map(p => [p.id, createPlace(world, p.place, p.id)]));
const homes = Object.fromEntries(await Promise.all(PEOPLE.map(async p => [p.id, await p.home({ ...common, player, place: places[p.id] })]))); homes.lotus.settle(study); homes.metachan.settle(halo); homes.wander.away(false); homes.daisy.away(false);

const sofa = seats.find(s => s.f === 0 && s.at[0] === 8.87 && s.at[1] === 9.26), dt = 1 / 30, front = { x: 8.87, y: 0, z: 8.7, facing: Math.PI };
for (const id in homes) {
  const h = homes[id], group = () => h.motion.rig.group.position, own = () => { const d = h.door; return Math.hypot(group().x - d.x, group().z - d.z); };
  for (let i = 0; i < 60; i++) homes[id].update(dt, player, 1.5); const before = group().clone();
  h.rise(true); for (let i = 0; i < 90; i++) homes[id].update(dt, player, 1.5); h.roam(true);
  const body = { ...front, vx: 0, vz: 0, wx: 0, wz: 0, speed: 0 }, rest = { seat: sofa, from: front, share: 1, up: false }; Object.assign(body, { x: 8.87, z: 9.26 });
  for (let i = 0; i < 60; i++) h.drive(dt, { player: body, rest, seen: true }); assert(Math.hypot(group().x - 8.87, group().z - 9.26) < 0.4, `${id} does not sit on the sofa`);
  Object.assign(rest, { seat: null, share: 0 }); Object.assign(body, front); for (let i = 0; i < 10; i++) h.drive(dt, { player: body, rest, seen: false });      // up, and away, out of your sight
  Object.assign(body, h.door); for (let i = 0; i < 10; i++) h.drive(dt, { player: body, rest, seen: false }); h.roam(false);
  for (let i = 0; i < 100; i++) homes[id].update(dt, player, 1.5); assert(own() < 1.2 && group().distanceTo(before) < 0.1, `${id} went home, but is still at ${group().x.toFixed(2)}, ${group().z.toFixed(2)} and not at ${before.x.toFixed(2)}, ${before.z.toFixed(2)}`);
  lens.position.set(before.x + 1.2, before.y + 1.4, before.z + 0.6); lens.lookAt(before.x, before.y + 0.8, before.z); Object.assign(player, { x: lens.position.x, y: before.y, z: lens.position.z }); homes[id].update(dt, player, 1.5); assert(h.motion.rig.group.visible, `${id} is hidden while you look at them`);
  console.log(`${id}: on the sofa, up unseen, and home again`);
}
