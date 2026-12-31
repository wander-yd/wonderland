// 躺下時，裙子、外套下擺和寬袖順著重力落在腿上和床上，不再撐著站立時的形狀。
// What hangs falls: skirts, hems and wide cuffs of somebody who lies come to rest on the legs and on the bed. One rule for every net of bones: a skirt is columns that hang from the hips (skirt0_1 ...),
// a hem a ring of single flaps (hem0 ...), a cuff two bones in a row (cuffL0, cuffL1). It begins from the shape they have now.
//
//   const list = yield* drape({ bones, at, tips, group }, still, floor)      floor(x, z) => how high the pressed bed is, in the world. Puts what it found into `still`, too
//     list: [{ bone, position, quaternion }], each seen from the bone before it. shapes: gets the clothes that have no bones of their own, for show() of hair.js; still.lies: their points in the world
import * as THREE from 'three';
import { smooth, smoothstep } from '../../maths.js';
import { turnsOf, go, back } from './still.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), ONE = V(1, 1, 1), ROUNDS = 90, BEND = 50, WAYS = 32;
// 可以改：WRIST 是寬袖在手腕和中間最多折多少（弧度）。KEEP 是裙子、厚下擺留住原本形狀多少。
const WRIST = [0.8, 0.9], KEEP = { skirt: 0.012, hem: 0.1 };

export function* drape({ bones, at, tips, group }, still, floor, shapes = []) {
  let trunk = null; const size = at.head.y / 1.45, done = [], m = new THREE.Matrix4(), v = V(), q = Q(), spot = n => still.spot(bones[n], V());
  const put = (bone, position, quaternion) => { done.push({ bone, position, quaternion }); still.put(bone, new THREE.Matrix4().multiplyMatrices(still.at(bone.parent), m.compose(position, quaternion, ONE))); };
  const skirt = []; for (let c = 0; bones[`skirt${c}_1`]; c++) { const col = []; for (let i = 1; bones[`skirt${c}_${i}`]; i++) col.push(`skirt${c}_${i}`); skirt.push(col); } const hem = []; for (let c = 0; bones['hem' + c]; c++) hem.push('hem' + c);
  const legs = []; for (const s of 'LR') { legs.push(['upperLeg', 'lowerLeg', 0.078, 0.058], ['lowerLeg', 'foot', 0.056, 0.046]); if (bones['toe' + s]) legs.push(['foot', 'toe', 0.046, 0.04]); }
  const caps = legs.map(([a, b, r0, r1], i) => { const s = i < legs.length / 2 ? 'L' : 'R', from = spot(a + s), way = spot(b + s).sub(from); const up = at[a + s].clone().sub(at.hips).applyMatrix4(still.at(bones.hips)), down = at[b + s].clone().sub(at.hips).applyMatrix4(still.at(bones.hips)).sub(up); return { from: from.clone(), way: way.clone(), first: [up, down], last: [from, way], long: way.lengthSq(), r0: r0 * size, r1: r1 * size }; }), hip = spot('hips'), hipQ = still.turn(bones.hips), hipIn = hipQ.clone().invert();
  const cloths = []; group.traverse(o => { if (o.isSkinnedMesh && o.visible && o.geometry.attributes.loose && !/^(hem|underhem|ink)$/.test(o.name) && o.geometry.attributes.loose.array.some((l, i) => i % 3 === 0 && l > 0.05)) cloths.push(o); });
  if (skirt.length > 2 || hem.length > 2 || cloths.length) yield* measure();
  yield; for (const s of 'LR') cuff('cuff' + s + '0', 'cuff' + s + '1'); yield; if (skirt.length > 2) yield* own(); if (cloths.length) yield* worn(); if (hem.length > 2) yield* ring(); return done;

  // How thick each piece of a leg is with what is worn on it, near its upper and near its lower end: nine points of ten lie within.
  function* measure() {
    const far = caps.map(() => [[], []]), list = []; group.traverse(o => { if (o.isSkinnedMesh && o.visible && !/^(ink|hair|inner|glow|halo|wing|flow|ribbon)/.test(o.name)) list.push(o); });
    const names = legs.map(([a], i) => a + (i < legs.length / 2 ? 'L' : 'R')), ends = legs.map(([, b], i) => b + (i < legs.length / 2 ? 'L' : 'R'));
    for (const o of list) { const { position: X, skinIndex: I, skinWeight: W } = o.geometry.attributes, which = o.skeleton.bones.map(b => names.indexOf(b.name)); for (let i = 0; i < X.count; i += 2) { if (i % 4000 === 3998) yield; const c = which[I.getX(i)]; if (!(c >= 0) || W.getX(i) < 0.6 || o.geometry.attributes.loose?.getX(i) > 0) continue; const from = at[names[c]], way = v.copy(at[ends[c]]).sub(from), l = way.lengthSq(), x = X.getX(i) - from.x, y = X.getY(i) - from.y, z = X.getZ(i) - from.z, t = (x * way.x + y * way.y + z * way.z) / l; if (t < 0.05 || t > 0.95) continue; far[c][t < 0.5 ? 0 : 1].push(Math.hypot(x - way.x * t, y - way.y * t, z - way.z * t)); } yield; }
    caps.forEach((c, i) => { const [p, q] = far[i].map(l => l.sort((a, b) => a - b)[Math.floor(l.length * 0.9)]); if (p > c.r0 * 0.6) c.r0 = Math.min(p, c.r0 * 1.5); if (q > c.r1 * 0.6) c.r1 = Math.min(q, c.r1 * 1.5); });
  }

  // The belly and what is tucked in: whatever stands inside the skirt stays inside when they lie. For each direction and height how far it reaches from the middle of the hips, as they lie.
  function* belly(rest) {
    const C = rest.length, top = rest[0][0].y, low = -0.02 * size, H = still.at(bones.hips).clone().invert(), turn = (x, z, n) => (Math.atan2(x, z) / Math.PI / 2 * n + n) % n, most = new Map(), o = [0, 0, 0], list = [];
    group.traverse(o => { if (o.isSkinnedMesh && o.visible && !/^(ink|hair|inner)$/.test(o.name)) list.push(o); });
    for (const mesh of list) {
      const { position: X, skinIndex: I, skinWeight: W } = mesh.geometry.attributes, trunk = mesh.skeleton.bones.map(b => /^(hips|spine)$/.test(b.name)), hangs = mesh.skeleton.bones.map(b => /^(skirt|hem)/.test(b.name)); let used = false; for (let i = 0; i < X.count && !used; i += 7) for (let k = 0; k < 4; k++) if (W.getComponent(i, k) > 0.1 && hangs[I.getComponent(i, k)]) used = true; if (used) continue; const mm = yield* turnsOf(mesh, still);
      for (let i = 0; i < X.count; i++) {
        if (i % 3000 === 2999) yield; const x = X.getX(i) - at.hips.x, y = X.getY(i) - at.hips.y, z = X.getZ(i) - at.hips.z; if (y > top || y < low) continue; let w = 0; for (let k = 0; k < 4; k++) if (trunk[I.getComponent(i, k)]) w += W.getComponent(i, k); if (w < 0.6) continue;
        const u = turn(x, z, C), c = Math.floor(u) % C, f = u - Math.floor(u), wide = col => { let j = 1; while (j < col.length - 1 && col[j].y > y) j++; const a = col[j - 1], b = col[j], t = Math.min(1, Math.max(0, (a.y - y) / (a.y - b.y || 1))); return Math.hypot(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t); }; if (Math.hypot(x, z) > wide(rest[c]) * (1 - f) + wide(rest[(c + 1) % C]) * f) continue;
        go(mm, i, X.getX(i), X.getY(i), X.getZ(i), o, 0); v.set(...o).applyMatrix4(H); const k = Math.floor(turn(v.x, v.z, WAYS)) + WAYS * Math.round(v.y / 0.02); most.set(k, Math.max(most.get(k) ?? 0, Math.hypot(v.x, v.z)));
      }
    }
    return p => { const n = Math.hypot(p.x, p.z), c = Math.floor(turn(p.x, p.z, WAYS)), y = Math.round(p.y / 0.02); let far = 0; for (const dy of [-1, 0, 1]) far = Math.max(far, most.get(c + WAYS * (y + dy)) ?? 0); return far > n ? far / (n || 1) : 1; };
  }

  // Knots in the world: they fall, keep their distances, and stay out of the legs, the hips and the bed.
  function* relax(P, free, links, keep, thin, middles, bends = true, sheets = 0) {
    // The side of a skirt that is above stays above the other: pairs of knots of about the same height in it. sheets: knots in a column
    const over = []; if (sheets) for (let a = 0; a < P.length; a++) for (let b = 0; b < P.length; b++) if (Math.abs(a % sheets - b % sheets) < 3 && a % sheets && b % sheets && P[a].y - P[b].y > 0.03) over.push(a, b);
    const start = P.map(p => p.clone()), d = V(), mid = V(), off = V();
    const out = (p, r, move) => { for (const c of caps) { const t = Math.min(1, Math.max(0, v.copy(p).sub(c.from).dot(c.way) / c.long)), R = c.r0 + (c.r1 - c.r0) * t + r; off.copy(p).sub(c.from).addScaledVector(c.way, -t); const n = off.length(); if (n < R) move(off.multiplyScalar((R - n) / (n || 1))); } };
    for (let r = 0; r < ROUNDS; r++) {
      // The legs go from standing to where they lie, and take the cloth along: each side of it stays on its own side of them.
      const t = bends ? smooth((r + 1) / BEND) : 1; for (const c of caps) { c.from.lerpVectors(c.first[0], c.last[0], t); c.way.lerpVectors(c.first[1], c.last[1], t); c.long = c.way.lengthSq(); }
      yield; for (let i = 0; i < P.length; i++) if (free[i]) { P[i].y -= 0.006 * (1 - r / ROUNDS * 0.6); P[i].lerp(start[i], keep); }
      for (let i = 0; i < over.length; i += 2) { const a = P[over[i]], b = P[over[i + 1]], e = Math.min(0.03 - (a.y - b.y), start[over[i]].y - a.y); if (e > 0 && (a.x - b.x) ** 2 + (a.z - b.z) ** 2 < 0.0081) a.y += e; }
      for (let k = 0; k < 4; k++) {
        for (const [a, b, l, least] of links) { d.copy(P[b]).sub(P[a]); const n = d.length() || 1e-6, want = n > l ? l : n < l * least ? l * least : n; if (want === n) continue; const s = (n - want) / n, w = free[a] ? free[b] ? 0.5 : 1 : 0; P[a].addScaledVector(d, s * w); if (free[b]) P[b].addScaledVector(d, -s * (1 - w)); }
        if (middles) for (const [a, b] of links) if (free[a] || free[b]) { mid.copy(P[a]).add(P[b]).multiplyScalar(0.5); out(mid, thin * 0.8, o => { if (free[a]) P[a].add(o); if (free[b]) P[b].add(o); mid.add(o); }); }      // between two knots the cloth is straight, so its middle stays out of the legs as well
        for (let i = 0; i < P.length; i++) {
          if (!free[i]) continue; const p = P[i]; out(p, thin, o => p.add(o));
          v.copy(p).sub(hip).applyQuaternion(hipIn); const e = (Math.abs(v.x) / (0.135 * size + thin)) ** 2.6 + (Math.abs(v.y + 0.02 * size) / (0.115 * size)) ** 2.6 + (Math.abs(v.z) / ((v.z > 0 ? 0.085 : 0.115) * size + thin)) ** 2.6; if (e < 1 && e > 1e-6) { const s = e ** (-1 / 2.6); v.x *= s; v.z *= s; p.copy(v).applyQuaternion(hipQ).add(hip); }      // the hips as a rounded box
          if (trunk) { const s = trunk(v); if (s > 1) { v.x *= s; v.z *= s; p.copy(v).applyQuaternion(hipQ).add(hip); } }
          floor.inside?.(p); const y = floor(p.x, p.z) + 0.006; if (p.y < y) p.y = y;
        }
      }
    }
  }
  // A skirt as a net: rest[c][i] seen from the hips, columns all round and rows downwards, start(c, i) where a knot is now, in the world. inside: the legs are in it already, as they lie; if not, they take it along from standing. Gives where each knot comes to rest, seen from the hips, and how far it turned.
  function* net(rest, start, inside = false) {
    const C = rest.length, R = rest[0].length - 1, id = (c, i) => (c + C) % C * (R + 1) + i, H = still.at(bones.hips), P = [], free = [], links = [];
    const basis = (net, c, i) => { const down = net[c][Math.min(i + 1, R)].clone().sub(net[c][i - 1]).normalize(), side = net[(c + 1) % C][i].clone().sub(net[(c + C - 1) % C][i]), out = V().crossVectors(down, side).normalize(); side.crossVectors(out, down).normalize(); return Q().setFromRotationMatrix(m.makeBasis(side, out, down)); };
    for (let c = 0; c < C; c++) for (let i = 0; i <= R; i++) { P.push(i ? start(c, i) : rest[c][0].clone().applyMatrix4(H)); free.push(i > 0); }      // the upper ends stay at the waist
    const least = (a, b, long, most) => inside ? Math.min(most, P[a].distanceTo(P[b]) / long * 0.97) : most;      // over a bent knee it is nearer to the waist
    for (let c = 0; c < C; c++) for (let i = 1; i <= R; i++) { links.push([id(c, i - 1), id(c, i), rest[c][i - 1].distanceTo(rest[c][i]), 0.94], [id(c, i), id(c + 1, i), rest[c][i].distanceTo(rest[(c + 1) % C][i]) * 1.02, 0.35]); for (const k of i > 2 ? [i - 2, 0] : i > 1 ? [0] : []) links.push([id(c, k), id(c, i), rest[c][k].distanceTo(rest[c][i]), least(id(c, k), id(c, i), rest[c][k].distanceTo(rest[c][i]), k ? 0.8 : 0.93)]); }      // it bends, but does not ride up
    yield* relax(P, free, links, inside ? 0 : KEEP.skirt, 0.012, true, !inside, inside ? R + 1 : 0); const into = H.clone().invert(), now = rest.map((_, c) => Array.from({ length: R + 1 }, (_, i) => P[id(c, i)].applyMatrix4(into)));
    // Neighbours turn alike, so that light and shade run evenly over the pleats.
    let turn = now.map((_, c) => now[c].map((_, i) => i ? basis(now, c, i).multiply(basis(rest, c, i).invert()) : null));
    for (let r = 0; r < 2; r++) turn = turn.map((col, c) => col.map((o, i) => { if (!i) return null; const s = [o.x * 2, o.y * 2, o.z * 2, o.w * 2]; for (const t of [turn[(c + 1) % C][i], turn[(c + C - 1) % C][i], col[i - 1], col[i + 1]]) if (t) { const k = t.dot(o) < 0 ? -1 : 1; s[0] += t.x * k; s[1] += t.y * k; s[2] += t.z * k; s[3] += t.w * k; } return Q().set(...s).normalize(); }));
    return { now, turn };
  }
  // The skirt of their own clothes has bones.
  function* own() {
    const rest = skirt.map(col => { const p = col.map(b => at[b].clone().sub(at.hips)); return [p[0].clone().addScaledVector(p[1]?.clone().sub(p[0]) ?? V(0, -0.1, 0), -1.1), ...p]; });
    trunk = yield* belly(rest); const { now, turn } = yield* net(rest, (c, i) => spot(skirt[c][i - 1])); trunk = null; for (let c = 0; c < skirt.length; c++) for (let i = 1; i < rest[0].length; i++) put(bones[skirt[c][i - 1]], now[c][i].clone(), turn[c][i]);
  }
  // Skirts and long coats from the closet have none: they are skinned to the legs, and `loose` (src/wardrobe/sway.js) says how far a point hangs below the hips. All of them together get one net, as wide as the
  // outermost is, and every point goes with the four knots round it. Written back into the frame it was made in, like hair (hair.js).
  function* worn() {
    const top = at.hips.y - 0.01, long = cloths.reduce((l, o) => { const { array } = o.geometry.attributes.loose; for (let i = 0; i < array.length; i += 3) l = Math.max(l, array[i]); return l; }, 0); if (long < 0.08) return;
    let most = 0.1; for (const o of cloths) { const { position: P, loose: L } = o.geometry.attributes; for (let i = 0; i < P.count; i++) if (L.getX(i) > 0) most = Math.max(most, Math.hypot(P.getX(i) - at.hips.x, P.getZ(i) - at.hips.z)); }
    const C = Math.min(32, Math.max(16, Math.round(most * Math.PI * 2 / 0.085))), R = Math.max(2, Math.min(9, Math.round(long / 0.09))), wide = Array.from({ length: C }, () => new Float64Array(R + 1)), column = (x, z) => (Math.atan2(x, z) / Math.PI / 2 * C + C) % C;
    for (const o of cloths) { const { position: P, loose: L } = o.geometry.attributes; for (let i = 0; i < P.count; i++) { const l = L.getX(i); if (!(l > 0)) continue; const x = P.getX(i) - at.hips.x, z = P.getZ(i) - at.hips.z, c = Math.round(column(x, z)) % C, r = Math.round(l / long * R); wide[c][r] = Math.max(wide[c][r], Math.hypot(x, z)); } } yield;
    for (let i = 0; i <= R; i++) { const some = wide.map(w => w[i]); for (let c = 0; c < C; c++) if (!wide[c][i]) { let n = 1; while (n < C && !some[(c + n) % C] && !some[(c + C - n) % C]) n++; wide[c][i] = Math.max(some[(c + n) % C], some[(c + C - n) % C]) || (i ? wide[c][i - 1] : 0.15 * size); } }
    const hipY = top - at.hips.y, rest = wide.map((w, c) => Array.from(w, (r, i) => { const a = c / C * Math.PI * 2; return V(Math.sin(a) * r, hipY - i / R * long, Math.cos(a) * r); })), H = still.at(bones.hips);
    // Skinning has the legs inside the skirt, however they are bent, so it begins there: each knot goes with the point that is next to it.
    const first = rest.map(col => col.map(() => [Infinity])); for (const o of cloths) { const { position: P, loose: L } = o.geometry.attributes, mm = yield* turnsOf(o, still), q = [0, 0, 0]; for (let i = 0; i < P.count; i++) { if (i % 3000 === 2999) yield; const l = L.getX(i); if (!(l > 0)) continue; const x = P.getX(i) - at.hips.x, y = P.getY(i) - at.hips.y, z = P.getZ(i) - at.hips.z, c = Math.round(column(x, z)) % C, r = Math.round(l / long * R), k = rest[c][r], d = (x - k.x) ** 2 + (y - k.y) ** 2 + (z - k.z) ** 2; if (d < first[c][r][0]) { go(mm, i, k.x + at.hips.x, k.y + at.hips.y, k.z + at.hips.z, q, 0); first[c][r] = [d, V(...q)]; } } }
    const { now, turn } = yield* net(rest, (c, i) => first[c][i][1] ?? rest[c][i].clone().applyMatrix4(H), true);
    const hq = still.turn(bones.hips), E = turn.map(col => col.map(q => m.makeRotationFromQuaternion(q ? hq.clone().multiply(q) : hq).elements.slice())), N = now.map(col => col.map(p => p.clone().applyMatrix4(H).toArray())), scale = still.size, o3 = [0, 0, 0];
    for (const o of cloths) {
      const { position, normal, loose: L } = o.geometry.attributes, mm = yield* turnsOf(o, still), p = position.array.slice(), n = normal.array.slice(), P = p.slice(), Nn = n.slice(), world = new Float32Array(p.length); let from = Infinity, to = -1; yield;
      for (let i = 0; i < position.count; i++) {
        if (i % 1500 === 1499) yield; go(mm, i, p[i * 3], p[i * 3 + 1], p[i * 3 + 2], world, i * 3); const l = L.getX(i), h = smoothstep(0.01, 0.09, l); if (!h) continue; from = Math.min(from, i); to = i;
        const x = p[i * 3] - at.hips.x, y = p[i * 3 + 1] - at.hips.y, z = p[i * 3 + 2] - at.hips.z, u = column(x, z), v = Math.min(R - 1e-6, l / long * R), c0 = Math.floor(u) % C, i0 = Math.floor(v), s = u - Math.floor(u), t = v - i0, wn = [0, 0, 0], a = n[i * 3], b = n[i * 3 + 1], c = n[i * 3 + 2]; o3.fill(0);
        for (const [cc, ii, w] of [[c0, i0, (1 - s) * (1 - t)], [(c0 + 1) % C, i0, s * (1 - t)], [c0, i0 + 1, (1 - s) * t], [(c0 + 1) % C, i0 + 1, s * t]]) { const e = E[cc][ii], k0 = rest[cc][ii], q = N[cc][ii], dx = (x - k0.x) * scale, dy = (y - k0.y) * scale, dz = (z - k0.z) * scale; for (let k = 0; k < 3; k++) { o3[k] += w * (q[k] + e[k] * dx + e[4 + k] * dy + e[8 + k] * dz); wn[k] += w * (e[k] * a + e[4 + k] * b + e[8 + k] * c); } }
        const j = i * 12; for (let k = 0; k < 3; k++) { world[i * 3 + k] += (o3[k] - world[i * 3 + k]) * h; wn[k] = wn[k] * h + (mm[j + k] * a + mm[j + 3 + k] * b + mm[j + 6 + k] * c) / scale * (1 - h); }
        back(mm, i, world[i * 3], world[i * 3 + 1], world[i * 3 + 2], P, i * 3); let q = 0; for (let k = 0; k < 3; k++) { Nn[i * 3 + k] = mm[j + k * 3] * wn[0] + mm[j + k * 3 + 1] * wn[1] + mm[j + k * 3 + 2] * wn[2]; q += Nn[i * 3 + k] ** 2; } q = Math.sqrt(q) || 1; for (let k = 0; k < 3; k++) Nn[i * 3 + k] /= q;
      }
      if (to >= 0) { still.lies.set(o, world); shapes.push({ m: o, p, n, P, N: Nn, from: from * 3, to: to * 3 + 3 }); } yield;
    }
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
