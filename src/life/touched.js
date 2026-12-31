// 被摸的時候怎麼反應：點到頭、臉、手、肩、背，各有不同的動作，連續點會有變化。
// How somebody answers when they are touched. Shared: the AR app uses it, and the house or the desktop can too. What each one does where is in their person.js (touch); here is only how each answer looks.
// Nothing is counted for a prize and nobody turns a touch down. The same place touched again and again gets the next answer in the row, and in the end only a glance: one gets used to it.
//
//   const touched = createTouched(her, one.touch, { turns: true });      turns: whoever is touched from behind turns round to you, for where nothing else says which way they face. her: what person.js makes; one.touch: { head: ['settle', 'tilt'], ... }
//   const hit = touched.at(ray);                        a THREE.Ray in the room; null: missed
//   if (hit) touched.feel(hit); ... touched.let();      let: the finger is lifted. While it stays, a head that is stroked keeps its eyes shut
//   her.update(dt, touched.step(dt, you));              you: where the one who touches is. Gives back where to look, or null for nowhere
//   touched.stop() before they do something else. Whoever sits or is busy is not asked here: the house has to know that first.
//   scene.add(touched.boxes.shape()); touched.boxes.show(true);
import * as THREE from 'three';
import { actsOf } from './acts.js';
import { createBoxes } from '../people/boxes.js';
import { clamp, smooth, turn } from '../maths.js';

// 可以改：每個反應。long 是幾秒。look 是看哪裏：'you' 看你，'spot' 看被摸的地方，null 不特別看（這時 head 的點頭才看得出來）。
// head 和 chest 是 [點頭, 轉頭, 歪頭] 幾度；shut 是閉眼。手的寫法和 src/life/acts.js 一樣。k 從 0 到 1 再回到 0，at 是那邊上臂的中間（從胸口算，往另一隻手那邊是正的），away 是你離正面幾弧度，out 是朝被摸那一邊（1 是左）。
const up = (t, long, a = 0.35, b = 0.6) => smooth(t, 0.05, a) * (1 - smooth(t, long - b, long)), OUT = [0.6, -0.8, -0.25];
export const ANSWERS = {
  // The head: eyes shut, a little lower and to the side of the hand. holds: goes on from here while the finger stays.
  settle: { long: 2.6, holds: 1.3, look: t => t < 1.9 ? null : 'you', pose: (t, { k, out }) => ({ head: [9 * k, 0, -5 * out * k], chest: [2.5 * k, 0, 0], shut: t > 0.3 && t < 1.9 }) },
  tilt: { long: 2.4, look: () => 'you', pose: (t, { k, out }) => ({ head: [0, 0, -15 * out * k], chest: [0, 3 * out * k, 4 * out * k] }) },
  // The face: draws back, looks, one slow blink.
  back: { long: 2.4, look: () => 'you', pose: (t, { k }) => ({ head: [-5 * k, 0, 5 * k], chest: [-11 * k, 0, 0], shut: t > 1.1 && t < 1.5 }) },
  // A hand: gives it to you, palm up.
  give: { long: 4, look: t => t < 1.2 ? 'spot' : 'you', pose: (t, { k, side }) => ({ [side]: { on: 'arm', to: [0.02, -0.42, 0.62], elbow: OUT, twist: -80, wrist: [-8, 0, 0] }, head: [0, 0, 4 * k], chest: [3 * k, side === 'L' ? -5 * k : 5 * k, 0] }) },
  // Arm and shoulder: looks there, then at you. dust: strokes the sleeve smooth on the upper arm with the other hand.
  glance: { long: 2.2, look: t => t < 0.9 ? 'spot' : 'you', pose: (t, { k, out }) => ({ head: [0, 0, 3 * out * k], chest: [0, 4 * out * k, 0] }) },
  dust: { long: 3.6, look: t => t < 2.4 ? 'spot' : 'you', pose: (t, { k, at, other, out }) => ({ [other]: { on: 'chest', to: [at[0] + 0.08, at[1] - 0.05 - 0.035 * Math.sin(t * 4) * smooth(t, 0.9, 1.1), at[2] + 0.06], elbow: [0.7, -0.6, 0.35], twist: 10, wrist: [-10, 0, 10] }, chest: [2 * k, 5 * out * k, 0] }) },
  // The trunk: looks down at it, then up at you. shrug: both palms up, for a moment.
  down: { long: 2.4, look: t => t < 0.25 || t > 1.2 ? 'you' : null, pose: (t, { k }) => ({ head: [20 * k * (1 - smooth(t, 1.1, 1.6)), 0, 4 * smooth(t, 1.2, 1.6) * k], chest: [4 * k, 0, 0] }) },
  low: { long: 2.6, look: t => t < 0.2 || t > 1.4 ? 'you' : null, pose: (t, { k, out }) => { const d = k * (1 - smooth(t, 1.2, 1.8)); return { head: [26 * d, 10 * out * d, 0], chest: [9 * d, 3 * out * d, 0] }; } },      // the same for a leg or a foot
  shrug: { long: 3, look: () => 'you', pose: (t, { k }) => { const arm = { on: 'arm', to: [0.24, -0.5, 0.46], elbow: OUT, twist: -80, wrist: [0, 0, 14] }; return { L: arm, R: arm, head: [0, 0, 8 * k], chest: [-2 * k, 0, 0] }; } },
  // The back: over the shoulder, on the side of the hand.
  over: { long: 3.4, slow: 1.2, look: () => null, pose: (t, { k, out, away }) => { const far = clamp((away - 0.6) / 1.1); return { head: [4 * k, 62 * out * k * far, 0], chest: [0, 28 * out * k * far, 0] }; } },
  // Enough for now: breathes out with the eyes shut, and looks at you again.
  sigh: { long: 3.2, look: t => t < 2.2 ? null : 'you', pose: (t, { out }) => { const breath = smooth(t, 0.1, 0.8) - smooth(t, 0.9, 1.7); return { head: [-8 * breath + 14 * smooth(t, 1, 1.7) * (1 - smooth(t, 2.1, 2.7)), -8 * out * up(t, 2.6), 0], chest: [-8 * breath + 5 * smooth(t, 1, 1.7) * (1 - smooth(t, 2.3, 3)), 0, 0], shut: t > 0.9 && t < 2.1 }; } },
  used: { long: 1.8, look: t => t < 0.8 ? 'spot' : 'you', pose: (t, { k, out }) => ({ head: [0, 0, 5 * out * k] }) },      // only a glance
};
// 可以改：沒有自己寫的人，每個地方依序做什麼；最後一個會一直重複。
export const USUAL = { head: ['settle', 'tilt', 'used'], face: ['back', 'tilt', 'used'], neck: ['back', 'used'], hand: ['give', 'glance', 'used'], arm: ['glance', 'used'], shoulder: ['glance', 'used'], chest: ['down', 'used'], belly: ['down', 'used'], back: ['over', 'used'], leg: ['low', 'used'], foot: ['low', 'used'] };
// 可以改：FORGETS 是隔幾秒沒摸，就從第一個反應重新開始。SOON 是一個反應開始後幾秒內再摸同一處不算數，才不會抖。
const FORGETS = 14, SOON = 0.8;
// 可以改：EASE 是動作多快，數字越小越慢。HOME 是結束前幾秒手就開始放下。AHEAD 是看被摸的地方時，看它前面幾公尺，頭才不會轉過頭。
const EASE = 3.4, HOME = 0.7, AHEAD = 0.16;
// 可以改：你在身後超過幾弧度，就先回頭看；TURN 是轉過身來每秒最多幾弧度。
const BEHIND = 1.75, TURN = 1.8;

export function createTouched(her, likes = {}, { turns = false } = {}) {
  const acts = actsOf(her.motion), boxes = createBoxes(her.motion.rig), spot = new THREE.Vector3(), point = new THREE.Vector3(); let now = null, time = 0, held = false, times = {}, round = false, away = null;
  const ahead = p => { const f = her.body.facing; p.x += Math.sin(f) * AHEAD; p.z += Math.cos(f) * AHEAD; return p; };
  const api = {
    boxes, get name() { return now?.name ?? null; },
    at: r => boxes.hit(r),
    // Returns the name of the answer, or null when they are still busy with the last touch of the same place.
    feel(hit) {
      if (!hit || !acts) return null; held = true; boxes.light(hit.name); const key = hit.part + (hit.part === 'hand' ? hit.side : ''); if (now && now.key === key && now.t < SOON) return null;
      const row = likes[hit.part] ?? USUAL[hit.part], was = times[key], n = was && time - was.at < FORGETS ? was.n + 1 : 0, name = Math.abs(away) > BEHIND ? 'over' : row[Math.min(n, row.length - 1)], answer = ANSWERS[name]; times[key] = { n, at: time };
      // Which side it was on, seen from them. A touch in the middle gets a side in turn.
      const bone = her.motion.rig.bones[hit.name], into = bone.worldToLocal(point.copy(hit.point)).x, side = name === 'over' && away ? away > 0 ? 'L' : 'R' : hit.side ?? (Math.abs(into) < 0.02 ? n % 2 ? 'L' : 'R' : into > 0 ? 'L' : 'R'), o = { side, other: side === 'L' ? 'R' : 'L', out: side === 'L' ? 1 : -1, k: 0, at: null, away: Math.PI }, { bones: { chest } } = her.motion.rig, { bones: b } = her.motion.rig, c = chest.worldToLocal(b['upperArm' + side].getWorldPosition(spot).lerp(b['lowerArm' + side].getWorldPosition(new THREE.Vector3()), 0.5)).divideScalar(her.motion.size); o.at = [c.x * -o.out, c.y, Math.max(0, c.z)]; round = turns && Math.abs(away) > BEHIND;
      now = { name, answer, key, t: 0, bone, on: bone.worldToLocal(hit.point.clone()) };
      const mine = now; acts.play('touched', { act: { long: Infinity, still: true, ease: EASE, pose: () => { o.away = Math.abs(away ?? Math.PI); o.k = up(mine.t, answer.long, answer.slow); const p = answer.pose(mine.t, o); return mine.t > answer.long - HOME ? { ...p, L: null, R: null } : p; } } }); return name;
    },
    let() { held = false; },
    stop() { if (acts?.name === 'touched') acts.stop(); now = null; held = round = false; times = {}; boxes.light(null); },
    step(dt, you = null) {
      time += dt; const { body } = her; away = you ? turn(Math.atan2(you.x - body.x, you.z - body.z) - body.facing) : null;
      if (round && (!now || now.t > 1.3)) { body.facing += clamp(away, -1, 1) * TURN * dt; if (Math.abs(away) < 0.15) round = false; }
      if (!now) return you; const { answer } = now; now.t += dt; if (held && answer.holds) now.t = Math.min(now.t, Math.max(answer.holds, now.t - dt));
      if (acts.name !== 'touched') { now = null; return you; } if (now.t >= answer.long) { acts.stop(); now = null; boxes.light(null); return you; }      // something else took over, or it is done
      const look = answer.look(now.t); return look === 'you' ? you : look === 'spot' ? ahead(now.bone.localToWorld(spot.copy(now.on))) : null;
    },
  };
  return api;
}
