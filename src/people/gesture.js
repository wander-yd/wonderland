// 播放從真人錄影來的手勢：全身一起動，並配合每個人的身高、手長和下巴。
// Plays gestures that come from recordings of real people: the whole body takes part, not only the arms. src/life/acts.js asks for one when somebody stands; what each person has is in src/<who>/gestures.js.
//
//   createGesture(motion, clip, { flip, still })    for acts.js: { apply(rig, dt), done, stop(), follow(), up(side), legs, hands }. flip: left and right change places. still(): whether they stand still, for the hips
//
// A clip, as tools/gestures.mjs packs it:
//   seconds, hands    how long it is, and which arms do something: 'L', 'R' or 'both'
//   still             when (0 to 1) it is in the pose that counts as simply standing, if that isn't its beginning
//   talks             the palm opens as the hand goes out and closes as it comes back
//   ease              seconds it takes to come and to go
//   aim               { R: { on, to: [x, y, z], from, till } }  where the fingertips ('chin') or the wrist ('elbow', the other one) belong, in lengths of their own hand (x outwards), and when.
//                     Heads and arms differ too much between people to leave that to the clip.
//   arms              the way upper and lower arm point in the recording's T-pose, left and right
//   data              for every picture the turns of JOINTS against that T-pose, and how far the hips are from where they stand, in lengths of the leg
import * as THREE from 'three';
import { raw } from '../bytes.js';
import { clamp, smooth } from '../maths.js';

// 可以改：手摸下巴時，手肘往外張多少。
const OUT = 0.2;
// 可以改：衣服厚的時候，摸下巴的手最多往外斜多少（弧度）。
const TILT = 1.1;
// 可以改：手掌比手臂慢多少（秒），以及最多落後幾度（弧度）。
const LAG = 0.1, BEND = 0.44;
// 可以改：說話時手往外伸，掌心往上轉多少（弧度）；收回來就往下。
const ROLL = 0.5;
const Q = () => new THREE.Quaternion(), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), SIDES = ['L', 'R'], OTHER = { L: 'R', R: 'L', both: 'both' };
export const JOINTS = ['Hips', 'Spine2', 'Chest', 'Neck2', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand'], RATE = 15, WIDE = JOINTS.length * 3 + 3;
const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'shoulderL', 'upperArmL', 'lowerArmL', 'handL', 'shoulderR', 'upperArmR', 'lowerArmR', 'handR'], swap = n => /[LR]$/.test(n) ? n.slice(0, -1) + OTHER[n.at(-1)] : n;

// A clip on one figure: at(t) fills W (turns) and hips (place), t from 0 to 1.
const unpacked = new WeakMap();
function fit(clip, { at }, flip) {
  if (!unpacked.has(clip)) unpacked.set(clip, new Int16Array(raw(clip.data))); const data = unpacked.get(clip), last = data.length / WIDE - 1, m = flip ? -1 : 1, A = {};
  for (const n of BONES) { const s = n.at(-1), arm = /^(upperArm|lowerArm|hand)/.exec(n)?.[0]; A[n] = Q(); if (!arm) continue; const low = arm !== 'upperArm', v = clip.arms[(flip ? OTHER[s] : s)][low ? 1 : 0]; A[n].setFromUnitVectors(at[(low ? 'hand' : 'lowerArm') + s].clone().sub(at[(low ? 'lowerArm' : 'upperArm') + s]).normalize(), V(v[0] * m, v[1], v[2]).normalize()); }
  const leg = at.upperLegL.distanceTo(at.lowerLegL) + at.lowerLegL.distanceTo(at.footL), from = Object.fromEntries(BONES.map(n => [n, BONES.indexOf(flip ? swap(n) : n) * 3])), now = { W: Object.fromEntries(BONES.map(n => [n, Q()])), hips: V() }, b = Q(), p = V();
  const turn = (out, k) => { const x = data[k] / 32767, y = data[k + 1] / 32767, z = data[k + 2] / 32767; return out.set(x, y * m, z * m, Math.sqrt(Math.max(0, 1 - x * x - y * y - z * z))); }, place = (out, k) => out.set(data[k] * m, data[k + 1], data[k + 2]).multiplyScalar(leg / 10000);
  return { seconds: clip.seconds, now, at(t) {
    const f = clamp(t, 0, 1) * (last - 1e-3), i = Math.floor(f), u = f - i, k = i * WIDE;
    for (const n of BONES) turn(now.W[n], k + from[n]).slerp(turn(b, k + WIDE + from[n]), u).multiply(A[n]);
    place(now.hips, k + WIDE - 3).lerp(place(p, k + 2 * WIDE - 3), u).add(at.hips); return now;
  } };
}

// How long somebody's hand is, and where their chin is as seen from the head joint, read from what is drawn. Somebody without a face of their own gets Wander's, at their size.
const sizes = new WeakMap();
export function sizesOf(rig, size) {
  if (sizes.has(rig)) return sizes.get(rig); const { group, bones, at } = rig, p = V(), out = { hand: 0, chin: null };
  group.traverse(({ isSkinnedMesh, name, geometry, skeleton }) => {
    if (!isSkinnedMesh) return; const { position, skinIndex, skinWeight } = geometry.attributes, hand = skeleton.bones.indexOf(bones.handR), middle = [];
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i); if (name === 'face' && Math.abs(p.x) < 0.012) middle.push(p.clone());
      if (name !== 'ink') for (let c = 0; c < 4; c++) if (skinIndex.getComponent(i, c) === hand && skinWeight.getComponent(i, c) > 0.5) out.hand = Math.max(out.hand, p.distanceTo(at.handR));
    }
    if (middle.length) { const front = Math.max(...middle.map(v => v.z)); out.chin = V(0, Math.min(...middle.filter(v => v.z > front * 0.62).map(v => v.y)), front).sub(at.head); }
  });
  out.hand ||= 0.175 * size; out.chin ??= V(0, -0.015, 0.12).multiplyScalar(size); sizes.set(rig, out); return out;
}

// The arms that do something point the way the clip says, seen from the figure. Everything else keeps doing what it did, and only what the clip adds to it comes on top:
// breathing, looking about and walking go on. When they stand still the hips take part too, over feet that stay where they are.
export function createGesture(motion, clip, { flip = false, still = () => false } = {}) {
  const { rig, legs, arms, solve } = motion, { bones } = rig, back = new THREE.Matrix4(), { ease = 0.4 } = clip, hands = flip ? OTHER[clip.hands] : clip.hands, c = fit(clip, rig, flip), first = Object.fromEntries(BONES.map(n => [n, Q()])), from = V(), along = V(); c.at(clip.still ?? 0); for (const n of BONES) first[n].copy(c.now.W[n]).invert(); from.copy(c.now.hips);
  const busy = n => /^(shoulder|upperArm|lowerArm|hand)/.test(n) && (hands === 'both' || hands === n.at(-1)), W = {}, live = {}, a = Q(), inv = Q(), own = Q(), tilt = Q(), UPPER = BONES.slice(1);
  const order = flip ? ['L', 'R'] : ['R', 'L'], aims = clip.aim && flip ? { L: clip.aim.R, R: clip.aim.L } : clip.aim, size = aims && sizesOf(rig, motion.size);
  let t = 0, w = 0, stand = 0, leaving = false, share = 0; const late = {}, roll = { L: 0, R: 0 }, was = { L: null, R: null };
  // From how the arm hangs to where the clip has it, always round the same side: the short way flips over when the two are half a turn apart, from hanging down to stretched up.
  const side = {}, blend = (out, from, to, k, n) => {
    let d = from.dot(to); side[n] ??= d < 0 ? -1 : 1; if (d * side[n] < -0.5) side[n] *= -1; const s = side[n], half = Math.acos(clamp(d * s, -1, 1)), sin = Math.sin(half); if (sin < 1e-4) return out.copy(from).slerp(to, k);
    const a = Math.sin((1 - k) * half) / sin, b = s * Math.sin(k * half) / sin; return out.set(from.x * a + to.x * b, from.y * a + to.y * b, from.z * a + to.z * b, from.w * a + to.w * b).normalize();
  };
  // Fingertips to the chin, wrist to the other elbow, under a sleeve that hangs wide there, in this order. again: after guard.js has moved the arm out of chest and clothes: the elbow stays where it was put, the hand goes back to the face.
  function reach(again = false) {
    for (const l of order) if (aims?.[l]) {
      const { on, to, from: a0, till } = aims[l], much = share * smooth(t, a0 - 0.35, a0 + 0.05) * (1 - smooth(t, till, till + 0.4)); if (much <= 0 || (again && on !== 'chin')) continue; const sh = bones['shoulder' + l], up = bones['upperArm' + l], lo = bones['lowerArm' + l], hand = bones['hand' + l], j = l === 'L' ? 1 : -1;
      for (const n of ['neck', 'head', 'shoulder' + l]) bones[n].updateMatrix(); const goal = V(to[0] * j, to[1], to[2]).multiplyScalar(size.hand); if (on === 'elbow') { const o = l === 'L' ? 'R' : 'L'; for (const n of ['shoulder', 'upperArm']) bones[n + o].updateMatrix(); goal.add(bones['lowerArm' + o].position.clone().applyMatrix4(bones['upperArm' + o].matrix).applyMatrix4(bones['shoulder' + o].matrix)); goal.y -= 1.2 * Math.min(0.045, Math.max(0, (motion.guard?.bell[o] ?? 0) / motion.size - 0.065)) * motion.size; } else goal.add(size.chin).applyMatrix4(bones.head.matrix).applyMatrix4(bones.neck.matrix); goal.applyMatrix4(back.copy(sh.matrix).invert()); tilt.identity(); inv.copy(W['shoulder' + l]).invert();
      const el = arms[l].u.clone().applyQuaternion(up.quaternion), now = el.clone().add(arms[l].l.clone().applyQuaternion(own.copy(up.quaternion).multiply(lo.quaternion))), line = now.clone().normalize();      // the elbow stays on the side where the clip has it
      if (on === 'chin') {      // the fingertips are there, so the wrist is a hand's length back. Where the clothes keep the wrist further out, the hand tips over its fingertips as far as that
        along.copy(rig.at['hand' + l]).sub(rig.at['lowerArm' + l]).normalize().applyQuaternion(W['hand' + l]).applyQuaternion(inv).negate(); if (again) { const wrist = up.position.clone().add(now).sub(goal).normalize(), angle = along.angleTo(wrist); if (angle > 1e-3) tilt.slerp(own.setFromUnitVectors(along, wrist), Math.min(1, TILT / angle) * much); along.applyQuaternion(tilt); }
        goal.addScaledVector(along, 0.75 * size.hand);
      }
      if (on === 'chin') el.normalize().add(V(j * OUT, 0, OUT / 2).multiplyScalar(again ? 0.5 : much));      // away from the chest, which many clothes make deeper
      const aim = up.position.clone().add(now).lerp(goal, much); line.copy(aim).sub(up.position).normalize(); solve(up, lo, arms[l], aim, V(0, 0, -1), el.addScaledVector(line, -el.dot(line)).normalize()); hand.quaternion.copy(own.copy(up.quaternion).multiply(lo.quaternion).invert()).multiply(tilt).multiply(inv).multiply(W['hand' + l]);
    }
  }
  // The forearm leads and the hand comes after it, as far as a wrist goes along with that. In talking the palm opens on the way out and closes on the way back.
  function wrist(l, dt) {
    const n = 'hand' + l; if (!busy(n)) return; const to = W[n], q = late[l]; if (!q) { late[l] = to.clone(); return; }
    const d = q.angleTo(to), k = Math.max(1 - Math.exp(-dt / LAG), d > BEND ? 1 - BEND / d : 0); q.slerp(to, k); to.copy(q);
    if (!clip.talks) return; const fore = V().copy(arms[l].l).applyQuaternion(W['lowerArm' + l]), hand = V().copy(arms[l].u).applyQuaternion(W['upperArm' + l]).add(fore), before = was[l]; was[l] = hand; if (!before || !dt) return;
    const out = (hand.z - before.z + (l === 'L' ? 1 : -1) * (hand.x - before.x)) / dt / motion.size; roll[l] += (clamp(out / 0.7, -1, 1) * ROLL - roll[l]) * (1 - Math.exp(-dt / 0.18)); to.premultiply(own.setFromAxisAngle(fore.normalize(), (l === 'L' ? 1 : -1) * roll[l] * share));
  }
  const me = {
    get legs() { return stand > 0 && w > 0; }, hands, seconds: c.seconds, get done() { return leaving ? w <= 0 : t >= c.seconds; }, stop() { leaving = true; }, up: l => { const y = V().copy(arms[l].u).applyQuaternion(W['upperArm' + l] ?? own.identity()).add(V().copy(arms[l].l).applyQuaternion(W['lowerArm' + l] ?? own.identity())).y / (arms[l].u.length() + arms[l].l.length()); return share * Math.max(aims?.[l] ? 0.9 : 0, smooth(y, -0.75, 0.1)); }, follow() { reach(true); },
    apply(_, dt) {
      t += dt; w = clamp(w + (leaving || t > c.seconds - ease ? -dt : dt) / ease); stand = clamp(stand + (still() ? dt : -dt) / 0.4); const e = smooth(w), s = e * smooth(stand), { W: C, hips } = c.at(t / c.seconds);
      for (const l of SIDES) if (busy('shoulder' + l)) motion.shoulder?.lower(l); live.hips = (live.hips ?? Q()).copy(bones.hips.quaternion); for (const n of UPPER) live[n] = (live[n] ?? Q()).copy(live[bones[n].parent.name]).multiply(bones[n].quaternion);
      const add = (n, k) => a.identity().slerp(own.copy(C[n]).multiply(first[n]), k);
      W.hips = (W.hips ?? Q()).copy(add('hips', s)).multiply(live.hips);
      for (const n of UPPER) { W[n] ??= Q(); if (busy(n)) blend(W[n], live[n], C[n], e, n); else W[n].copy(add(n, e)).multiply(live[n]); }
      for (const l of SIDES) wrist(l, dt);
      if (s > 0) {
        const old = Object.fromEntries(SIDES.map(l => { const up = bones['upperLeg' + l], lo = bones['lowerLeg' + l], q = live.hips.clone().multiply(up.quaternion), k = up.position.clone().applyQuaternion(live.hips).add(bones.hips.position), knee = legs[l].u.clone().applyQuaternion(q), q2 = q.clone().multiply(lo.quaternion), to = k.clone().add(knee).add(legs[l].l.clone().applyQuaternion(q2)); return [l, { to, foot: q2.multiply(bones['foot' + l].quaternion), knee: V(0, 0, 1).applyQuaternion(q) }]; }));
        const d = hips.clone().sub(from).multiplyScalar(s); d.y = Math.min(0, d.y); bones.hips.position.add(d); bones.hips.quaternion.copy(W.hips); inv.copy(W.hips).invert();
        for (const l of SIDES) { const up = bones['upperLeg' + l], lo = bones['lowerLeg' + l], o = old[l]; solve(up, lo, legs[l], o.to.sub(bones.hips.position).applyQuaternion(inv), V(0, 0, 1), o.knee.applyQuaternion(inv)); bones['foot' + l].quaternion.copy(W.hips.clone().multiply(up.quaternion).multiply(lo.quaternion).invert()).multiply(o.foot); }
      } else W.hips.copy(live.hips);
      for (const n of UPPER) bones[n].quaternion.copy(inv.copy(W[bones[n].parent.name]).invert()).multiply(W[n]);
      for (const l of SIDES) if (busy('shoulder' + l) && motion.shoulder?.raise(l)) W['shoulder' + l].copy(W.chest).multiply(bones['shoulder' + l].quaternion);      // the collar bone comes along, and only then does the hand look for its goal
      share = e; reach();
    },
  };
  return me;
}
