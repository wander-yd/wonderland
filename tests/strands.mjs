// node tests/strands.mjs : everybody's hair swings softly, without drawing.
// Checks that dividing a strand (src/people/strands.js) moves nothing while the hair hangs as modelled, and that hair keeps moving at a steady run instead of
// lying against its limit like a board, at high and at medium quality, for everybody; that the end of every strand is where its hair ends, and that a computer whose pictures
// come slowly and unevenly doesn't make it jerk. A new character is looked at without a line here.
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

// Everything that swings, also what is not hair. The end of the last bone was once a metre and a half away for one strand, and the body's way fell on single steps: both whipped it about.
const SMOOTH = [1 / 60], ROUGH = [0.035, 0.05, 0.03, 0.09, 0.04, 0.033, 0.06], MORE = 1.6;      // seconds a picture; how much faster a strand may swing when they come unevenly
for (const who in MAKE) {
  const { her } = await person(who), chains = [...new Set(her.springs.all.map(b => b.c))]; her.detail('high');
  for (const c of chains) { const l = her.springs.all.filter(b => b.c === c).map(b => b.long), rest = l.slice(0, -1); if (rest.length) assert(l.at(-1) < 2 * Math.max(...rest), `${who}: the last bone of ${c.names[0]} is ${l.at(-1).toFixed(2)} m long, the others ${rest.map(v => v.toFixed(2)).join(', ')}: its tip is in the wrong place`); }
  const fastest = dts => {
    const p = { x: 0, y: 0, z: 0, facing: 0, speed: 2.3, vx: 0, vz: 2.3, moves: { crouch: 0, prone: 0, air: false, wind: 0, vy: 0 } }, ends = chains.map(c => her.springs.all.findLast(b => b.c === c)), was = ends.map(() => V()), way = ends.map(() => []); her.place(0, 0, 0, 0);
    for (let i = 0, t = 0; t < 8; i++) { const dt = dts[i % dts.length]; t += dt; p.z += p.vz * dt; her.update(dt, null, { player: p, seating: null }); ends.forEach((e, k) => { const at = her.bones.head.worldToLocal(e.now.clone()); if (t > 2) way[k].push(at.distanceTo(was[k]) / dt); was[k].copy(at); }); }
    return way.map(l => l.sort((a, b) => a - b)[Math.floor(l.length * 0.95)]);
  }, even = fastest(SMOOTH), rough = fastest(ROUGH), by = chains.map((c, k) => rough[k] / Math.max(even[k], 0.3));
  chains.forEach((c, k) => assert(by[k] < MORE, `${who}: ${c.names[0]} swings ${by[k].toFixed(1)} times as fast when pictures come unevenly`)); console.log(`${who}: with uneven pictures at most ${Math.max(...by).toFixed(2)} times as fast`);
}
