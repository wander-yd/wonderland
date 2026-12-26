// 現成的姿勢和動作。想加一個，照着寫一行就好。
// Ready poses and motions, to use as they are or to start from.
//
// They are written as directions, not as turns: "the hand on the hip". So they are worked out on whoever takes them, and fit long arms and short legs alike.
// Each run(k) starts from standing straight, or seated from how that person sits. The kit k:
//   k.trunk(x, y, z), k.head(...), k.turn(...)    degrees: forward, to the left, tilted to their right; turn is the whole body
//   k.hips(x, y, z)                               moves the hips, the feet stay on the floor
//   k.hand(side, joint, [x, y, z], { elbow, x, y, z })     brings a hand beside a joint, seen from that joint. x is outward for that side
//   k.foot(side, [x, y, z], { knee, x, y, z })    moves a foot from where it stands
//   k.kneel()                                     down on both knees, sitting on the heels
//   k.part(id, x, y, z)                          pulls any part from where it is, in metres (Lumo has no arms or knees)
//   k.up(y)                                       lifts all of them, as in a jump
// Lengths are those of somebody 1.7 m tall. side: 'L', 'R' or 'LR' for both, mirrored.
import * as THREE from 'three';
const V = (...a) => new THREE.Vector3(...a);

function kitFor(b, seated) {
  const size = b.at.hips.y / 0.92, each = (s, f) => [...s].forEach(c => f(c, c === 'L' ? 1 : -1)), set = (id, a) => { const list = b.sliders(id); for (const s of list) if (a[s.key]) s.set(a[s.key]); };
  return {
    b, seated, trunk: (x = 0, y = 0, z = 0) => set('chest', { x, y, z }), head: (x = 0, y = 0, z = 0) => set('head', { x, y, z }), turn: (x = 0, y = 0, z = 0) => set('hips', { x, y, z }),
    hips: (x, y, z) => b.drag('hips', b.copy(), b.point('hips').add(V(x, y, z).multiplyScalar(size))), up(y) { b.hip.y += y * size; b.paste(b.copy()); },
    hand: (sides, joint, [x, y, z], { elbow = 0, ...a } = {}) => each(sides, (c, j) => { const n = joint in b.P ? joint : joint + c; b.drag('hand' + c, b.copy(), V(x * j, y, z).multiplyScalar(size).applyQuaternion(b.W[n]).add(b.P[n])); if (elbow) set('elbow' + c, { turn: elbow }); set('hand' + c, a); }),
    foot: (sides, [x, y, z], { knee = 0, ...a } = {}) => each(sides, (c, j) => { b.drag('foot' + c, b.copy(), b.point('foot' + c).add(V(x * j, y, z).multiplyScalar(size))); if (knee) set('knee' + c, { turn: knee }); set('foot' + c, a); }),
    kneel() { b.drag('kneeL', b.copy(), V(b.at.upperLegL.x, b.hip.y - 0.17 * size, b.hip.z + 0.42 * size), true); b.sliders('kneeL')[0].set(146, true); for (const c of 'LR') set('foot' + c, { x: 60 }); b.ground(); },
    part: (id, x, y, z) => b.drag(id, b.copy(), b.point(id).add(V(x, y, z))),
  };
}
// The pose of a preset on this body, which is left in it. start: copy() of how they sit, when seated.
export function solve(body, { run, flip = false }, { start = null } = {}) {
  if (start) body.paste(start); else body.pose = { hip: body.at.hips.toArray().map(v => v / body.at.hips.y), q: {} };
  run(kitFor(body, !!start)); if (flip) body.flip(); if (start) { body.hip.copy(start.hip); body.paste(body.copy()); } return body.pose;
}
// A preset motion as one of the player's own: { zh, pose, loop, speed, keys: [{ go, stay, pose }] }.
export const solveMotion = (body, m, how) => m.keys.map(({ go, stay = 0, ...k }) => ({ go, stay, pose: solve(body, k, how) }));

const fold = k => { k.hand('L', 'chest', [-0.13, -0.01, 0.13], { elbow: -35 }); k.hand('R', 'chest', [-0.13, 0.05, 0.17], { elbow: -35 }); }, onHips = (k, sides = 'LR') => k.hand(sides, 'hips', [0.17, 0.1, 0], { elbow: -60, y: 40 });
// in: 'stand', 'floor' (from standing, down to the floor), 'sit' (on a seat) or 'lumo'.
// 加一個姿勢：複製一行，換 id 和 zh，改裏面的數字。zh 的英文要加到 src/words/en.js。
export const POSES = [
  { id: 'akimbo', zh: '叉腰', in: 'stand', run(k) { k.foot('LR', [0.05, 0, 0]); k.trunk(-4); onHips(k); } },
  { id: 'folded', zh: '抱胸', in: 'stand', run(k) { k.foot('LR', [0.03, 0, 0]); fold(k); k.head(4, 0, 6); } },
  { id: 'thinking', zh: '思考', in: 'stand', run(k) { k.trunk(4); k.head(10, 12, -6); k.hand('L', 'chest', [-0.1, -0.1, 0.15]); k.hand('R', 'head', [0.02, -0.06, 0.12]); } },
  { id: 'salute', zh: '敬禮', in: 'stand', run(k) { k.trunk(-3); k.hand('R', 'head', [0.15, 0.1, 0.06], { elbow: -50 }); } },
  { id: 'relaxed', zh: '手放腦後', in: 'stand', run(k) { k.foot('LR', [0.03, 0, 0]); k.trunk(-8); k.head(-6); k.hand('LR', 'head', [0.08, 0.08, -0.12]); } },
  { id: 'cheer', zh: '歡呼', in: 'stand', run(k) { k.foot('LR', [0.08, 0, 0]); k.trunk(-8); k.head(-14); k.hand('LR', 'chest', [0.38, 0.58, 0.02]); } },
  { id: 'open', zh: '張開雙手', in: 'stand', run(k) { k.foot('LR', [0.04, 0, 0]); k.trunk(-6); k.hand('LR', 'chest', [0.6, 0.12, 0.14]); } },
  { id: 'pointing', zh: '指向前方', in: 'stand', run(k) { k.foot('R', [0.04, 0, 0.16]); k.trunk(0, 12); k.hand('R', 'chest', [0.12, 0.16, 0.6]); onHips(k, 'L'); } },
  { id: 'shy', zh: '害羞', in: 'stand', run(k) { k.foot('LR', [-0.02, 0, 0], { y: -8 }); k.trunk(5, 0, 5); k.head(14, 10, 8); k.hand('LR', 'hips', [0.03, -0.04, 0.17]); } },
  { id: 'lunge', zh: '弓步', in: 'stand', run(k) { k.foot('L', [0.04, 0, 0.42]); k.foot('R', [0.06, 0, -0.32]); k.hips(0, -0.14, 0.06); k.trunk(6); k.hand('L', 'chest', [0.02, 0.06, 0.4]); k.hand('R', 'chest', [0.26, -0.12, -0.08]); } },
  { id: 'dancing', zh: '跳舞', in: 'stand', run(k) { k.foot('R', [0.1, 0.12, -0.16], { x: 35 }); k.trunk(-4, -10, 6); k.head(-6, 14, 8); k.hand('L', 'chest', [0.2, 0.62, 0.06]); k.hand('R', 'chest', [0.58, 0.14, 0.08]); } },
  { id: 'crouching', zh: '蹲下', in: 'stand', run(k) { k.foot('LR', [0.05, 0, 0]); k.hips(0, -0.6, -0.1); k.trunk(18); k.head(-14); k.hand('LR', 'lowerLeg', [-0.02, 0.05, 0.1]); } },

  { id: 'kneeling', zh: '單膝跪', in: 'floor', run(k) { k.hips(0, -0.44, 0); k.foot('L', [0.03, 0, 0.3]); k.foot('R', [0, 0.04, -0.42], { x: 50 }); k.hand('L', 'upperLegL', [0, -0.34, 0.1]); } },
  { id: 'heels', zh: '跪坐', in: 'floor', run(k) { k.kneel(); k.hand('LR', 'upperLeg', [-0.02, -0.24, 0.1]); } },
  { id: 'floor', zh: '坐在地上', in: 'floor', run(k) { k.hips(0, -0.84, -0.3); k.foot('LR', [0.02, 0, 0.12]); k.trunk(-16); k.head(-6); k.hand('LR', 'hips', [0.24, -0.06, -0.32]); } },
  { id: 'hugging', zh: '抱膝坐', in: 'floor', run(k) { k.hips(0, -0.84, -0.3); k.foot('LR', [-0.02, 0, -0.08]); k.trunk(20); k.head(10); k.hand('LR', 'lowerLeg', [-0.05, -0.12, 0.08]); } },
  { id: 'lotus', zh: '盤腿坐', in: 'floor', run(k) { k.hips(0, -0.84, -0.2); k.foot('L', [-0.16, 0, -0.22], { knee: 62 }); k.foot('R', [-0.13, 0, -0.1], { knee: 62 }); k.hand('LR', 'upperLeg', [0, -0.3, 0.09]); } },
  { id: 'lying', zh: '躺下', in: 'floor', run(k) { k.turn(-90); k.foot('L', [0, 0.02, -0.25]); k.hand('LR', 'head', [0.1, 0.1, -0.08]); } },

  { id: 'cheek', zh: '托腮', in: 'sit', run(k) { k.trunk(24, 0, 3); k.head(-10, 8, 10); k.hand('R', 'head', [0.05, -0.05, 0.1]); k.hand('L', 'upperLegR', [0, -0.26, 0.1]); } },
  { id: 'legs', zh: '翹腳', in: 'sit', run(k) { k.trunk(-4); k.foot('R', [-0.26, 0.24, 0.1], { x: 15 }); k.hand('LR', 'upperLegR', [0.05, -0.32, 0.1]); } },
  { id: 'arms', zh: '抱胸', in: 'sit', run(k) { k.trunk(-3); fold(k); k.head(4, 0, 6); } },
  { id: 'leaning', zh: '手放腦後', in: 'sit', run(k) { k.trunk(-10); k.head(-6); k.foot('LR', [0, 0, 0.18]); k.hand('LR', 'head', [0.08, 0.08, -0.12]); } },
  { id: 'forward', zh: '手肘撐膝', in: 'sit', run(k) { k.foot('LR', [0.06, 0, 0]); k.trunk(34); k.head(-20); k.hand('LR', 'upperLeg', [-0.1, -0.42, 0.14]); } },
  { id: 'stretched', zh: '伸直雙腿', in: 'sit', run(k) { k.trunk(-6); k.foot('LR', [-0.01, 0.12, 0.3], { x: 10 }); k.hand('LR', 'hips', [0.24, 0, 0]); } },

  { id: 'curled', zh: '捲起來', in: 'lumo', run(k) { k.part('tail5', 0.05, -0.16, 0.3); k.part('head', 0.03, -0.1, 0); } },
  { id: 'looking', zh: '抬頭看', in: 'lumo', run(k) { k.part('head', 0.02, 0.12, 0); k.part('foreL', 0.02, 0.06, 0.05); k.part('foreR', -0.02, 0.06, 0.05); } },
  { id: 'paw', zh: '舉手', in: 'lumo', run(k) { k.part('foreL', 0.06, 0.16, 0.08); k.part('head', -0.03, 0.02, 0); k.part('tail5', -0.1, 0.05, 0); } },
  { id: 'gliding', zh: '滑翔', in: 'lumo', run(k) { k.turn(40); k.part('head', 0, 0.08, 0.02); k.part('foreL', 0.08, 0.05, -0.06); k.part('foreR', -0.08, 0.05, -0.06); k.part('tail5', 0, 0.12, -0.05); } },
];

const sway = { run(k) { k.foot('LR', [0.05, 0, 0]); k.hips(0.08, -0.05, 0); k.trunk(0, 8, 8); k.head(0, 0, -8); k.hand('L', 'chest', [0.24, 0.16, 0.22]); k.hand('R', 'chest', [0.22, -0.1, 0.24]); } };
const step = { run(k) { k.hips(0.06, -0.02, 0); k.foot('R', [0.02, 0.2, 0.12]); k.trunk(2, 12); k.hand('L', 'chest', [0.24, -0.08, 0.28]); k.hand('R', 'chest', [0.26, 0.5, 0.1]); } };
const clap = (k, x) => { k.trunk(2); k.hand('LR', 'chest', [x, 0.06, 0.28]); }, music = { run(k) { k.trunk(4, 0, 7); k.head(8, 0, 10); } };
export const MOTIONS = [
  { id: 'sway', zh: '搖擺舞', in: 'stand', keys: [{ go: 0.55, ...sway }, { go: 0.55, ...sway, flip: true }] },
  { id: 'step', zh: '踏步舞', in: 'stand', keys: [{ go: 0.3, ...step }, { go: 0.25, run: k => { k.hips(0, -0.06, 0); k.hand('LR', 'chest', [0.22, 0.04, 0.26]); } }, { go: 0.3, ...step, flip: true }, { go: 0.25, run: k => { k.hips(0, -0.06, 0); k.hand('LR', 'chest', [0.22, 0.04, 0.26]); } }] },
  { id: 'jump', zh: '跳起來歡呼', in: 'stand', keys: [{ go: 0.35, run: k => { k.hips(0, -0.2, -0.06); k.trunk(18); k.hand('LR', 'hips', [0.24, 0.02, -0.14]); } }, { go: 0.22, run: k => { k.trunk(-8); k.head(-12); k.hand('LR', 'chest', [0.34, 0.6, 0.04]); k.up(0.24); } }, { go: 0.2, run: k => { k.hips(0, -0.12, -0.03); k.hand('LR', 'chest', [0.38, 0.5, 0.06]); } }] },
  { id: 'bow', zh: '鞠躬', in: 'stand', loop: false, keys: [{ go: 0.5, stay: 0.2, run: k => k.hand('LR', 'hips', [0.05, -0.02, 0.16]) }, { go: 0.7, stay: 0.6, run: k => { k.trunk(55); k.head(14); k.hand('LR', 'upperLeg', [-0.02, -0.2, 0.14]); } }, { go: 0.8, stay: 0.2, run: k => k.hand('LR', 'hips', [0.05, -0.02, 0.16]) }] },
  { id: 'jacks', zh: '開合跳', in: 'stand', keys: [{ go: 0.22, run: k => { k.hips(0, -0.05, 0); k.hand('LR', 'hips', [0.24, 0, 0.02]); } }, { go: 0.16, run: k => { k.foot('LR', [0.1, 0, 0]); k.hand('LR', 'chest', [0.58, 0.2, 0]); k.up(0.12); } }, { go: 0.2, run: k => { k.foot('LR', [0.22, 0, 0]); k.hips(0, -0.04, 0); k.hand('LR', 'chest', [0.16, 0.68, 0.02]); } }, { go: 0.18, run: k => { k.foot('LR', [0.1, 0, 0]); k.hand('LR', 'chest', [0.58, 0.2, 0]); k.up(0.12); } }] },
  { id: 'squats', zh: '深蹲', in: 'stand', keys: [{ go: 0.8, stay: 0.1, run: k => { k.foot('LR', [0.08, 0, 0]); k.hand('LR', 'chest', [0.14, 0, 0.42]); } }, { go: 0.9, stay: 0.15, run: k => { k.foot('LR', [0.08, 0, 0]); k.hips(0, -0.42, -0.2); k.trunk(26); k.head(-16); k.hand('LR', 'chest', [0.14, 0.12, 0.44]); } }] },

  { id: 'clap', zh: '拍手', in: 'sit', keys: [{ go: 0.18, run: k => clap(k, 0.035) }, { go: 0.2, run: k => clap(k, 0.16) }] },
  { id: 'music', zh: '跟著音樂搖', in: 'sit', keys: [{ go: 0.6, ...music }, { go: 0.6, ...music, flip: true }] },
  { id: 'kick', zh: '晃腳', in: 'sit', keys: [{ go: 0.45, run: k => { k.foot('L', [0, 0.1, 0.2]); k.head(0, 0, 6); } }, { go: 0.45, run: k => { k.foot('R', [0, 0.1, 0.2]); k.head(0, 0, -6); } }] },

  { id: 'wag', zh: '搖尾巴', in: 'lumo', keys: [{ go: 0.3, run: k => { k.part('tail5', 0.16, 0.03, 0.04); k.part('head', 0.03, 0.02, 0); } }, { go: 0.3, run: k => { k.part('tail5', -0.16, 0.03, 0.04); k.part('head', -0.03, 0.02, 0); } }] },
  { id: 'flip', zh: '翻筋斗', in: 'lumo', loop: false, keys: [0, 90, 180, 270, 360].map(a => ({ go: 0.24, run: k => { k.turn(a > 180 ? a - 360 : a); if (a % 360) k.part('tail5', 0, -0.05, 0.12); } })) },
];
