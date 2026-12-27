// 頭髮和飾品的擺動。
// Loose things that swing: hair, the charm, the purple extension. The same rule as VRM "spring bones":
// each bone's tip keeps going, is pulled back towards its place, falls a little, and stays at its own length.
import * as THREE from 'three';
import { divide } from './strands.js';
import { WAYS } from './guard.js';
const STEP = 1 / 60;
// 可以改：PACE 是走路跑步速度穩定時，頭髮跟著身體走多少（0 到 1）；越小越往後飄。GIVE 是擺到限度的幾成就開始變慢，1 是硬硬地停住。
export const PACE = 0.85, GIVE = 0.45;

// chains: lists of { names, stiff, drag, fall, sway, keep, along } from the root down. keep(point, i) may move a point out of the way.
// limit: how far it may swing from its place, in radians, or a function of the way that place points now.
// Hair (hair: true) slows down softly before its limit, goes along with a steady pace, and swings when that pace changes. A strand of one bone gets more (strands.js).
// along: the share of the body's own movement it simply goes along with, 0 to 1, so that long hair does not stand out behind a walker.
export function createSprings(fig, chains) {
  const { bones, at, tips } = fig, single = chains.filter(c => c.hair && c.names.length === 1 && bones[c.names[0]]), parted = single.length ? divide(fig, single.map(c => c.names[0])) : {};
  for (const c of single) c.names = parted[c.names[0]];
  const all = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), pq = new THREE.Quaternion(), v = new THREE.Vector3(), w = new THREE.Vector3(), root = new THREE.Vector3(), next = new THREE.Vector3(), s = new THREE.Vector3();
  for (const c of chains) c.names.forEach((n, i) => {
    const end = tips[n] ?? at[c.names[i + 1]], axis = end.clone().sub(at[n]), long = axis.length(); axis.normalize();
    all.push({ c, i, bone: bones[n], axis, long, now: new THREE.Vector3(), was: new THREE.Vector3(), root: new THREE.Vector3(), pace: new THREE.Vector3() });
  });
  let left = 0, time = 0, fresh = true, live = all, basin = null, guard = null, rug = null;
  for (const c of chains) c.long = c.hair || /^(back|lock|wisp|braid|ext)/.test(c.names[0]);
  function place(b) { b.bone.parent.matrixWorld.decompose(v, pq, s); root.copy(b.bone.position).applyMatrix4(b.bone.parent.matrixWorld); return w.copy(b.axis).applyQuaternion(pq); }
  function aim(b) { b.bone.quaternion.setFromUnitVectors(b.axis, v.copy(b.now).sub(root).normalize().applyQuaternion(q.copy(pq).invert())); b.bone.updateMatrix(); b.bone.matrixWorld.multiplyMatrices(b.bone.parent.matrixWorld, b.bone.matrix); }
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
  function once(b) {
    const { c, i } = b, rest = place(b);
    if (c.hair) { v.copy(root).sub(b.root); b.pace.lerp(v, STEP / 0.45); const own = c.along ?? 0; v.multiplyScalar(own).addScaledVector(b.pace, Math.max(0, PACE - own)); b.now.add(v); b.was.add(v); }
    else if (c.along) { v.copy(root).sub(b.root).multiplyScalar(c.along); b.now.add(v); b.was.add(v); } b.root.copy(root);
    next.copy(b.now).addScaledVector(v.copy(b.now).sub(b.was), 1 - c.drag).addScaledVector(rest, c.stiff * STEP * b.long); next.y -= c.fall * STEP * b.long;
    if (c.sway) { const k = c.sway * STEP * b.long, t = time * 1.3 - i * 0.7; next.x += Math.sin(t) * k; next.z += Math.cos(t * 0.8 + 1) * k; }
    const hold = () => next.sub(root).setLength(b.long).add(root), most = typeof c.limit === 'function' ? c.limit(rest) : c.limit; hold();
    if (most && c.hair) turnBack(b, rest, most * GIVE, most);      // before anything pushes it aside, or it would be pulled back into a sleeve
    const by = c.long ? guard : null; if (c.keep || basin || by || rug) for (let r = 0; r < 3; r++) { by?.hair(next); c.keep?.(next, i); if (rug && c.hair) onto(); if (basin && next.y < basin.top) { next.x = Math.min(basin.x1, Math.max(basin.x0, next.x)); next.z = Math.min(basin.z1, Math.max(basin.z0, next.z)); next.y = Math.max(next.y, basin.y); } hold(); }
    if (by) { by.hair(next); if (rug && c.hair) onto(); hold(); }                               // last of all out of the body: what kept it off the clothes may have pushed it into a thigh
    const wide = most * (c.hair ? 1.8 : 1); if (most) turnBack(b, rest, wide, wide);      // hair that lies against a body or a lap may lean further than it swings
    b.was.copy(b.now); b.now.copy(next); aim(b);
  }
  // Call after the pose is set and the group's matrices are up to date.
  // seat: where they sit, or null. In a bathtub nothing goes through its sides. chest: the bone whose back rests on something, or null.
  function update(dt, seat = null) {
    basin = seat?.basin && seat.share > 0.6 ? seat.basin : null; rug = seat?.chest && seat.share > 0.6 ? lean(seat.chest) : null;
    if (fresh) { time = 0; for (const b of live) { const d = place(b); b.now.copy(root).addScaledVector(d, b.long); b.was.copy(b.now); b.root.copy(root); b.pace.set(0, 0, 0); aim(b); } fresh = false; left = 0; }
    left = Math.min(left + dt, STEP * 4); let ran = false;
    while (left >= STEP - 1e-6) { left -= STEP; time += STEP; for (const b of live) once(b); ran = true; }
    if (!ran) for (const b of live) { place(b); aim(b); }
  }
  // guard: what keeps long hair out of arms and laps (guard.js), or null.
  return { update, reset() { fresh = true; }, all, set guard(g) { guard = g; },
    // Which chains still move: a test on the chain, or null for all. The others go back to how they were modeled.
    only(test) { live = test ? all.filter(b => test(b.c)) : all; for (const b of all) if (!live.includes(b)) b.bone.quaternion.identity(); fresh = true; } };
}
