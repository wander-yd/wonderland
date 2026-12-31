// 外套下擺：站着時垂下，坐下時蓋在腿上。
// The lower edge of the hoodie: twelve flaps round her hips. Standing they hang; when she sits, the front ones lie over her
// thighs and the others spread on the seat instead of going through it. Runs at every detail level, because it keeps her covered.
import * as THREE from 'three';
import { clamp, D, smooth } from '../maths.js';
// thick: how far the raised thighs push the front of the cloth up. gather: how much shorter the cloth beside and behind gets on a seat, where it lies in folds.
export function createHem({ bones, at, tips }, thick = 0.050, count = 12, gather = 0) {
  const flaps = [], w = new THREE.Vector3();
  for (let c = 0; c < count; c++) {
    const a = c * 2 * Math.PI / count, x = Math.sin(a), z = Math.cos(a), front = smooth(z, -0.05, 0.6), to = new THREE.Vector3(x * (1 - 0.75 * front), 0, z).normalize();
    const bone = bones['hem' + c]; flaps.push({ bone, y: bone.position.y, middle: c === 0 ? 1 : 0, x, front, axis: new THREE.Vector3(0, -1, 0).cross(to).normalize(), long: tips['hem' + c].distanceTo(at['hem' + c]), a: 0, v: 0, beat: c * 1.7 });
  }
  let time = 0, fresh = true;
  // thighs: how far the left and right thigh are raised, in radians. top: height of the seat in the world, or null. on: 0..1, how far she has sat down. least: how far each flap has to stand out at least, for a skirt under it.
  function update(dt, thighs, top, on, sway, least = null) {
    time += dt; const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
    for (const [c, f] of flaps.entries()) {
      const side = smooth(f.x, -0.35, 0.35), thigh = thighs[1] * (1 - side) + thighs[0] * side; let goal = Math.max(0, thigh - (5 + 12 * f.middle) * D) * f.front; f.bone.position.y = f.y + thick * smooth(thigh, 0.35, 1.35) * (0.35 + 0.65 * f.front); f.bone.updateWorldMatrix(false, false);
      const short = top !== null ? 1 - gather * smooth(on, 0.35, 0.8) * (1 - f.front) : 1; if (gather) f.bone.scale.y = short; if (least) goal = Math.max(goal, least[c]);
      if (top !== null && on > 0) { f.bone.getWorldPosition(w); goal = Math.max(goal, Math.acos(clamp((w.y - top - 0.012) / f.long / short, 0.05, 1)) * smooth(on, 0.35, 0.8)); }
      const still = goal; goal += (Math.sin(time * 1.1 + f.beat) + Math.sin(time * 0.63 + f.beat * 2.1)) * 0.55 * D * sway;
      if (fresh || !sway) { f.a = goal; f.v = 0; } else for (let i = 0; i < n; i++) { f.v += ((goal - f.a) * 160 - f.v * 17) * h; f.a += f.v * h; }
      f.bone.quaternion.setFromAxisAngle(f.axis, Math.max(f.a, still - 1.5 * D));
    }
    fresh = false;
  }
  return { update, flaps, reset() { fresh = true; } };
}
