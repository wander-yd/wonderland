// 頭髮和飾品的擺動。
// Loose things that swing: hair, the charm, the purple extension. The same rule as VRM "spring bones":
// each bone's tip keeps going, is pulled back towards its place, falls a little, and stays at its own length.
import * as THREE from 'three';
import { divide } from './strands.js';
import { WAYS } from './guard.js';
import { clamp } from '../maths.js';
const STEP = 1 / 60;
// 可以改：PACE 是走路跑步速度穩定時，頭髮跟著身體走多少（0 到 1）；越小越往後飄。GIVE 是擺到限度的幾成就開始變慢，1 是硬硬地停住。
// AFTER 是起跑和停下以後，頭髮還跟著原來的速度多久（秒）；太久頭髮會停在前面不回來。NEAR 是短髮可以比原本的位置貼近頭多少，1 是一點也不行。
export const PACE = 0.85, GIVE = 0.45, AFTER = 0.18, NEAR = 1;
// 可以改：有人拈起一束頭髮時，旁邊多遠以內的頭髮會一起過來一點（公尺），幾秒完全到手裏。
const BESIDE = 0.05, TAKES = 0.35;
// 可以改：濕頭髮多重（fall）、擺動多快停下來（drag）。
export const WET = { fall: 1.2, drag: 0.2 };

// chains: lists of { names, stiff, drag, fall, sway, keep, along } from the root down. keep(point, i) may move a point out of the way.
// limit: how far it may swing from its place, in radians, or a function of the way that place points now.
// Hair (hair: true) slows down softly before its limit, goes along with a steady pace, and swings when that pace changes. A strand of one bone gets more (strands.js), unless it is a curl that has to keep its shape (whole: true),
// and it lies on the head: it swings outward and sideways, never closer to the middle of the head than it was modelled. pace: another PACE for this chain.
// side: a strand as wide as a fringe goes only so far sideways, as a share of its distance from the middle, or its edge would go into the cheek.
// away: put away while its wearer lies under a blanket, such as a bag.
// along: the share of the body's own movement it simply goes along with, 0 to 1, so that long hair does not stand out behind a walker.
// take(name, far, at): somebody has the lock this bone belongs to between their fingers, `far` metres down from where it begins, and holds it at that point of the room. What is above goes there, what is below hangs, and locks right beside it come along a little. Gives false when that hair doesn't move. take(null) lets go.
export function createSprings(fig, chains) {
  const { bones, at, tips } = fig, single = chains.filter(c => c.hair && !c.whole && c.names.length === 1 && bones[c.names[0]]), parted = single.length ? divide(fig, single.map(c => c.names[0])) : {};
  for (const c of single) { c.names = parted[c.names[0]]; c.skull = bones[c.names[0]].parent; }
  // Which way is out of the head for this point, and how far out it lies.
  const outward = (p, o) => { const out = new THREE.Vector3(p.x - o.x, 0, p.z - o.z), off = out.length() * NEAR; return { out: out.normalize(), off }; };
  const all = [], q = new THREE.Quaternion(), pq = new THREE.Quaternion(), v = new THREE.Vector3(), w = new THREE.Vector3(), root = new THREE.Vector3(), next = new THREE.Vector3(), was = new THREE.Vector3(), s = new THREE.Vector3();
  for (const c of chains) c.names.forEach((n, i) => {
    const end = tips[n] ?? at[c.names[i + 1]], axis = end.clone().sub(at[n]), long = axis.length(); axis.normalize();
    all.push({ c, i, bone: bones[n], axis, long, now: new THREE.Vector3(), was: new THREE.Vector3(), root: new THREE.Vector3(), pace: new THREE.Vector3(), ...(c.skull && outward(end, at[c.skull.name])) });
  });
  // Which way a parent points in the room is worked out once a picture for bones that do not swing (many strands hang from one head), and follows from the bone above for the others.
  const own = new Map(all.map(b => [b.bone, b])), still = new Map(); let shot = 0; for (const b of all) b.turn = new THREE.Quaternion();
  const parent = p => { if (!still.has(p)) still.set(p, { q: new THREE.Quaternion(), back: new THREE.Matrix4(), shot: -1, backShot: -1 }); return still.get(p); };
  const link = live => { for (const b of all) { const p = b.bone.parent, o = own.get(p); b.above = o && live.includes(o) ? o : null; b.held = b.above ? null : parent(p); if (b.c.skull) b.skull = parent(b.c.skull); } }; link(all);
  for (const c of chains) { let far = 0; for (const b of all) if (b.c === c) { b.from = far; far += b.long; } }
  let grip = null, wet = 0, time = 0, fresh = true, h = STEP, last = STEP, share = 1, much = 1, part = 1, live = all, basin = null, guard = null, rug = null;
  for (const c of chains) c.long = c.hair || /^(back|lock|wisp|braid|ext)/.test(c.names[0]);
  function place(b) {
    if (b.above) pq.copy(b.above.turn); else { if (b.held.shot !== shot) { b.held.shot = shot; b.bone.parent.matrixWorld.decompose(v, b.held.q, s); } pq.copy(b.held.q); }
    root.copy(b.bone.position).applyMatrix4(b.bone.parent.matrixWorld); return w.copy(b.axis).applyQuaternion(pq);
  }
  function aim(b) { b.bone.quaternion.setFromUnitVectors(b.axis, v.copy(b.now).sub(root).normalize().applyQuaternion(q.copy(pq).invert())); b.turn.copy(pq).multiply(b.bone.quaternion); b.bone.updateMatrix(); b.bone.matrixWorld.multiplyMatrices(b.bone.parent.matrixWorld, b.bone.matrix); }
  // Swung further than `from`, it is slowed down, and `most` is never passed.
  function turnBack(b, rest, from, most) {
    v.copy(next).sub(root).normalize(); const a = v.angleTo(rest); if (a <= from) return; const to = most > from ? from + (most - from) * Math.tanh((a - from) / (most - from)) : most;
    v.lerp(rest, 1 - to / a).normalize(); next.copy(root).addScaledVector(v, b.long);
  }
  // Half lying or lying, the back rests on something. Its plane goes on behind the neck, and hair stays on this side of it.
  const plane = { n: new THREE.Vector3(), o: new THREE.Vector3() };
  function lean(chest) {
    const t = guard?.tubes.find(t => t.name === 'chest'); if (!t) return null; const back = Math.max(...Array.from({ length: t.wide.length / WAYS }, (_, i) => t.wide[i * WAYS + WAYS / 2]));
    plane.n.set(0, 0, 1).transformDirection(chest.matrixWorld); plane.o.setFromMatrixPosition(chest.matrixWorld).addScaledVector(plane.n, -back); return plane;
  }
  function onto() { const d = v.copy(next).sub(rug.o).dot(rug.n); if (d < 0) next.addScaledVector(rug.n, -d); }
  function onSkull(b) {
    const m = b.c.skull.matrixWorld; if (b.skull.backShot !== shot) { b.skull.backShot = shot; b.skull.back.copy(m).invert(); } v.copy(next).applyMatrix4(b.skull.back); const d = Math.min(0, v.x * b.out.x + v.z * b.out.z - b.off), side = v.x * b.out.z - v.z * b.out.x, over = b.c.side ? side - clamp(side, -b.c.side * b.off, b.c.side * b.off) : 0; if (!d && !over) return;
    v.x -= b.out.x * d + b.out.z * over; v.z -= b.out.z * d - b.out.x * over; next.copy(v.applyMatrix4(m));
  }
  // One step of h seconds, one of `share` in this picture. A picture hardly ever takes a whole number of steps, and the body has already gone all the way when they begin:
  // so what it went is shared out evenly over them, or hair would jerk whenever pictures come unevenly. After a very long picture only `part` of it counts, the rest it is simply carried along.
  function once(b, k) {
    const { c, i } = b, rest = place(b);
    if (share > 1) { if (!i && !k) c.went = (c.went ?? new THREE.Vector3()).copy(root).sub(b.root); const by = k ? -part / share : 1 - part / share; for (const p of [b.now, b.was, b.root]) p.addScaledVector(c.went, by); }
    if (c.hair) { v.copy(root).sub(b.root); b.pace.lerp(v.multiplyScalar(STEP / h), Math.min(1, h / AFTER)); v.copy(root).sub(b.root); const own = c.along ?? 0; v.multiplyScalar(own).addScaledVector(b.pace, Math.max(0, (c.pace ?? PACE) - own) * h / STEP); b.now.add(v); b.was.add(v); }
    else if (c.along) { v.copy(root).sub(b.root).multiplyScalar(c.along); b.now.add(v); b.was.add(v); } b.root.copy(root);
    const slow = 1 - c.drag - wet * WET.drag; next.copy(b.now).addScaledVector(v.copy(b.now).sub(b.was), h === last && h === STEP ? slow : slow ** (h / STEP) * h / last).addScaledVector(rest, c.stiff * much * b.long); next.y -= (c.fall + wet * WET.fall) * much * b.long;
    if (c.sway) { const w = c.sway * (1 - 0.8 * wet) * much * b.long, t = time * 1.3 - i * 0.7; next.x += Math.sin(t) * w; next.z += Math.cos(t * 0.8 + 1) * w; }
    const hold = () => next.sub(root).setLength(b.long).add(root), most = typeof c.limit === 'function' ? c.limit(rest) : c.limit; hold();
    if (most && c.hair) turnBack(b, rest, most * GIVE, most);      // before anything pushes it aside, or it would be pulled back into a sleeve
    if (c.skull) { onSkull(b); hold(); }
    const by = c.long ? guard : null; let free = false;      // nothing pushes it: then asking again changes nothing
    if (c.keep || basin || by || rug) for (let r = 0; r < 3 && !free; r++) { was.copy(next); by?.hair(next); c.keep?.(next, i); if (rug && c.long) onto(); if (basin && next.y < basin.top) { next.x = Math.min(basin.x1, Math.max(basin.x0, next.x)); next.z = Math.min(basin.z1, Math.max(basin.z0, next.z)); next.y = Math.max(next.y, basin.y); } free = was.distanceToSquared(next) < 1e-12; if (!free) hold(); }
    if (by && c.hair && !free) { by.hair(next); if (rug) onto(); hold(); }                               // last of all out of the body: what kept it off the clothes may have pushed it into a thigh
    const wide = most * (c.hair ? 1.8 : 1); if (most) turnBack(b, rest, wide, wide);      // hair that lies against a body or a lap may lean further than it swings
    if (grip && b.from < grip.far) { const near = grip.near.get(c) * grip.k; if (near > 0.01) { v.copy(next).sub(root).normalize().lerp(w.copy(grip.at).sub(root).normalize(), near); if (v.lengthSq() > 1e-4) next.copy(root).addScaledVector(v.normalize(), b.long); } }
    b.was.copy(b.now); b.now.copy(next); aim(b);
  }
  // Call after the pose is set and the group's matrices are up to date.
  // seat: where they sit, or null. In a bathtub nothing goes through its sides. chest: the bone whose back rests on something, or null.
  function update(dt, seat = null) {
    shot++; basin = seat?.basin && seat.share > 0.6 ? seat.basin : null; rug = seat?.chest && seat.share > 0.6 ? lean(seat.chest) : null;
    if (fresh) { time = 0; for (const b of live) { const d = place(b); b.now.copy(root).addScaledVector(d, b.long); b.was.copy(b.now); b.root.copy(root); b.pace.set(0, 0, 0); aim(b); } fresh = false; last = STEP; }
    if (dt < 1e-4) { for (const b of live) { place(b); aim(b); } return; }
    const long = Math.min(dt, STEP * 4); part = long / dt; share = Math.max(1, Math.ceil(long / STEP - 0.6)); h = share === 1 && Math.abs(long - STEP) < 1e-6 ? STEP : long / share; much = h * h / STEP;
    if (grip) grip.k = Math.min(1, grip.k + long / TAKES);
    for (let k = 0; k < share; k++) { time += h; for (const b of live) once(b, k); last = h; }
  }
  function take(name, far = 0, at = null) {
    if (!name) { grip = null; return true; } const b = live.find(b => b.bone.name === name); if (!b) return false; if (grip?.c !== b.c) { const o = at0(b.c), near = new Map(chains.map(c => [c, c === b.c ? 1 : c.long && bones[c.names[0]] ? Math.exp(-((at0(c).distanceTo(o) / BESIDE) ** 2)) : 0])); grip = { c: b.c, near, k: 0, at: new THREE.Vector3() }; }
    grip.far = far; grip.at.copy(at); return true;
  }
  const at0 = c => at[c.names[0]];
  // guard: what keeps long hair out of arms and laps (guard.js), or null.
  // They have been held still for a while: they go on from the way they hang now.
  const wake = () => { shot++; for (const b of live) { place(b); b.now.copy(b.axis).applyQuaternion(b.turn.copy(pq).multiply(b.bone.quaternion)).multiplyScalar(b.long).add(root); b.was.copy(b.now); b.root.copy(root); b.pace.set(0, 0, 0); } last = STEP; };
  return { update, wake, reset() { fresh = true; }, all, take, set guard(g) { guard = g; }, set wet(k) { wet = k; },      // wet: 0 to 1, wet hair is heavy and slow
    // What lies under a blanket is put away, because it swings wherever it likes: under(point) says whether the place where a bone begins does. null brings all of it back.
    tuck(under) { for (const b of all) { const k = under && b.c.away || under?.(v.setFromMatrixPosition(b.bone.matrixWorld)) ? 0.001 : 1; if (b.bone.scale.x !== k) { b.bone.scale.setScalar(k); b.bone.updateMatrix(); } } },
    // Which chains still move: a test on the chain, or null for all. The others go back to how they were modeled.
    only(test) { live = test ? all.filter(b => test(b.c)) : all; for (const b of all) if (!live.includes(b)) b.bone.quaternion.identity(); link(live); fresh = true; } };
}
