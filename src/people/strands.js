// 把只有一節的頭髮分成幾節，擺動時會彎，不會像一塊硬板。
// Gives a strand of hair that hangs from one bone several, so that it bends instead of tilting as one piece.
// It needs only where the strand begins and ends, not what the hair looks like, so any new hair can use it. Called by springs.js when somebody is made.
import * as THREE from 'three';
import { clamp } from '../maths.js';

// 可以改：一束頭髮分成幾節。
export const PARTS = 3;

// names: bones without bones of their own below them. Returns { name: [its bones from the root down] }. The first keeps its name; the others are called name_1, name_2.
export function divide({ group, bones, at, tips }, names, parts = PARTS) {
  const out = {}, meshes = []; group.traverse(o => { if (o.isSkinnedMesh) meshes.push(o); });
  const { skeleton } = meshes[0], room = 256 - skeleton.bones.length, long = names.filter(n => tips[n]).slice(0, Math.floor(room / (parts - 1)));      // a model counts its bones in one byte
  for (const n of names) out[n] = [n]; if (!long.length) return out;
  const number = new Map(skeleton.bones.map((b, i) => [b, i])), cuts = new Map();
  for (const n of long) {
    const root = at[n].clone(), step = tips[n].clone().sub(root).divideScalar(parts), ids = [number.get(bones[n])]; let above = bones[n];
    for (let i = 1; i < parts; i++) {
      const b = new THREE.Bone(), p = root.clone().addScaledVector(step, i); b.name = `${n}_${i}`; b.position.copy(step); above.add(b); above = b; bones[b.name] = b; at[b.name] = p; out[n].push(b.name);
      ids.push(skeleton.bones.length); skeleton.bones.push(b); skeleton.boneInverses.push(new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z));
    }
    tips[out[n].at(-1)] = tips[n]; delete tips[n]; cuts.set(ids[0], { root, ids, way: step.clone().divideScalar(step.lengthSq()) });
  }
  skeleton.dispose(); skeleton.init(); group.updateMatrixWorld(true);
  // Every corner goes with the two bones it lies between, by its place along the strand. The two shares add up to exactly what the one bone had.
  const p = new THREE.Vector3(), done = new Set();
  for (const { geometry: { attributes: { position, skinIndex, skinWeight } } } of meshes) {
    if (done.has(skinIndex)) continue; done.add(skinIndex); const J = skinIndex.array, W = skinWeight.array, whole = Number.isInteger(W[0]) && !(W instanceof Float32Array);
    for (let v = 0; v < position.count; v++) for (let c = v * 4, end = c + 4; c < end; c++) {
      const cut = W[c] && cuts.get(J[c]); if (!cut) continue;
      const t = clamp(p.fromBufferAttribute(position, v).sub(cut.root).dot(cut.way) - 0.5, 0, parts - 1), i = Math.min(parts - 2, Math.floor(t)), f = t - i; let free = v * 4; while (free < end && W[free]) free++;
      if (free === end) J[c] = cut.ids[f > 0.5 ? i + 1 : i];
      else { const low = whole ? Math.round(W[c] * f) : W[c] * f; J[c] = cut.ids[i]; W[c] -= low; J[free] = cut.ids[i + 1]; W[free] = low; }
      break;
    }
    skinIndex.needsUpdate = skinWeight.needsUpdate = true;
  }
  return out;
}
