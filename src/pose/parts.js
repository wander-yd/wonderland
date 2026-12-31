// 每個部位的現成姿勢：手臂、腳、頭。
// Ready poses for one part of the body at a time, so that they can be put together. The whole-body ones are in src/pose/presets.js.
import { language } from '../words.js';

// Whole-body poses that are about the legs: an arm or a head set by hand stays as it is.
export const ABOUT_LEGS = ['stand', 'crouching', 'lunge', 'kneeling', 'heels', 'floor', 'lotus', 'lying', 'legs', 'stretched'];
// 可以改：現成手臂姿勢的位置。at：[靠着哪個關節, [向外, 向上, 向前]（公尺）, 手肘和手腕的角度]；shape 是手勢。
export const ARMS = [
  { id: 'down', zh: '垂下' }, { id: 'akimbo', zh: '叉腰', at: ['hips', [0.17, 0.1, 0], { elbow: -60, y: 40 }] },
  { id: 'folded', zh: '抱胸', both: { L: ['chest', [-0.05, -0.03, 0.17], { elbow: -20 }], R: ['chest', [-0.07, 0.03, 0.2], { elbow: -20 }] } },
  { id: 'chin', zh: '托下巴', at: ['head', [0.02, -0.06, 0.12], {}] }, { id: 'salute', zh: '敬禮', at: ['head', [0.21, 0.08, 0.09], { elbow: -50 }], shape: 'open' },
  { id: 'behind', zh: '腦後', at: ['head', [0.08, 0.08, -0.12], {}] }, { id: 'up', zh: '舉高', at: ['chest', [0.2, 0.62, 0.04], {}] }, { id: 'wide', zh: '平舉', at: ['chest', [0.6, 0.12, 0.14], {}] },
  { id: 'ahead', zh: '指前方', at: ['chest', [0.12, 0.16, 0.6], {}], shape: 'point' }, { id: 'back', zh: '背後', at: ['hips', [0.02, 0.06, -0.19], { elbow: 20 }] },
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
  const at = tile.both?.[side] ?? tile.at; if (at) { mover.arm(side, ...at); for (const [n, q] of trunk) body.q[n].copy(q); body.paste(body.copy()); }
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
