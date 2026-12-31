// 三對翅膀怎麼張開和收起。
// Three pairs of wings that fold like a bird's: the arm goes up, the hand folds back down along it, and the feathers close like a fan.
import * as THREE from 'three';
import { clamp } from '../maths.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), sm = t => t * t * (3 - 2 * t);
// Folded, seen from behind her left wing: where the arm, the hand and the first and last feathers point (outwards, up), and how the wing leans.
const SHUT = [{ a: [0.50, 0.86], b: [0.04, -1], f: [[0.10, -1], [0.00, -1]], n: [-0.16, 0, -1] }, { a: [0.74, 0.50], b: [0.06, -1], f: [[0.15, -1], [0.05, -1]], n: [-0.10, 0, -1] }, { a: [0.86, 0.05], b: [0.12, -1], f: [[0.20, -1], [0.10, -1]], n: [-0.04, 0, -1] }];

const BACK = [0.012, 0.030, 0.050];      // folded, each pair sits this much further back than spread, behind her cape

export function createWings({ bones }, list) {
  const m = new THREE.Matrix4(), frame = (d, n) => { const z = n.clone().normalize(), x = d.clone().addScaledVector(z, -d.dot(z)).normalize(), y = V().crossVectors(z, x); return new THREE.Quaternion().setFromRotationMatrix(m.makeBasis(x, y, z)); };
  const wings = list.map(w => {
    const n = V(...w.n), S = SHUT[w.k], n1 = V(S.n[0] * w.side, S.n[1], S.n[2]), to = ([x, y]) => V(x * w.side, y, 0), turn = (rest, goal) => frame(goal, n1).multiply(frame(V(...rest), n).invert());
    return { w, a: turn(w.a, to(S.a)), b: turn(w.b, to(S.b)), f: w.f.map((d, j) => turn(d, to([0, 1].map(i => S.f[0][i] + (S.f[1][i] - S.f[0][i]) * j / 4)))), z: bones[w.name + 'a'].position.z, bone: { a: bones[w.name + 'a'], b: bones[w.name + 'b'], f: w.f.map((_, j) => bones[w.name + 'f' + j]) } };
  });
  const one = new THREE.Quaternion(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qf = new THREE.Quaternion(), qs = new THREE.Quaternion(), qt = new THREE.Quaternion(), UP = V(0, 1, 0), ACROSS = V(1, 0, 0); let open = 0, goal = 0, time = 0;
  function pose(calm, trail) {        // trail: seated, the tips go back, clear of the seat
    qt.setFromAxisAngle(ACROSS, 0.24 * trail * (1 - open));
    for (const g of wings) {
      const t = clamp(open * 1.3 - g.w.k * 0.15, 0, 1), fan = sm(clamp(t * 1.25 - 0.25, 0, 1)), arm = sm(clamp(t * 1.2, 0, 1)), hand = sm(clamp(t * 1.2 - 0.1, 0, 1)), beat = Math.sin(time * 1.25 - g.w.k * 0.7) * calm;
      qa.copy(g.a).slerp(one, arm); qs.setFromAxisAngle(UP, g.w.side * beat * (0.017 + 0.028 * arm)); qs.premultiply(qt); qa.premultiply(qs); qb.copy(g.b).slerp(one, hand).premultiply(qs);
      g.bone.a.position.z = g.z - BACK[g.w.k] * (1 - arm); g.bone.a.quaternion.copy(qa); g.bone.b.quaternion.copy(qa).invert().multiply(qb);
      g.bone.f.forEach((b, j) => { qf.copy(g.f[j]).slerp(one, fan).premultiply(qs); b.quaternion.copy(j < 2 ? qa : qb).invert().multiply(qf); });
    }
  }
  return {
    // small: 0.56 in a bathtub, where there is no room for them: they draw in close to her back. More where she lies on them.
    update(dt, calm = 1, trail = 0, small = 0) { for (const g of wings) g.bone.a.scale.setScalar(1 - small); time += dt; const d = goal - open; open += clamp(d, -dt / 1.7, dt / 1.7); pose(calm, trail); },
    set(v, now = false) { goal = v ? 1 : 0; if (now) open = goal; }, get open() { return open; }, get wanted() { return goal === 1; },
  };
}
