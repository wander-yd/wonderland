// node tests/metachan.mjs : Metachan's place in each look of her room, without drawing.
// Checks that she sits, stands and opens her wings without going through walls, furniture or your seats, that nothing jumps,
// that her skirt covers her legs, that she looks at you, and that you can still reach your seats around her.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
registerHooks({ resolve: (s, c, next) => s === 'three' ? { url: new URL('../vendor/three/three.module.js', import.meta.url).href, shortCircuit: true } : next(s, c) });
const THREE = await import('three');
globalThis.fetch = async u => ({ ok: true, json: async () => { const d = JSON.parse(readFileSync(new URL(u))); for (const p of d.parts) p.map = null; return d; } });      // no pictures without a browser
THREE.TextureLoader.prototype.loadAsync = async () => new THREE.Texture();
const { createHome: createMetachanHome } = await import('../src/metachan/home.js'), { styles } = await import('../src/meta/styles.js'), { buildWorld, furnish } = await import('../src/world.js'), { upstairs } = await import('../src/room/shapes-of.js'), { createPlayer } = await import('../src/player.js');
const lens = new THREE.PerspectiveCamera(62, 1, 0.06, 150), camera = { eye: 1.55 }, scene = new THREE.Scene(), tracer = { lamp: () => 0.1, cast: () => ({ t: 0 }) }, F = 3, wall = { z0: 5.57, z1: 8.13, x0: 0.12, x1: 5.03 };
for (const { id } of styles) {
  const look = await import(`../src/meta/${id}.js`), world = buildWorld(), put = furnish(upstairs(look.blocks)); for (const k in put) world[k].push(...put[k]);
  const player = createPlayer(world); Object.assign(player, { x: 4.6, y: F, z: 6.85 }); lens.position.set(4.7, 4.5, 6.85); lens.lookAt(2, 3.8, 6.85); lens.updateMatrixWorld();
  const home = await createMetachanHome({ scene, lens, tracer, world, player }), her = home.her, P = look.metachan, v = new THREE.Vector3(), wing = her.group.getObjectByName('wing'), n = wing.geometry.attributes.position.count;
  const items = look.blocks.filter(b => !(P.at[0] > b.r[0] && P.at[0] < b.r[0] + b.r[2] && P.at[1] > b.r[1] && P.at[1] < b.r[1] + b.r[3]));
  for (const q of look.seats) assert(Math.hypot(q.at[0] - P.at[0], q.at[1] - P.at[1]) > 0.7, `${id}: she sits on your seat`);
  let deepest = 0; const clear = what => { her.group.updateMatrixWorld(true); for (let i = 0; i < n; i += 5) { wing.getVertexPosition(i, v); wing.localToWorld(v); const out = Math.max(wall.z0 - v.z, v.z - wall.z1, wall.x0 - v.x, v.x - wall.x1); deepest = Math.max(deepest, out); assert(out < 0.01, `${id} ${what}: a wing is ${(out * 100).toFixed(1)} cm in the wall`); for (const b of items) { const y0 = F + (b.y ?? 0); assert(!(v.x > b.r[0] + 0.01 && v.x < b.r[0] + b.r[2] - 0.01 && v.z > b.r[1] + 0.01 && v.z < b.r[1] + b.r[3] - 0.01 && v.y > y0 && v.y < y0 + b.h - 0.01), `${id} ${what}: a wing is in ${JSON.stringify(b.r)} at ${v.toArray().map(q => q.toFixed(2))}`); } } };
  let before = null, jump = 0, least = 9; const at = b => her.bones[b].getWorldPosition(new THREE.Vector3());
  const run = (t, steady = true) => { for (let i = 0; i < t * 60; i++) { home.update(1 / 60, player, camera.eye); her.group.visible = true; const now = ['head', 'hips', 'handL', 'handR', 'footL', 'footR'].map(at); if (before && steady) now.forEach((p, j) => { jump = Math.max(jump, p.distanceTo(before[j]) * 60); }); before = now;
    for (const [L, c] of [['L', 2], ['R', 14]]) { const hip = at('upperLeg' + L), thigh = at('lowerLeg' + L).sub(hip); least = Math.min(least, at(`skirt${c}_7`).sub(at('hips')).length()); assert(Number.isFinite(thigh.length())); } } };
  home.seat(true); home.settle(look); run(2); assert(her.seated); clear('seated'); assert(her.gaze.on && Math.abs(her.gaze.yaw) < 0.9, `${id}: she looks at you`);
  // from the door you reach every seat of yours, with her block in the way
  const walk = () => { const seen = new Set(), todo = [[4.6, 6.85]], key = (x, z) => x.toFixed(2) + ',' + z.toFixed(2); while (todo.length) { const [x, z] = todo.pop(), k = key(x, z); if (seen.has(k) || x < 0.2 || x > 5 || z < 5.6 || z > 8.1 || player.blocked(x, z, F)) continue; seen.add(k); for (const [a, b] of [[0.05, 0], [-0.05, 0], [0, 0.05], [0, -0.05]]) todo.push([+(x + a).toFixed(2), +(z + b).toFixed(2)]); } return look.seats.map(q => Math.min(...[...seen].map(s => { const [x, z] = s.split(',').map(Number); return Math.hypot(x - q.at[0], z - q.at[1]); }))); };
  const reach = walk(); assert(reach.every((d, i) => d < (look.seats[i].pose === 'lie' ? 1.4 : 1.05)), `${id}: a seat of yours is ${reach.map(d => d.toFixed(2))} m away at best`);
  home.wings(true); assert(!home.seated); before = null; run(6, !P.stand); assert(!her.seated && her.wings.open > 0.99, `${id}: wings open standing`); clear('open'); const again = walk(); assert(again.every((d, i) => d < (look.seats[i].pose === 'lie' ? 1.4 : 1.05)), `${id} standing: ${again}`);
  home.seat(true); assert(!home.open); run(6, !P.stand); assert(her.seated && her.wings.open < 0.01); clear('seated again'); home.seat(false); run(3, !P.stand); clear('standing, folded'); home.seat(true); run(0.5, false); home.seat(false); run(0.3, false); home.seat(true); run(4, false); assert(her.seated); for (const level of ['low', 'medium', 'high']) { home.detail(level); run(0.5, false); }
  assert(jump < 4, `${id}: ${jump.toFixed(1)} m/s`); assert(least > 0.5, `${id}: skirt ${least}`);
  console.log(`${id}: sits, stands, opens and folds, wings clear of walls and furniture, fastest ${jump.toFixed(1)} m/s, your seats within ${Math.max(...reach, ...again).toFixed(2)} m`); home.settle({}); scene.clear();
}
