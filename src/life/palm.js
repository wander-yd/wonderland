// 把一隻手掌平貼在 Lumo 身上：手腕、手肘、手指一起算。
// Puts a palm flat on Lumo, with an arm that stays out of him and of its owner, and fingers that close as far as he falls away under them.
// Stroking him (stroke.js) and carrying him (hold.js) use it.
//
//   const hand = createPalm(motion, 'L' or 'R', on); actsOf(motion).play2(hand);
//   on: { at, out, way, arc, lies, lumo, firm }      where the middle of the palm goes, the way out of his skin there, which way the fingers point, a bow through the air, whether you two are down on the floor, and Lumo at home
//       up: a head is patted: you stay upright
//       firm: he is held: your back stays as it is, and the fingers point where way says, not back along it
import * as THREE from 'three';
import { fingersOf } from '../live/fingers.js';
import { clamp, smooth, turn, D } from '../maths.js';

// 可以改：手腕最多往上彎幾度（BEND）、往旁邊幾度（SIDE）。
const BEND = 52, SIDE = 22;
const UPRIGHT = 0.16;                             // radians: how far you lean at most to reach a head; further only takes the shoulder down
const HIGH = 0.07;                                // metres: how high the hand comes and goes
const THUMB = [0.8, 0.56, 0.02, 0.93, 0.36, 0.05, 0.96, 0.24, 0.05];         // along the edge of the hand, not into him
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), SIDES = { L: 1, R: -1 };

// Your arm: a player for acts.play2(). It puts the palm where at and out say, the fingers along the stroke as far as a wrist goes.
export function createPalm(motion, s0, on) {
  const { at, out, way } = on, { rig: { group, bones, at: joints }, arms, solve, size } = motion, j = SIDES[s0], l = arms[s0], long1 = l.u.length(), long2 = l.l.length(), axis = l.l.clone().normalize();
  const inv = new THREE.Matrix4(), M = new THREE.Matrix4(), S = V(), H = V(), E = V(), C = V(), N = V(), d = V(), f = V(), b = V(), line = V(), pole = V(), side3 = V(), best = V(), x = V(), y = V(), t = V(), qs = new THREE.Quaternion(), qh = new THREE.Quaternion(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), R = new THREE.Matrix4(), R0 = new THREE.Matrix4(), old = [0, 1, 2].map(() => new THREE.Quaternion()), body = [V(), V(), V()];
  let w = 0, leaving = false, tip = 0, bow = 0, yaw = 0, swivel = null, first = true, height = 1, tilt = 0; const bends = [0, 0, 0, 0].map(() => [0, 8, 12, 6]);
  // The palm of this hand: which ways it has, where its middle is and how thick it is there.
  const shape = () => { const F = fingersOf(motion), o = F?.sides[s0]; if (!o) return { F: null, palm: [V(0, -1, 0), V(0, 0, 1), V(j, 0, 0)], mid: V(0, -0.062 * size, 0), thick: 0.014 * size, knuckle: 0.095 * size, long: 0.08 * size }; let deep = 0.01 * size; for (const p of o.skin) deep = Math.max(deep, -p.dot(o.palm[2])); return { F, o, palm: o.palm, mid: o.joints[6].clone().multiplyScalar(0.62), thick: deep * 0.8, knuckle: o.joints[6].length(), long: o.joints[6].distanceTo(o.tips[2]) }; };
  let hand0 = shape();
  const me = {
    hands: s0, marks: [], round: null, touch: 0, down: true, wrist: 0, aside: 0, elbow: E, get leaving() { return leaving; }, get done() { return leaving && w <= 0; }, stop() { leaving = true; }, back() { leaving = false; },
    apply(_, dt) {
      if (!hand0.F) hand0 = shape(); w = clamp(w + (leaving ? -dt / 0.6 : dt / 0.7)); const share = smooth(w), ease = r => 1 - Math.exp(-dt * r); height += ((me.down && !leaving && w > 0.7 ? 0 : 1) - height) * ease(leaving ? 5 : 9); me.touch = share * (1 - smooth(height, 0.03, 0.3));
      // The body leans and turns towards what the arm alone doesn't reach. tip: which way it leans; down beside him he is not straight ahead of you.
      for (const [n, k] of [['spine', 0.45], ['chest', 0.55]]) { bones[n].rotation.x += bow * Math.cos(tip) * k * share; bones[n].rotation.z -= bow * Math.sin(tip) * k * share; bones[n].rotation.y += yaw * k * share; } bones.neck.rotation.x -= bow * 0.35 * Math.cos(tip) * share; bones.neck.rotation.z += bow * 0.35 * Math.sin(tip) * share;
      group.updateWorldMatrix(true, false); inv.copy(group.matrixWorld).invert(); M.identity(); for (const n of ['hips', 'spine', 'chest', 'shoulder' + s0]) { bones[n].updateMatrix(); M.multiply(bones[n].matrix); } M.decompose(x, qs, y); S.copy(bones['upperArm' + s0].position).applyMatrix4(M);
      N.copy(out).transformDirection(inv); C.copy(at).applyMatrix4(inv).addScaledVector(N, HIGH * smooth(height) + 0.13 * (1 - share)).addScaledVector(x.copy(S).sub(C).normalize(), 0.12 * Math.sin(Math.PI * share)); if (on.arc) C.addScaledVector(x.copy(S).sub(C).normalize(), on.arc); const { palm, mid, thick, knuckle, long } = hand0;
      // Fingers: along the stroke, whichever end of it the arm points to; without one, straight on from the arm.
      x.copy(C).sub(S); f.copy(first ? x : f).normalize(); t.copy(way).transformDirection(inv); t.addScaledVector(N, -t.dot(N)); y.copy(f).setZ(f.z + 0.7).addScaledVector(N, -N.dot(y)); if (y.lengthSq() < 1e-4) y.set(0, 0, 1).addScaledVector(N, -N.z); y.normalize();
      let a = 0; if (way.lengthSq() && t.lengthSq() > 0.05) { t.normalize(); if (t.dot(y) < 0 && !on.firm) t.negate(); a = Math.atan2(x.crossVectors(y, t).dot(N), y.dot(t)); if (!on.firm) a = clamp(a, -SIDE * D, SIDE * D) * smooth(1.45 - Math.abs(a), 0, 0.5); }
      tilt += (a - tilt) * ease(first ? 1e3 : 7); d.copy(y).applyAxisAngle(N, tilt); me.aside = tilt / D;
      // The hand lies flat, but no wrist bends further than it can: then the heel of the hand comes off him.
      b.crossVectors(d, N).multiplyScalar(j); const bend = Math.asin(clamp(-f.dot(N), -1, 1)), over = bend > BEND * D ? bend - BEND * D : bend < -60 * D ? bend + 60 * D : 0; const nh = N.clone(), dh = d.clone(); if (over) { nh.applyAxisAngle(x.crossVectors(d, N).normalize(), -over); dh.applyAxisAngle(x, -over); } me.wrist = (bend - over) / D;
      R.makeBasis(b, dh, x.copy(nh).multiplyScalar(j)); R0.makeBasis(palm[1], palm[0], x.copy(palm[2]).multiplyScalar(j)).transpose(); R.multiply(R0); qh.setFromRotationMatrix(R);
      H.copy(mid).addScaledVector(palm[2], -thick).applyQuaternion(qh).negate().add(C);
      const far = H.distanceTo(S), most = (long1 + long2) * 0.94; me.short = Math.max(0, far - (long1 + long2) * 0.999);
      bow = clamp(bow + clamp((far - most) * 14, -0.12, on.lies ? 1.9 : 1.1) * share * dt - (far < most ? dt * 0.12 : 0), 0, on.firm ? 0 : on.up ? UPRIGHT : on.lies ? 1.25 : 0.62); tip += ((on.lies ? clamp(Math.atan2(C.x, Math.max(0.05, C.z)), -0.9, 0.9) : 0) - tip) * ease(4); yaw += (clamp(Math.atan2(C.x - j * -0.02, Math.max(0.2, C.z)) * 0.55, -0.5, 0.5) * +!on.firm - yaw) * ease(4);
      // The elbow goes round on its circle to where the wrist bends least, out of him and out of yourself.
      line.copy(H).sub(S); const reach = clamp(line.length(), Math.abs(long1 - long2) + 0.02, (long1 + long2) * 0.9995); line.normalize(); const k = (long1 * long1 + reach * reach - long2 * long2) / (2 * long1 * reach), wide = long1 * Math.sqrt(Math.max(0, 1 - k * k));
      pole.set(j * (on.firm ? 0.25 : 0.55), -0.85, -0.3); pole.addScaledVector(line, -pole.dot(line)).normalize(); side3.crossVectors(line, pole);
      for (const [i, name] of ['tail2', 'chest', 'head'].entries()) body[i].setFromMatrixPosition(on.lumo.move.rig.bones[name].matrixWorld).applyMatrix4(inv);
      let least = Infinity, pick = 0; for (let i = -4; i <= 4; i++) {
        const turn0 = i * 0.24, c = Math.cos(turn0), sn = Math.sin(turn0); E.copy(S).addScaledVector(line, long1 * k).addScaledVector(pole, wide * c).addScaledVector(side3, wide * sn); x.copy(H).sub(E).normalize(); const up = Math.asin(clamp(-x.dot(N), -1, 1)) / (BEND * D); y.copy(x).addScaledVector(N, -x.dot(N)).normalize();
        let cost = up * up + (1 - y.dot(d)) * 2 + turn0 * turn0 * 0.35 + (swivel === null ? 0 : (turn0 - swivel) ** 2 * 0.8); for (const [p, q3] of [[body[0], body[1]], [body[1], body[2]]]) for (const share3 of [0, 0.4, 0.7]) { x.copy(E).lerp(H, share3); y.copy(q3).sub(p); const u = clamp(x.clone().sub(p).dot(y) / y.lengthSq()), gap = x.distanceTo(y.multiplyScalar(u).add(p)); cost += 40 * Math.max(0, 0.155 - gap); }
        cost += 12 * Math.max(0, 0.17 * size - j * E.x) * +(E.z < 0.16); if (cost < least) { least = cost; pick = turn0; }
      }
      swivel = swivel === null ? pick : swivel + (pick - swivel) * ease(6); E.copy(S).addScaledVector(line, long1 * k).addScaledVector(pole, wide * Math.cos(swivel)).addScaledVector(side3, wide * Math.sin(swivel)); x.copy(H).sub(E).normalize(); f.lerp(x, first ? 1 : ease(14)).normalize(); best.copy(E).sub(S); best.addScaledVector(line, -best.dot(line)).normalize();
      const up = bones['upperArm' + s0], lo = bones['lowerArm' + s0], ha = bones['hand' + s0], three = [up, lo, ha]; three.forEach((o, i) => old[i].copy(o.quaternion)); M.invert();
      solve(up, lo, l, H.clone().applyMatrix4(M), V(0, 0, -1), best.clone().transformDirection(M)); q.copy(qs).multiply(up.quaternion).multiply(lo.quaternion).invert().multiply(qh);
      // Turning the palm over is shared between forearm and wrist.
      const spin = 2 * Math.atan2(q.x * axis.x + q.y * axis.y + q.z * axis.z, q.w), part = turn(spin) * 0.6; q2.setFromAxisAngle(axis, part); lo.quaternion.multiply(q2); ha.quaternion.copy(q2.invert().multiply(q)); three.forEach((o, i) => o.quaternion.copy(old[i].slerp(o.quaternion, share)));
      if (hand0.F) fingers(dt, share); first = false;
      // What his gills give way to: the hand, the forearm and your face.
      const round = me.round ??= [0.065, 0.085, 0.09, 0.09, 0.09, 0.15].map(r => Object.assign(V(), { r })); [C, H].forEach((p, i) => round[i].copy(p)); round[2].copy(H).lerp(E, 0.33); round[3].copy(H).lerp(E, 0.66); round[4].copy(E); round[5].copy(bones.head.getWorldPosition(x)).applyMatrix4(inv); round[5].y += 0.08 * size; for (const o of round) { o.applyMatrix4(group.matrixWorld); }
    },
  };
  // Every finger bends as far as his body falls away under it.
  function fingers(dt, share) {
    const { F, o, palm: [d0, b0, n0] } = hand0, e = 1 - Math.exp(-dt * 12), p = V(), world = V();
    for (let i = 0; i < 4; i++) {
      const k = o.joints[(i + 1) * 3], tip = o.tips[i + 1], long = k.distanceTo(tip), thick = o.thick[(i + 1) * 3 + 1] ?? 0.007, gaps = [0.45, 0.95].map((u, c) => { const mark = me.marks[i * 2 + c] ??= on.lumo.hide.spot(); p.copy(k).addScaledVector(d0, long * u).applyQuaternion(qh).add(H).applyMatrix4(group.matrixWorld); return mark.gap = on.lumo.hide.out(p, mark) - thick - HIGH * smooth(height); });
      const one = clamp(Math.atan2(gaps[0], long * 0.45) / D, -14, 55), two = clamp(Math.atan2(gaps[1] - gaps[0] , long * 0.5) / D, -14, 80), goal = me.down ? [(1.5 - i) * -2.2, clamp(one * 0.85, -14, 34), clamp(two - one * 0.5, 0, 42) * 0.7 + 4, clamp(two - one * 0.5, 0, 36) * 0.4 + 3] : [(1.5 - i) * -1.5, 8 + i * 3, 16 + i * 4, 9]; bends[i] = bends[i].map((v, c) => v + (goal[c] - v) * e);
    }
    F.fit(); F.bend(s0, w > 0 ? { bend: bends, thumb: THUMB } : null, share);
  }
  return me;
}
