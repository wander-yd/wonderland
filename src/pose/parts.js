// 每個部位的現成姿勢：手臂、腳、頭。
// Ready poses for one part of the body at a time, so that they can be put together. The whole-body ones are in src/pose/presets.js.
import * as THREE from 'three';
import { language } from '../words.js';

// Whole-body poses that are about the legs: an arm or a head set by hand stays as it is.
export const ABOUT_LEGS = ['stand', 'crouching', 'lunge', 'kneeling', 'heels', 'floor', 'lotus', 'lying', 'legs', 'stretched'];
// 可以改：現成手臂姿勢的位置。at：[靠着哪個關節, [向外, 向上, 向前]（公尺）, 手肘和手腕的角度]；shape 是手勢。
// A card that has to meet a part of the body (fit) is worked out from each body's own measures, so that it is right on all of them:
// one number for everybody puts a short arm's hand somewhere else. Places are in metres for somebody 1.7 m tall, seen from a joint;
// j is 1 for the left side and -1 for the right.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const sizeOf = body => body.at.hips.y / 0.92, seen = (body, joint, x, y, z) => V(x, y, z).multiplyScalar(sizeOf(body)).applyQuaternion(body.W[joint]).add(body.P[joint]);
// Brings the point of the hand that is k of the way from the wrist to the finger tips to `goal`, the hand turned as `turn` says.
function bring(body, mover, s, k, goal, turn) {
  const id = 'hand' + s, aim = goal.clone(), step = V(), trunk = ['spine', 'chest'].map(n => [n, body.q[n].clone()]);
  for (let i = 0; i < 10; i++) {
    body.drag(id, body.copy(), aim); for (const [n, q] of trunk) body.q[n].copy(q); body.paste(body.copy()); turn?.();
    step.copy(goal).sub(mover.tipOf(id).sub(body.P[id]).setLength(mover.long(s) * k).add(body.P[id])); if (step.length() < 0.003) break; aim.addScaledVector(step, 0.8);
  }
}
// The palm towards -n, the fingers along way.
const lay = (mover, s, n, way) => () => { if (mover.palms) mover.wrist(s, mover.layOn(s, n.clone().normalize(), way)); };
// The hand at the side of the waist, on whatever is worn there.
function akimbo(body, mover, s, j) {
  // Inwards until the clothes are met; where nothing was measured, as for the small picture on the card, to a usual waist.
  const p = seen(body, 'spine', j * 0.4, 0.02, 0), own = 'arm' + s, step = seen(body, 'spine', 0, 0.02, 0).sub(p).setLength(0.005 * sizeOf(body));
  for (let i = 0; i < 55 && mover.gap(p, own) > 0.008 * sizeOf(body); i++) p.add(step);
  const elbow = body.sliders('elbow' + s)[1]; bring(body, mover, s, 0.55, p, () => { elbow.set(-60); lay(mover, s, V(j, 0.25, 0).applyQuaternion(body.W.spine), V(-j * 0.2, -0.6, 0.8).applyQuaternion(body.W.spine))(); });
}
// One arm over the other before the chest: the forearm lies across, the elbow stays by the side.
function folded(body, mover, s, j) {
  const size = sizeOf(body), wide = body.at.upperArmL.x / size, up = s === 'L' ? -0.01 : 0.045, x = -j * wide * 0.85;
  // Just in front of what is worn there.
  const p = seen(body, 'chest', x, up, 0.45), back = V(0, 0, -0.005 * size).applyQuaternion(body.W.chest); for (let i = 0; i < 70 && mover.gap(p, 'armLR') > (s === 'L' ? 0.02 : 0.045) * size; i++) p.add(back);
  const elbow = body.sliders('elbow' + s)[1], turned = lay(mover, s, V(0, 0, 1).applyQuaternion(body.W.chest), V(-j, 0.1, -0.4).applyQuaternion(body.W.chest)); let best = null;
  // Of the ways to turn the elbow, the one that leaves it lowest and nearest the side.
  for (let turn = -90; turn <= 30; turn += 10) {
    bring(body, mover, s, 0.6, p, () => { elbow.set(turn); turned(); }); const e = body.P['lowerArm' + s].clone().sub(body.P.chest).applyQuaternion(body.W.chest.clone().invert()).divideScalar(size), bad = Math.abs(e.x * j - wide - 0.04) + 2 * Math.abs(e.z - 0.09) + Math.max(0, e.y);
    if (!best || bad < best.bad) best = { bad, turn };
  }
  bring(body, mover, s, 0.6, p, () => { elbow.set(best.turn); turned(); });
}
// The finger tips under the chin, coming from below, the back of the hand outwards. Over thick clothes the elbow goes a little out,
// or the house would push the arm, and the hand with it, away from the chin.
function chin(body, mover, s, j) {
  const goal = seen(body, 'head', j * 0.012, -0.022, 0.085), turned = lay(mover, s, V(j * 0.3, 0, 1).applyQuaternion(body.W.head), V(-j * 0.35, 1, -0.1).applyQuaternion(body.W.head)), elbow = body.sliders('elbow' + s)[1]; let best = null;
  const tryIt = turn => bring(body, mover, s, 1, goal, () => { elbow.set(turn); turned(); });
  for (const turn of [0, -15, -30]) {
    tryIt(turn); const tip = mover.tipOf('hand' + s).sub(body.P['hand' + s]).setLength(mover.long(s)).add(body.P['hand' + s]), bad = mover.sunk(s) + 2 * tip.distanceTo(goal) - turn * 0.0006;
    if (!best || bad < best.bad) best = { bad, turn };
  }
  tryIt(best.turn);
}
// The finger tips at the end of the brow, the palm down and a little forward, the elbow out.
const salute = (body, mover, s, j) => { const elbow = body.sliders('elbow' + s)[1], turned = lay(mover, s, V(0, 1, -0.25).applyQuaternion(body.W.head), V(-j, 0.45, 0.15).applyQuaternion(body.W.head)); bring(body, mover, s, 1, seen(body, 'head', j * 0.068, 0.09, 0.078), () => { elbow.set(-50); turned(); }); };
// The arm straight ahead from its shoulder, as long as this arm is.
function ahead(body, mover, s, j) {
  const long = body.at['lowerArm' + s].distanceTo(body.at['upperArm' + s]) + body.at['hand' + s].distanceTo(body.at['lowerArm' + s]);
  for (let i = 0; i < 4; i++) body.drag('hand' + s, body.copy(), V(j * 0.02, -0.02, 1).applyQuaternion(body.W.chest).setLength(long * 0.985).add(body.P['upperArm' + s]));
}
export const ARMS = [
  { id: 'down', zh: '垂下' }, { id: 'akimbo', zh: '叉腰', fit: akimbo },
  { id: 'folded', zh: '抱胸', both: true, fit: folded },
  { id: 'chin', zh: '托下巴', fit: chin }, { id: 'salute', zh: '敬禮', fit: salute, shape: 'open' },
  { id: 'behind', zh: '腦後', at: ['head', [0.08, 0.08, -0.12], {}] }, { id: 'up', zh: '舉高', at: ['chest', [0.2, 0.62, 0.04], {}] }, { id: 'wide', zh: '平舉', at: ['chest', [0.6, 0.12, 0.14], {}] },
  { id: 'ahead', zh: '指前方', fit: ahead, shape: 'point' }, { id: 'back', zh: '背後', at: ['hips', [0.02, 0.06, -0.19], { elbow: 20 }] },
];
// 可以改：腳的姿勢。x：腳跟抬起（正）或腳尖翹起（負）；y：向外（正）或向內（負），度。
export const FEET = [{ id: 'flat', zh: '放平', x: 0, y: 0 }, { id: 'tip', zh: '踮腳', x: 48, y: 0, up: true }, { id: 'heel', zh: '翹腳尖', x: -35, y: 0 }, { id: 'in', zh: '內八', x: 0, y: -24 }, { id: 'out', zh: '外八', x: 0, y: 28 }];
// 可以改：頭的姿勢。[轉向, 低頭（正）或抬頭（負）, 側傾]，度。
export const HEADS = [{ id: 'straight', zh: '擺正', v: [0, 0, 0] }, { id: 'up', zh: '抬頭', v: [0, -25, 0] }, { id: 'down', zh: '低頭', v: [0, 28, 0] }, { id: 'left', zh: '向左轉', v: [40, 0, 0] }, { id: 'right', zh: '向右轉', v: [-40, 0, 0] }, { id: 'tilted', zh: '歪頭', v: [0, 0, 18] }];
// Short names of the parts, six in one line on a narrow phone. [id in person.js, name]
export const WHICH = () => [['hips', '全身', 'Body'], ['head', '頭', 'Head'], ['handR', '右手', 'R hand'], ['handL', '左手', 'L hand'], ['footR', '右腳', 'R foot'], ['footL', '左腳', 'L foot']].map(([id, zh, en]) => [id, language.now === 'en' ? en : zh, true]);

// Lays an arm as a card says. mover: mover.js. rest: how the arm hangs of its own accord, for 垂下.
export function layArm(body, mover, tile, side, rest) {
  const names = ['shoulder', 'upperArm', 'lowerArm', 'hand'].map(n => n + side), trunk = ['spine', 'chest'].map(n => [n, body.q[n].clone()]);
  for (const n of names) if (rest) body.q[n].copy(rest[n]); else body.q[n].identity(); body.paste(body.copy());
  if (tile.fit) tile.fit(body, mover, side, side === 'L' ? 1 : -1); else if (tile.at) mover.arm(side, ...tile.at);
  for (const [n, q] of trunk) body.q[n].copy(q); body.paste(body.copy());
}
// Turns the feet of one or both sides as a card says. standing: the figure is not on a seat.
// Only somebody on straight legs rises and settles with their feet. On a seat, kneeling or on the floor the hips stay, and a foot that
// would go into the floor is lifted instead.
export function layFoot(body, mover, tile, sides, standing) {
  const size = body.at.hips.y / 0.92, straight = standing && body.P.hips.y > 0.85 * body.at.hips.y, low = Math.min(0, body.low()), start = body.copy(), flat = s => body.P['foot' + s].y < body.at['foot' + s].y + 0.12 * size;
  const turn = (s, k) => { const [around, tip] = body.sliders('foot' + s); tip.set(Math.max(tip.min, Math.min(tip.max, tile.x * k))); around.set(tile.y * k); };
  const raise = (s, by) => { const id = 'foot' + s, p = body.point(id); p.y += by; body.drag(id, body.copy(), p); };
  if (straight) {
    for (const s of sides) {
      // A heel can only come up when the foot has room under it.
      if (tile.up && sides.length === 1 && body.P['foot' + s].y < body.at['foot' + s].y + 0.05 * size) raise(s, 0.09 * size);
      if (!tile.up && flat(s)) raise(s, body.at['foot' + s].y - body.P['foot' + s].y);
      turn(s, 1);
    }
    mover.toes(); return void body.ground();
  }
  // Turning a foot down raises the whole body off the floor by itself (person.js): the hips go back where they were, and the foot comes up.
  // Where it can't come up enough, as under somebody who sits on their heels, the foot turns less.
  const settle = () => { body.hip.copy(start.hip); body.paste(body.copy()); };
  for (const k of [1, 0.75, 0.5, 0.25, 0]) {
    body.paste(start); for (const s of sides) turn(s, k); mover.toes(); settle();
    for (let i = 0; i < 4 && body.low() < low - 0.01; i++) { const by = low - body.low(); for (const s of sides) { raise(s, by); turn(s, k); } mover.toes(); settle(); }
    if (body.low() >= low - 0.02) return;
  }
  body.paste(start);
}
export function layHead(body, tile) { const s = body.sliders('head'); tile.v.forEach((v, i) => s[i].set(v)); }
