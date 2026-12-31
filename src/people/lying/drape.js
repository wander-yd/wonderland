// 躺下時，裙子、外套下擺和寬袖順著重力落在腿上和床上，不再撐著站立時的形狀。
// What hangs falls: skirts, hems and wide cuffs of somebody who lies come to rest on the legs and on the bed. One rule for every net of bones: a skirt is columns that hang from the hips (skirt0_1 ...),
// a hem a ring of single flaps (hem0 ...), a cuff two bones in a row (cuffL0, cuffL1). It begins from the shape they have now.
//
//   const list = yield* drape({ bones, at, tips, group }, still, floor)      floor(x, z) => how high the pressed bed is, in the world. Puts what it found into `still`, too
//     list: [{ bone, position, quaternion }], each seen from the bone before it
import * as THREE from 'three';
import { smooth } from '../../maths.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), ONE = V(1, 1, 1), ROUNDS = 90, BEND = 50;
// 可以改：WRIST 是寬袖在手腕和中間最多折多少（弧度）。KEEP 是裙子、厚下擺留住原本形狀多少。
const WRIST = [0.8, 0.9], KEEP = { skirt: 0.012, hem: 0.1 };

export function* drape({ bones, at, tips, group }, still, floor) {
  const size = at.head.y / 1.45, done = [], m = new THREE.Matrix4(), v = V(), q = Q(), spot = n => still.spot(bones[n], V());
  const put = (bone, position, quaternion) => { done.push({ bone, position, quaternion }); still.put(bone, new THREE.Matrix4().multiplyMatrices(still.at(bone.parent), m.compose(position, quaternion, ONE))); };
  const skirt = []; for (let c = 0; bones[`skirt${c}_1`]; c++) { const col = []; for (let i = 1; bones[`skirt${c}_${i}`]; i++) col.push(`skirt${c}_${i}`); skirt.push(col); } const hem = []; for (let c = 0; bones['hem' + c]; c++) hem.push('hem' + c);
  const legs = []; for (const s of 'LR') { legs.push(['upperLeg', 'lowerLeg', 0.078, 0.058], ['lowerLeg', 'foot', 0.056, 0.046]); if (bones['toe' + s]) legs.push(['foot', 'toe', 0.046, 0.04]); }
  const caps = legs.map(([a, b, r0, r1], i) => { const s = i < legs.length / 2 ? 'L' : 'R', from = spot(a + s), way = spot(b + s).sub(from); const up = at[a + s].clone().sub(at.hips).applyMatrix4(still.at(bones.hips)), down = at[b + s].clone().sub(at.hips).applyMatrix4(still.at(bones.hips)).sub(up); return { from: from.clone(), way: way.clone(), first: [up, down], last: [from, way], long: way.lengthSq(), r0: r0 * size, r1: r1 * size }; }), hip = spot('hips'), hipQ = still.turn(bones.hips), hipIn = hipQ.clone().invert();
  if (skirt.length > 2 || hem.length > 2) yield* measure();
  yield; for (const s of 'LR') cuff('cuff' + s + '0', 'cuff' + s + '1'); yield; if (skirt.length > 2) yield* net(); if (hem.length > 2) yield* ring(); return done;

  // How thick each piece of a leg is with what is worn on it, near its upper and near its lower end: nine points of ten lie within.
  function* measure() {
    const far = caps.map(() => [[], []]), list = []; group.traverse(o => { if (o.isSkinnedMesh && o.visible && !/^(ink|hair|inner|glow|halo|wing|flow|ribbon)/.test(o.name)) list.push(o); });
    const names = legs.map(([a], i) => a + (i < legs.length / 2 ? 'L' : 'R')), ends = legs.map(([, b], i) => b + (i < legs.length / 2 ? 'L' : 'R'));
    for (const o of list) { const { position: X, skinIndex: I, skinWeight: W } = o.geometry.attributes, which = o.skeleton.bones.map(b => names.indexOf(b.name)); for (let i = 0; i < X.count; i += 2) { if (i % 4000 === 3998) yield; const c = which[I.getX(i)]; if (!(c >= 0) || W.getX(i) < 0.6) continue; const from = at[names[c]], way = v.copy(at[ends[c]]).sub(from), l = way.lengthSq(), x = X.getX(i) - from.x, y = X.getY(i) - from.y, z = X.getZ(i) - from.z, t = (x * way.x + y * way.y + z * way.z) / l; if (t < 0.05 || t > 0.95) continue; far[c][t < 0.5 ? 0 : 1].push(Math.hypot(x - way.x * t, y - way.y * t, z - way.z * t)); } yield; }
    caps.forEach((c, i) => { const [p, q] = far[i].map(l => l.sort((a, b) => a - b)[Math.floor(l.length * 0.9)]); if (p > c.r0 * 0.6) c.r0 = Math.min(p, c.r0 * 1.5); if (q > c.r1 * 0.6) c.r1 = Math.min(q, c.r1 * 1.5); });
  }

  // Knots in the world: they fall, keep their distances, and stay out of the legs, the hips and the bed.
  function* relax(P, free, links, keep, thin, middles) {
    const start = P.map(p => p.clone()), d = V(), mid = V(), off = V();
    const out = (p, r, move) => { for (const c of caps) { const t = Math.min(1, Math.max(0, v.copy(p).sub(c.from).dot(c.way) / c.long)), R = c.r0 + (c.r1 - c.r0) * t + r; off.copy(p).sub(c.from).addScaledVector(c.way, -t); const n = off.length(); if (n < R) move(off.multiplyScalar((R - n) / (n || 1))); } };
    for (let r = 0; r < ROUNDS; r++) {
      // The legs go from standing to where they lie, and take the cloth along: each side of it stays on its own side of them.
      const t = smooth((r + 1) / BEND); for (const c of caps) { c.from.lerpVectors(c.first[0], c.last[0], t); c.way.lerpVectors(c.first[1], c.last[1], t); c.long = c.way.lengthSq(); }
      yield; for (let i = 0; i < P.length; i++) if (free[i]) { P[i].y -= 0.006 * (1 - r / ROUNDS * 0.6); P[i].lerp(start[i], keep); }
      for (let k = 0; k < 4; k++) {
        for (const [a, b, l, least] of links) { d.copy(P[b]).sub(P[a]); const n = d.length() || 1e-6, want = n > l ? l : n < l * least ? l * least : n; if (want === n) continue; const s = (n - want) / n, w = free[a] ? free[b] ? 0.5 : 1 : 0; P[a].addScaledVector(d, s * w); if (free[b]) P[b].addScaledVector(d, -s * (1 - w)); }
        if (middles) for (const [a, b] of links) if (free[a] || free[b]) { mid.copy(P[a]).add(P[b]).multiplyScalar(0.5); out(mid, thin * 0.8, o => { if (free[a]) P[a].add(o); if (free[b]) P[b].add(o); mid.add(o); }); }      // between two knots the cloth is straight, so its middle stays out of the legs as well
        for (let i = 0; i < P.length; i++) {
          if (!free[i]) continue; const p = P[i]; out(p, thin, o => p.add(o));
          v.copy(p).sub(hip).applyQuaternion(hipIn); const e = (Math.abs(v.x) / (0.135 * size + thin)) ** 2.6 + (Math.abs(v.y + 0.02 * size) / (0.115 * size)) ** 2.6 + (Math.abs(v.z) / ((v.z > 0 ? 0.085 : 0.115) * size + thin)) ** 2.6; if (e < 1 && e > 1e-6) { const s = e ** (-1 / 2.6); v.x *= s; v.z *= s; p.copy(v.applyQuaternion(hipQ).add(hip)); }      // the hips as a rounded box
          const y = floor(p.x, p.z) + 0.006; if (p.y < y) p.y = y;
        }
      }
    }
  }
  function* net() {
    const C = skirt.length, R = skirt[0].length, id = (c, i) => (c + C) % C * (R + 1) + i, H = still.at(bones.hips), P = [], free = [], links = [];
    const rest = skirt.map(col => { const p = col.map(b => at[b].clone().sub(at.hips)); return [p[0].clone().addScaledVector(p[1]?.clone().sub(p[0]) ?? V(0, -0.1, 0), -1.1), ...p]; });
    const basis = (net, c, i) => { const down = net[c][Math.min(i + 1, R)].clone().sub(net[c][i - 1]).normalize(), side = net[(c + 1) % C][i].clone().sub(net[(c + C - 1) % C][i]), out = V().crossVectors(down, side).normalize(); side.crossVectors(out, down).normalize(); return Q().setFromRotationMatrix(m.makeBasis(side, out, down)); };
    for (let c = 0; c < C; c++) for (let i = 0; i <= R; i++) { P.push((i ? v.setFromMatrixPosition(still.at(bones[skirt[c][i - 1]])).clone() : rest[c][0].clone().applyMatrix4(H))); free.push(i > 0); }      // the upper ends stay at the waist
    for (let c = 0; c < C; c++) for (let i = 1; i <= R; i++) { links.push([id(c, i - 1), id(c, i), rest[c][i - 1].distanceTo(rest[c][i]), 0.94], [id(c, i), id(c + 1, i), rest[c][i].distanceTo(rest[(c + 1) % C][i]) * 1.02, 0.35]); for (const k of i > 2 ? [i - 2, 0] : i > 1 ? [0] : []) links.push([id(c, k), id(c, i), rest[c][k].distanceTo(rest[c][i]), k ? 0.8 : 0.93]); }      // it bends, but does not ride up
    yield* relax(P, free, links, KEEP.skirt, 0.012, true); const into = H.clone().invert(), now = skirt.map((_, c) => Array.from({ length: R + 1 }, (_, i) => P[id(c, i)].applyMatrix4(into)));
    // Neighbours turn alike, so that light and shade run evenly over the pleats.
    let turn = now.map((_, c) => now[c].map((_, i) => i ? basis(now, c, i).multiply(basis(rest, c, i).invert()) : null));
    for (let r = 0; r < 2; r++) turn = turn.map((col, c) => col.map((o, i) => { if (!i) return null; const s = [o.x * 2, o.y * 2, o.z * 2, o.w * 2]; for (const t of [turn[(c + 1) % C][i], turn[(c + C - 1) % C][i], col[i - 1], col[i + 1]]) if (t) { const k = t.dot(o) < 0 ? -1 : 1; s[0] += t.x * k; s[1] += t.y * k; s[2] += t.z * k; s[3] += t.w * k; } return Q().set(...s).normalize(); }));
    for (let c = 0; c < C; c++) for (let i = 1; i <= R; i++) put(bones[skirt[c][i - 1]], now[c][i].clone(), turn[c][i]);
  }
  function* ring() {
    const C = hem.length, P = [], free = [], links = [], long = hem.map(n => tips[n]?.clone().sub(at[n])); if (long.some(l => !l)) return;
    hem.forEach((n, c) => { P.push(spot(n), long[c].clone().applyMatrix4(still.at(bones[n]))); free.push(false, true); });
    hem.forEach((n, c) => { const d = (c + 1) % C; links.push([2 * c, 2 * c + 1, long[c].length(), 0.97], [2 * c + 1, 2 * d + 1, tips[n].distanceTo(tips[hem[d]]) * 1.02, 0.35]); });
    yield* relax(P, free, links, KEEP.hem, 0.01, false);      // a thick hem keeps most of its shape
    hem.forEach((n, c) => { const b = bones[n], way = P[2 * c + 1].sub(P[2 * c]).normalize().applyQuaternion(still.turn(b.parent, q).invert()); put(b, b.position.clone(), Q().setFromUnitVectors(long[c].clone().normalize(), way)); });
  }
  // The two bones of a cuff and the furthest point of their cloth.
  function cuff(a, b) {
    if (!bones[a] || !bones[b]) return; let far = null, most = 0;
    group.traverse(o => { if (!o.isSkinnedMesh || !o.visible || /^(ink|hair|glow|halo)/.test(o.name)) return; const { position: X, skinIndex: I, skinWeight: W } = o.geometry.attributes, k = o.skeleton.bones.indexOf(bones[b]); for (let i = 0; i < X.count; i++) for (let j = 0; j < 4; j++) if (I.getComponent(i, j) === k && W.getComponent(i, j) > 0.5) { const d = v.fromBufferAttribute(X, i).distanceTo(at[b]); if (d > most) { most = d; far = v.clone(); } } }); if (!far) return;
    const pq = still.turn(bones[a].parent), u1 = at[b].clone().sub(at[a]).applyQuaternion(pq), u2 = far.sub(at[b]).applyQuaternion(pq), l1 = u1.length(), l2 = u2.length(), p0 = still.spot(bones[a], V()), p1 = p0.clone().add(u1), p2 = p1.clone().add(u2);
    for (let r = 0; r < 80; r++) { p1.y -= 0.004; p2.y -= 0.006; for (let k = 0; k < 4; k++) { p1.sub(p0).setLength(l1).add(p0); p2.sub(p1).setLength(l2).add(p1); p1.y = Math.max(p1.y, floor(p1.x, p1.z) + 0.02); p2.y = Math.max(p2.y, floor(p2.x, p2.z) + 0.008); } }
    // No further than sewn cloth lets it.
    const turn = (from, to, most) => { const t = Q().setFromUnitVectors(from.clone().normalize(), to.clone().normalize()), a = 2 * Math.acos(Math.min(1, Math.abs(t.w))); return a > most ? Q().slerp(t, most / a) : t; }, one = turn(u1, p1.clone().sub(p0), WRIST[0]), two = turn(u2.clone().applyQuaternion(one), p2.clone().sub(p1), WRIST[1]), after = one.clone().multiply(pq);
    put(bones[a], bones[a].position.clone(), pq.clone().invert().multiply(after)); put(bones[b], bones[b].position.clone(), after.clone().invert().multiply(two).multiply(after));
  }
}
