// node tests/shoulder.mjs : shoulders on which sleeve and body are one skin (src/people/shoulder.js). The file fits the model, somebody who stands still looks as before, a raised arm keeps its way and its goal, the cloth doesn't tear, and other clothes and the lowest level bring the model's own back.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { THREE } from './setup/plain.mjs';
const { PEOPLE, person } = await import('../src/people/all.js'), { markOf } = await import('../tools/pack.mjs'), { actsOf } = await import('../src/life/acts.js');
const V = (...a) => new THREE.Vector3(...a), D = Math.PI / 180, DOWN = V(0, -1, 0); let many = 0, worst = 0, off = 0, slip = 0;

for (const { id, make } of PEOPLE) {
  const { joined } = person(id).measures; if (!joined) continue; many++;
  const file = gunzipSync(readFileSync(fileURLToPath(joined.file))), head = JSON.parse(file.subarray(4, 4 + file.readUInt32LE(0)));
  assert.equal(head.from, markOf(joined.from.map(f => readFileSync(fileURLToPath(f), 'utf8')).join('')), `${id}: the model has changed since: node tools/shoulders.mjs ${id}`);
  const her = await make(() => 0, 1), { motion, group, bones } = her, s = motion.shoulder, meshes = group.children.filter(o => o.isSkinnedMesh), before = new Map(meshes.map(m => [m, m.geometry]));
  her.place(0, 0, 0, 0); her.update(1 / 30); assert(!s.on && !s.ready, `${id}: loaded before it is needed`);
  her.detail('low'); assert(!s.ready); her.detail('high'); await s.ready; assert(s.on, `${id}: does not come on`);
  const changed = meshes.filter(m => m.geometry !== before.get(m)), ink = meshes.find(m => m.name === 'ink'); assert(changed.length > 1 && changed.includes(ink));

  // At rest the same size, and nothing moved.
  for (const m of changed) { if (m === ink) continue; const a = new THREE.Box3().setFromBufferAttribute(before.get(m).attributes.position), b = new THREE.Box3().setFromBufferAttribute(m.geometry.attributes.position), d = Math.max(a.min.distanceTo(b.min), a.max.distanceTo(b.max)); assert(d < 0.004, `${id}, ${m.name}: ${(d * 1000).toFixed(1)} mm larger or smaller than the model`); }

  const base = Object.fromEntries(Object.entries(bones).map(([n, b]) => [n, b.quaternion.clone()])), pose = (el, az) => {
    for (const n in base) bones[n].quaternion.copy(base[n]); s.raise('L'); s.lower('L');
    for (const l of 'LR') { const j = l === 'L' ? 1 : -1, way = V(Math.sin(el * D) * Math.cos(az * D) * j, -Math.cos(el * D), Math.sin(el * D) * Math.sin(az * D)); bones['shoulder' + l].quaternion.identity(); bones['lowerArm' + l].quaternion.identity(); bones['upperArm' + l].quaternion.setFromUnitVectors(V().copy(bones['lowerArm' + l].position).normalize(), way); }
  };
  const way = l => V().copy(bones['lowerArm' + l].position).normalize().applyQuaternion(bones['upperArm' + l].quaternion).applyQuaternion(bones['shoulder' + l].quaternion);
  for (const [el, az] of [[5, 0], [60, 20], [90, 0], [90, 80], [130, 30], [165, 20]]) {
    pose(el, az); const was = ['L', 'R'].map(way), ends = ['shoulderL', 'upperArmL', 'shoulderR', 'upperArmR'], q = ends.map(n => bones[n].quaternion.clone());
    for (const l of 'LR') s.raise(l); ['L', 'R'].forEach((l, i) => { const a = way(l).angleTo(was[i]) / D; off = Math.max(off, a); assert(a < 0.1, `${id}: at ${el} degrees the arm turns ${a.toFixed(1)} degrees with the collar bone`); });
    const lift = bones.shoulderL.quaternion.angleTo(q[0]) / D; assert(el < 30 ? lift < 0.1 : el < 90 || lift > 8, `${id}: collar bone ${lift.toFixed(1)} degrees with the arm at ${el}`);
    for (const l of 'LR') s.lower(l); ends.forEach((n, i) => assert(bones[n].quaternion.angleTo(q[i]) < 1e-5, `${id}: ${n} does not go back`));

    // Drawn as the graphics card does it: no side of a triangle is pulled out far.
    for (const l of 'LR') s.raise(l); s.follow(); group.updateMatrixWorld(true); const v = V(), more = V();
    for (const m of changed) {
      if (m === ink) continue; const { position: P, fix } = m.geometry.attributes, I = m.geometry.index.array, at = i => { v.fromBufferAttribute(P, i).add(s.added(fix, i, more)); m.applyBoneTransform(i, v); return v.clone(); }, seen = new Map(), get = i => { if (!seen.has(i)) seen.set(i, at(i)); return seen.get(i); }, a = V(), b = V(); let torn = 0, all = 0;
      for (let t = 0; t < I.length; t += 3) { const i = I[t], j = I[t + 1]; if (!fix.getX(i) && !fix.getX(j)) continue; all++; const now = get(i).distanceTo(get(j)) - a.fromBufferAttribute(P, i).distanceTo(b.fromBufferAttribute(P, j)); worst = Math.max(worst, now); if (now > 0.03) torn++; }
      assert(torn <= all * 0.015, `${id}, ${m.name}, arm at ${el} / ${az}: ${torn} of ${all} edges are pulled more than 3 cm longer`);
    }
  }

  // What is worn under the coat stays under it when its owner stretches: from the back nothing of it is seen.
  for (const [name, over] of Object.entries(joined.under ?? {})) {
    const m = meshes.find(o => o.name === name), c = meshes.find(o => o.name === over), used = [...new Set(m.geometry.index.array)], placed = (m, i) => m.applyBoneTransform(i, V().fromBufferAttribute(m.geometry.attributes.position, i).add(s.added(m.geometry.attributes.fix, i, V()))), ray = new THREE.Ray(), hit = V(), out = () => {
      group.updateMatrixWorld(true); const back = V(0, 0, -1).applyQuaternion(bones.chest.getWorldQuaternion(new THREE.Quaternion())), I = c.geometry.index.array, P = Array.from({ length: c.geometry.attributes.position.count }, (_, i) => placed(c, i)), low = Math.min(...P.map(p => p.y)), N = V(), T = []; for (let t = 0; t < I.length; t += 3) { const q = [P[I[t]], P[I[t + 1]], P[I[t + 2]]]; new THREE.Triangle(...q).getNormal(N); if (N.dot(back) > 0.3) T.push(q); }
const J = m.geometry.index.array, S = new Map(used.map(i => [i, placed(m, i)])), spots = []; for (let t = 0; t < J.length; t += 3) { const q = [S.get(J[t]), S.get(J[t + 1]), S.get(J[t + 2])]; new THREE.Triangle(...q).getNormal(N); if (N.dot(back) > 0.5 && [0, 1, 2].every(k => m.geometry.attributes.position.getZ(J[t + k]) < 0)) spots.push(V().add(q[0]).add(q[1]).add(q[2]).divideScalar(3)); }
      return spots.filter(p => p.y > low + 0.06 && p.y < bones.chest.getWorldPosition(V()).y + 0.1 && !(ray.set(p, back), T.some(t => ray.intersectTriangle(...t, false, hit)))).length;
    };
    for (const n in base) bones[n].quaternion.copy(base[n]); const a = actsOf(motion); a.play('stretch'); let seen = 0; for (let k = 0; k < 6; k++) { for (let i = 0; i < 24; i++) her.update(1 / 30); seen = Math.max(seen, out()); } a.drop(); assert(seen < 1, `${id}: ${seen} spots of ${name} come out through the back of ${over}`);
  }

  // A hand that goes for a place reaches it, collar bone or not.
  for (const n in base) bones[n].quaternion.copy(base[n]); const acts = actsOf(motion); her.update(1 / 30); group.updateMatrixWorld(true);
  for (const l of 'LR') for (const [x, y, z] of [[0.35, 0.5, 0.3], [0.5, 0.1, 0.5], [0.2, 0.75, 0.2]]) {
    const arm = motion.arms[l].u.length() + motion.arms[l].l.length(), to = bones['upperArm' + l].getWorldPosition(V()).add(V(x * (l === 'L' ? 1 : -1), y, z).multiplyScalar(arm)); acts.link = { [l]: { on: 'world', to, elbow: [0.3, -0.15, -1], twist: 0, wrist: [0, 0, 0] } };
    for (let i = 0; i < 60; i++) her.update(1 / 30); group.updateMatrixWorld(true); const d = bones['hand' + l].getWorldPosition(V()).distanceTo(to); slip = Math.max(slip, d); assert(d < 0.03, `${id}: the ${l} hand stays ${(d * 100).toFixed(1)} cm away from ${[x, y, z]}`); acts.link = null; for (let i = 0; i < 30; i++) her.update(1 / 30);
  }

  // Back to the model's own.
  const own = () => { for (const m of changed) assert.equal(m.geometry, before.get(m), `${id}: ${m.name} keeps the joined clothes`); };
  her.detail('low'); assert(!s.on); own(); her.detail('high'); assert(s.on); const { closet } = her, wore = closet.wears;
  if (closet) { await closet.wear('hoodie'); assert(!s.on, `${id}: joined shoulders under other clothes`); await closet.wear(wore); assert(s.on, `${id}: not back in the own clothes`); }
}
assert(many > 1); assert(worst < 0.09, `an edge is pulled ${(worst * 100).toFixed(1)} cm longer`); console.log(`shoulder: ${many} people, longest pull ${(worst * 100).toFixed(1)} cm, arm turned at most ${off.toFixed(3)} degrees, hand at most ${(slip * 100).toFixed(1)} cm from its goal`);
