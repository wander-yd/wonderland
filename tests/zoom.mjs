// 測試放大和縮小：指着的地方留在原處、不會自己變成第一人稱、鏡頭不進牆。
// Zooming: what the pointer is on stays under it, the wheel never ends in first person by itself, everything comes back, and the camera stays out of the walls.
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three/three.module.js';
import { buildWorld } from '../src/world.js';
import { createPlayer } from '../src/player.js';
import { createCamera, NEAR, FAR, CLOSE } from '../src/camera.js';

const W = globalThis.innerWidth = 1200, H = globalThis.innerHeight = 800, world = buildWorld();
const make = (at = { x: 10.7, y: 0, z: 8.6, facing: 0 }) => {
  const cam = new THREE.PerspectiveCamera(62, W / H, 0.06, 150), player = createPlayer(world, at), c = createCamera(cam, world), run = (n = 60) => { for (let i = 0; i < n; i++) c.update(1 / 60, player); cam.updateMatrixWorld(true); };
  c.yaw = 0.4; run(); return { cam, player, c, run };
};
// Where a point of the house is on the page.
const page = (cam, p) => { const v = new THREE.Vector3(...p).project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; };
const notch = -0.4;

// Shoes, a hand and the face: wherever the pointer is, that is what fills the picture in the end.
for (const high of [0.1, 0.75, 1.45]) {
  const { cam, player, c, run } = make(), thing = [player.x, high, player.z], size = () => { const a = page(cam, thing), b = page(cam, [thing[0], thing[1] + 0.05, thing[2]]); return Math.hypot(a[0] - b[0], a[1] - b[1]); }, first = size();
  for (let i = 0; i < 60; i++) { const at = page(cam, thing); c.zoomBy(notch, at); run(30); const now = page(cam, thing), far = Math.hypot(now[0] - at[0], now[1] - at[1]); assert(far < 12, `at ${high} m the thing under the pointer moved ${far.toFixed(1)} px in step ${i}`); }
  assert.equal(c.close, CLOSE); assert(size() / first > 12, `only ${(size() / first).toFixed(1)} times as large at ${high} m`); assert(c.zoom >= NEAR, 'the wheel must not end in first person');
  // All the way out again: you are in the middle, as before.
  for (let i = 0; i < 60; i++) { c.zoomBy(-notch, [100, 100]); run(5); } run(); assert.equal(c.close, 1); assert.equal(c.zoom, FAR); assert(Math.hypot(...c.aim, ...c.turned) < 1e-3, 'it looks aside'); assert.equal(cam.fov, 62);
}
// Walking off ends it, and so does the picture of somebody else.
{
  const { player, c, run } = make(); for (let i = 0; i < 40; i++) c.zoomBy(notch, [700, 700]); run(); player.speed = 1.2; run(120); assert.equal(c.close, 1); assert.deepEqual([...c.aim, ...c.turned].map(Math.abs), [0, 0, 0, 0, 0]);
  player.speed = 0; for (let i = 0; i < 40; i++) c.zoomBy(notch, [700, 700]); c.update(1 / 60, { x: 10, y: 0, z: 8, eye: 1.2 }); assert.equal(c.close, 1);
}
// Through your own eyes it enlarges, and going out again never leads behind you: that is for V and the eye button.
{ const { c, cam, run } = make(); c.zoom = 0; c.zoomBy(notch, [600, 400]); run(); assert.equal(c.zoom, 0); assert(cam.fov < 58); for (let i = 0; i < 20; i++) c.zoomBy(-notch, [600, 400]); run(); assert.equal(c.zoom, 0, 'going out ends first person'); assert.equal(c.close, 1); assert.equal(cam.fov, 62); }
// With the menu open the middle of the picture is higher; what is pointed at still stays.
{ const { cam, player, c, run } = make(); cam.setViewOffset(W, H, 0, 150, W, H); run(); const thing = [player.x, 0.75, player.z]; for (let i = 0; i < 25; i++) { const at = page(cam, thing); c.zoomBy(notch, at); run(30); const now = page(cam, thing); assert(Math.hypot(now[0] - at[0], now[1] - at[1]) < 12, 'it drifts while the menu is open'); } }
// Never inside a wall, wherever one points.
let s = 5, views = 0; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296), spots = [[10.7, 0, 8.6], [1.2, 0, 10.8], [5.9, 0, 0.8], [2.4, 3, 4.6], [17.3, 0, 11], [5.8, 3, 6]];
for (const [x, y, z] of spots) for (let k = 0; k < 40; k++) {
  const { c, cam, run } = make({ x, y, z, facing: 0 }); c.yaw = rnd() * 6.3; c.pitch = rnd() * 1.6 - 0.4; run(20); for (let i = 0; i < 14; i++) c.zoomBy(notch * 2, [rnd() * W, rnd() * H]); run(20); views++; const p = cam.position;
  assert(!world.camBlocks.some(b => p.x > b.x0 && p.x < b.x1 && p.y > b.y0 && p.y < Math.min(b.yA, b.yB) && p.z > b.z0 && p.z < b.z1), `camera in a wall at ${p.toArray()}`);
}
// Sitting or lying on the floor in a pose, from outside: the middle of the picture goes down with the head, softly, not below the floor, and up again. Standing in a pose it stays, so that it doesn't nod.
{ const { player, c, run } = make(), high = () => { run(120); return c.eye * (1 - c.low); }, up = high(); c.posed = true;
  for (const [y, from, to] of [[1.4, 1.45, 1.55], [0.65, 0.65, 0.85], [0.08, 0.45, 0.7]]) { c.skull = { fore: 0, y: player.y + y, up: 0 }; const was = c.low; c.update(1 / 60, player); assert(Math.abs(c.low - was) < 0.12, 'the camera falls'); const now = high(); assert(now > from && now < to, `head at ${y} m, the camera looks at ${now.toFixed(2)}`); }
  c.posed = false; c.skull = null; assert(Math.abs(high() - up) < 1e-3); }

console.log(`zoom: from ${FAR} m to ${NEAR} m and ${CLOSE} times larger, ${views} views near walls`);
