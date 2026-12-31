// 測試第一人稱的眼睛：在頭的位置、回頭看不到自己的脖子、不進別人的頭、身體不會一看旁邊就跟着轉。
// Through your own eyes: the lens is where the eyes are in every position of the body, never shows the neck it sits on, stays out of other heads, and the body doesn't turn with every look.
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three/three.module.js';
import { buildWorld } from '../src/world.js';
import { createPlayer } from '../src/player.js';
import { createCamera, along, heading, SEATED, HEAD } from '../src/camera.js';
import { turn, D } from '../src/maths.js';

const W = globalThis.innerWidth = 1200, H = globalThis.innerHeight = 800, world = buildWorld(), EYES = [0.065, 0.09], far = Math.hypot(...EYES);
const make = (skull, facing = 0.7) => {
  const cam = new THREE.PerspectiveCamera(62, W / H, 0.06, 150), player = createPlayer(world, { x: 10.7, y: 0, z: 8.6, facing }), c = createCamera(cam, world), run = (n = 90) => { for (let i = 0; i < n; i++) c.update(1 / 60, player); cam.updateMatrixWorld(true); };
  c.zoom = c.dist = 0; c.skull = { eyes: EYES, side: 0, up: 0, ...skull }; const s = Math.sin(facing), t = Math.cos(facing), k = c.skull, neck = new THREE.Vector3(player.x + k.side * t + k.fore * s, k.y, player.z - k.side * s + k.fore * t);
  return { cam, player, c, run, neck };
};
// Standing, crouching, bent forward, leaning back like in the television lounge, to one side, and lying.
let looks = 0;
for (const [name, skull, sits] of [['stand', { fore: 0, y: 1.46 }], ['crouch', { fore: 0.2, y: 0.95 }], ['sit', { fore: 0.02, y: 1.13 }, true], ['lounge', { fore: -0.42, y: 0.82 }, true], ['lean', { fore: 0, side: 0.2, y: 1.1 }, true], ['lie', { fore: 0, y: 0.62, up: 1 }, true]])
  for (const off of [0, 1, -1, 2, -2, 3.1]) for (const pitch of [-1.2, -0.4, 0, 0.5, 1.25]) {
    const { cam, player, c, run, neck } = make(skull); c.neck = sits ? player.facing : null; c.yaw = player.facing + Math.PI; run(5); c.look(-off, 0); for (let i = 0; i < 90; i++) { c.pitch = Math.min(c.pitch, pitch); if (c.pitch < pitch && i < 2) c.pitch = pitch; run(1); }
    const d = cam.position.distanceTo(neck); assert(d < far + (skull.up ? 0.15 : 0.01), `${name}: the eyes are ${d.toFixed(2)} m from the head`); looks++;
    const p = neck.clone().applyMatrix4(cam.matrixWorldInverse), high = Math.tan(31 * D); assert(p.z > 0 || Math.abs(p.y) > -p.z * high || Math.abs(p.x) > -p.z * high * W / H, `${name}, turned ${off} and down ${pitch}: your own neck is in the picture`);
    if (sits) assert(Math.abs(turn(c.yaw + Math.PI - player.facing)) < SEATED + 0.01, `${name}: you look right round behind you`);
  }
// In a hug your head goes beside the other one, whichever way it comes, and back again. Nothing jumps.
for (const x of [-0.12, -0.03, 0.04, 0.15]) {
  const { cam, player, c, run } = make({ fore: 0, y: 1.46 }, 0); c.yaw = Math.PI; run(); const was = cam.position.clone(), last = was.clone(); let most = 0;
  for (let i = 0; i < 240; i++) { const z = Math.max(0.3, 0.9 - i * 0.009); c.heads = [[player.x + x, 1.5, player.z + z]]; run(1); most = Math.max(most, cam.position.distanceTo(last)); last.copy(cam.position); }
  const d = cam.position.distanceTo(new THREE.Vector3(...c.heads[0])); assert(d > HEAD - 0.005, `${d.toFixed(2)} m from the middle of the other head`); assert(most < 0.03, `the view jumps ${most.toFixed(3)} m`);
  c.heads = []; run(120); assert(cam.position.distanceTo(was) < 0.002, 'the view stays aside');
}
// Looking round to 60 degrees leaves the body where it is; further it comes along, no more than it has to. Walking it faces where you look.
{ const run = (look, walks) => { let f = 0; for (let i = 0; i < 240; i++) f = heading(f, look, walks, 1 / 60); return f / D; };
  for (const a of [10, -55]) assert.equal(run(a * D, false), 0); assert(Math.abs(run(100 * D, false) - 40) < 0.5); assert(Math.abs(run(-100 * D, false) + 40) < 0.5); assert(Math.abs(run(50 * D, true) - 50) < 0.5); }
// Turned to somebody, the view ends up ahead; otherwise it stays.
{ let yaw = Math.PI + 0.8, was = 0, now = 0; for (let i = 0; i < 60; i++) { now += 0.03; yaw = along(yaw, was, now, 1 / 60); was = now; } assert(Math.abs(turn(yaw - Math.PI - now)) < 0.02); assert.equal(along(2, 1, 1, 1 / 60), 2); }

console.log(`eyes: ${looks} looks from where the eyes are, never your own neck, never inside another head`);
