// 身體放鬆躺下來：每個部位有重量，關節放鬆，直到床和枕頭撐住它。
// A body lets itself down on something soft. It begins in the pose of a real person; then every part has its weight, every joint pulls weakly back to that pose, and bed and pillow push back the deeper
// something sinks in. What comes out is where these forces are even. No drawing here.
//
//   const out = yield* settle(body, turns, bed, { over })
//     body    contactOf(...); turns: poseOf(...); over: { x, z, head } where the head's middle should come down; head: exactly there, not the middle of head and chest; firm: how many times as firmly the trunk keeps its turn
//     bed     { height(x, z), walls }: metres over the floor, in the frame of the bed: x across, z along, the head end at -z. walls: [{ x or z, side, top }], hard things beside it; the free space is on the side `side`; hard: how many times as hard as the bed; only: the one bone it is there for
//     out     { turns, own, joints, hips, rests }: each bone's turn and place in the frame of the bed, own: its turn seen from the bone before it. rests: whether each arm lies on something
import * as THREE from 'three';
import { NAMES, NEXT, TREE, HOLD, WEIGHT, plain, sideOf } from './tree.js';

// 可以改：SOFT 是床多硬（越大陷得越淺），RUB 是布多不滑，ROUNDS 是算幾次（太少姿勢還沒停穩）。
const SOFT = 45000, RUB = 0.7, ROUNDS = 1000, SLICE = 6;
const INSIDE = 0.07;                                 // metres from the edge of the mattress that they keep, asleep or not
const LIMB = 2500, TRUNK = 1500;                     // how hard limbs push each other away, and an arm and the trunk, newtons for a metre
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();

export function* settle(body, turns, bed, { over = null, rounds = ROUNDS } = {}) {
  const { at, samples, rad, mid, size, kilos, front, back } = body, N = NAMES.length, id = Object.fromEntries(NAMES.map((n, i) => [n, i])), up = NAMES.map(n => TREE[n] ? id[TREE[n]] : -1), kind = NAMES.map(plain), g = 9.81 * kilos;
  const make = f => NAMES.map(f), W = make(Q), X = make(V), F = make(V), M = make(V), C = new Float64Array(N), I = new Float64Array(N), gap = make((n, i) => up[i] < 0 ? V() : at[n].clone().sub(at[TREE[n]]));
  const own = make((n, i) => up[i] < 0 ? turns[n].clone() : turns[TREE[n]].clone().invert().multiply(turns[n]).normalize()), wish = own.map(q => q.clone()), ease = new Float64Array(N).fill(1), hinge = kind.map(k => k === 'lowerLeg' ? 1 : k === 'lowerArm' ? -1 : 0);
  const pos = V(), x = V(), f = V(), r = V(), w = V(), d1 = V(), d2 = V(), A = V(), B = V(), P = V(), c = V(), h = V(), q = Q(), q2 = Q(), rests = { L: false, R: false }, where = samples.map(s => id[s.bone]), isHand = samples.map(s => s.bone.startsWith('hand') ? sideOf(s.bone) : null);
  for (const s of samples) s.stay = false;
  const place = () => { for (let i = 0; i < N; i++) { const p = up[i]; if (p < 0) { W[i].copy(own[i]); X[i].copy(pos); } else { W[i].multiplyQuaternions(W[p], own[i]); X[i].copy(gap[i]).applyQuaternion(W[p]).add(X[p]); } } };
  // The head over the pillow, the trunk near the middle of the bed, and as low as nothing is in it yet.
  place(); if (over) { x.copy(mid.head).applyQuaternion(W[id.head]).add(X[id.head]); pos.z += over.z - x.z; pos.x += over.x - (over.head ? x.x : (x.x + X[id.chest].x) / 2); place(); }
  { let y = -9; samples.forEach((s, i) => { x.copy(s.p).applyQuaternion(W[where[i]]).add(X[where[i]]); y = Math.max(y, bed.height(x.x, x.z) - x.y); }); pos.y += y - 0.01; place(); }

  // One push at a place on a bone: its force, how it turns the joints about the origin, and how stiff it is. carry: all joints before it feel it.
  const push = (i, p, f, k) => { F[i].add(f); M[i].add(r.crossVectors(p, f)); C[i] += k; }, carry = (i, p, k) => { for (let j = i; j >= 0; j = up[j]) I[j] += k * p.distanceToSquared(X[j]); };
  const sticks = Object.fromEntries('LR'.split('').flatMap(s => Object.keys(NEXT).map(k => [k + s, { i: id[k + s], j: id[NEXT[k] + s], r: rad[k + s] * 0.92, arm: k === 'lowerArm' ? s : null }])));
  const pairs = [['upperLegL', 'upperLegR'], ['lowerLegL', 'lowerLegR'], ['upperLegL', 'lowerLegR'], ['lowerLegL', 'upperLegR'], ['lowerArmL', 'upperLegL'], ['lowerArmL', 'upperLegR'], ['lowerArmR', 'upperLegL'], ['lowerArmR', 'upperLegR'], ['lowerArmL', 'lowerArmR']].map(p => p.map(n => sticks[n]));
  // The trunk as two rounded boxes, for arms that lie on it: their bone, where their middle is, half their size.
  const boxes = [['chest', 'neck', 0.35, [Math.abs(at.upperArmL.x - at.chest.x) * 0.92, 0.15 * size, front * 0.86]], ['hips', 'spine', 0.4, [Math.abs(at.upperLegL.x - at.hips.x) + 0.06 * size, 0.15 * size, front * 0.8]]].map(([a, b, k, half]) => ({ i: id[a], j: id[b], k, half }));
  // The places along an arm that are looked at: [bone, next bone or -1, share of the way, as thick as].
  const armAt = s => { const l = id['lowerArm' + s], n = id['hand' + s], t = rad['lowerArm' + s]; return { trunk: [[l, n, 0.35, t * 0.8], [l, n, 0.7, t * 0.8], [l, n, 1, t * 0.8], [n, -1, 1.6, 0.018]], face: [[l, n, 0.45, t * 0.85], [l, n, 0.75, t * 0.85], [n, -1, 1.3, 0.02]] }; }, arms = { L: armAt('L'), R: armAt('R') };
  const spot = ([i, j, k]) => j < 0 ? P.copy(mid[NAMES[i]]).applyQuaternion(W[i]).multiplyScalar(k).add(X[i]) : P.copy(X[i]).lerp(X[j], k);

  for (let round = 0; round < rounds; round++) {
    if (round % SLICE === SLICE - 1) yield;
    place(); rests.L = rests.R = false; for (let i = 0; i < N; i++) { F[i].set(0, 0, 0); M[i].set(0, 0, 0); C[i] = I[i] = 0; } let total = 0;
    for (let i = 0; i < N; i++) push(i, x.copy(mid[NAMES[i]]).applyQuaternion(W[i]).add(X[i]), f.set(0, -g * WEIGHT[kind[i]], 0), 0);
    for (let n = 0; n < samples.length; n++) {
      const s = samples[n], i = where[n]; x.copy(s.p).applyQuaternion(W[i]).add(X[i]);
      for (const o of bed.walls ?? []) { if (o.only && o.only !== NAMES[i]) continue; const across = o.x !== undefined, e = (across ? o.x - x.x : o.z - x.z) * o.side; if (e <= 0 || e > 0.35 || x.y > o.top) continue; const k = SOFT * (o.hard ?? 3) * s.a; push(i, x, f.set(across ? k * e * o.side : 0, 0, across ? 0 : k * e * o.side), k); carry(i, x, k); }
      for (const o of bed.edges ?? []) { const across = o.x !== undefined, e = (across ? o.x - x.x : o.z - x.z) * o.side + INSIDE; if (e <= 0) continue; const k = SOFT * 0.5 * s.a, h = k * Math.min(e, 0.12) * o.side; push(i, x, f.set(across ? h : 0, 0, across ? 0 : h), k); carry(i, x, k); }
      const d = s.deep = bed.height(x.x, x.z) - x.y; if (d <= 0) { s.stay = false; continue; }
      const k = SOFT * s.a * Math.max(0.15, -w.copy(s.n).applyQuaternion(W[i]).y) * (1 + (d / 0.05) ** 2); if (!s.stay) { s.stay = true; s.x = x.x; s.z = x.z; }
      const tx = s.x - x.x, tz = s.z - x.z, side = k * 0.6, pull = side * Math.hypot(tx, tz), most = RUB * k * d, u = pull > most ? most / pull : 1; if (u < 1) { s.x = x.x + tx * u; s.z = x.z + tz * u; }      // it sticks to the sheet, and slides when it is pulled too hard
      push(i, x, f.set(side * tx * u, k * d, side * tz * u), k * 1.5); carry(i, x, k * 1.5); total += k * d; if (isHand[n]) rests[isHand[n]] = true;
    }
    for (const [a, b] of pairs) {                    // limbs against each other
      A.copy(X[a.i]); d1.copy(X[a.j]).sub(A); B.copy(X[b.i]); d2.copy(X[b.j]).sub(B); near(A, d1, B, d2); A.addScaledVector(d1, nearest[0]); B.addScaledVector(d2, nearest[1]); f.copy(A).sub(B); const l = f.length() || 1e-6, deep = a.r + b.r - l; if (deep <= 0) continue;
      f.multiplyScalar(LIMB * deep / l); push(a.i, A, f, LIMB); push(b.i, B, f.negate(), LIMB); carry(a.i, A, LIMB); carry(b.i, B, LIMB); if (a.arm && nearest[0] > 0.6) rests[a.arm] = true; if (b.arm && nearest[1] > 0.6) rests[b.arm] = true;
    }
    for (const s of 'LR') {
      for (const o of arms[s].trunk) { spot(o); for (const b of boxes) {
        c.copy(X[b.i]).lerp(X[b.j], b.k); h.copy(P).sub(c).applyQuaternion(q.copy(W[b.i]).invert()); const [a0, a1, a2] = b.half, deepz = h.z > 0 ? a2 : back * 0.9, ex = h.x / (a0 + o[3]), ey = h.y / (a1 + o[3]), ez = h.z / (deepz + o[3]), e = Math.hypot(ex, ey, ez); if (e >= 1 || e < 1e-3) continue;
        h.set(ex / a0, ey / a1, ez / (h.z > 0 ? a2 : back)).normalize(); f.copy(h).applyQuaternion(W[b.i]); if (o[2] >= 0.7 && f.y > 0.45) rests[s] = true; f.multiplyScalar(TRUNK * (1 - e) * Math.min(a2, a0)); push(o[0], P, f, TRUNK); push(b.i, P, f.negate(), TRUNK); carry(o[0], P, TRUNK);
      } }
      c.copy(mid.head).applyQuaternion(W[id.head]).add(X[id.head]);      // a hand before the face lies against the head, not in it
      for (const o of arms[s].face) { f.copy(spot(o)).sub(c); const l = f.length(), far = 0.098 * size + o[3]; if (l >= far || l < 1e-4) continue; f.multiplyScalar(TRUNK * (far - l) / l); if (f.y > 0.6 * f.length()) rests[s] = true; push(o[0], P, f, TRUNK); push(id.head, P, f.multiplyScalar(-0.3), TRUNK); carry(o[0], P, TRUNK); }
    }
    for (let i = N - 1; i > 0; i--) { const p = up[i]; F[p].add(F[i]); M[p].add(M[i]); C[p] += C[i]; }      // from the finger tips to the hips: what each joint has to carry
    let most = 0; const step = round < 40 ? 0.12 : 0.22;
    for (let i = 0; i < N; i++) {
      const p = up[i], k = HOLD[kind[i]] * ease[i] * (over?.firm && /^(hips|spine|chest)$/.test(kind[i]) ? over.firm : 1); w.copy(M[i]).sub(r.crossVectors(X[i], F[i]));
      if (p < 0) q.copy(wish[i]); else q.multiplyQuaternions(W[p], wish[i]); q2.multiplyQuaternions(W[i], q.invert()); if (q2.w < 0) q2.set(-q2.x, -q2.y, -q2.z, -q2.w);
      const a = 2 * Math.acos(Math.min(1, q2.w)), sn = Math.sqrt(Math.max(1e-12, 1 - q2.w * q2.w)); if (a > 1e-5) w.addScaledVector(d1.set(q2.x / sn, q2.y / sn, q2.z / sn), -k * a * (1 + (a / 0.6) ** 2));      // back to the recorded pose, the harder the further it is from it
      if (hinge[i]) { const o = own[i], bent = 2 * Math.atan2(o.x * hinge[i] * (o.w < 0 ? -1 : 1), Math.abs(o.w)); if (bent < 0.05) w.addScaledVector(d1.set(hinge[i], 0, 0).applyQuaternion(W[p]), 60 * (0.05 - bent)); }      // knees and elbows don't bend the wrong way
      w.multiplyScalar(step / (k + I[i] * 1.2 + 0.5)); let l = w.length(); if (l > 0.03) { w.multiplyScalar(0.03 / l); l = 0.03; } most = Math.max(most, l); if (l < 1e-9) continue;
      q.setFromAxisAngle(d1.copy(w).divideScalar(l), l); if (p < 0) own[i].premultiply(q).normalize(); else own[i].premultiply(q2.copy(W[p]).invert().multiply(q).multiply(W[p])).normalize();
    }
    pos.addScaledVector(F[0], step / (C[0] + 800));
    // Nothing floats: an arm that rests on nothing lets go a little more, again and again, until it lies on something.
    if (round >= 240 && round % 120 === 0 && round < rounds - 200) for (const s of 'LR') if (!rests[s] && ease[id['upperArm' + s]] > 0.05) for (const k of ['upperArm', 'lowerArm', 'hand']) ease[id[k + s]] *= 0.3;
    if (round > 480 && most < 2e-5 && Math.abs(total / g - 1) < 0.01) break;
  }
  place(); const by = list => Object.fromEntries(NAMES.map((n, i) => [n, list[i].clone()])); return { turns: by(W), own: by(own), joints: by(X), hips: pos.clone(), rests: { ...rests } };
}

// Where two sticks come nearest to each other: shares along both.
const nearest = [0, 0], apart = V(), within = v => Math.min(1, Math.max(0, v));
function near(A, a, B, b) {
  apart.copy(A).sub(B); const aa = a.dot(a), bb = b.dot(b), ab = a.dot(b), ar = a.dot(apart), br = b.dot(apart), all = aa * bb - ab * ab; let s = all > 1e-9 ? within((ab * br - ar * bb) / all) : 0, t = (ab * s + br) / bb;
  if (t < 0) { t = 0; s = within(-ar / aa); } else if (t > 1) { t = 1; s = within((ab - ar) / aa); } nearest[0] = s; nearest[1] = t;
}
