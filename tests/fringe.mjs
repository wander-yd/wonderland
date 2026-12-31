// node tests/fringe.mjs : the shadow of the hair on the face, for everybody who has a face and hair of their own.
import assert from 'node:assert/strict';
import { THREE } from './setup/plain.mjs';
const { PEOPLE } = await import('../src/people/all.js'), { mark, HAIR, FACE } = await import('../src/face/marks.js');
const ground = Object.assign(() => 0, { wall: () => false, tread: () => undefined, soft: () => 0 }), LOCKS = ['hair', 'front', 'slit', 'braid', 'bangs', 'sidehair', 'fronthair'], said = [];

// One mark leaves the other alone, in whichever order they come.
for (const order of [[[HAIR, true], [FACE, false]], [[FACE, false], [HAIR, true]]]) { const m = new THREE.MeshBasicMaterial(); for (const [bit, on] of order) mark(m, bit, on); assert.equal(m.stencilRef, HAIR); assert.equal(m.stencilWriteMask, HAIR | FACE); }

for (const p of PEOPLE) {
  const her = await p.make(ground, 1, {}), parts = her.group.children.filter(o => o.isSkinnedMesh), list = parts.filter(o => o.name === 'fringe'), face = parts.find(o => o.name === 'face'); assert(list.length, `${p.id}: no shadow of the hair on the face`);
  // The face marks where it is, and the hair takes that away where it lies in front.
  assert(face.material.stencilWrite && face.material.stencilRef & FACE, `${p.id}: the face has no mark`);
  for (const o of parts) if (LOCKS.includes(o.name)) assert(o.material.stencilWrite && o.material.stencilWriteMask & FACE && !(o.material.stencilRef & FACE), `${p.id}: the shadow would fall on ${o.name}`);
  const { min, max } = face.geometry.boundingBox, v = new THREE.Vector3(), near = 0.12;
  for (const s of list) {
    const I = s.geometry.index, all = parts.filter(o => LOCKS.includes(o.name)).reduce((n, o) => n + o.geometry.index.count, 0); assert(I.count < all, `${p.id}: all of the hair is drawn again`);
    for (let i = 0; i < I.count; i++) { v.fromBufferAttribute(s.geometry.attributes.position, I.getX(i)); assert(v.z > min.z - near && v.x > min.x - near && v.x < max.x + near, `${p.id}: hair from behind the head throws a shadow`); }
    // Drawn on the screen, not into a mirror, which has no marks; and not when the hair is hidden.
    const eye = new THREE.PerspectiveCamera(50, 1, 0.1, 100), into = (target, stencil = true, far = 1) => { eye.position.set(0, 1.4, far); s.onBeforeRender({ getRenderTarget: () => target, getContextAttributes: () => ({ stencil }) }, null, eye); return s.geometry.drawRange.count > 0; };
    assert(into(null)); assert(!into({ stencilBuffer: false }), `${p.id}: the shadow lies on the hair in a mirror`); assert(!into(null, false)); assert(!into(null, true, 30), 'drawn where nobody can see it');
    const hair = parts.filter(o => LOCKS.includes(o.name)); hair.forEach(o => { o.visible = false; }); assert(!into(null), `${p.id}: hidden hair throws a shadow`); hair.forEach(o => { o.visible = true; });
    // The place for its shift is still in the shader of three.js.
    const q = { uniforms: {}, vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: THREE.ShaderLib.basic.fragmentShader }; s.material.onBeforeCompile(q); assert.match(q.vertexShader, /mvPosition\.xy \+=/); assert.match(q.fragmentShader, /outgoingLight = vec3/); assert.doesNotMatch(q.fragmentShader, /colorspace_fragment/); assert.equal(q.uniforms.sun, her.sun);
  }
  her.detail('low'); assert(list.every(s => !s.visible)); her.detail('high'); assert(list.every(s => s.visible)); said.push(`${p.id} ${list.reduce((n, s) => n + s.geometry.index.count / 3, 0)}`);
}
console.log(`fringe: the hair throws a shadow on every face, triangles: ${said.join(', ')}`);
