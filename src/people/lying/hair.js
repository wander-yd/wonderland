// 每一束頭髮自己有一串小骨頭：躺下時散在枕頭上，落在身上，形狀照樣順。長髮帶也一樣。
// Hair of somebody who lies. Every tuft gets small bones of its own, made from the finished hair by this program, one about every 4.5 cm: they have weight, keep their distances, bend a little and rest on what is there.
// The hair itself only follows them, so it stays as smooth as it was modelled. Works for whatever is a mesh of tufts: hair, ribbons, an extension.
//
//   const strands = yield* createStrands({ group, at, bones }, { names, carry, gap, join })      null if there is nothing of that kind. Made once for a figure
//     names: which meshes. carry: the bone that carries what hangs, if it is no hair: ribbons hang from the hips, each held by its uppermost 2 cm. join: pieces that only lie on each other belong together, up to so far from the top
//   const fall = yield* strands.settle(still, floor, body, { pinned, thick, ... })                     where they come to rest: still from still.js, floor(x, z, y) and pinned(x, y, z) from press.js, body from bodyFor()
//   strands.show(fall, w)            0 as modelled, 1 as they lie. The bones of the old, coarser hair have to stay as they are in `still` as long as w is not 0
import * as THREE from 'three';
import { smoothstep } from '../../maths.js';
import { turnsOf, go, back } from './still.js';
import { solidOf } from './solid.js';

const HAIR = /^(hair|inner|braid|sidehair|fronthair|bangs)$/, LINES = /^flat$/, ONHEAD = /^(back|lock|wisp|bob|braid|hair[FBLR]?$|side|bang)/, NOBODY = /^(ink|hem|underhem|hair|sidehair|fronthair|bangs|fringe|inner|slit|braid|halo|glow|wing|flow|flat|ribbon|toy|strap8|pink8)/;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), FIX = 0.9;      // a small bone that is held at least so much does not move
// 可以改：ROUNDS 是頭髮落下算幾次，FALL 是多快往下掉。
const ROUNDS = 240, INNER = 14, FALL = 0.0016;

// The turn that is hidden in a 3x3 matrix (columns a), from an earlier answer q on (Müller and others 2016).
const r0 = V(), r1 = V(), r2 = V(), a0 = V(), a1 = V(), a2 = V(), w = V(), t = V(), dq = new THREE.Quaternion(), rm = new THREE.Matrix4();
function turnOf(A, q, n = 12) {
  a0.set(A[0], A[1], A[2]); a1.set(A[3], A[4], A[5]); a2.set(A[6], A[7], A[8]);
  for (let i = 0; i < n; i++) { rm.makeRotationFromQuaternion(q).extractBasis(r0, r1, r2); const s = r0.dot(a0) + r1.dot(a1) + r2.dot(a2) + 1e-9; w.crossVectors(r0, a0).add(t.crossVectors(r1, a1)).add(t.crossVectors(r2, a2)).multiplyScalar(1 / Math.abs(s)); const l = w.length(); if (l < 1e-6) break; q.premultiply(dq.setFromAxisAngle(w.multiplyScalar(1 / l), l)).normalize(); }
  return q;
}

// The outside of the body with its clothes, which keeps hair out.
export function* bodyFor(group, still) {
  const box = [-1e3, -1e3, -1e3, 1e3, 1e3, 1e3], tris = [], list = []; group.traverse(m => { if (m.isSkinnedMesh && m.visible && !NOBODY.test(m.name)) list.push(m); });
  for (const m of list) { const mm = yield* turnsOf(m, still), P = m.geometry.attributes.position, Y = new Float32Array(P.count * 3), ix = m.geometry.index.array; const lies = still.lies.get(m); yield; if (lies) Y.set(lies); else for (let i = 0; i < P.count; i++) go(mm, i, P.getX(i), P.getY(i), P.getZ(i), Y, i * 3); yield; for (let i = 0; i < ix.length; i++) { if (i % 24000 === 23997) yield; const a = ix[i] * 3; tris.push(Y[a], Y[a + 1], Y[a + 2]); } yield; }
  return yield* solidOf(tris, box);
}

export function* createStrands({ group, at, bones: rig }, { gap = 0.045, reach = 1.7, names = HAIR, carry = null, join = 0 } = {}) {
  const size = at.head.y / 1.45, parts = []; let ink = null; group.traverse(m => { if (!m.isSkinnedMesh) return; if (m.name === 'ink') ink ??= m; else if (names.test(m.name) && m.visible) parts.push(m); }); if (!parts.length) return null;
  // Points of the same place are one, in all parts together. R: where they are, standing.
  const ids = new Map(), R = [], keyOf = (x, y, z) => Math.round(x * 2e4) + ',' + Math.round(y * 2e4) + ',' + Math.round(z * 2e4), idsOf = m => { const P = m.geometry.attributes.position, o = new Int32Array(P.count); for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = keyOf(x, y, z); let a = ids.get(k); if (a === undefined) { ids.set(k, a = R.length / 3); R.push(x, y, z); } o[i] = a; } return o; };
  const meshes = []; for (const m of parts) { meshes.push(kept(m, idsOf(m))); yield; } const count = R.length / 3, near = Array.from({ length: count }, () => new Set());
  function kept(m, id) { const { position, normal } = m.geometry.attributes; return { m, id, p: position.array.slice(), n: normal.array.slice() }; }
  for (const { m, id } of meshes) { const ix = m.geometry.index.array; for (let i = 0; i < ix.length; i += 3) { if (i % 6000 === 5997) yield; const a = id[ix[i]], b = id[ix[i + 1]], c = id[ix[i + 2]]; if (a === b || b === c || a === c) continue; near[a].add(b).add(c); near[b].add(a).add(c); near[c].add(a).add(b); } yield; }
  const apart = (a, b) => Math.hypot(R[a * 3] - R[b * 3], R[a * 3 + 1] - R[b * 3 + 1], R[a * 3 + 2] - R[b * 3 + 2]), high = a => R[a * 3 + 1];
  const pieces = function* () { let n = 0; const of = new Int32Array(count).fill(-1), all = []; for (let i = 0; i < count; i++) { if (of[i] >= 0) continue; const todo = [i], list = []; of[i] = all.length; while (todo.length) { if (++n % 3000 === 0) yield; const a = todo.pop(); list.push(a); for (const b of near[a]) if (of[b] < 0) { of[b] = all.length; todo.push(b); } } all.push(list); } return { of, all }; };
  if (join) { // each piece that begins lower than the others is tied to what is nearest to its upper end
    const { of, all } = yield* pieces(), top = all.map(l => Math.max(...l.map(high))), most = Math.max(...top);
    for (const [k, l] of all.entries()) { if (top[k] > most - join) continue; yield; let best = 9, p = -1, q = -1; for (const a of l) if (high(a) >= top[k] - 0.03) for (let b = 0; b < count; b++) { if (of[b] === k || top[of[b]] <= top[k]) continue; const d = apart(a, b); if (d < best) { best = d; p = a; q = b; } } if (p >= 0) { near[p].add(q); near[q].add(p); } }
  }
  const { of: tuft, all: tufts } = yield* pieces(), tops = tufts.map(l => l.reduce((m, a) => Math.max(m, high(a)), -9)); yield;
  // How much each point is held by the head, or by the uppermost end.
  const hold = Float32Array.from({ length: count }, (_, i) => carry ? smoothstep(tops[tuft[i]] - 0.07, tops[tuft[i]] - 0.02, high(i)) : smoothstep(at.neck.y, at.head.y + 0.05 * size, high(i))); yield;
  const layer = []; tufts.map((l, i) => [i, l.reduce((s, a) => s + Math.hypot(R[a * 3], R[a * 3 + 2] - at.head.z), 0) / l.length]).sort((a, b) => a[1] - b[1]).forEach(([i], k) => { layer[i] = k / tufts.length; });      // outer tufts lie on inner ones
  yield;
  // Small bones, evenly spread over each tuft that has something loose, and for each point up to four of them.
  const bones = [], own = Array.from({ length: count }, () => []);
  for (const [n, l] of tufts.entries()) {
    if (l.every(a => hold[a] > 0.98)) continue; const pick = [l.reduce((a, b) => high(a) > high(b) ? a : b)], d = l.map(a => apart(a, pick[0])); for (let r = 0; ; r += l.length) { if (r > 40000) { yield; r = 0; } let f = 0; for (let i = 1; i < l.length; i++) if (d[i] > d[f]) f = i; if (d[f] < gap) break; pick.push(l[f]); l.forEach((a, i) => { d[i] = Math.min(d[i], apart(a, l[f])); }); }
    const first = bones.length; for (const _ of pick) bones.push({ t: n, c: V(), w: 0, hold: 0, thin: 0, near: new Set(), pts: [] });
    let some = 0; for (const a of l) { if ((some += pick.length) > 6000) { yield; some = 0; } const c = pick.map((p, i) => [first + i, apart(a, p)]).sort((x, y) => x[1] - y[1]).slice(0, 4), share = c.map(([, q]) => Math.max(0, 1 - q / (gap * reach)) ** 2); let s = share.reduce((x, y) => x + y, 0); if (s < 1e-6) share[0] = s = 1; c.forEach(([b], i) => { if (share[i] > 0) own[a].push([b, share[i] / s]); }); } yield;
  }
  for (let a = 0; a < count; a++) { if (a % 1500 === 1499) yield; for (const [b, s] of own[a]) { const B = bones[b]; B.c.x += R[a * 3] * s; B.c.y += R[a * 3 + 1] * s; B.c.z += R[a * 3 + 2] * s; B.w += s; B.hold += hold[a] * s; B.pts.push(a); for (const [e] of own[a]) if (e !== b) B.near.add(e); } } yield;
  let asked = 0; for (const B of bones) { if ((asked += B.pts.length) > 4000) { yield; asked = 0; } if (!B.w) { B.hold = 1; continue; } B.c.divideScalar(B.w); B.hold /= B.w; let best = 9; for (const [x, y, z] of [[1, 0, 0], [0, 0, 1], [0.7, 0, 0.7], [0.7, 0, -0.7], [0, 1, 0]]) { let s = 0; for (const a of B.pts) s += ((R[a * 3] - B.c.x) * x + (R[a * 3 + 1] - B.c.y) * y + (R[a * 3 + 2] - B.c.z) * z) ** 2; best = Math.min(best, Math.sqrt(s / B.pts.length)); } B.thin = Math.min(0.012, best * 1.1); } yield;      // thin: half as thick as its hair is where it is thinnest
  // Thin lines that are drawn on the hair go with the nearest tuft.
  const lines = []; if (!carry) for (const m of (() => { const l = []; group.traverse(m => { if (m.isSkinnedMesh && LINES.test(m.name) && m.visible) l.push(m); }); return l; })()) {
    const { position: P, skinIndex: I, skinWeight: W } = m.geometry.attributes, called = m.skeleton.bones.map(b => b.name), id = new Int32Array(P.count).fill(-1); let some = false;
    for (let i = 0; i < P.count; i++) { let k = 0; for (let j = 1; j < 4; j++) if (W.getComponent(i, j) > W.getComponent(i, k)) k = j; if (!ONHEAD.test(called[I.getComponent(i, k)])) continue; const x = P.getX(i), y = P.getY(i), z = P.getZ(i); let e = 1e9; for (let a = 0; a < count; a++) { const q = (R[a * 3] - x) ** 2 + (R[a * 3 + 1] - y) ** 2 + (R[a * 3 + 2] - z) ** 2; if (q < e) { e = q; id[i] = a; } } some = true; if (i % 40 === 39) yield; }
    if (some) lines.push({ ...kept(m, id), line: true });
  }
  if (ink) { const P = ink.geometry.attributes.position, id = new Int32Array(P.count).fill(-1); for (let i = 0; i < P.count; i++) { if (i % 6000 === 5999) yield; id[i] = ids.get(keyOf(P.getX(i), P.getY(i), P.getZ(i))) ?? -1; } yield; meshes.push({ ...kept(ink, id), ink: true }); yield; }

  const K = bones.length, links = [], seen = new Set(); if (!K) return null;
  for (let a = 0; a < K; a++) for (const b of bones[a].near) { if (b > a) links.push(a, b, bones[a].c.distanceTo(bones[b].c), 1); for (const c of bones[b].near) if (c > a && !bones[a].near.has(c) && !seen.has(a * K + c)) { seen.add(a * K + c); links.push(a, c, bones[a].c.distanceTo(bones[c].c), 0); } } yield;
  // How far along the hair to the nearest bone that the head holds. From there the turn is handed on.
  const far = new Float64Array(K).fill(99), root = new Int32Array(K).fill(-1), up = new Int32Array(K).fill(-1); {
    let cur = []; bones.forEach((b, i) => { if (b.hold > FIX) { far[i] = 0; root[i] = i; cur.push(i); } }); const by = new Map(); bones.forEach((b, i) => { if (!by.has(b.t)) by.set(b.t, []); by.get(b.t).push(i); });
    for (const l of by.values()) if (!l.some(i => far[i] === 0)) { const i = l.reduce((a, b) => bones[a].c.y > bones[b].c.y ? a : b); far[i] = 0; root[i] = i; bones[i].hold = 1; cur.push(i); }
    for (let r = 0; r < 200 && cur.length; r++) { const next = new Set(); for (const a of cur) for (const b of bones[a].near) { const d = far[a] + bones[a].c.distanceTo(bones[b].c); if (d < far[b] - 1e-6) { far[b] = d; root[b] = root[a]; up[b] = a; next.add(b); } } cur = [...next]; } }
  const chain = [...Array(K).keys()].sort((a, b) => far[a] - far[b]), n3 = K * 3;

  function* settle(still, floor, body, { pinned = null, tuck = false, rounds = ROUNDS, fall = FALL, thick = 0.004, pile = 0.01, grip = 0.55, bend = 0.35, stiff = 0.72, wave = null } = {}) {
    const X = new Float64Array(n3), was = new Float64Array(n3), T = new Float64Array(n3), turn = bones.map(() => new THREE.Quaternion()), base = bones.map(() => new THREE.Quaternion()), free = Float64Array.from(bones, b => b.hold > FIX ? 0 : 1), o = [0, 0, 0], p = V(), q = V();
    // Where the head and the older, coarser hair bones have it now.
    const M = new Map(), at0 = new Float64Array(count * 3), done = new Uint8Array(count);
    for (const { m, id, p: P, ink: line } of meshes) { const mm = yield* turnsOf(m, still); M.set(m, mm); yield; if (!line) for (let i = 0; i < id.length; i++) if (!done[id[i]]) { done[id[i]] = 1; go(mm, i, P[i * 3], P[i * 3 + 1], P[i * 3 + 2], at0, id[i] * 3); } yield; } for (const { m } of lines) { M.set(m, yield* turnsOf(m, still)); yield; }
    for (let a = 0; a < count; a++) for (const [b, s] of own[a]) for (let k = 0; k < 3; k++) T[b * 3 + k] += at0[a * 3 + k] * s / bones[b].w; yield;
    for (let b = 0; b < K; b++) { const A = [0, 0, 0, 0, 0, 0, 0, 0, 0], B = bones[b], c = [B.c.x, B.c.y, B.c.z]; for (const a of B.pts) for (let i = 0; i < 3; i++) { const r = R[a * 3 + i] - c[i]; for (let k = 0; k < 3; k++) A[i * 3 + k] += (at0[a * 3 + k] - T[b * 3 + k]) * r; } turnOf(A, base[b], 20); if (b % 30 === 29) yield; }
    // It begins as if it hung from a standing body that is tipped over whole: hair by the head goes with it, further down with the chest.
    const rigid = n => still.at(rig[n]).clone().multiply(new THREE.Matrix4().makeTranslation(-at[n].x, -at[n].y, -at[n].z)), hm = rigid(carry ?? 'head'), cm = rigid('chest'), hq = still.turn(rig[carry ?? 'head']), cq = still.turn(rig.chest);
    for (let b = 0; b < K; b++) { const B = bones[b], k = carry ? 0 : 1 - smoothstep(at.neck.y - 0.09 * size, at.head.y - 0.01 * size, B.c.y); p.copy(B.c).applyMatrix4(hm).lerp(q.copy(B.c).applyMatrix4(cm), k); if (B.hold > FIX) p.fromArray(T, b * 3); p.toArray(X, b * 3); turn[b].copy(hq).slerp(cq, k); } was.set(X); T.set(X); yield;
    // On their back most of it lies under them. A tuft of which a fifth is under the body stays there, where nothing of it sticks out; what is under the body anyhow is held by its weight.
    if (pinned) {
      const hidden = new Set(); if (tuck) { const by = new Map(); bones.forEach((b, i) => { if (!by.has(b.t)) by.set(b.t, []); by.get(b.t).push(i); }); const y0 = at.neck.y + 0.045 * size; for (const l of by.values()) { const loose = l.filter(i => bones[i].hold <= FIX); if (!loose.length || loose.filter(i => pinned(X[i * 3], X[i * 3 + 1], X[i * 3 + 2])).length / loose.length < 0.2) continue; const r = l.reduce((a, b) => bones[a].c.y > bones[b].c.y ? a : b); for (const i of loose) { X[i * 3] += (was[r * 3] - X[i * 3]) * smoothstep(-0.02, 0.12, y0 - bones[i].c.y) * 0.35; hidden.add(i); } } was.set(X); T.set(X); }
      for (let i = 0; i < K; i++) if (free[i] && (hidden.has(i) || pinned(X[i * 3], X[i * 3 + 1], X[i * 3 + 2]))) free[i] = 0;
    }
    for (let r = 0; r < rounds; r++) { yield; step(r); }
    yield; yield* turns(); yield; return yield* shapes();

    function step(r) {
      const drop = fall * (r > rounds * 0.8 ? 0.6 : 1), keep = 1 - (r > rounds * 0.7 ? 0.3 : 0.1);
      if (wave && r < rounds * 0.6) for (let i = 0; i < K; i++) { if (!free[i] || up[i] < 0) continue; const j = i * 3, u = up[i] * 3, dx = X[j] - X[u], dz = X[j + 2] - X[u + 2], n = Math.hypot(dx, dz); if (n < 1e-3) continue; const s = wave.high * Math.sin(2 * Math.PI * far[i] / wave.long + bones[i].t * 2.1) * Math.min(1, far[i] / 0.12) / n; X[j] -= dz * s; X[j + 2] += dx * s; }      // a soft ribbon never lies like a ruler
      for (let i = 0; i < K; i++) { const j = i * 3; if (!free[i]) { for (let k = 0; k < 3; k++) X[j + k] = was[j + k] = T[j + k]; continue; } const h = bones[i].hold ** 2 * 0.6; for (let k = 0; k < 3; k++) { const v = (X[j + k] - was[j + k]) * keep; was[j + k] = X[j + k]; X[j + k] += v + (T[j + k] - X[j + k]) * h; } X[j + 1] -= drop; }
      for (let n = 0; n < INNER; n++) {
        for (let l = 0; l < links.length; l += 4) {
          const a = links[l], b = links[l + 1], wa = free[a], wb = free[b], sum = wa + wb; if (!sum) continue; const long = links[l + 2], i = a * 3, j = b * 3, dx = X[j] - X[i], dy = X[j + 1] - X[i + 1], dz = X[j + 2] - X[i + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9; let s;
          if (links[l + 3]) s = (d - long) / d / sum; else { if (d > long * stiff) continue; s = (d - long * stiff) / d / sum * bend; }
          X[i] += dx * s * wa; X[i + 1] += dy * s * wa; X[i + 2] += dz * s * wa; X[j] -= dx * s * wb; X[j + 1] -= dy * s * wb; X[j + 2] -= dz * s * wb;
        }
        for (let i = 0; i < K; i++) {
          if (!free[i]) continue; const j = i * 3, g = root[i] * 3, dx = X[j] - X[g], dy = X[j + 1] - X[g + 1], dz = X[j + 2] - X[g + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d > far[i]) { const s = far[i] / d; X[j] = X[g] + dx * s; X[j + 1] = X[g + 1] + dy * s; X[j + 2] = X[g + 2] + dz * s; }
          const room = thick + bones[i].thin + layer[bones[i].t] * pile, e = body(X[j], X[j + 1], X[j + 2], o); let touch = false; if (e < room) { const u = Math.min(room - e, 0.02); for (let k = 0; k < 3; k++) { X[j + k] += o[k] * u; was[j + k] += o[k] * u; } touch = true; }
          const y = floor(X[j], X[j + 2], X[j + 1]) + room; if (X[j + 1] < y) { const u = Math.min(y - X[j + 1], 0.012); X[j + 1] += u; was[j + 1] += u; touch = true; } if (touch && n === INNER - 1) for (let k = 0; k < 3; k++) was[j + k] += (X[j + k] - was[j + k]) * grip;
        }
      }
    }
    // Each small bone's turn from the way its neighbours lie, handed on from the scalp, so that nothing twists by itself.
    function* turns() {
      const A = new Array(9), q = new THREE.Quaternion(), m = new THREE.Matrix4();
      let n = 0; for (const b of chain) { if (++n % 60 === 0) yield;
        const B = bones[b]; if (!free[b]) { turn[b].copy(base[b]); continue; } A.fill(0); let sum = 0;
        for (const c of B.near) { const C = bones[c].c, r = [C.x - B.c.x, C.y - B.c.y, C.z - B.c.z]; for (let i = 0; i < 3; i++) { sum += r[i] * r[i]; for (let k = 0; k < 3; k++) A[i * 3 + k] += (X[c * 3 + k] - X[b * 3 + k]) * r[i]; } }
        q.copy(up[b] >= 0 ? turn[up[b]] : base[b]); const e = m.makeRotationFromQuaternion(q).elements, l = sum * 0.12; for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) A[i * 3 + k] += e[i * 4 + k] * l; turnOf(A, turn[b].copy(q), 14);
      }
    }
    // Written back into the frame it was modelled in, so that skinning, light and outline stay as they are.
    function* shapes() {
      const E = turn.map(q => new THREE.Matrix4().makeRotationFromQuaternion(q).elements), out = [], o = [0, 0, 0], q = new Float64Array(9);
      const place = (a, x, y, z) => { o[0] = o[1] = o[2] = 0; for (const [b, s] of own[a]) { const e = E[b], c = bones[b].c, rx = x - c.x, ry = y - c.y, rz = z - c.z; for (let k = 0; k < 3; k++) o[k] += s * (X[b * 3 + k] + e[k] * rx + e[4 + k] * ry + e[8 + k] * rz); } };
      for (const s of [...meshes, ...lines]) {
        const mm = M.get(s.m), P = s.p.slice(), Nn = s.n.slice(), here = [0, 0, 0]; let from = Infinity, to = -1;
        for (let i = 0; i < s.id.length; i++) {
          const a = s.id[i]; if (a < 0 || hold[a] > 0.995 || !own[a].length) continue; const h = hold[a], x = s.p[i * 3], y = s.p[i * 3 + 1], z = s.p[i * 3 + 2]; if (i % 800 === 799) yield; from = Math.min(from, i); to = i;
          place(a, x, y, z); if (s.line) go(mm, i, x, y, z, here, 0); else for (let k = 0; k < 3; k++) here[k] = at0[a * 3 + k]; back(mm, i, o[0] * (1 - h) + here[0] * h, o[1] * (1 - h) + here[1] * h, o[2] * (1 - h) + here[2] * h, P, i * 3); if (s.line) continue;
          q.fill(0); for (const [b, w] of own[a]) { const e = E[b]; for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) q[j * 3 + k] += w * e[j * 4 + k]; }
          const e = i * 12, n = [s.n[i * 3], s.n[i * 3 + 1], s.n[i * 3 + 2]], wn = [0, 0, 0]; for (let k = 0; k < 3; k++) wn[k] = (q[k] * n[0] + q[3 + k] * n[1] + q[6 + k] * n[2]) * (1 - h) + (mm[e + k] * n[0] + mm[e + 3 + k] * n[1] + mm[e + 6 + k] * n[2]) * h;
          let l = 0; for (let k = 0; k < 3; k++) { Nn[i * 3 + k] = mm[e + k * 3] * wn[0] + mm[e + k * 3 + 1] * wn[1] + mm[e + k * 3 + 2] * wn[2]; l += Nn[i * 3 + k] ** 2; } l = Math.sqrt(l) || 1; for (let k = 0; k < 3; k++) Nn[i * 3 + k] /= l;
        }
        if (to >= 0) out.push({ ...s, P, N: Nn, from: from * 3, to: to * 3 + 3 }); yield;
      }
      return out;
    }
  }
  return { settle, show: showShapes, get size() { return { bones: K, tufts: tufts.length, links: links.length / 4, points: count }; } };
}
// Points and normals between as modelled (p, n) and as they lie (P, N).
export function showShapes(list, w) {
  for (const { m, p, n, P, N, from, to } of list) for (const [A, a, b] of [[m.geometry.attributes.position, p, P], [m.geometry.attributes.normal, n, N]]) { const o = A.array; for (let i = from; i < to; i++) o[i] = a[i] + (b[i] - a[i]) * w; A.clearUpdateRanges(); A.addUpdateRange(from, to - from); A.needsUpdate = true; }
}
