// 抱着 Lumo：貼着胸口，一隻手臂在下面托住，另一隻手環着他。
// Lumo in your arms: where he lies against you, and both arms round him. The way vets show it for a cat: close to the body, his rear between arm and body, a hand under his chest, the other round him.
// hands.js asks for it once he has come to you. No drawing here, so the tests can use it.
//
//   const by = createHold(motion, lumo);      both arms, for acts.link = { L: by, R: by, by }
//   createHold.place(motion, lumo, at, turned)      where he is now: a point and a quaternion in the room
import * as THREE from 'three';
import { createPalm } from './palm.js';
import { offClothes } from './acts.js';
import { D } from '../maths.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// 可以改：他在你胸前哪裏，公尺：往你左邊、往上（從胸骨算）、離衣服多遠。
const AT = [0.01, -0.075, 0.06];
// 可以改：他怎麼躺，角度：鼻子抬高多少、臉往外轉多少、背往你靠多少。
const TURN = [-18, 80, 8];
// 可以改：坐着時鼻子抬高多少，低一點才不會擋住你的臉。放手後手臂等幾秒才放下。
const SAT = -4, WAIT = 0.25;
// 可以改：你彎腰時他還保持多平，0 是跟着你一起歪，1 是完全平。LIFT 是蹲着時把他抱高多少公尺，才不會卡進膝蓋。
const LEVEL = 0.8, LIFT = 0.13;
// 可以改：兩隻手按在他身上哪裏（他自己的座標，公尺），手指往哪邊伸（你的左、上、前）。L 從他胸口下面托過去，R 抱着他的屁股。
const HANDS = { L: { at: [0, 0.045, 0.07], along: [-1, 0.1, 0.1] }, R: { at: [-0.055, 0.09, -0.03], along: [1, 0, 0.3] } };

// 可以改：半躺在沙發上時，他比坐在椅子上低多少公尺，才不會擋住你的臉。
const LAP = -0.18;

const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), ahead = V(), front = new WeakMap();
// How far your chest and belly stand out with what you wear.
function deep(motion) {
  const { guard, size } = motion; if (!guard) return 0.11 * size; const kept = front.get(guard); if (kept?.of === guard.girth.deep) return kept.deep; let most = 0;
  for (const t of guard.tubes) if (t.name === 'chest' || t.name === 'spine') { const ways = t.wide.length / 10; for (let i = 0; i < t.wide.length; i++) { const w = i % ways, off = Math.min(w, ways - w); if (off < 2) most = Math.max(most, t.wide[i]); } }
  front.set(guard, { of: guard.girth.deep, deep: most }); return most;
}

export function createHold(motion, lumo) {
  const { rig: { bones } } = motion, spots = {}, on = {}, palms = {}, at = V(), turned = new THREE.Quaternion();
  for (const s of ['L', 'R']) { spots[s] = lumo.hide.find(V(...HANDS[s].at)); on[s] = { at: V(), out: V(0, 1, 0), way: V(), arc: 0, lies: false, firm: true, lumo }; palms[s] = createPalm(motion, s, on[s]); }
  // What his gills give way to: your arms, your face, your chest and belly.
  const trunk = [0, 1].map(() => Object.assign(V(), { r: 0.13 * motion.size })), round = [];
  let leaving = false, wait = WAIT; const was = V(), before = new THREE.Quaternion(), by = {
    motion, hands: 'both', get deep() { return deep(motion); }, get done() { return palms.L.done && palms.R.done; }, stop() { leaving = true; }, palms,
    apply(rig, dt) {
      if (leaving && (wait -= dt) < 0) { palms.L.stop(); palms.R.stop(); }
      if (!leaving) {
        // The hands go to where he will lie, also while he is still on his way.
        was.copy(lumo.group.position); before.copy(lumo.group.quaternion); createHold.place(motion, lumo, at, turned); lumo.group.position.copy(at); lumo.group.quaternion.copy(turned); lumo.group.updateMatrixWorld(true); lumo.hide.move();
        for (const s of ['L', 'R']) { lumo.hide.palm(spots[s], 0.036, on[s].at, on[s].out); on[s].way.set(...HANDS[s].along).transformDirection(bones.chest.matrixWorld); }
        lumo.group.position.copy(was); lumo.group.quaternion.copy(before); lumo.group.updateMatrixWorld(true);
      }
      palms.R.apply(rig, dt); palms.L.apply(rig, dt);
      if (!leaving && palms.L.round && palms.R.round) { round.splice(0, round.length, ...palms.L.round, ...palms.R.round.slice(0, 5), ...trunk); trunk.forEach((b, i) => b.set(0, (0.04 - 0.16 * i) * motion.size, by.deep - b.r).applyMatrix4(bones.chest.matrixWorld)); round[5].r = 0.2; lumo.mind.held = round; }
    },
  };
  return by;
}
createHold.place = (motion, lumo, at, turned) => {
  const { chest } = motion.rig.bones, s = motion.size, [up] = offClothes(motion); chest.updateWorldMatrix(true, false);
  const nose = TURN[0] + (SAT - TURN[0]) * Math.min(1, motion.state.k ?? 0);
  // When you bend, he stays nearly level.
  turned.setFromRotationMatrix(m.extractRotation(chest.matrixWorld)); ahead.set(0, 0, 1).applyQuaternion(turned); turned.slerp(q.setFromEuler(e.set(0, Math.atan2(ahead.x, ahead.z), 0, 'YXZ')), LEVEL).multiply(q.setFromEuler(e.set(0, TURN[1] * D, 0, 'YXZ'))).multiply(q.setFromEuler(e.set(nose * D, 0, TURN[2] * D, 'XYZ')));
  // The middle of his body goes there, not his feet.
  at.set(AT[0] * s, (AT[1] + LAP * (motion.state.back ?? 0)) * s + up + LIFT * s * (motion.state.crouch ?? 0), deep(motion) + AT[2]).applyMatrix4(chest.matrixWorld).sub(V(0, 0.1 * lumo.group.scale.y, 0.03).applyQuaternion(turned));
};
