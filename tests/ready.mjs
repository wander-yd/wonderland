// node tests/ready.mjs : everything is drawn once before the house opens, and nothing is left changed.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, n) => s === 'three' ? { url: '${new URL('../vendor/three/three.module.js', import.meta.url)}', shortCircuit: true } : n(s, c);`));
globalThis.location = { search: '' };
const THREE = await import('three'), { getReady } = await import('../src/ready.js');
const scene = new THREE.Scene(), eyes = new THREE.Texture({ width: 1 }), lids = new THREE.Texture({ width: 1 }), face = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ map: eyes })), wall = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial());
face.visible = false; scene.add(face, wall); let left = 5, drawn = 0, cut = false; const sent = new Set(), shares = [], calls = [];
const renderer = {
  debug: {}, compileAsync: async () => { calls.push('compile'); }, initTexture: t => sent.add(t), setScissor() {}, setScissorTest: on => { cut = on; },
  render() { drawn++; assert(cut); scene.traverse(o => assert(o.visible && !o.frustumCulled)); assert.equal(left, 0, 'painted first'); throw new Error('lost'); },
};
const go = () => getReady({ renderer, scene, lens: null, paintNext: () => --left, people: [Promise.resolve(), Promise.reject(new Error('stays away'))], faces: () => [undefined, { shut: on => { face.material.map = on ? lids : eyes; } }], progress: s => shares.push(s) });
await assert.rejects(go, /lost/); assert.equal(drawn, 1); assert(!cut && !face.visible && face.frustumCulled && wall.visible && wall.frustumCulled, 'put back as it was, even after an error');
assert(sent.has(eyes) && sent.has(lids) && face.material.map === eyes, 'both faces sent, eyes open');
renderer.render = () => {}; left = 1; shares.length = 0; await go(); assert.equal(shares.at(-1), 1); assert(shares.every((s, i) => !i || s >= shares[i - 1]));
console.log('ready: everything is drawn once, and put back');
process.exit();
