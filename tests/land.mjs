// node tests/land.mjs : everything outdoors follows the height of the ground.
// The ground is still flat in the house, so this test puts up a hill of its own and asks everybody who stands, looks or lies on it.
import './setup/plain.mjs';
import assert from 'node:assert/strict';
import { shape, landY, lift, floorOf, GROUND_Y } from '../src/land.js';
assert.equal(lift(30, -20), 0); assert.equal(landY(9, 16), GROUND_Y);
const HILL = 3; shape.up = (x, z) => HILL * Math.min(1, Math.max(0, (x - 24) / 12));      // from x 24 up to 3 m at x 36, a slope of a quarter

const { buildWorld, roomAt } = await import('../src/world.js'), { createPlayer } = await import('../src/player.js'), { createCamera } = await import('../src/camera.js'), { snowTop, snowY } = await import('../src/house.js'), { groundOf } = await import('../src/people/ground.js');
const { underfoot } = await import('../src/sound.js'), { createFlight } = await import('../src/lumo/fly.js'), { createTracks } = await import('../src/tracks.js'), { createNav } = await import('../src/life/nav.js'), THREE = await import('three');
const world = buildWorld(), clear = { ...world, solids: world.solids.filter(b => b.kind !== 'hidden') }, z = 7, top = landY(40, z), close = (a, b, d, what) => assert(Math.abs(a - b) <= d, `${what}: ${a} instead of ${b}`);

// Up and down again on foot: the feet stay on the ground and nobody falls or floats.
const p = createPlayer(clear, { x: 20, y: GROUND_Y, z }, 'you');
for (const way of [1, -1]) { for (let i = 0; i < 900 && (way > 0 ? p.x < 40 : p.x > 20); i++) { p.update(1 / 60, way, 0, false); close(p.y, landY(p.x, p.z), 1e-6, 'feet at x ' + p.x.toFixed(1)); assert(!p.moves.air, 'in the air at x ' + p.x.toFixed(1)); } assert(way > 0 ? p.x >= 40 : p.x <= 20, 'stopped at x ' + p.x); }

// A jump up there comes down on the hill.
Object.assign(p, { x: 40, y: top, z, vx: 0, vz: 0 }); p.moves.jump?.(); for (let i = 0; i < 120; i++) p.update(1 / 60, 0, 0, false); close(p.y, top, 1e-6, 'after a jump');

// Being high up is not being upstairs, unless it is in the house.
assert.equal(floorOf(40, top, z), 0); assert.equal(floorOf(9, 3, 1), 1); assert.equal(floorOf(9, 0, 8), 0); assert.equal(roomAt(40, top, z).id, 'forest'); assert.equal(underfoot(40, top, z), 'snow'); assert.equal(underfoot(9, 0, 11), 'wood');

// The feet of the figures, the snow, the trees, the camera, Lumo and the way of the residents.
const ground = groundOf(clear); close(ground(40, z, top), top, 1e-9, 'a foot'); close(ground.soft(40, z, top), Math.max(0, snowY(40, z) - top), 1e-9, 'soft snow'); assert(snowTop(26, z) > snowTop(23, z) + 0.2, 'the drawn snow is flat');
for (const t of world.trees.filter(t => t.x > 38)) { const b = world.solids.find(b => b.kind === 'hidden' && b.x0 < t.x && b.x1 > t.x && b.z0 < t.z && b.z1 > t.z); close(b.y0, top, 1e-9, 'a tree'); }
const lens = new THREE.PerspectiveCamera(), c = createCamera(lens, clear); Object.assign(c, { yaw: 0, pitch: -1.2, zoom: 3.4, y: top }); for (let i = 0; i < 90; i++) c.update(1 / 60, { x: 40, y: top, z }); assert(lens.position.y > landY(lens.position.x, lens.position.z) + 0.05, 'the camera is in the ground');
const l = createPlayer(clear, { x: 40, y: top, z }, 'you'); l.flight = createFlight(l, clear); l.update(1 / 60, 0, 0, false); l.flight.rise = 1; for (let i = 0; i < 600; i++) l.update(1 / 60, 0, 0, false); assert(l.flight.lift > 3, 'Lumo is held down on the hill'); 
const tracks = createTracks(), F = { p: { x: 40, y: top, z }, yaw: 0, air: true }, motion = { feet: { L: F } }; tracks.update([{ motion }]); F.air = false; F.trod = 1; F.at = { x: 40, y: top, z, yaw: 0 }; tracks.update([{ motion }]); assert.equal(tracks.many, 1, 'no footprint on the hill');
assert(createNav(clear).way({ x: 21, y: GROUND_Y, z }, { x: 34, y: landY(34, z), z }), 'no way up the hill');
console.log('land: everybody follows the ground');
