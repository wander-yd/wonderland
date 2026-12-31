// node tests/ready.mjs : everything is drawn once before the house opens, and nothing is left changed.
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, n) => s === 'three' ? { url: '${new URL('../vendor/three/three.module.js', import.meta.url)}', shortCircuit: true } : n(s, c);`));
globalThis.location = { search: '' };
const THREE = await import('three'), { getReady, bringIn } = await import('../src/ready.js'), { later } = await import('../src/painting.js');
const scene = new THREE.Scene(), eyes = new THREE.Texture({ width: 1 }), lids = new THREE.Texture({ width: 1 }), face = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ map: eyes })), wall = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial());
face.visible = false; face.material.lids = lids; scene.add(face, wall); let left = 1, drawn = 0, cut = false; const sent = new Set(), shares = [], calls = [];
const renderer = {
  debug: {}, properties: { get: m => ({ programs: m.programs }) }, extensions: { has: () => true, get: n => n }, getContext: () => ({ getProgramParameter: p => p.looks-- < 1 }), compile: what => { calls.push(what); }, compileAsync: async () => { calls.push('compile'); }, initTexture: t => sent.add(t), setScissor() {}, setScissorTest: on => { cut = on; },
  render() { drawn++; assert(cut); scene.traverse(o => assert(o.visible && !o.frustumCulled)); assert.equal(left, 0, 'painted first'); throw new Error('lost'); },
};
later({ from: 'house', name: 'felt', w: 8, h: 8, put: d => { assert.equal(d.length, 256); left--; } });
const guest = new THREE.Group(), go = () => getReady({ renderer, scene, lens: null, people: [Promise.resolve(), Promise.resolve(guest), Promise.reject(new Error('stays away'))], progress: s => shares.push(s) });
await assert.rejects(go, /lost/); assert.equal(drawn, 1); assert(!cut && !face.visible && face.frustumCulled && wall.visible && wall.frustumCulled, 'put back as it was, even after an error');
assert(calls[0] === scene && calls.indexOf(guest) > 0 && calls.indexOf(guest) < calls.indexOf('compile'), 'the programs are asked for at once, those of a figure as soon as it is there');
assert(sent.has(eyes) && sent.has(lids), 'the closed eyes are sent too');
renderer.render = () => {}; shares.length = 0; await go(); assert.equal(shares.at(-1), 1); assert(shares.every((s, i) => !i || s >= shares[i - 1]));
// Someone who comes later stays out of sight until the card has everything.
globalThis.requestAnimationFrame = f => setTimeout(f, 1);
const her = { group: new THREE.Group(), shut() {} }; her.group.add(new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ map: new THREE.Texture({ width: 1 }) }))); scene.add(her.group); let seen = true;
renderer.compileAsync = async () => { seen = her.group.parent.visible; }; await bringIn({ renderer, scene, lens: null }, Promise.resolve(), Promise.resolve(), () => her);
assert(!seen && her.group.parent === scene && scene.children.length === 3);
renderer.compileAsync = async () => { throw new Error('lost'); }; await assert.rejects(bringIn({ renderer, scene, lens: null }, Promise.resolve(), Promise.resolve(), () => her)); assert(her.group.parent === scene, 'she shows all the same');
// Windows forgets what is finished while the page only looks in. So there the page waits for each program behind the loading screen, and looks in again once it is open: src/ready.js, LOOK_IN.
const LOOK_IN = 'KHR_parallel_shader_compile', asked = [], program = (name, looks = 0) => { const p = { program: { looks }, getUniforms: () => { asked.push([name, renderer.extensions.has(LOOK_IN), p.program.looks < 1]); }, getAttributes() {} }; return p; }, on = userAgent => Object.defineProperty(globalThis, 'navigator', { value: { userAgent }, configurable: true });
const both = async () => {
  const { material } = her.group.children[0]; material.programs = null; wall.material.programs = new Map([['a', program('wall', 3)], ['b', program('its other side')]]); asked.length = 0; renderer.compileAsync = async () => {};
  await getReady({ renderer, scene, lens: null }); material.programs = new Map([['c', program('hers', 3)]]); await bringIn({ renderer, scene, lens: null }, Promise.resolve(), Promise.resolve(), () => her); return asked.map(a => a.join(' '));
};
on('Mozilla/5.0 (Linux; Android 14) Chrome/140.0.0.0'); assert.deepEqual(await both(), ['wall true true', 'its other side true true', 'hers true true'], 'elsewhere it looks in first, and never waits');
on('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0.0.0'); assert.deepEqual(await both(), ['wall false false', 'its other side false true', 'hers true true'], 'on Windows it waits, until the house is open');
console.log('ready: everything is drawn once, and put back; Windows remembers its programs');
process.exit();
