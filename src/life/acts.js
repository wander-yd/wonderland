// 小動作：揮手、伸懶腰、想事情。
// Gestures: what arms, chest and head do on top of standing, walking and sitting (src/people/motion.js, which calls apply() last).
// Every hand is told where to go, measured on the figure itself, so one gesture fits everyone.
//
// Whoever has the gesture in their own gestures.js does it from there while standing: with the whole body, as it was recorded from real people. What is written here is for everybody else, for seats, and for the time a hand is held.
//
//   const acts = actsOf(motion); acts.play('wave'); acts.play('hug', { with: () => ({ ... }) }); acts.stop();
//
// To add one: a line in ACTS. plan(long), if there is one, throws the dice for it when it begins, and pose finds the result in o. pose(t, o) gives, t seconds after it began, what of the body it needs; the rest goes on as it was:
//   L, R    { on, to: [x, y, z], elbow: [x, y, z], twist, wrist: [x, y, z] }   a hand (its wrist). x points outwards on both sides.
//           on: 'arm' from the shoulder, in arm lengths; 'chest' from the breastbone; 'face' from the head joint, both in metres on Wander's size; 'world' a real point.
//           elbow: which way it points. twist: turns the palm, 90 makes a raised palm face forward, -90 makes a palm in front face up.
//   The third argument is the figure's own manner; raise says how high its clothes let the arms go in a stretch, 1 is all the way up.
//           tip: where the point of the pencil goes, for a hand that holds one.
//           lip: how far the rim of the cup is at the mouth, 0 to 1, for a hand that holds one.
//           sat: [up, ahead] added while seated: the fingers that go round a thing from below, and wide sleeves, need room above the lap.
//           loose: how much the hand lets go of the thing for a moment, 0 to 1.
//           then: { on, to, k } goes a share k of the way to a second spot.
//           face, along: real directions, [x, y, z]: what the palm looks at and where the fingers point, instead of twist and wrist. For a hand that lies on something round. ease: how quickly linked arms get there, for a hand that takes over on the way. grip: how far the fingers of a linked hand close, 0 to 1. holds: { shape, at }: or they close round a thing of grip.js that is there, a matrix in the house.
//   chest, head   [nod, turn, lean] in degrees. shut: eyes closed, 'alone' as long as they look at nobody. holds: 'book', 'cup', 'pad', 'pencil', 'log' or 'disc'.
//   open, keeps, laid   only for a book: how far it is open, 1 to 0, the hand it stays in, 'L' or 'R', and how far it is at o.place, { x, y, z, facing } in the house.
import * as THREE from 'three';
import { clamp, D, mix, smooth } from '../maths.js';
import { fingersOf } from '../live/fingers.js';
import { createGrip } from '../live/grip.js';
import { createGesture, sizesOf } from '../people/gesture.js';
const SIDES = [['L', 1], ['R', -1]], V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const bump = (t, a, b, c, d) => smooth(t, a, b) * (1 - smooth(t, c, d)), osc = (t, hz, at = 0) => Math.sin((t * hz + at) * Math.PI * 2), mixed = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const OUT = [0.6, -0.8, -0.25], DOWN = [0.35, -0.9, 0.1], READS = { on: 'chest', to: [0.165, -0.035, 0.235], sat: [0.04, 0.015], elbow: [0.55, -0.8, 0], twist: -50, wrist: [-12, 0, 0] };
// 可以改：喝一口要幾秒。兩口之間隔多久由機會決定。
const SIP = 3.2;
// 可以改：把書放到身旁或拿回來，每一段幾秒。SHUT 是合上或翻開，OVER 是從身前移到身旁，REACH 是空手伸過去。HIGH 是手在半路抬高幾公尺，才不會擦過大腿。
const SHUT = 0.65, OVER = 0.85, REACH = 0.7, HIGH = 0.12;
export const LAY = { there: SHUT + OVER, out: SHUT + OVER + REACH };

// The hands of a talk. Who speaks takes one after another, who listens nods.
const TALK = [
  t => ({ R: { on: 'arm', to: [0.12 + 0.05 * osc(t, 0.7), -0.42 + 0.05 * osc(t, 1.4), 0.55], elbow: OUT, twist: -60 }, head: [2 * osc(t, 0.7), 4, 3] }),
  t => ({ L: { on: 'arm', to: [0.2, -0.44 + 0.04 * osc(t, 1.2), 0.5], elbow: OUT, twist: -65 }, R: { on: 'arm', to: [0.2, -0.44 + 0.04 * osc(t, 1.2, 0.1), 0.5], elbow: OUT, twist: -65 }, head: [1, 0, 4 * osc(t, 0.4)], chest: [1.5, 0, 0] }),
  t => ({ L: { on: 'arm', to: [0.1 + 0.06 * osc(t, 0.6), -0.38 + 0.05 * osc(t, 1.2), 0.52], elbow: OUT, twist: -40 }, head: [2 * osc(t, 0.6), -4, -3] }),
  t => ({ R: { on: 'chest', to: [0.03, 0.0 + 0.012 * osc(t, 1), 0.2], elbow: OUT, twist: -10 }, head: [3, 0, -4] }),
];
const speak = t => TALK[Math.floor(t / 2.6) % TALK.length](t), nods = t => 5 * Math.max(0, osc(t, 0.9)) * (Math.floor(t / 2.2) % 2);

// long 是整個動作幾秒，t 是開始後過了幾秒。想調一個動作，先改 to 裏的三個數字：[往外, 往上, 往前]。
export const ACTS = {
  wave: { long: 2.6, pose: t => ({ R: { on: 'arm', to: [0.26 + 0.11 * osc(t, 1.7), 0.2, 0.36], elbow: [0.45, -0.9, -0.1], twist: 90, wrist: [0, 0, -14 * osc(t, 1.7, -0.08)] }, head: [0, 0, 4], chest: [0, 0, -1.5] }) },
  look: { long: 5.5, pose: t => { const a = bump(t, 0.2, 1.1, 2, 2.9) - bump(t, 2.4, 3.4, 4.3, 5.3); return { head: [-2 * Math.abs(a), 34 * a, 0], chest: [0, 9 * a, 0] }; } },
  stretch: { long: 4.6, still: true, pose: (t, o, { raise = 1 }) => { const k = smooth(t, 0.2, 1.4), s = bump(t, 1.5, 2.1, 2.3, 2.9) - bump(t, 2.7, 3.2, 3.5, 4.1), arm = { on: 'arm', to: raise < 1 ? [-0.3, raise, 0.55 + 0.35 * k] : [-0.16, 0.35 + 0.6 * k, 0.16 - 0.08 * k], elbow: [1, 0.1, 0.15], twist: 20 }; return { L: arm, R: arm, chest: [-7 * k, 0, 6 * s], head: [-9 * k, 0, 4 * s], shut: t > 1 && t < 3.6 }; } },
  hair: { long: 4.2, still: true, pose: t => { const k = (t % 2.1) / 2.1, w = smooth(k, 0.1, 0.8); return { R: { on: 'face', to: [0.175 - 0.01 * w, 0.045 - 0.10 * w, 0.075 - 0.05 * w], elbow: [0.8, -0.6, 0.35], twist: 35, wrist: [18, 0, 0] }, head: [3, 0, -7] }; } },
  think: { long: 7, still: true, pose: t => ({ R: { on: 'face', to: [0.035, -0.135, 0.125], elbow: DOWN, twist: 5, wrist: [-14, 0, 12] }, L: { on: 'chest', to: [-0.07, -0.02, 0.185], elbow: [0.9, -0.5, 0.2], twist: -20 }, head: [-3 + 2 * osc(t, 0.13), 9 * osc(t, 0.09), 6] }) },
  yawn: { long: 3.6, still: true, pose: t => { const k = bump(t, 0.5, 1.4, 2.3, 3.2); return { R: { on: 'face', to: [0.03, -0.115, 0.155], elbow: DOWN, twist: 0, wrist: [-20, 0, 34] }, head: [-9 * k, 0, 3], chest: [-4 * k, 0, 0], shut: k > 0.4 }; } },
  sway: { long: 8, pose: t => { const k = bump(t, 0, 1, 7, 8), a = osc(t, 0.42) * k; return { chest: [0, 0, 3.6 * a], head: [1.5 * osc(t, 0.84) * k, 0, 5 * osc(t, 0.42, -0.07) * k] }; } },
  read: { long: 22, still: true, pose: t => { const turn = bump(t % 7, 5.4, 5.9, 6.1, 6.6), arm = READS; return { L: arm, R: turn ? { ...arm, to: mixed(arm.to, [0.02, 0.02, 0.24], turn), loose: turn } : arm, head: [21, 5 * osc(t, 1 / 7), 0], chest: [2, 0, 0], holds: 'book' }; } },
  drink: { long: 13, still: true, plan: long => { const sips = []; for (let t = 1 + 2 * Math.random(); t < Math.min(long, 600) - SIP; t += SIP + 1.2 + 6 * Math.random()) sips.push(t); return { sips }; }, pose: (t, o = {}) => { const k = o.carried ? 0 : Math.max(0, ...(o.sips ?? [2, 8.5]).map(s => bump(t - s, 0, 1, 2.3, SIP))), low = [0.05, -0.01, 0.225]; return { R: { on: 'chest', to: low, then: { on: 'face', to: [0.045, -0.095, 0.12], k }, lip: k, elbow: OUT, twist: 0, wrist: [-6 - 8 * k, 0, 0] }, L: { on: 'chest', to: [0.075, -0.045, 0.2], elbow: OUT, twist: -25 }, head: [6 - 13 * k, 0, 0], holds: 'cup', shut: k > 0.85 && 'alone' }; } },
  laugh: { long: 2.6, still: true, pose: t => { const k = bump(t, 0.2, 0.6, 1.9, 2.5); return { R: { on: 'face', to: [0.055, -0.115, 0.15], elbow: DOWN, twist: 0, wrist: [-24, 0, 42] }, head: [6 + 2 * osc(t, 3.2) * k, 0, 4], chest: [3 + 1.6 * osc(t, 3.2) * k, 0, 0], shut: k > 0.6 }; } },
  nod: { long: 1.6, pose: (t, o = {}) => ({ head: [11 * (o.deep ?? 1) * (0.5 - 0.5 * Math.cos(2 * Math.PI * t * (o.slow ?? 1.25))), 0, 0] }) },      // deep, slow: how much further than usual, and how often in a second
  talk: { long: Infinity, pose: speak },
  listen: { long: Infinity, pose: t => ({ head: [nods(t), 0, 4 * osc(t, 0.11)], chest: [1, 0, 0] }) },
  warm: { long: 12, still: true, pose: t => { const arm = { on: 'chest', to: [0.10, -0.01 + 0.008 * osc(t, 0.5), 0.34], elbow: OUT, twist: 75, wrist: [0, 0, 50] }, rub = bump(t % 6, 3.4, 4, 5.2, 5.8), near = s => ({ ...arm, to: mixed(arm.to, [0.022, 0, 0.25 + s * 0.02 * osc(t, 2.2)], rub), wrist: mixed(arm.wrist, [-8, 0, 0], rub), twist: 75 * (1 - rub) }); return { L: near(1), R: near(-1), head: [7, 0, 0], chest: [3, 0, 0] }; } },
  gaze: { long: 14, pose: t => ({ L: { on: 'chest', to: [0.012, -0.235, 0.165], elbow: OUT, twist: 20 }, R: { on: 'chest', to: [0.02, -0.215, 0.185], elbow: OUT, twist: 20 }, head: [-3 + 2 * osc(t, 0.1), 10 * osc(t, 0.07), 3] }) },
  browse: { long: 9, pose: t => { const y = 0.12 + 0.22 * osc(t, 0.14); return { R: { on: 'arm', to: [-0.12 - 0.22 * osc(t, 0.21), y, 0.74], elbow: OUT, twist: 45 }, head: [-6 - 10 * osc(t, 0.14), 12 * osc(t, 0.21), 5] }; } },
  // At a desk, with a pencil: a line, a pause to look at it, the next line. o.on: the middle of the sheet, a real point.
  draw: { long: 26, still: true, pose: (t, { on = [0, 0, 0] }) => {
    const k = bump(t % 8.5, 0.3, 0.9, 6.2, 7), x = 0.05 * osc(t, 0.21) + 0.016 * osc(t, 0.9), z = 0.03 * osc(t, 0.13) + 0.012 * osc(t, 1.1, 0.25), at = (dx, dy, dz) => V(on[0] + dx, on[1] + dy, on[2] + dz), arm = { on: 'world', elbow: [0.9, -0.45, -0.1], twist: 0, wrist: [-25, 0, 0] };
    return { R: { ...arm, to: at(-0.04 + x * k, 0.062 + 0.025 * (1 - k), -0.11 + z * k), tip: at(x * k, 0.002 + 0.025 * (1 - k), z * k) }, L: { ...arm, to: at(0.13, 0.04, -0.13) }, head: [12 + 6 * k, -4 * k, 3 - 7 * (1 - k)], chest: [9 + 4 * k, 0, 0], holds: 'pencil' };
  } },
  doze: { long: 45, still: true, pose: t => ({ shut: t > 0.8 }) },
  brew: { long: 9, pose: t => ({ R: { on: 'arm', to: [-0.2 + 0.05 * osc(t, 0.9), -0.5, 0.58 + 0.05 * osc(t, 0.9, 0.25)], elbow: OUT, twist: 20 }, L: { on: 'arm', to: [-0.05, -0.55, 0.52], elbow: OUT, twist: 0 }, head: [17, 0, 2], chest: [4, 0, 0] }) },
  // On the seats before the television (src/game/lounge.js): a controller in both hands, popcorn, and joy over a good round.
  play: { long: 24, still: true, pose: t => { const lean = 5 * osc(t, 0.13) * Math.max(0, osc(t, 0.05)), jog = 0.006 * osc(t, 2.3) * Math.max(0, osc(t, 0.31)), hand = s => ({ on: 'chest', to: [0.094, -0.135 + s * jog, 0.23], sat: [0.035, -0.015], elbow: [0.7, -0.75, -0.1], twist: -48, wrist: [-8 + 5 * osc(t, 1.9, s * 0.2) * Math.max(0, osc(t, 0.23, s * 0.1)), 0, 6] }); return { L: hand(1), R: hand(-1), head: [1.5 * osc(t, 0.17), 0, lean], chest: [1, 0, lean * 0.4], holds: 'pad' }; } },
  snack: { long: 7, still: true, pose: t => { const k = bump(t % 3.5, 0.9, 1.6, 2.1, 2.9); return { R: { on: 'chest', to: [0.05, -0.16, 0.2], then: { on: 'face', to: [0.02, -0.13, 0.135], k }, elbow: OUT, twist: -10, wrist: [-10, 0, 14 * k] }, head: [3 * k, 0, 0] }; } },
  cheer: { long: 2.4, still: true, pose: t => { const k = bump(t, 0.1, 0.5, 1.7, 2.2), arm = { on: 'arm', to: [0.12, 0.25 + 0.25 * k + 0.05 * osc(t, 2.4), 0.5], elbow: [0.9, -0.4, 0], twist: 40 }; return { L: arm, R: arm, head: [-6 * k, 0, 0] }; } },
  // The other's back, or the head to stroke, comes in as real points: o.with() gives { L, R } for a hug and { at } for a pat.
  hug: { long: 4.2, still: true, ease: 4.5, pose: (t, o) => { const p = o.with(), pat = 0.012 * osc(t, 1.1) * bump(t, 1.4, 1.8, 2.8, 3.2); return { R: { on: 'world', to: p.R, up: pat, elbow: [1, 0.05, 0.25], twist: -80, wrist: [0, 0, -50] }, L: { on: 'world', to: p.L, elbow: [1, -0.25, 0.1], twist: -70, wrist: [0, 0, -50] }, chest: [5, 0, -3], head: [7, 10, -11], shut: t > 1 && t < 3.3 }; } },
  // To what one uses (src/things/touch.js): o.with() gives { side, to, bend, look }, the hand, where its wrist goes, and how far one bends and looks down. two: the same for the other hand, or nothing.
  reach: { long: Infinity, ease: 13, pose: (t, o) => { const p = o.with(); return { ...p.two && { [p.side === 'R' ? 'L' : 'R']: { on: 'world', elbow: [0.55, -0.85, -0.15], twist: -55, wrist: [0, 0, 0], ...p.two } }, [p.side]: { on: 'world', to: p.to, elbow: [0.55, -0.85, -0.15], twist: p.holds === 'log' || p.face?.[1] > 0 ? -105 : p.face ? 20 : -55, wrist: [0, 0, 0], grip: p.grip, round: p.round, face: p.face, along: p.along }, chest: [p.bend, 0, 0], head: [p.look, 0, 0], holds: p.holds }; } },
  // A book put down beside one, and taken up again the same way backwards (src/life/answers.js, which moves v). v: 0 reading, SHUT it is shut in one hand, LAY.there it lies at its place, LAY.out the empty hand is where it was before, o.here.
  // side: the hand that has it all the time; the other one only shuts and opens it. to: where the wrist is when the book is at its place, a real point. place: that of the book.
  lay: { long: Infinity, ease: 9, pose: (t, { v, side, to, here }) => {
    const j = side === 'L' ? 1 : -1, a = smooth(v, 0, SHUT), b = smooth(v, SHUT * 0.8, LAY.there), c = here ? smooth(v, LAY.there, LAY.out) : 0, looks = bump(v, 0.1, SHUT, LAY.there, LAY.out), over = { x: mix(to.x, here?.x, c), y: mix(to.y, here?.y, c), z: mix(to.z, here?.z, c) };
    const keeps = { ...READS, to: mixed(READS.to, [0.1, -0.09, 0.25], a), wrist: [-12 * (1 - b), 0, 0], then: { on: 'world', to: c ? over : to, up: HIGH * Math.sin(Math.PI * (c || b)), k: b } };
    const cover = smooth(v, 0.08, SHUT), shut = smooth(v - (here ? 0.1 : 0), 0.08, SHUT), round = 0.22 + 2.92 * shut, shuts = v < SHUT + (here ? 0.35 : 0.1) ? { ...READS, to: [mix(0.061, 0.095, shut) + mix(0.1, 0.07, shut) * Math.cos(round) + 0.03 * Math.sin(round), mix(-0.03, 0, shut) - 0.07 * a + mix(0.1, 0.07, shut) * Math.sin(round) - 0.03 * Math.cos(round), 0.235 + 0.01 * a - 0.03 * Math.sin(round)], twist: -50 + 65 * shut, loose: smooth(v, 0, 0.15) } : null;      // on the outside of its half all the way over; a hand comes a tenth of a second late, so on the way back it goes first
    return { [side]: keeps, [side === 'L' ? 'R' : 'L']: shuts, keeps: side, open: 1 - cover, laid: smooth(v, LAY.there - 0.3, LAY.there), holds: v <= LAY.there ? 'book' : null, head: [21 + 6 * looks, j * 26 * looks, 0], chest: [2 + 4 * looks, j * 5 * looks, -j * 4 * looks] };
  } },
  // A candle: leaning in, a hand behind the flame.
  blow: { long: Infinity, ease: 11, pose: (t, o) => { const p = o.with(), k = bump(t, 0.2, 0.42, 0.55, 0.8); return { [p.side]: { on: 'world', to: p.to, elbow: [0.6, -0.8, -0.1], twist: 10, wrist: [-20, 0, 20] }, chest: [p.bend + 5 + 5 * k, 0, 0], head: [p.look * 0.6 + 6 * k, 0, 0] }; } },
  pat: { long: 3.4, ease: 6, pose: (t, o) => ({ R: { on: 'world', to: o.with().at, side: 0.045 * osc(t, 0.9), up: 0.015 * Math.abs(osc(t, 0.9)), elbow: OUT, twist: 45, wrist: [8, 0, 0] }, head: [8, 0, 4], chest: [3, 0, 0] }) },
};

// 可以改：真人動作左右對調的機會，0 是從不，1 是每次。說話時每一段中間停幾秒，最短和最長。
const FLIP = { wave: 0.2, talk: 0.5, stretch: 0.5, think: 0.4 }, PAUSE = [0.3, 1.1];

const known = new WeakMap();
// The gestures of this figure. Null for something without arms (a model that is not a person).
// Where the fork between thumb and index finger goes on a thing held in two hands: x outwards, on Wander's size.
const UP = V(0, 1, 0), ACROSS = V(1, 0, 0), TIP = -0.039;      // the point of the pencil
// 可以改：喝水時前臂最多轉幾度（ROLLS）、手腕最多彎幾度（BENDS），手和杯子可以斜着差幾度（LEANS）。
const ROLLS = 80, BENDS = 30, LEANS = 30;
const RIM = V(0, 0.034, -0.032), MOUTH = V(0, 0.038, -0.012);      // the side of the cup's rim that is next to the face, and the lower lip as seen from the chin
const EDGE = { book: [0.108, 0.030, -0.030], pad: [0.074, 0.004, -0.020] };
export function actsOf(motion) { if (!motion?.solve) return null; if (!known.has(motion)) { const a = createActs(motion); a.motion = motion; known.set(motion, motion.act = a); } return known.get(motion); }

// How far up and ahead whatever is held at the chest moves for the clothes: off thick ones, and above a lap of them. In metres, in the chest's frame.
export const offClothes = ({ manner, state }) => [manner.lapThick * (state.k ?? 0), manner.chestOut];
function createActs(motion) {
  const { rig: { group, bones, at }, arms, solve, size, manner, state } = motion;
  let grip = null; const miss = { L: V(), R: V() }, push = { L: 0, R: 0 }, web = V(), inHand = new THREE.Matrix4(), hm = new THREE.Matrix4(), cq = new THREE.Quaternion(), lq = new THREE.Quaternion(), lv = V();      // miss: how much further a hand goes so that it reaches what it holds, whatever its size
  const long = arms.L.u.length() + arms.L.l.length(), away = Object.fromEntries(SIDES.map(([s]) => [s, at['upperArm' + s].clone().sub(at.chest)])), axis = Object.fromEntries(SIDES.map(([s]) => [s, arms[s].l.clone().normalize()]));
  const hand = Object.fromEntries(SIDES.map(([s]) => [s, { w: 0, to: V(), elbow: V(), twist: 0, wrist: [0, 0, 0], flat: 0, face: V(), along: V(), way: V() }])), chest = [0, 0, 0], head = [0, 0, 0], ZERO = [0, 0, 0];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), was = [0, 1, 2].map(() => new THREE.Quaternion()), e = new THREE.Euler(), v = V(); const used = { L: false, R: false }; let now = null, own = null, shut = false, prop = null;
  const things = new Map(), thing = n => { if (!things.has(n)) { const g = PROPS[n](); g.userData.prop = n; g.scale.setScalar(size); g.visible = false; group.add(g); things.set(n, g); } return things.get(n); };
  const toChest = () => { group.updateWorldMatrix(true, false); bones.hips.updateMatrix(); bones.spine.updateMatrix(); bones.chest.updateMatrix(); return m.copy(group.matrixWorld).multiply(bones.hips.matrix).multiply(bones.spine.matrix).multiply(bones.chest.matrix).invert(); };
  function goal(p, s, j, out) {
    if (p.on === 'world') { out.copy(p.to); out.y += p.up ?? 0; out.applyMatrix4(toChest()); out.x += p.side ?? 0; return out; }
    out.set(p.to[0] * j, p.to[1], p.to[2]); if (p.on === 'arm') return out.multiplyScalar(long).add(away[s]);
    out.multiplyScalar(size); if (p.on === 'chest') { const [up, ahead] = offClothes({ manner, state }); const k = (state.k ?? 0) * size; out.y += up + (p.sat?.[0] ?? 0) * k; out.z += ahead + (p.sat?.[1] ?? 0) * k; return out; }
    motion.turned?.add(1); bones.neck.updateMatrix(); bones.head.updateMatrix(); out.applyMatrix4(bones.head.matrix).applyMatrix4(bones.neck.matrix); motion.turned?.add(-1); return out;      // where the face is once the look has turned it (src/people/look.js)
  }
  let leaving = [], pause = 0, dips = 9, dipping = {}; const upright = () => !((state.k ?? 0) > 0 || state.prone || state.flying || state.fly > 0.05 || state.crouch > 0.02), standing = () => upright() && !state.moving;
  // The recorded one, if this body has it and can do it now: on its feet, with its hands free, and with arms that its clothes let up in a stretch.
  function recorded(name, turn) {
    const clip = motion.gestures?.[name], l = acts.link; if (!clip || !upright() || name === 'stretch' && (manner.raise ?? 1) < 1) return null; if (!l) return createGesture(motion, clip, { flip: turn ?? Math.random() < FLIP[name], still: standing });
    const free = l.L && l.R || clip.hands === 'both' ? null : l.L ? 'R' : 'L'; return free && createGesture(motion, clip, { flip: free !== clip.hands, still: standing });
  }
  const suits = p => upright() && (!acts.link || p.hands !== 'both' && !acts.link[p.hands]);
  const letGo = () => { if (own) { own.stop?.(); leaving.push(own); own = null; } };
  const acts = {
    motion: null, get name() { return now?.name ?? null; }, get time() { return now?.t ?? 0; }, get shut() { return shut; }, get still() { return !!now?.act.still && !now.o.carried; }, get carried() { return !!now?.o.carried; },
    // Whether the cup is on its way to the mouth, there, or on its way back.
    get sips() { return !!now?.o.sips?.some(s => now.t > s && now.t < s + SIP) && !now.o.carried; },
    // Whether anything is going on, also while the arms are still on their way back.
    get busy() { return !!now || !!own && !own.done; }, get legs() { return !!own?.legs || leaving.some(p => p.legs); },
    // long: how many seconds, instead of its own. flip: whether left and right change places; left out, chance decides. Only recorded ones can. carried: the cup is only held, for walking about with it.
    play(name, o = {}) { letGo(); const act = ACTS[name], move = act ? recorded(name, o.flip) : null; own = move; now = act ? { name, act, move, t: 0, o, long: o.long ?? (move && act.long < Infinity ? move.seconds : act.long) } : null; if (act?.plan) now.o = { ...act.plan(now.long), ...o }; return !!now; },
    get long() { return now?.long ?? 0; }, get recorded() { return !!now?.move; },      // recorded: whether it is one from a real person
    // A nod on top of whatever goes on, for somebody with a book or a cup in their hands. o: as in play().
    nods(o = {}) { dips = 0; dipping = o; },
    // One that somebody made by hand (src/pose): { apply(rig, dt), done, stop(), hands }. hands: 'L', 'R', 'both' or null, those it moves; left out it is both.
    play2(player) { letGo(); now = null; own = player; },
    stop() { now = null; letGo(); },
    // Lets go of what by held: the arms go back while the rest goes on.
    unhold() { const { by } = acts.link ?? {}; acts.link = null; if (by) { by.stop(); leaving.push(by); } },
    has: player => own === player || leaving.includes(player),
    // What a hand holds on to while the rest goes on: { L, R }, each as in a pose. A gesture made with one hand changes over to the other (src/life/hands.js).
    // by: a player like own that has both arms for as long as it is there, instead of two such places (src/life/hold.js).
    link: null,
    // Who has this hand now: 'link', what it holds on to; 'motion', one made by hand; 'gesture'; or null, nobody. One at a time, in this order, so that two things never pull at one hand.
    // Whatever comes later asks this first (src/live/live.js, src/people/guard.js); only a pose set by hand (src/pose/studio.js) has them both.
    owner: s => acts.link?.[s] ? 'link' : own && !own.done && [undefined, 'both', s].includes(own.hands) ? now?.move ? 'gesture' : 'motion' : used[s] ? 'gesture' : null,
    // Puts what they hold back into the hands, after something else has moved these (src/people/guard.js).
    follow() { if (prop) hold(holds); own?.follow?.(); },
    // Another one of what they can hold, for when it lies somewhere: a book is shut, its middle is where it is put, and by is the hand that held it.
    loose(name, by = 'R') { const g = PROPS[name](), all = new THREE.Group(); all.scale.setScalar(size); if (name === 'book') { fold(g, by, 0); g.position.x = by === 'L' ? -SPINE : SPINE; } all.add(g); return all; },
    // The fingers, last of all.
    fingers(dt) { close(asked ?? {}, dt); asked = null; },
    // Everything back at once.
    drop() { now = own = null; pause = 0; leaving = []; for (const [s] of SIDES) hand[s].w = 0; chest.fill(0); head.fill(0); },
    // tied: only what the hands hold on to, in a jump.
    apply(rig, dt, tied = false) {
      if (now?.move && !suits(now.move)) { letGo(); now.move = null; }      // they sat down, or somebody took the hand: on with the other kind
      if (now?.move && !own && (pause -= dt) < 0) own = now.move = recorded(now.name, now.o.flip);
      for (const p of leaving) p.apply(rig, dt); if (leaving.length) leaving = leaving.filter(p => !p.done); if (own) { own.apply(rig, dt); if (own.done) { own = null; pause = PAUSE[0] + (PAUSE[1] - PAUSE[0]) * Math.random(); } }      // first, so that a hand that is held stays where it is held
      if (!tied && now && (now.t += dt) > now.long) now = null;
      const own0 = now?.move ? { shut: now.name === 'stretch' && now.t > 1 && now.t < now.move.seconds * 0.7 } : now && !tied ? now.act.pose(now.t, now.o, manner) : {}, l = acts.link, p = l?.by ? { ...own0, L: null, R: null } : l ? { ...(l.R && own0.R && !l.L ? { ...own0, R: null, L: own0.R } : own0), ...l } : own0, rate = Math.max(now?.act.ease ?? 7, l?.ease ?? 0), k = 1 - Math.exp(-dt * rate); shut = p.shut === 'alone' ? !motion.turned?.on : !!p.shut; used.L = !!p.L; used.R = !!p.R;
      for (let i = 0; i < 3; i++) { chest[i] += ((p.chest ?? ZERO)[i] - chest[i]) * k; head[i] += ((p.head ?? ZERO)[i] - head[i]) * k; }
      const turnBy = (b, [x, y, z], share) => { b.rotation.x += x * share * D; b.rotation.y += y * share * D; b.rotation.z += z * share * D; };
      turnBy(bones.spine, chest, 0.45); turnBy(bones.chest, chest, 0.55); const dip = (dips += dt) < (dipping.long ?? ACTS.nod.long) ? ACTS.nod.pose(dips, dipping).head : ZERO; motion.nods = dip[0] + (now?.name === 'nod' ? head[0] : 0); turnBy(bones.neck, head, 0.35); turnBy(bones.head, head, 0.65); turnBy(bones.neck, dip, 0.35); turnBy(bones.head, dip, 0.65);
      cq.copy(bones.hips.quaternion).multiply(bones.spine.quaternion).multiply(bones.chest.quaternion).invert();
      for (const [s, j] of SIDES) {
        const h = hand[s], a = p[s]; if (a) {      // the elbow goes up when the face with the cup at it is turned to the other side, or the arm would have to go through the chest
          const to = goal(a, s, j, V()); if (a.then?.k) to.lerp(goal(a.then, s, j, V()), a.then.k); const el = v.set(a.elbow[0] * j, a.elbow[1], a.elbow[2]).lerp(V(j, -0.4, 0), a.lip ? a.lip * smooth(-j * (motion.turned?.head[1] ?? 0), 0.05, 0.5) : 0), fresh = h.w < 0.03, f = fresh ? 1 : 1 - Math.exp(-dt * 11);
          h.to.lerp(to, a.on === 'world' ? Math.max(f, h.w ** 4) : f); h.elbow.lerp(el, f); h.twist += ((a.twist ?? 0) - h.twist) * f; h.wrist = mixed(h.wrist, a.wrist ?? ZERO, f);
          h.flat += ((a.face ? 1 : 0) - h.flat) * f; if (a.face) { h.face.lerp(v.set(...a.face), f).normalize(); h.along.lerp(v.set(...a.along), f).normalize(); }
        }
        h.w += ((a ? 1 : 0) - h.w) * (1 - Math.exp(-dt * rate * 0.8)); if (h.w < 0.004) { h.w = a ? h.w : 0; if (!a) continue; }
        const sh = bones['shoulder' + s], up = bones['upperArm' + s], lo = bones['lowerArm' + s], ha = bones['hand' + s], three = [up, lo, ha]; const joined = motion.shoulder?.on ? motion.shoulder : null; joined?.lower(s); three.forEach((b, i) => was[i].copy(b.quaternion));
        const high = clamp((h.to.y - away[s].y) / long, 0, 1); if (!joined) sh.rotation.z += j * 14 * D * high * h.w;       // the shoulder comes along when the hand goes up
        const place = () => {
          sh.updateMatrix(); const inv = m.copy(sh.matrix).invert(), target = h.to.clone().add(v.copy(miss[s]).applyQuaternion(cq)).applyMatrix4(inv), pole = h.elbow.clone().transformDirection(inv);
          solve(up, lo, arms[s], target, V(0, 0, -1), pole); const wrist = new THREE.Quaternion().setFromEuler(e.set(h.wrist[0] * D, h.wrist[1] * j * D, h.wrist[2] * j * D)), cup = a?.lip && level(s, sh, up, lo, wrist); q.setFromAxisAngle(axis[s], j * mix(h.twist, cup ? cup.roll * j : 0, cup ? a.lip : 0) * 0.5 * D); lo.quaternion.multiply(q);
          ha.quaternion.copy(q).multiply(wrist); if (cup) cup.bend(ha, a.lip);
          if (h.flat > 0.01) ha.quaternion.slerp(lying(s, j, h, sh, up, lo), h.flat);
          three.forEach((b, i) => { b.quaternion.copy(q2.copy(was[i]).slerp(b.quaternion, smooth(h.w))); });
        };
        place(); const tilt = joined?.raise(s); if (tilt) { was[0].premultiply(tilt); place(); }      // the collar bone takes its share, then the hand goes to its goal once more
      }
      l?.by?.apply(rig, dt); ajar = p.open ?? 1; by = p.keeps ?? 'L'; laid = p.laid ?? 0; hold(p.holds); holds = p.holds; reach(p, dt); asked = p;
    },
  };
  let holds = null, asked = null, ajar = 1, by = 'L', laid = 0;      // of the book: open, keeps and laid, as in a pose
  // How a hand has to be turned so that its palm looks at `face` and its fingers point `along`, as far as a wrist can go from a straight arm.
  const m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), ax = V(), ay = V(), az = V(), STRAIGHT = new THREE.Quaternion(), WRIST = 80 * D, ROUND = 165 * D;
  function lying(s, j, h, sh, up, lo) {
    const [d, , n] = motion.rig.fingers?.sides[s].palm ?? [V(0, -1, 0), null, V(j, 0, 0)]; az.copy(h.face).negate(); ax.copy(h.along).addScaledVector(az, -h.along.dot(az)).normalize(); m1.makeBasis(ax, ay.crossVectors(az, ax), az); m2.makeBasis(d, ay.crossVectors(n, d), n);
    q1.setFromRotationMatrix(m1).multiply(q2.setFromRotationMatrix(m2).invert()); q2.setFromEuler(group.rotation).multiply(q3.copy(cq).invert()).multiply(sh.quaternion).multiply(up.quaternion).multiply(lo.quaternion).invert(); q1.premultiply(q2);
    // As far as a wrist goes, the way round it went a picture ago: turned nearly right round, both ways are as long, and it would jump from one to the other in every picture.
    const far = q1.angleTo(STRAIGHT); if (q1.w < 0) q1.set(-q1.x, -q1.y, -q1.z, -q1.w); if (far > WRIST) { ax.set(q1.x, q1.y, q1.z).normalize(); if (far > ROUND && ax.dot(h.way) < 0) ax.negate(); q1.setFromAxisAngle(ax, WRIST); } h.way.set(q1.x, q1.y, q1.z); return q1;
  }
  // How a cup stands in the figure's frame: it tips towards the mouth, wherever that has turned.
  const tipped = out => { const l = motion.turned, k = smooth(-head[0], 0, 7); return out.set(-0.5 * k, l ? (l.neck[1] + l.head[1]) * k : 0, 0, 'YXZ'); };
  // A hand that lifts a cup to the mouth keeps hold of it from the side, as people do: the forearm rolls, and what is left the wrist does. Else the arm, which comes from below, would hold the cup across, with the fingers in it.
  // Returns how far the forearm has to roll, in degrees, and bend(ha, k), which does the rest with the wrist.
  const up1 = new THREE.Quaternion(), B = V(), U = V(), A = V();
  function level(s, sh, up, lo, wrist) {
    const b = motion.rig.fingers?.sides[s].palm[1], x = axis[s]; if (!b) return null; up1.copy(cq).invert().multiply(sh.quaternion).multiply(up.quaternion).multiply(lo.quaternion).invert(); U.set(0, 1, 0).applyEuler(tipped(e)).applyQuaternion(up1); B.copy(b).applyQuaternion(wrist);
    const flat = v.copy(U).addScaledVector(x, -x.dot(U)); B.addScaledVector(x, -x.dot(B)); const roll = clamp(Math.atan2(x.dot(A.copy(B).cross(flat)), B.dot(flat)) / D, -ROLLS, ROLLS);
    return { roll, bend(ha, k) { U.applyQuaternion(up1.copy(q).invert()); B.copy(b).applyQuaternion(ha.quaternion); const by = clamp(B.angleTo(U) - LEANS * D, 0, BENDS * D) * k; if (by > 1e-4) ha.quaternion.premultiply(up1.setFromAxisAngle(A.copy(B).cross(U).normalize(), by)); } };
  }
  // The matrix of a hand in the figure's own frame, and the mouth there, where the look has turned it (src/people/look.js).
  const boneAt = (b, out) => { out.identity(); for (; b && b !== group; b = b.parent) { b.updateMatrix(); out.premultiply(b.matrix); } return out; }, handAt = s => boneAt(bones['hand' + s], hm);
  const mouth = out => { motion.turned?.add(1); out.copy(sizesOf(motion.rig, size).chin).addScaledVector(MOUTH, size).applyMatrix4(boneAt(bones.head, m)); motion.turned?.add(-1); return out; };
  // Which thing this hand holds, if any.
  const held = (s, p) => { const g = prop && things.get(prop); return g?.visible && !acts.link?.[s] && p[s] && (prop === 'book' || prop === 'pad' || p[s] === (p.R ?? p.L)) ? g : null; };
  // A hand goes to its thing with the fork of thumb and index finger, and no further than its palm. Worked out before guard.js, which has the last word over the arms.
  function reach(p, dt) {
    const f = fingersOf(motion), e = 1 - Math.exp(-dt * 7); if (f) grip ??= createGrip(f, size);
    for (const [s, j] of SIDES) {
      const g = grip && held(s, p), tip = g && prop === 'pencil' && p[s].tip, lip = g && prop === 'cup' && p[s].lip, edge = tip || lip || g && EDGE[prop]; if (!g) push[s] = 0; if (!edge) miss[s].multiplyScalar(1 - e); if (!g) continue; g.updateMatrix(); handAt(s);
      if (tip) miss[s].lerp(web.copy(tip).applyMatrix4(m.copy(group.matrixWorld).invert()).sub(v.set(0, TIP, 0).applyMatrix4(g.matrix)).add(miss[s]), e).clampLength(0, 0.12 * size);
      else if (lip) miss[s].lerp(mouth(web).sub(v.copy(RIM).applyMatrix4(g.matrix)).add(miss[s]).multiplyScalar(lip), e).clampLength(0, 0.2 * size);
      else if (edge) { grip.web(s, web).applyMatrix4(hm); miss[s].lerp(v.set((edge[0] + push[s] / size) * j, edge[1], edge[2]).applyMatrix4(g.matrix).sub(web).add(miss[s]).multiplyScalar(1 - (p[s].loose ?? 0)), e).clampLength(0, 0.12 * size); }
      push[s] = clamp(push[s] * (1 - dt * 0.2) + grip.deep(s, prop, inHand.copy(hm).invert().multiply(g.matrix)) * e, 0, 0.04 * size);
    }
  }
  // Then the fingers close, seen from where the hand has ended up.
  function close(p, dt) {
    if (!grip && acts.link) { const f = fingersOf(motion); if (f) grip = createGrip(f, size); }
    if (grip) for (const [s] of SIDES) {
      const l = acts.link?.[s], g = held(s, p); if (g) { g.updateMatrix(); if (prop === 'pencil') grip.writing(s, 1, dt); else grip.close(s, prop, inHand.copy(handAt(s)).invert().multiply(g.matrix), 1 - (p[s].loose ?? 0), dt); }
      else if (l ? l.holds : p[s]?.round) { const o = l ? l.holds : p[s].round, there = o.at; group.updateWorldMatrix(true, false); grip.close(s, o.shape, inHand.copy(handAt(s)).invert().multiply(m.copy(group.matrixWorld).invert()).multiply(there), 1, dt); } else if (l) grip.hold(s, l.grip ?? (l.on === 'world' ? 1 : 0.5), dt); else if (p[s]?.grip) grip.hold(s, p[s].grip, dt); else if (motion.onLap?.(s)) grip.lay(s, motion.onLap(s), handAt(s), dt); else if (now?.move && own && !own.done) grip.free(s, own.up(s), 1, dt); else grip.rest(s, dt);
    }
  }
  // A thing in the hands: it stays between them until they have come down again. With one hand held by somebody, the other has it alone.
  function hold(name) {
    if (name || now) prop = name ?? null; const g = prop && thing(prop); for (const o of things.values()) if (o !== g) o.visible = false; if (!g) return;
    const l = acts.link, main = l?.R || prop === 'book' && ajar < 1 && by === 'L' ? 'L' : 'R', alone = !!(l?.L || l?.R), j = main === 'R' ? 1 : -1; g.visible = !(l?.L && l.R) && hand[main].w > 0.55; if (!g.visible) { if (!name) prop = null; return; }
    const spot = s => { const o = bones['hand' + s], w = V(0, -0.075 * size, 0.012 * size); for (let b = o; b && b !== group; b = b.parent) { b.updateMatrix(); w.applyMatrix4(b.matrix); } return w.sub(miss[s]); }, R = spot(main);
    if (prop === 'book' && alone) { g.position.copy(R); g.position.y += 0.012 * size; g.rotation.set(-0.75 + bones.hips.rotation.x, 0, 0); }
    else if (prop === 'book') {
      const M = R, L = main === 'L' ? M : spot('L'), Q = main === 'L' ? spot('R') : M; g.position.copy(L).add(Q).multiplyScalar(0.5); if (hand.L.to.x - hand.R.to.x < 0.2 * size) g.position.x = by === 'L' ? L.x - 0.1 * size : Q.x + 0.1 * size;
      if (ajar < 1) g.position.lerp(v.copy(M).setX(M.x + j * 0.1 * size), 1 - ajar); fold(g, by, ajar); g.position.y += 0.012 * size; g.rotation.set((-0.75 + bones.hips.rotation.x) * ajar, 0, 0);
      const at = now?.o.place; if (at && laid) { lq.setFromAxisAngle(UP, at.facing - group.rotation.y); v.set(j * SPINE * size, 0, 0).applyQuaternion(lq); lv.set(at.x, at.y, at.z).applyMatrix4(m.copy(group.matrixWorld).invert()).add(v); g.position.lerp(lv, laid); g.quaternion.slerp(lq, laid); }
    }
    else if (prop === 'pad') { g.position.copy(R); if (!alone) g.position.add(spot('L')).multiplyScalar(0.5); g.rotation.set(bones.hips.rotation.x + bones.spine.rotation.x + bones.chest.rotation.x + 0.5, 0, 0); }
    else if (prop === 'pencil' && grip) { const { pinch, along } = grip.write(main), h = handAt(main); g.quaternion.setFromUnitVectors(UP, v.copy(along).transformDirection(h)); g.position.copy(pinch).applyMatrix4(h).addScaledVector(v, 0.012 * size); }
    else if (prop === 'log' && grip) { const [, b, n] = grip.palm(main), h = handAt(main); g.quaternion.setFromUnitVectors(ACROSS, v.copy(b).multiplyScalar(j).transformDirection(h)); g.position.copy(grip.middle(main)).addScaledVector(n, -(0.065 * size + push[main])).applyMatrix4(h); }      // across the palm, so that the fingers go round it
    // Flat along the palm, its edge in the bent fingers, as a shut book is carried (src/carry/carry.js).
    else if (prop === 'disc' && grip) { const { palm: [d, w, n], joints, thick } = fingersOf(motion).sides[main], h = handAt(main), x = v.copy(n), z = lv.copy(d).negate(); m.makeBasis(x, new THREE.Vector3().crossVectors(z, x).normalize(), z); g.quaternion.setFromRotationMatrix(m); g.position.set(0, 0, 0).addScaledVector(d, joints[7].dot(d) - thick[7] * 1.6 - 0.006 - 0.0675 * size).addScaledVector(w, joints[6].dot(w)).addScaledVector(n, Math.min(0, ...[3, 6, 9, 12, 7, 10].map(k => joints[k].dot(n) - thick[k])) - 0.0075 * size - 0.003).applyMatrix4(h); g.quaternion.premultiply(lq.setFromRotationMatrix(h)); }
    else if (prop === 'log') { g.position.copy(R); g.position.y -= 0.03 * size; g.position.z += 0.03 * size; g.rotation.set(0, j * 0.35, 0); }
    else if (prop === 'pencil') { g.position.copy(R); g.position.x += j * 0.012 * size; g.position.z += 0.02 * size; g.rotation.set(-0.5, 0, j * 0.35); }
    else { if (grip) { const [d, , n] = grip.palm(main); grip.web(main, g.position).applyMatrix4(handAt(main)); v.set(0, 0, 0).addScaledVector(n, -0.85).addScaledVector(d, 0.5).transformDirection(hm).setY(0).normalize(); g.position.addScaledVector(v, 0.036 * size + push[main]); g.position.y += 0.014 * size; } else { g.position.copy(R); g.position.x += j * 0.035 * size; g.position.z += 0.01 * size; } tipped(g.rotation); }
  }
  return acts;
}

// Opens and shuts a book: the half away from the hand that keeps it (by) folds over the other. ajar: 1 open, 0 shut. SPINE: how far its back then is from its middle.
const SPINE = 0.057;
function fold(book, by, ajar) { const [left, right] = book.children, [keeps, turns, j] = by === 'R' ? [right, left, 1] : [left, right, -1]; keeps.rotation.z = -j * 0.22 * ajar; keeps.position.y = 0; turns.rotation.z = j * (0.22 + (Math.PI - 0.22) * (1 - ajar)); turns.position.y = 0.026 * (1 - ajar); }
// What can be held, at Wander's size. Flat colours, like the figures.
const flat = color => new THREE.MeshBasicMaterial({ color, toneMapped: false });
const PROPS = {
  disc() { const g = new THREE.Group(), put = (w, h, d, c, x = 0) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), flat(c)); q.position.x = x; g.add(q); }; put(0.014, 0.19, 0.135, 0x3f6f73); for (const e of [-1, 1]) put(0.001, 0.15, 0.1, 0xe6dccb, e * 0.0072); return g; },
  log() { const g = new THREE.Group(), bark = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.4, 9, 1, true).rotateZ(Math.PI / 2), flat(0x5e4330)), cut = flat(0xb08d62); g.add(bark); for (const e of [-1, 1]) { const c = new THREE.Mesh(new THREE.CircleGeometry(0.052, 9).rotateY(e * Math.PI / 2), cut); c.position.x = e * 0.2; g.add(c); } return g; },
  pad() {
    const g = new THREE.Group(), body = flat(0x2c2d35), dark = flat(0x15151a), put = (geo, m, x, y, z, rx = 0, rz = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.rotation.set(rx, 0, rz); g.add(q); };
    put(new THREE.CapsuleGeometry(0.024, 0.08, 6, 12), body, 0, 0, 0, 0, Math.PI / 2); for (const e of [-1, 1]) { put(new THREE.CapsuleGeometry(0.018, 0.045, 6, 10), body, e * 0.056, -0.006, -0.028, Math.PI / 2 + 0.2, e * 0.25); put(new THREE.CylinderGeometry(0.009, 0.009, 0.012, 10), dark, e * 0.026, 0.026, -0.006); }
    for (const [x, z, c] of [[0.05, 0.012, 0xe2564a], [0.062, 0, 0xf0b94a], [0.05, -0.012, 0x58b98a], [0.038, 0, 0x5a9be0]]) put(new THREE.CylinderGeometry(0.0045, 0.0045, 0.006, 8), flat(c), -x, 0.025, z); put(new THREE.BoxGeometry(0.022, 0.003, 0.006), flat(0x7fdcff), 0, 0.0245, 0.012); return g;
  },
  book() {
    const g = new THREE.Group(), cover = flat(0x5b2f3a), page = flat(0xd9cdb8), line = flat(0x9c8f7d);
    for (const j of [1, -1]) {
      const half = new THREE.Group(), c = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.006, 0.165), cover), p = new THREE.Mesh(new THREE.BoxGeometry(0.108, 0.010, 0.155), page); c.position.x = p.position.x = j * 0.057; p.position.y = 0.008; half.add(c, p);
      for (let i = 0; i < 7; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.0008, 0.003), line); l.position.set(j * 0.057, 0.0134, -0.055 + i * 0.018); half.add(l); }
      half.rotation.z = j * 0.22; g.add(half);
    }
    return g;
  },
  pencil() { const g = new THREE.Group(), wood = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0038, 0.13, 8), flat(0x766c80)), tip = new THREE.Mesh(new THREE.ConeGeometry(0.0038, 0.014, 8), flat(0x2c2a2e)); wood.position.y = 0.04; tip.position.y = -0.032; tip.rotation.x = Math.PI; g.add(wood, tip); return g; },
  cup() {
    const g = new THREE.Group(), white = flat(0x55717c), tea = flat(0x7a4526), side = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.027, 0.068, 20, 1, true), white), under = new THREE.Mesh(new THREE.CircleGeometry(0.027, 20), white), top = new THREE.Mesh(new THREE.CircleGeometry(0.030, 20), tea), ear = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.0045, 8, 16), white);
    white.side = THREE.DoubleSide; under.rotation.x = Math.PI / 2; under.position.y = -0.034; top.rotation.x = -Math.PI / 2; top.position.y = 0.024; ear.position.x = -0.040; g.add(side, under, top, ear); return g;
  },
};
