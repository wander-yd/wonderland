// The light around a person (src/around.js) and the shadows at their feet (src/grounded.js).
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve: (s, c, next) => s === 'three' ? { url: new URL('../vendor/three/three.module.js', import.meta.url).href, shortCircuit: true } : next(s, c) });
const THREE = await import('three'), { buildWorld } = await import('../src/world.js'), { buildHouse } = await import('../src/house.js'), { createTracer, sources } = await import('../src/light.js');
const { createFelt, tone, lean, bathe } = await import('../src/around.js'), { measure } = await import('../src/felt.js'), { createGrounded } = await import('../src/grounded.js');

const world = buildWorld(), tracer = createTracer(buildHouse(world).occluders), at = (...p) => measure(tracer, p, createFelt());

// By the fire (7.55, 7.7) with the lamps off: the light leans towards it, and red the most.
const was = sources.map(s => s.p); for (const s of sources) s.p = 0;
const fire = at(8.8, 1.1, 7.7); assert(fire.side[0].x < -0.3, 'the side towards the fire is not lit'); assert(fire.side[0].x < fire.side[2].x, 'the fire is not warm');
// In the dining room the only light left comes in through the windows, and it is blue.
const dining = at(16.9, 1.1, 10.2); assert(dining.side[2].length() > dining.side[0].length(), 'window light is not cool');
sources.forEach((s, i) => { s.p = was[i]; });
const lit = at(8.8, 1.1, 7.7); assert(lit.sum.r > fire.sum.r, 'the lamps give nothing');

// Nobody gets black or brighter than their own colours, wherever they stand.
const own = new THREE.Color(1, 0.97, 0.95);
for (let x = 0.5; x < 18; x += 1.5) for (let z = 0.5; z < 16; z += 1.5) for (const y of [1.1, 4.1]) {
  const f = at(x, y, z), t = tone(f.sum, own, 0.25, 0.42, 0.62);
  for (const s of f.side) assert(s.length() < 0.86, `the light leans too far at ${x}, ${z}`);
  for (const k of 'rgb') assert(Number.isFinite(t[k]) && t[k] > 0.05 && t[k] < 2.2, `strange light at ${x}, ${y}, ${z}: ${t.toArray()}`);
}

// The figure's matrix asks each colour for its own direction, as the shader does: side * N.
const sun = { value: new THREE.Vector3() }; lean(sun, fire); const n = new THREE.Vector3(-1, 0, 0).applyMatrix3(sun.side.value);
assert(Math.abs(n.x + fire.side[0].x) < 1e-6 && Math.abs(n.z + fire.side[2].x) < 1e-6);
const s = { uniforms: {}, fragmentShader: THREE.ShaderLib.basic.fragmentShader }; bathe(s, sun); assert.equal(s.uniforms.side, sun.side); assert.match(s.fragmentShader, /outgoingLight \*= 1\.0/, 'three.js has changed: the light is not in the shader');

// Shadows: under the body and both feet when standing, on the seat when sitting, one under who floats.
const grounded = createGrounded(world), person = high => { const group = new THREE.Group(), bones = {}, put = (k, x, y, z) => { const b = bones[k] = new THREE.Object3D(); b.position.set(x, y, z); group.add(b); }; put('hips', 0, high, 0); put('head', 0, high + 0.55, 0); for (const [k, x] of [['L', 0.1], ['R', -0.1]]) { put('foot' + k, x, 0.12, 0); put('toe' + k, x, 0.05, 0.1); } group.position.set(9, 0, 5); group.updateMatrixWorld(true); return { group, bones, sun: { value: new THREE.Vector3(0, 1, 0) } }; };
const heights = () => Array.from({ length: grounded.mesh.count }, (_, i) => { const m = new THREE.Matrix4(); grounded.mesh.getMatrixAt(i, m); return m.elements[13]; });
grounded.update([person(0.95)]); assert.equal(grounded.mesh.count, 3); assert(heights().every(y => Math.abs(y - 0.03) < 0.01), 'a shadow is not on the floor');
grounded.update([person(0.55)]); assert(heights().some(y => Math.abs(y - 0.46) < 0.01), 'no shadow on the seat');
grounded.update([{ group: person(1).group, small: true }]); assert.equal(grounded.mesh.count, 1);
grounded.update([]); assert.equal(grounded.mesh.visible, false);
console.log('around: the light on people and their shadows are fine');
