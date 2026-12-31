// 貼在身上的手：身體動了，手跟着貼住的地方走。
// A hand that was let go lying on the body stays on it when the rest of the body moves.
//
// A stuck hand: { on, at, n, p, q, turn }. on: the joint whose piece of the body it lies on. at, n: the touched point and the way out of
// the body there; p, q: where the wrist is and how the hand is turned, all four in the frame of that joint. turn: how far the elbow is turned.
// Lengths are shares of the person's size. A figure holds them as { handL, handR }, either of which may be missing.
//
//   record(body, side, on, point, normal)   what to hold on to, from the pose as it is; point and normal in the figure's frame
//   arrived(body, side, point, lifted)      whether a hand laid there got there
//   again(body, side, stick)                the same place, the hand as it is now (after a turn or a slider)
//   solve(body, side, stick)                puts the hand back; false when the arm can't get there, and then nothing is changed
//   follow(held, mover)                     once a frame while posing: keeps the stuck hands on a body that has moved
//   mirror(stick), readStick(value), spotOf(body, stick)
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();

// 可以改：手臂不夠長時，差多少（公尺）以內還肯伸肩膀去夠；碰到的地方離皮膚超過 LOOSE 公尺就放開。
const STRETCH = 0.05, LOOSE = 0.01;
const sizeOf = body => body.at.hips.y / 0.92;
// Where the joint is that a hand lies on. Every place that asks goes through here, so that it can later be somebody else's (who).
const pieceOf = (body, stick) => ({ P: body.P[stick.on], W: body.W[stick.on] });
export const spotOf = (body, stick) => { const { P, W } = pieceOf(body, stick); return V(...stick.at).multiplyScalar(sizeOf(body)).applyQuaternion(W).add(P); };
// The place of the hand that touches, seen from the wrist.
const grip = (body, stick) => V(...stick.at).sub(V(...stick.p)).multiplyScalar(sizeOf(body)).applyQuaternion(Q().fromArray(stick.q).invert());
const miss = (body, side, stick) => grip(body, stick).applyQuaternion(body.W['hand' + side]).add(body.P['hand' + side]).distanceTo(spotOf(body, stick));

// The same place, held as the hand is now, however far a turn took it.
export function hold(body, side, stick) {
  const { P, W } = pieceOf(body, stick), back = W.clone().invert(), size = sizeOf(body);
  return { ...stick, p: body.P['hand' + side].clone().sub(P).applyQuaternion(back).divideScalar(size).toArray(), q: back.multiply(body.W['hand' + side]).toArray(), turn: body.sliders('elbow' + side)[1].get() };
}
export function record(body, side, on, point, normal) {
  if (!body.P[on]) return null; const back = body.W[on].clone().invert(), size = sizeOf(body);
  return hold(body, side, { on, at: point.clone().sub(body.P[on]).applyQuaternion(back).divideScalar(size).toArray(), n: normal.clone().applyQuaternion(back).normalize().toArray() });
}
// 可以改：HAND 是手腕到指尖大約多長（公尺），貼住的那一點離手腕最多這麼遠；SLACK 是轉過手腕後可以再差多少還算貼着。
const HAND = 0.18, SLACK = 0.05;
// Whether a hand that was laid on `point` got there: no further from it than a hand is long, and what a thick sleeve lifted it (lifted, metres).
export const arrived = (body, side, point, lifted = 0) => body.P['hand' + side].distanceTo(point) <= HAND * sizeOf(body) + lifted;
// A hand that makes a sign (two fingers up, a thumb, a ring, a pointing finger) and comes to the face doesn't lie over the eye:
// its fingers point up and away from the nose. point, normal: the touched place, in the figure's frame.
const SIGNS = /^(point|two|good|ok)/, FACE = /^(head|neck)$/;
export function beside(body, mover, side, on, shape, normal) {
  if (!FACE.test(on) || !SIGNS.test(shape ?? '') || !mover.palms) return false;
  mover.wrist(side, mover.layOn(side, normal.clone().negate(), V(side === 'L' ? 0.4 : -0.4, 1, 0).applyQuaternion(body.W.head))); return true;
}
// Null when the hand is no longer about as near the place as when it was held: what a thick sleeve lifts it counts.
export const again = (body, side, stick) => body.P['hand' + side].distanceTo(spotOf(body, stick)) < (V(...stick.at).distanceTo(V(...stick.p)) + SLACK) * sizeOf(body) ? hold(body, side, stick) : null;

// The wrist, within what a wrist can do.
function turnWrist(body, side, world) {
  const id = 'hand' + side; body.q[id].copy(body.W['lowerArm' + side]).invert().multiply(world); body.paste(body.copy());
  const now = Object.fromEntries(body.sliders(id).map(a => [a.key, a.get()])); for (const a of body.sliders(id)) a.set(now[a.key]);
}
export function solve(body, side, stick) {
  const id = 'hand' + side, size = sizeOf(body), { at } = body, start = body.copy(), spot = spotOf(body, stick), own = grip(body, stick);
  const { P, W } = pieceOf(body, stick), world = W.clone().multiply(Q().fromArray(stick.q)), to = V(...stick.p).multiplyScalar(size).applyQuaternion(W).add(P);
  const reach = at['lowerArm' + side].distanceTo(at['upperArm' + side]) + at[id].distanceTo(at['lowerArm' + side]);
  if (body.P['upperArm' + side].distanceTo(to) - reach > STRETCH * size) return false;
  // With the elbow as remembered first. A wrist that is at its limit can't keep its turn: then the elbow goes where the place is still reached.
  let best = Infinity, kept = null;
  for (const more of [0, -25, 25, -50, 50, -80]) {
    const aim = to.clone();
    for (let i = 0; i < 8; i++) {
      body.reach(side, aim);
      // A little short: the shoulder goes with it.
      const short = body.P[id].distanceTo(aim);
      if (short > 0.004) {
        const s = 'shoulder' + side, from = body.P['upperArm' + side].clone().sub(body.P[s]), way = aim.clone().sub(body.P[id]), next = from.clone().addScaledVector(way.normalize(), Math.min(short, 0.035 * size));
        const by = Q().setFromUnitVectors(from.normalize(), next.normalize()), parent = body.W.chest; body.q[s].premultiply(parent.clone().invert().multiply(by).multiply(parent)); body.paste(body.copy());
        body.reach(side, aim);
      }
      body.sliders('elbow' + side)[1].set(stick.turn + more); turnWrist(body, side, world);
      const off = own.clone().applyQuaternion(body.W[id]).add(body.P[id]).sub(spot), far = off.length(); if (far < best) { best = far; kept = body.copy(); }
      if (far < 0.003) break; aim.addScaledVector(off, -0.6);
    }
    if (best <= LOOSE * size) break; body.paste(start);
  }
  if (best <= LOOSE * size) { body.paste(kept); return true; }
  body.paste(start); return false;
}

// Every joint, so that any change is seen, also a pull that puts the arm back where it was when the pull began.
const stamp = body => body.joints.map(n => body.q[n].toArray().map(v => v.toFixed(4)).join()).join() + body.hip.toArray().map(v => v.toFixed(4)).join();
// Back onto the skin after other clothes or another figure: out of it, or in until it is met.
function surface(body, mover, side, stick) {
  const spot = spotOf(body, stick), n = V(...stick.n).applyQuaternion(pieceOf(body, stick).W), own = 'arm' + side, inside = mover.gap(spot, own) < 0;
  for (let i = 0; i < 50 && mover.gap(spot, own) < 0 === inside; i++) spot.addScaledVector(n, inside ? 0.002 : -0.002);
  return { p: spot, n };
}
export function follow(held, mover = null) {
  const { body, stick } = held; if (!stick || held.player) return;
  const sides = ['L', 'R'].filter(s => stick['hand' + s]); const fresh = held.stuckOn && held.stuckOn !== body;
  if (held.stuckOn === body && held.stuckAt === stamp(body)) return;
  // A hand on the other arm is done after that arm.
  for (const s of sides.sort((a, b) => /Arm/.test(stick['hand' + a].on) - /Arm/.test(stick['hand' + b].on))) {
    const st = stick['hand' + s], id = 'hand' + s;
    if (!fresh && miss(body, s, st) <= LOOSE * sizeOf(body)) continue;
    if (!solve(body, s, st)) { delete stick[id]; continue; }
    if (mover && (fresh || mover.sunk(s) > 0.006)) {
      const on = fresh ? surface(body, mover, s, st) : { p: spotOf(body, st), n: V(...st.n).applyQuaternion(pieceOf(body, st).W) };
      const solved = body.copy(); mover.touch(id, body.copy(), { p: on.p, n: on.n, way: on.n.clone().negate() }, grip(body, st));
      const next = fresh ? record(body, s, st.on, on.p, on.n) : again(body, s, st); if (next) stick[id] = next; else body.paste(solved);
    }
  }
  held.stuckOn = body; held.stuckAt = stamp(body);
  if (!stick.handL && !stick.handR) held.stick = null;
}

const flipped = n => /[LR]$/.test(n) ? n.slice(0, -1) + (n.endsWith('L') ? 'R' : 'L') : n;
const one = s => s && { ...s, on: flipped(s.on), at: [-s.at[0], s.at[1], s.at[2]], n: [-s.n[0], s.n[1], s.n[2]], p: [-s.p[0], s.p[1], s.p[2]], q: [s.q[0], -s.q[1], -s.q[2], s.q[3]] };
// The same, left for right.
export function mirror(stick) { if (!stick) return null; const out = {}; if (stick.handL) out.handR = one(stick.handL); if (stick.handR) out.handL = one(stick.handR); return out; }

// What another version may have written: anything that can't be used is left out.
const numbers = (v, n) => Array.isArray(v) && v.length === n && v.every(Number.isFinite);
const good = s => !!s && typeof s.on === 'string' && /^(hips|spine|chest|neck|head|(upperArm|lowerArm|upperLeg|lowerLeg)[LR])$/.test(s.on) && numbers(s.at, 3) && numbers(s.n, 3) && numbers(s.p, 3) && numbers(s.q, 4) && Math.hypot(...s.q) > 0.5 && Number.isFinite(s.turn);
export function readStick(v) { const out = {}; for (const id of ['handL', 'handR']) if (good(v?.[id])) out[id] = v[id]; return out.handL || out.handR ? out : null; }
