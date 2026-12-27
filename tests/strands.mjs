// node tests/strands.mjs : everybody's hair swings softly, without drawing.
// Checks that dividing a strand (src/people/strands.js) moves nothing while the hair hangs as modelled, and that hair keeps moving at a steady run instead of
// lying against its limit like a board, at high and at medium quality, for everybody. A new character is looked at without a line here.
import assert from 'node:assert/strict';
import './setup/bare.mjs';
import { MAKE, person } from '../tools/clipping.mjs';
const THREE = await import('three'), { divide, PARTS } = await import('../src/people/strands.js'), V = () => new THREE.Vector3(), LEAST = 8;      // degrees that some of the hair has to move at a steady run

// A strand of one bone, divided: every corner stays where it was, and its weights still add up.
{
  const group = new THREE.Group(), head = new THREE.Bone(), lock = new THREE.Bone(), at = { head: V().set(0, 1, 0), lock: V().set(0.1, 1.1, 0) }, tips = { lock: V().set(0.12, 0.8, 0.05) }, g = new THREE.BufferGeometry(), n = 40, P = new Float32Array(n * 3), J = new Uint8Array(n * 4), W = new Uint8Array(n * 4);
  head.name = 'head'; lock.name = 'lock'; head.position.copy(at.head); lock.position.copy(at.lock).sub(at.head); group.add(head); head.add(lock); group.updateMatrixWorld(true);
  for (let i = 0; i < n; i++) { at.lock.clone().lerp(tips.lock, i / 32 - 0.1).toArray(P, i * 3); W.set(i % 3 ? [155, 100] : [255], i * 4); J.set(i % 3 ? [1, 0] : [1], i * 4); }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(J, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4, true)); const mesh = new THREE.SkinnedMesh(g, new THREE.MeshBasicMaterial()); group.add(mesh); mesh.bind(new THREE.Skeleton([head, lock]), new THREE.Matrix4());
  const names = divide({ group, bones: { head, lock }, at, tips }, ['lock']).lock; assert.equal(names.length, PARTS); assert(!tips.lock && tips[names.at(-1)]);
  for (let i = 0; i < n; i++) { assert.equal(W.subarray(i * 4, i * 4 + 4).reduce((a, b) => a + b), 255); const p = mesh.getVertexPosition(i, V()); assert(p.distanceTo(V().fromArray(P, i * 3)) < 1e-5, `corner ${i} moved ${p.distanceTo(V().fromArray(P, i * 3))}`); }
  assert(new Set(J).size === PARTS + 1, 'some parts carry nothing');
}

for (const who in MAKE) {
  const { her } = await person(who), hair = [...new Set(her.springs.all.map(b => b.c))].filter(c => c.hair); assert(hair.length, `${who} has no hair that swings`); assert(her.springs.all[0].bone && hair.every(c => c.whole || c.names.length > 1), `${who} has hair of one stiff piece`);
  for (const level of ['high', 'medium']) {
    her.detail(level); her.place(0, 0, 0, 0); const p = { x: 0, y: 0, z: 0, facing: 0, speed: 4, vx: 0, vz: 4, moves: { crouch: 0, prone: 0, air: false, wind: 0, vy: 0 } }, low = hair.map(() => 180), high = hair.map(() => 0), q = new THREE.Quaternion(), rest = V(), a = V(), b = V();
    for (let i = 0; i < 300; i++) {
      p.z += 4 / 60; her.update(1 / 60, null, { player: p, seating: null }); if (i < 180) continue;
      hair.forEach((c, k) => { const list = her.springs.all.filter(o => o.c === c), first = list[0].bone, end = list.at(-1); first.parent.getWorldQuaternion(q); rest.set(0, 0, 0); for (const o of list) rest.addScaledVector(o.axis, o.long); rest.applyQuaternion(q); first.getWorldPosition(a); end.bone.getWorldPosition(b).add(V().copy(end.axis).multiplyScalar(end.long).applyQuaternion(end.bone.getWorldQuaternion(q))); const way = b.sub(a).angleTo(rest) * 180 / Math.PI; assert(Number.isFinite(way)); low[k] = Math.min(low[k], way); high[k] = Math.max(high[k], way); });
    }
    const moves = hair.map((c, k) => high[k] - low[k]), most = Math.max(...moves); assert(most > LEAST && moves.filter(m => m > LEAST).length >= hair.length / 2, `${who}, ${level}: the hair stands still while running (${moves.map(m => m.toFixed(1)).join(', ')} degrees)`);
    console.log(`${who}, ${level}: ${hair.length} strands swing ${Math.min(...moves).toFixed(0)} to ${most.toFixed(0)} degrees at a steady run`);
  }
}
