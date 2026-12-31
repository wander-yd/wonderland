// 躺下來：從真人的姿勢開始，讓體重把身體壓進床和枕頭，全身放鬆。每張床、每個人、每套衣服都用這一個方法。
// Lying down. motion.js brings somebody onto the bed; from there on this takes over: a real person's pose, let down with the weight of this body on what is drawn there (settle.js). Worked out once
// for a person, a bed and what they wear, a few milliseconds a picture on the way down, and kept. Afterwards only breathing moves.
//
//   motion.lie = createLying(motion, { lies, skins })      lies: which recording to begin from (measures.js, or USUAL in poses.js). skirt(): how far one covers the legs, contact.js. skins(): what is drawn of them, standing, as in contact.js
//   motion.lie.apply(seat, dt)       after the pose of motion.js. seat.place is the seat before resting.js moved it
//                                    seat.place.beside: 1 or -1 for somebody who shares the bed (pair.js)
//   motion.lie.strike(o)             puts them at once into the pose they will end in, for who wants to look at it before they are there (dressed.js)
//   motion.lie.fingers(dt)           after that: hands that hold nothing are half open, as anybody's are who lets go
//   motion.lie.w                     how far they lie this way, 0 to 1
//   motion.lie.back                 the same for somebody who lies on their back, 0 on a side or on their front
//   motion.lie.wings                 how much smaller wings are then, so that they stay out of the bed and the headboard
//   motion.lie.turn()               turns over in bed: to the next of lies.also, or back to the first; true if it begins. How they will lie is worked out while they still lie as before
//   motion.lie.next                 how they will lie after turning over, once it is known; go() begins the movement, when hair and clothes for it are known too (body.js)
//   motion.lie.turning              0 to 1 while they turn over, else null
//   motion.lie.now                   { turns, own, joints, hips, rests, bed, key }, once it is worked out
import * as THREE from 'three';
import { smooth, clamp } from '../../maths.js';
import { piece } from '../../turns.js';
import { contactOf } from './contact.js';
import { settle } from './settle.js';
import { poseOf, facing, USUAL } from './poses.js';
import { NAMES, TREE } from './tree.js';
import { fingersOf } from '../../live/fingers.js';
import { createGrip } from '../../live/grip.js';

// 可以改：LET 是躺下後幾秒鬆開來，SLOW 是一次呼吸幾秒，HIGH 是呼吸時胸口升多高（公尺）。
const LET = 1.1, SLOW = 4.6, HIGH = 0.006;
const NARROW = 0.5;                                  // nobody pulls up the knees all the way in a skirt that reaches the ankles
const HIPS = 0.68, UPWARD = { pose: 'b7', legs: ['b3', 0.6] };                    // on a flat place: how far the hips are from the head, and how somebody lies whose own pose doesn't look up (b3 and b7 do), when a screen hangs overhead
const FROM = 0.45, UP = [0.62, 0.95], MANY = 12;     // from which share of lying down on; between which shares of getting up it lets go; how many beds are remembered

// 可以改：OVER 是翻一次身幾秒，BETWEEN 是中間先算好幾個姿勢。
const OVER = 4.5, BETWEEN = 3;

export function createLying(motion, { lies = USUAL, skins, skirt = () => 0 }) {
  const { group, bones, at } = motion.rig, V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), known = new Map(), qf = Q(), q = Q(), q2 = Q(), p = V(), here = V(), Y = new THREE.Vector3(0, 1, 0);
  let job = null, wanted = null, body = null, worn = null, t = 0, air = 0, grip = null, bent = 0, way = 0, next = null, from = null, over = null, spot = null;
  const FACE = 0.09;      // 可以改：兩張臉離正中間多少公尺
  const open = { L: 0, R: 0 }, up = V(), OPEN = 0.75; const own = NAMES.filter(n => bones[n]), keyOf = (seat, bed) => `${seat.x.toFixed(2)},${seat.z.toFixed(2)},${seat.facing.toFixed(2)},${seat.h.toFixed(2)},${bed.flat.toFixed(3)},${seat.beside ?? 0}`, ways = [lies, ...lies.also ?? []];

  function* work(place, bed, key, lies) {
    const list = skins(), now = list.map(s => `${s.name}${s.pos.length}`).join(); if (now !== worn) { known.clear(); body = null; }
    if (!body) { body = yield* contactOf(list, at); worn = now; }
    if (known.has(key)) return known.get(key);
    const tight = NARROW * smooth(skirt(), 0.6, 0.85), { beside, gap } = place, out = beside ? yield* settle(body, facing(at, beside, tight), { ...bed, walls: [...bed.walls, { x: -beside * gap, side: beside, top: 9, hard: 25 }, { x: beside * (FACE - gap), side: beside, top: 9, hard: 20, only: 'head' }] }, { over: { x: 0, z: bed.pillow?.z ?? 0, head: true, firm: 4 } })
      : yield* settle(body, poseOf(place.above && !/^b[37]$/.test(lies.pose) ? { ...UPWARD, legs: lies.legs ?? UPWARD.legs } : lies, at, tight), bed, { over: bed.pillow ?? { x: 0, z: 0 } });
    if (beside) meet(out, beside); if (known.size >= MANY) known.delete(known.keys().next().value); known.set(key, Object.assign(out, { bed, key, breath: breathOf(out) })); return out;
  }
  // Turning over: the end, and on the way there some moments in between, each let down with its weight as well, so that neither a shoulder nor an arm goes through the bed.
  function* turnOver(place, bed, key, to) {
    const a = lie.now, b = yield* work(place, bed, key, to), path = [a], inside = { ...bed, walls: [...bed.walls, ...bed.edges.map(e => ({ side: e.side, ...e.x !== undefined ? { x: e.x + 0.04 * e.side } : { z: e.z }, top: 9, hard: 8 }))] };      // no arm swings out over the edge
    for (let i = 1; i <= BETWEEN; i++) { const turns = {}; for (const n of NAMES) turns[n] = a.turns[n].clone().slerp(b.turns[n], i / (BETWEEN + 1)); const o = yield* settle(body, turns, inside, { over: bed.pillow ?? { x: 0, z: 0 } }); path.push(Object.assign(o, { bed, key, breath: breathOf(o) })); }
    path.push(b); return path;
  }
  // Sinking into the pillow has rolled the head a little: back to the face of the other one, who lies as high.
  function meet({ turns, own }, beside) { q.setFromUnitVectors(up.set(0, 0, 1).applyQuaternion(turns.head), p.set(-beside, 0, 0)); turns.head.premultiply(q2.identity().slerp(q, 0.9)); own.head.copy(turns.neck).invert().multiply(turns.head); }
  // The ribs move away from the bed, whichever way they lie, while the head and all that rests on the bed stay.
  function breathOf({ turns, joints }) {
    const axis = (a, b) => { const d = joints[b].clone().sub(joints[a]); return { ax: V().crossVectors(d, Y).normalize(), long: Math.max(0.05, Math.hypot(d.x, d.z)) }; };
    return { ribs: axis('spine', 'chest'), neck: axis('neck', 'head'), hips: turns.hips.clone().invert(), chest: turns.chest.clone().invert() };
  }
  const turned = Object.fromEntries(NAMES.map(n => [n, Q()]));
  function breathe(o, air) {
    const s = t / SLOW % 1, a = HIGH * air * motion.size * (s < 0.4 ? 0.5 - 0.5 * Math.cos(Math.PI * s / 0.4) : s < 0.86 ? 0.5 + 0.5 * Math.cos(Math.PI * (s - 0.4) / 0.46) : 0), { ribs, neck, hips, chest } = o.breath;
    q.setFromAxisAngle(ribs.ax, a / ribs.long).multiply(o.turns.spine); turned.spine.copy(hips).multiply(q); turned.chest.copy(q).invert().multiply(o.turns.chest);
    q.setFromAxisAngle(neck.ax, -a * 0.8 / neck.long).multiply(o.turns.neck); turned.neck.copy(chest).multiply(q); turned.head.copy(q).invert().multiply(o.turns.head);
  }

  // A flat place without a bed's head end, such as the floor sofa: where the hips go is known, and the head comes to lie above it.
  const padOf = s => { if (!s) return null; const x = s.x - Math.sin(s.facing) * HIPS, z = s.z - Math.cos(s.facing) * HIPS; return { ...s, pose: 'lie', at: [x, z], x, z }; };

  const busy = () => motion.act?.name || motion.act?.link || motion.hold || motion.live;
  const lie = {
    go() { if (!next?.path) return; from = next.path; lie.now = from.at(-1); way = next.way; wanted = lie.now.key; over = 0; next = null; },
    turn() {
      if (ways.length < 2 || !lie.now || lie.w < 1 || next || over !== null || busy()) return false; const { bed, key } = lie.now; if (!spot || spot.beside || spot.above) return false;
      const to = (way + 1) % ways.length, name = to ? `${way ? key.slice(0, key.lastIndexOf(',')) : key},${to}` : key.slice(0, key.lastIndexOf(',')); next = { way: to, run: turnOver(spot, bed, name, ways[to]) }; return true;
    },
    w: 0, now: null, get back() { return lie.now ? lie.w * smooth(up.set(0, 0, 1).applyQuaternion(lie.now.turns.chest).y, 0, 0.5) : 0; }, get wings() { return lie.now ? smooth(lie.w, 0, 0.45) * (0.5 + 0.36 * smooth(up.set(0, 0, 1).applyQuaternion(lie.now.turns.chest).y, 0, 0.5)) : 0; }, get key() { return wanted; }, get turning() { return over; }, get next() { return next?.path ? next.path.at(-1) : null; }, get body() { return body; },
    apply(seat, dt) {
      const place = seat?.roll !== undefined ? null : seat?.pose === 'lie' ? seat.place : seat?.flat ? padOf(seat.place) : null, bed = place && motion.ground.bed?.(place);
      if (!bed || !bed.H) { job = wanted = null; lie.now = next = from = over = null; lie.w = way = 0; return; }
      spot = place; const first = keyOf(place, bed), key = way ? `${first},${way}` : first; if (wanted !== key) { wanted = first; way = 0; next = from = over = null; lie.now = null; lie.w = 0; job = work(place, bed, first, lies); }
      if (next && (seat.up || busy())) next = null; if (next?.run) { let out = null; const { run } = next; if (piece({ next: () => { const r = run.next(); if (r.done) out = r.value; return r; } })) { next.run = null; next.path = out; } }
      if (job) { let out = null; const run = job; if (piece({ next: () => { const r = run.next(); if (r.done) out = r.value; return r; } })) { lie.now = out; job = null; } }
      if (!lie.now) return; if (seat.up) lie.w = Math.min(lie.w, smooth(seat.share, ...UP)); else if (seat.share > FROM) lie.w = Math.min(1, lie.w + dt / LET); if (!lie.w) return;
      if (over !== null) { over = Math.min(1, over + dt / OVER); air = Math.max(0, air - dt); const at = smooth(over) * (from.length - 1), i = Math.min(from.length - 2, Math.floor(at)); take(place, smooth(lie.w), air, from[i]); take(place, (at - i) * smooth(lie.w), air, from[i + 1]); t += dt; if (over === 1) { from = over = null; air = t = 0; } return; }
      if (lie.w < 1) { air = Math.max(0, air - dt); if (!air) t = 0; } else { air = Math.min(1, air + dt / 3); t += dt; } take(place, smooth(lie.w), air);
    },
    fingers(dt) {
      const other = busy(); if (!lie.now || other) { bent = Math.max(0, bent - dt); if (!bent || other || !grip) return; }
      if (!grip) { const f = fingersOf(motion); if (!f) return; grip = createGrip(f, motion.size); } if (lie.now) bent = 1;
      for (const s of 'LR') { const n = lie.now && grip.palm(s)[2]; if (n) open[s] = clamp(up.copy(n).applyQuaternion(lie.now.turns['hand' + s]).y) * OPEN; grip.free(s, open[s], lie.w, dt); }
    },
    strike(o = lie.now) { if (wanted && o) take(o.bed.seat, 1, 0, o); },
  };
  function take(place, w, air, o = lie.now) {
    breathe(o, air); group.updateMatrix();
    // The hips in the frame of the figure, whose parent is the house, or its size for models that players bring.
    qf.setFromAxisAngle(Y, place.facing); here.copy(o.hips).applyQuaternion(qf); here.x += place.x; here.y += place.y ; here.z += place.z; q2.copy(group.quaternion).invert(); here.sub(group.position).applyQuaternion(q2);
    bones.hips.position.lerp(here, w); for (const n of own) { const to = TREE[n] ? /^(spine|chest|neck|head)$/.test(n) ? turned[n] : o.own[n] : q.copy(q2).multiply(qf).multiply(o.own.hips); if (w === 1) bones[n].quaternion.copy(to); else bones[n].quaternion.slerp(to, w); }
  }
  return lie;
}
