// node tests/gills.mjs : Lumo's gills trail behind while he flies, come to rest when he stops, and never bend too far or break when he is moved at once.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
registerHooks({ resolve: (s, c, next) => s === 'three' ? { url: new URL('../vendor/three/three.module.js', import.meta.url).href, shortCircuit: true } : next(s, c) });
const THREE = await import('three');
THREE.TextureLoader.prototype.loadAsync = async () => new THREE.Texture();
const { buildLumo } = await import('../src/lumo/lumo.js'), { createMove } = await import('../src/lumo/move.js'), { createFinish } = await import('../src/finish/finish.js'), { createFur, LAYERS } = await import('../src/lumo/fur.js');
const lumo = await buildLumo(JSON.parse(readFileSync(new URL('../src/lumo/lumo.json', import.meta.url))), 'x/'), move = createMove(lumo, 1, () => 0.5), me = { x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 0, facing: 0, turn: 0, speed: 0, pose: 'hover', look: null, asleep: false, eyes: 1 };
const { bends } = lumo.gills, back = () => bends.reduce((s, b) => s + b.z, 0) / bends.length, most = () => Math.max(...bends.map(b => b.length()));
const go = (seconds, speed, dt = 1 / 60) => { for (let t = 0; t < seconds; t += dt) { me.z += speed * dt; me.vz = me.speed = speed; me.pose = speed ? 'glide' : 'hover'; move.update(dt, me); lumo.gills.update(dt); assert(most() < 0.15 && bends.every(b => Number.isFinite(b.x + b.y + b.z)), `bent by ${most()}`); } };
go(3, 0); const rest = back(); go(2, 1.5); const flying = back(); go(4, 0); const again = back();
assert(flying < rest - 0.03, `trails by only ${(rest - flying).toFixed(3)} m`); assert(Math.abs(again - rest) < 0.012, 'does not come to rest');
me.x += 9; go(0.1, 0); assert(most() < 0.06, 'whipped when moved to another place'); go(2, 1.5, 0.2); go(1, 0, 0.004);
const skinOf = lumo.meshes.body.geometry, fur = createFur(lumo), parts = lumo.group.children.length; createFinish(lumo, 'lumo').set(3); assert(!skinOf.attributes.coat); fur.make(); const coat = skinOf.attributes.coat.array; assert(coat.every(k => k >= 0 && k <= 1) && coat.some(k => !k) && coat.some(k => k === 1)); fur.show(1); assert.equal(lumo.group.children.length, parts, 'the fur draws nothing extra');
console.log(`gills: trail ${(100 * (rest - flying)).toFixed(1)} cm at 1.5 m/s and come to rest`);
