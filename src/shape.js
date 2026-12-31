// 調整角色的身高，並讓膝蓋彎曲時不變形。
// What every figure gets when it is loaded: its real height, and knees that keep their shape when they bend.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ONE = new THREE.Quaternion();

// The same figure, k times as large. Changes the data before the figure is built, so everything measured from it follows.
export function resize(data, k) {
  const list = a => a.map(v => Array.isArray(v) ? list(v) : v * k);
  for (const b of data.bones ?? []) { b.at = list(b.at); if (b.tip) b.tip = list(b.tip); }
  for (const p of data.parts) { p.lo = list(p.lo); p.hi = list(p.hi); }
  if (data.trunk) for (const n in data.trunk) data.trunk[n] = Array.isArray(data.trunk[n]) ? list(data.trunk[n]) : data.trunk[n] * k;
  if (data.waist) data.waist = list(data.waist);
  if (data.size?.across) data.size = { ...data.size, across: data.size.across * k, along: data.size.along * k };
  return data;
}
// The numbers in a figure's MANNER that are lengths, k times as large.
const LONG = ['spread', 'seatThick', 'backThick', 'crouch', 'step', 'lift', 'heel', 'seatOut', 'lapOut', 'lapUp', 'lapOver', 'lapAhead', 'lapSide', 'reachOut'];
export const sized = (manner, k) => ({ ...manner, ...Object.fromEntries(LONG.filter(n => n in manner).map(n => [n, manner[n] * k])) });

// Skin shared half and half by the thigh and the shin sinks in where the knee bends, and the knee turns into a bent pipe.
// So each knee gets a bone of its own that turns half as far and moves out a little, as a kneecap does, and takes over the shared skin.
// out: how far the kneecap comes forward at a right angle, as a share of the knee's own depth. Call update() once the legs are posed.
export function createKnees(fig, out = 0.15) {
  const { group, bones, at } = fig;
  let skeleton = null; const meshes = []; group.traverse(o => { if (o.isSkinnedMesh) { skeleton = o.skeleton; meshes.push(o); } }); const done = new Set();
  const knees = ['L', 'R'].map(s => {
    const upper = bones['upperLeg' + s], lower = bones['lowerLeg' + s], bone = new THREE.Bone(), i = skeleton.bones.indexOf(upper), j = skeleton.bones.indexOf(lower), n = skeleton.bones.length;
    bone.name = 'knee' + s; bone.position.copy(lower.position); upper.add(bone); skeleton.bones.push(bone); skeleton.boneInverses.push(new THREE.Matrix4().makeTranslation(-at['lowerLeg' + s].x, -at['lowerLeg' + s].y, -at['lowerLeg' + s].z));
    return { bone, upper, lower, i, j, n, deep: 0 };
  });
  skeleton.init();
  // For clothes put on later: gives one more mesh on the same skeleton the same knees.
  function fit({ geometry: g }) {
    if (done.has(g)) return; done.add(g);
    const pos = g.attributes.position, skin = g.attributes.skinIndex, share = g.attributes.skinWeight;
    for (let v = 0; v < pos.count; v++) for (const k of knees) {
      let a = -1, b = -1; for (let q = 0; q < 4; q++) if (share.getComponent(v, q) > 0) { const w = skin.getComponent(v, q); if (w === k.i) a = q; if (w === k.j) b = q; }
      if (a < 0 || b < 0) continue;
      const wa = share.getComponent(v, a), wb = share.getComponent(v, b), [more, less] = wa > wb ? [a, b] : [b, a], both = Math.min(wa, wb);
      if (both > 0.35) k.deep = Math.max(k.deep, pos.getZ(v) - at['lowerLeg' + k.bone.name[4]].z);
      skin.setComponent(v, less, k.n); share.setComponent(v, less, both * 2); share.setComponent(v, more, Math.abs(wa - wb));
    }
    skin.needsUpdate = share.needsUpdate = true;
  }
  meshes.forEach(fit);
  const way = V();
  function update() {
    for (const { bone, lower, deep } of knees) {
      bone.quaternion.copy(ONE).slerp(lower.quaternion, 0.5); const bend = Math.sin(Math.min(Math.PI, 2 * Math.acos(Math.min(1, Math.abs(lower.quaternion.w)))) / 2);
      bone.position.copy(lower.position).add(way.set(0, 0, 1).applyQuaternion(bone.quaternion).multiplyScalar(deep * out * bend * Math.SQRT2 * bend));
    }
  }
  fig.fitKnees = fit; return { update };
}
