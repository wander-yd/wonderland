// 頭髮和飾品的擺動。
// Loose things that swing: hair, the charm, the purple extension. The same rule as VRM "spring bones":
// each bone's tip keeps going, is pulled back towards its place, falls a little, and stays at its own length.
import * as THREE from 'three';
const STEP = 1 / 60;

// chains: lists of { names, stiff, drag, fall, sway, keep, along } from the root down. keep(point, i) may move a point out of the way.
// limit: how far it may swing from its place, in radians, or a function of the way that place points now.
// along: the share of the body's own movement it simply goes along with, 0 to 1, so that long hair does not stand out behind a walker.
export function createSprings({ bones, at, tips }, chains) {
  const all = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), pq = new THREE.Quaternion(), v = new THREE.Vector3(), w = new THREE.Vector3(), root = new THREE.Vector3(), next = new THREE.Vector3(), s = new THREE.Vector3();
  for (const c of chains) c.names.forEach((n, i) => {
    const end = tips[n] ?? at[c.names[i + 1]], axis = end.clone().sub(at[n]), long = axis.length(); axis.normalize();
    all.push({ c, i, bone: bones[n], axis, long, now: new THREE.Vector3(), was: new THREE.Vector3(), root: new THREE.Vector3() });
  });
  let left = 0, time = 0, fresh = true, live = all, basin = null, guard = null;
  for (const c of chains) c.long = c.hair || /^(back|lock|wisp|braid|ext)/.test(c.names[0]);
  function place(b) { b.bone.parent.matrixWorld.decompose(v, pq, s); root.copy(b.bone.position).applyMatrix4(b.bone.parent.matrixWorld); return w.copy(b.axis).applyQuaternion(pq); }
  function aim(b) { b.bone.quaternion.setFromUnitVectors(b.axis, v.copy(b.now).sub(root).normalize().applyQuaternion(q.copy(pq).invert())); b.bone.updateMatrix(); b.bone.matrixWorld.multiplyMatrices(b.bone.parent.matrixWorld, b.bone.matrix); }
  function once(b) {
    const { c, i } = b, rest = place(b);
    if (c.along) { v.copy(root).sub(b.root).multiplyScalar(c.along); b.now.add(v); b.was.add(v); } b.root.copy(root);
    next.copy(b.now).addScaledVector(v.copy(b.now).sub(b.was), 1 - c.drag).addScaledVector(rest, c.stiff * STEP * b.long); next.y -= c.fall * STEP * b.long;
    if (c.sway) { const k = c.sway * STEP * b.long, t = time * 1.3 - i * 0.7; next.x += Math.sin(t) * k; next.z += Math.cos(t * 0.8 + 1) * k; }
    const hold = () => next.sub(root).setLength(b.long).add(root); hold();
    const by = c.long ? guard : null; if (c.keep || basin || by) for (let r = 0; r < 3; r++) { by?.hair(next); c.keep?.(next, i); if (basin && next.y < basin.top) { next.x = Math.min(basin.x1, Math.max(basin.x0, next.x)); next.z = Math.min(basin.z1, Math.max(basin.z0, next.z)); next.y = Math.max(next.y, basin.y); } hold(); }
    const most = typeof c.limit === 'function' ? c.limit(rest) : c.limit;
    if (most) { v.copy(next).sub(root).normalize(); const a = v.angleTo(rest); if (a > most) { v.lerp(rest, 1 - most / a).normalize(); next.copy(root).addScaledVector(v, b.long); } }
    b.was.copy(b.now); b.now.copy(next); aim(b);
  }
  // Call after the pose is set and the group's matrices are up to date.
  // seat: where they sit, or null. In a bathtub nothing goes through its sides.
  function update(dt, seat = null) {
    basin = seat?.basin && seat.share > 0.6 ? seat.basin : null;
    if (fresh) { time = 0; for (const b of live) { const d = place(b); b.now.copy(root).addScaledVector(d, b.long); b.was.copy(b.now); b.root.copy(root); aim(b); } fresh = false; left = 0; }
    left = Math.min(left + dt, STEP * 4); let ran = false;
    while (left >= STEP - 1e-6) { left -= STEP; time += STEP; for (const b of live) once(b); ran = true; }
    if (!ran) for (const b of live) { place(b); aim(b); }
  }
  // guard: what keeps long hair out of arms and laps (guard.js), or null.
  return { update, reset() { fresh = true; }, all, set guard(g) { guard = g; },
    // Which chains still move: a test on the chain, or null for all. The others go back to how they were modeled.
    only(test) { live = test ? all.filter(b => test(b.c)) : all; for (const b of all) if (!live.includes(b)) b.bone.quaternion.identity(); fresh = true; } };
}
