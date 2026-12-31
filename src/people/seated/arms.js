// 坐下以後手臂自己放下來：上臂、前臂、手都有重量，從真人的姿勢開始慢慢往下沉，直到看得見的腿、裙子、椅子托住它。
// Arms that come to rest by their own weight. They begin where the recorded person had them; then upper arm, forearm and hand sink, joints giving way a little, until what is really drawn under them carries them:
// thighs, a skirt, the other hand, the seat. Nothing here says where a hand has to be, so it is the same for every body, outfit, seat and posture.
// All of it in the frame of the figure. The sums are written out on plain numbers, because they are done some hundred thousand times for one person on one seat.
//
//   const arms = createArms(motion, { meshes, names });          meshes(): what is worn now. names(mesh): which joint each of its bones belongs to
//   const out = yield* arms.settle(s, { chest, want, high, behind, tubes, limit, tie, hold, keep, stuck, rounds })
//     chest: matrix of the chest. want: { shoulder, upperArm, lowerArm, hand }, turns from joint to joint. high(x, z), behind(x, y): how high and how far ahead something is there, -9 for nothing (lap.js). tubes: the trunk with its clothes on (guard.js), { m, inv }
//     limit: the arm that says how far a hand may be rolled over. tie: where the other hand holds this wrist. hold: how much of the pose the joints keep. keep: they have let go already. stuck: the skin stays where it is
//     out: { wrist, elbow, root, turn, pole, local, deep }: places, how the hand is turned, which way the elbow points from the line shoulder to wrist, the turns from joint to joint, how deep the arm is in what stands behind
//   arms.reach(s, chest, want)      { wrist, elbow, root, turn, pole } of an arm in just that pose
//   arms.within(tubes, x, y, z, out)      how deep a place is in the trunk, and which way is out
//   const points = yield* arms.skin(s)      the points that stand for its surface; arms.forget(): other clothes
import * as THREE from 'three';
import { SLICES, LOW, HIGH, WAYS } from '../guard.js';

// 可以改：WEIGHT 是上臂、前臂、手各佔體重多少。HOLD 是每個關節有多想留在錄影的姿勢（越大越硬）。FIRM 是腿和布有多結實（越大手陷得越少），DEEP 是陷進多少公尺以後變硬。GRIP 是手臂各段有多不容易滑走（放鬆的手指會貼著腿彎，所以手最大）。TIE 是兩隻手握在一起時互相拉多緊。
const WEIGHT = [0.004, 0.028, 0.017, 0.007], HOLD = [40, 5, 3.5, 1.1], FIRM = 260000, DEEP = 0.004, GRIP = [0.6, 0.6, 1, 3], TIE = 160;
// 可以改：SQUASH 是袖子可以被壓扁多少，PALM 是手掌比較厚的地方（拇指根）可以壓扁多少（0 到 1）。PRESS 是手臂貼著身體時，兩層衣服可以壓扁幾公尺。CUSHION 是靠背有多硬，INTO 是袖子和靠墊加起來可以被壓扁幾公尺。
const SQUASH = 0.6, PALM = 0.7, PRESS = 0.02, CUSHION = 45000, INTO = 0.02;
// 可以改：LOOSE 是手臂放下以後，手腕和前臂的扭轉還有多硬（0 到 1，越小手掌越會貼著斜面）。ROLL 是前臂和手腕各最多比錄影的姿勢多扭多少（弧度），再多就擋住，手掌才不會整隻翻過來。
const LOOSE = { hand: 0.25, twist: 0.15 }, ROLL = 0.45;
const STUCK = 30, FINGERS = 0.5, THUMB = 0.05;      // skin that must not slide; fingers and thumb are bent by grip.js afterwards, so they carry less
const CHAIN = ['shoulder', 'upperArm', 'lowerArm', 'hand'], SKIP = /^(ink|hem|underhem|halo|glow|wing|toy|metal|gloss|silver|gold|button|badge|charm|line)/, SKIN = /^(body|hands?|skin|gloves?)$/;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), TAU = Math.PI * 2, wrap = a => a - TAU * Math.round(a / TAU), last = n => n.replace(/\d+$/, '').at(-1);

// Four numbers are a turn, three a place; k, i, j say where in the list they begin.
function mul(o, k, a, i, b, j) { const ax = a[i], ay = a[i + 1], az = a[i + 2], aw = a[i + 3], bx = b[j], by = b[j + 1], bz = b[j + 2], bw = b[j + 3]; o[k] = ax * bw + aw * bx + ay * bz - az * by; o[k + 1] = ay * bw + aw * by + az * bx - ax * bz; o[k + 2] = az * bw + aw * bz + ax * by - ay * bx; o[k + 3] = aw * bw - ax * bx - ay * by - az * bz; }
function spin(o, k, q, i, x, y, z) { const a = q[i], b = q[i + 1], c = q[i + 2], w = q[i + 3], u = 2 * (b * z - c * y), v = 2 * (c * x - a * z), t = 2 * (a * y - b * x); o[k] = x + w * u + b * t - c * v; o[k + 1] = y + w * v + c * u - a * t; o[k + 2] = z + w * t + a * v - b * u; }
function about(o, k, x, y, z, a) { const s = Math.sin(a / 2); o[k] = x * s; o[k + 1] = y * s; o[k + 2] = z * s; o[k + 3] = Math.cos(a / 2); }
function matrix(o, k, q, i) { const x = q[i], y = q[i + 1], z = q[i + 2], w = q[i + 3]; o[k] = 1 - 2 * (y * y + z * z); o[k + 1] = 2 * (x * y - w * z); o[k + 2] = 2 * (x * z + w * y); o[k + 3] = 2 * (x * y + w * z); o[k + 4] = 1 - 2 * (x * x + z * z); o[k + 5] = 2 * (y * z - w * x); o[k + 6] = 2 * (x * z - w * y); o[k + 7] = 2 * (y * z + w * x); o[k + 8] = 1 - 2 * (x * x + y * y); }

export function createArms(motion, { meshes, names }) {
  const { rig: { at }, size } = motion; let made = {};

  // The outside of an arm as some points, each standing for a piece of surface: { n, pos, nor, much, part, stay, held }. pos: from the joint it follows. much: how large the piece is, less where it is soft.
  function* skin(s) {
    if (made[s]) return made[s]; const own = [null, [], [], []], a = V(), b = V(), c = V();
    for (const m of meshes()) {
      if (!m.isSkinnedMesh || !m.visible || SKIP.test(m.name) || m.material.side === THREE.BackSide || m.material.transparent || !m.geometry.index) continue;
      const g = m.geometry, { position: P, skinIndex: J, skinWeight: W } = g.attributes, called = names(m).map(n => String(n ?? '').replace(/_\w+$/, '')), home = called.map(n => last(n) !== s ? 0 : /^(hand|finger|thumb)/.test(n) ? 3 : /^(lowerArm|elbow|cuff)/.test(n) ? 2 : /^upperArm/.test(n) ? 1 : 0); if (!home.some(Boolean)) continue;
      const ix = g.index.array, area = new Float32Array(P.count), nor = new Float32Array(P.count * 3), w = [0, 0, 0, 0];
      for (let i = 0; i < ix.length; i += 3) { if (i % 9000 === 8997) yield; a.fromBufferAttribute(P, ix[i]); b.fromBufferAttribute(P, ix[i + 1]).sub(a); c.fromBufferAttribute(P, ix[i + 2]).sub(a); b.cross(c); const e = b.length() / 6; for (let k = 0; k < 3; k++) { const q = ix[i + k]; area[q] += e; nor[q * 3] += b.x; nor[q * 3 + 1] += b.y; nor[q * 3 + 2] += b.z; } }
      for (let i = 0; i < P.count; i++) {
        if (i % 3000 === 2999) yield; if (!area[i]) continue; w.fill(0); let main = 0; for (let k = 0; k < 4; k++) { const u = W.getComponent(i, k); w[home[J.getComponent(i, k)]] += u; if (u > W.getComponent(i, main)) main = k; } const best = w[1] >= w[2] && w[1] >= w[3] ? 1 : w[2] >= w[3] ? 2 : 3; if (w[best] < 0.5) continue;
        own[best].push({ p: V().fromBufferAttribute(P, i).sub(at[CHAIN[best] + s]), n: V(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]).normalize(), a: area[i], skin: SKIN.test(m.name), thumb: called[J.getComponent(i, main)].startsWith('thumb') });
      }
    }
    // Of each part so many points, as far from each other as can be, each with the surface round it. bone: how thick it is without cloth. most: a sleeve in folds has more surface than it can lie on.
    const down = at['hand' + s].clone().sub(at['lowerArm' + s]).normalize(), all = [], palm = motion.rig.fingers?.sides[s]?.palm[2] ?? null;
    for (const [part, bone, count, most] of [[1, 0.04, 16, 0.07], [2, 0.032, 26, 0.055], [3, 0, 30, 0.03]]) {
      const L = own[part], hand = part === 3, axis = hand ? down.clone().multiplyScalar(0.17 * size) : at[CHAIN[part + 1] + s].clone().sub(at[CHAIN[part] + s]), long = axis.length(); if (!L.length) continue; axis.normalize();
      const flesh = hand && palm ? L.filter(q => q.skin && !q.thumb && q.n.dot(palm) < -0.6 && q.p.dot(down) > 0.02 * size && q.p.dot(down) < 0.092 * size).map(q => -q.p.dot(palm)).sort((x, y) => x - y) : [], base = flesh.length ? flesh[flesh.length >> 1] : 0;
      yield; const list = L.map(q => {      // Cloth that stands off is pressed flat: a point of a sleeve counts closer to the bone than it is drawn.
        const k = q.p.dot(axis), r = q.p.clone().addScaledVector(axis, -k), far = r.length(), core = bone * size * (1 - 0.25 * k / long), o = { k: k / long, a: q.a, n: q.n, p: q.p.clone(), soft: 1 };
        if (!hand && !q.skin && far > core) o.p.addScaledVector(r.normalize(), -(far - core) * SQUASH); if (hand && !q.skin) o.p.addScaledVector(q.n, -0.012 * size); if (hand && k > 0.092 * size) o.soft = FINGERS;
        if (base) { const e = -q.p.dot(palm) - base; if (e > 0) o.p.addScaledVector(palm, e * PALM); } if (q.thumb) o.soft = THUMB; return o;
      }).filter(o => o.k > (part === 1 ? 0.35 : -0.05) && (hand || o.k < 1.08)); if (!list.length) continue;
      const pick = [list.reduce((x, y) => y.p.y < x.p.y ? y : x)], d = list.map(q => q.p.distanceTo(pick[0].p)); while (pick.length < Math.min(count, list.length)) { if (pick.length % 8 === 0) yield; let f = 0; for (let i = 1; i < list.length; i++) if (d[i] > d[f]) f = i; if (d[f] < 0.004) break; pick.push(list[f]); for (let i = 0; i < list.length; i++) d[i] = Math.min(d[i], list[i].p.distanceTo(list[f].p)); }
      const got = pick.map(() => 0); let seen = 0; for (const q of list) { if (++seen % 1500 === 0) yield; let k = 0, e = 9; for (let i = 0; i < pick.length; i++) { const x = pick[i].p.distanceTo(q.p) + (pick[i].n.dot(q.n) < 0 ? 0.05 : 0); if (x < e) { e = x; k = i; } } got[k] += q.a; }
      const less = Math.min(1, most * size * size / got.reduce((x, y) => x + y)); pick.forEach((q, i) => all.push({ part, q, much: got[i] * less * q.soft }));
    }
    const n = all.length, out = made[s] = { n, pos: new Float64Array(n * 3), nor: new Float64Array(n * 3), much: new Float64Array(n), part: new Uint8Array(n), stay: new Float64Array(n * 3), held: new Uint8Array(n) };
    all.forEach(({ part, q, much }, i) => { q.p.toArray(out.pos, i * 3); q.n.toArray(out.nor, i * 3); out.much[i] = much; out.part[i] = part; }); return out;
  }

  // How deep x, y, z is in the trunk with its clothes on, and which way is out (tx, ty, tz).
  let tx = 0, ty = 0, tz = 0;
  function trunk(tubes, x, y, z) {
    let most = 0; for (const { m: { elements: m }, inv: { elements: e }, axis, long, wide, widest } of tubes) {
      let a = e[0] * x + e[4] * y + e[8] * z + e[12], b = e[1] * x + e[5] * y + e[9] * z + e[13], c = e[2] * x + e[6] * y + e[10] * z + e[14]; const k = a * axis.x + b * axis.y + c * axis.z, row = (k / long - LOW) / (HIGH - LOW) * SLICES; if (row <= 0 || row >= SLICES) continue;
      a -= axis.x * k; b -= axis.y * k; c -= axis.z * k; const r = Math.sqrt(a * a + b * b + c * c); if (r > widest) continue; const n = Math.floor(row), f = row - n, o = (Math.atan2(a, c) / TAU + 1) * WAYS, i = Math.floor(o), g = o - i, p = i % WAYS, q = (i + 1) % WAYS, w = (wide[n * WAYS + p] * (1 - g) + wide[n * WAYS + q] * g) * (1 - f) + (wide[(n + 1) * WAYS + p] * (1 - g) + wide[(n + 1) * WAYS + q] * g) * f;
      if (w - r > most) { most = w - r; tx = m[0] * a + m[4] * b + m[8] * c; ty = m[1] * a + m[5] * b + m[9] * c; tz = m[2] * a + m[6] * b + m[10] * c; const l = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1; tx /= l; ty /= l; tz /= l; }
    } return most;
  }

  const line = Object.fromEntries(['L', 'R'].map(s => [s, at['hand' + s].clone().sub(at['lowerArm' + s]).normalize()])), offs = Object.fromEntries(['L', 'R'].map(s => [s, CHAIN.map((n, i) => at[n + s].clone().sub(i ? at[CHAIN[i - 1] + s] : at.chest))]));
  const heavy = Object.fromEntries(['L', 'R'].map(s => [s, CHAIN.map((n, i) => i < 3 ? at[CHAIN[i + 1] + s].clone().sub(at[n + s]).multiplyScalar(i ? 0.45 : 0.5) : line[s].clone().multiplyScalar(0.07 * size))]));      // where the weight of each part sits
  const F = new Float64Array(12), M = new Float64Array(12), I = new Float64Array(4), R = new Float64Array(36), q1 = new Float64Array(4), q2 = new Float64Array(4), q3 = new Float64Array(4), v3 = new Float64Array(3);

  function* settle(s, { chest, want, high, behind = null, tubes = [], limit = want, tie = null, hold = 1, keep = false, stuck = false, rounds = 700 }) {
    const { n: count, pos, nor, much, part, stay, held } = yield* skin(s), g = 9.81 * 52 * size ** 3, { x: lx, y: ly, z: lz } = line[s], e1 = 0.011 * size, e2 = 0.021, [cx, cy, cz] = V().setFromMatrixPosition(chest), cq = Q().setFromRotationMatrix(chest).toArray(), l = new Float64Array(16), t = new Float64Array(16), w = new Float64Array(16), x = new Float64Array(12), roll = [0, 0, 0, 0];      // l: the turns from joint to joint, t: the ones they hold on to, w: the turns in the frame of the figure, x: where the joints are
    // As motion.js draws it, half of the hand's twist goes into the forearm: so what is worked out here is what will be seen.
    const twist = (q, i) => 2 * Math.atan2(q[i] * lx + q[i + 1] * ly + q[i + 2] * lz, q[i + 3]), share = (q, k) => { const d = (wrap(twist(q, 12)) - wrap(twist(q, 8))) / 2 * k; if (Math.abs(d) < 1e-5) return; about(q1, 0, lx, ly, lz, d); mul(q2, 0, q, 8, q1, 0); q.set(q2, 8); about(q1, 0, lx, ly, lz, -d); mul(q2, 0, q1, 0, q, 12); q.set(q2, 12); };
    CHAIN.forEach((n, i) => limit[n].toArray(t, i * 4)); share(t, 1); roll[2] = twist(t, 8); roll[3] = twist(t, 12); CHAIN.forEach((n, i) => want[n].toArray(t, i * 4)); share(t, 1); l.set(t); if (stuck !== true) held.fill(0);
    const fk = () => { let q = cq, a = 0, px = cx, py = cy, pz = cz; for (let i = 0; i < 4; i++) { const o = offs[s][i]; mul(w, i * 4, q, a, l, i * 4); spin(x, i * 3, q, a, o.x, o.y, o.z); px = x[i * 3] += px; py = x[i * 3 + 1] += py; pz = x[i * 3 + 2] += pz; q = w; a = i * 4; } };
    const push = (n, px, py, pz, fx, fy, fz, k) => { const o = n * 3; F[o] += fx; F[o + 1] += fy; F[o + 2] += fz; M[o] += py * fz - pz * fy; M[o + 1] += pz * fx - px * fz; M[o + 2] += px * fy - py * fx; if (k) for (let m = 0; m <= n; m++) { const a = px - x[m * 3], b = py - x[m * 3 + 1], c = pz - x[m * 3 + 2]; I[m] += k * (a * a + b * b + c * c); } };
    let ease = 1, deep = 0;
    for (let it = 0; it < rounds; it++) {
      if (it % 12 === 11) yield; fk(); F.fill(0); M.fill(0); I.fill(0); deep = 0; let hands = 0;
      for (let i = 0; i < 4; i++) { const o = heavy[s][i]; spin(v3, 0, w, i * 4, o.x, o.y, o.z); push(i, v3[0] + x[i * 3], v3[1] + x[i * 3 + 1], v3[2] + x[i * 3 + 2], 0, -g * WEIGHT[i], 0, 0); matrix(R, i * 9, w, i * 4); }
      if (tie) { let a = (tie.x - x[9]) * TIE, b = (tie.y - x[10]) * TIE, c = (tie.z - x[11]) * TIE; const far = Math.sqrt(a * a + b * b + c * c), k = far > 14 ? 14 / far : 1; push(3, x[9], x[10], x[11], a * k, b * k, c * k, TIE); }      // the other hand holds it there
      for (let i = 0; i < count; i++) {
        const n = part[i], r = n * 9, a = pos[i * 3], b = pos[i * 3 + 1], c = pos[i * 3 + 2], px = R[r] * a + R[r + 1] * b + R[r + 2] * c + x[n * 3], py = R[r + 3] * a + R[r + 4] * b + R[r + 5] * c + x[n * 3 + 1], pz = R[r + 6] * a + R[r + 7] * b + R[r + 8] * c + x[n * 3 + 2], h = high(px, pz);
        const nx = nor[i * 3], ny = nor[i * 3 + 1], nz = nor[i * 3 + 2], faces = (a, b, c) => -((R[r] * nx + R[r + 1] * ny + R[r + 2] * nz) * a + (R[r + 3] * nx + R[r + 4] * ny + R[r + 5] * nz) * b + (R[r + 6] * nx + R[r + 7] * ny + R[r + 8] * nz) * c);
        if (h > py && h >= -1) {      // inside what is drawn there. First order: right on slopes, and at an edge it goes out sideways
          const low = h - 0.2, gx = (Math.max(high(px + e1, pz), low) - Math.max(high(px - e1, pz), low)) / (2 * e1), gz = (Math.max(high(px, pz + e1), low) - Math.max(high(px, pz - e1), low)) / (2 * e1), f = Math.sqrt(1 + gx * gx + gz * gz), ux = -gx / f, uy = 1 / f, uz = -gz / f, d = (h - py) / f, k = FIRM * much[i] * Math.max(0.12, faces(ux, uy, uz)) * (1 + (Math.min(d, 0.02) / DEEP) ** 2), up = k * Math.min(d, 0.03);
          if (!held[i]) { held[i] = 1; stay[i * 3] = px; stay[i * 3 + 1] = py; stay[i * 3 + 2] = pz; }
          let sx = stay[i * 3] - px, sy = stay[i * 3 + 1] - py, sz = stay[i * 3 + 2] - pz; const o = sx * ux + sy * uy + sz * uz; sx -= ux * o; sy -= uy * o; sz -= uz * o; const pull = k * 0.5 * Math.sqrt(sx * sx + sy * sy + sz * sz), most = (stuck && n === 3 ? STUCK : GRIP[n]) * up, u = pull > most ? most / pull : 1, v = k * 0.5 * u, fy = uy * up + sy * v;
          if (u < 1) { stay[i * 3] = px + sx * u; stay[i * 3 + 1] = py + sy * u; stay[i * 3 + 2] = pz + sz * u; } push(n, px, py, pz, ux * up + sx * v, fy, uz * up + sz * v, k * 1.4); if (n === 3) hands += fy;
        } else held[i] = 0;
        const e = trunk(tubes, px, py, pz) - PRESS * size; if (e > 0) { const k = 60000 * much[i] * Math.max(0.2, faces(tx, ty, tz)), f = k * Math.min(e, 0.05); push(n, px, py, pz, tx * f, ty * f, tz * f, k); }
        const z = behind ? behind(px, py) : -9; if (z > pz && z >= -8) {      // the backrest, cushions, a wall
          const low = z - 0.12, gx = (Math.max(behind(px + e2, py), low) - Math.max(behind(px - e2, py), low)) / (2 * e2), gy = (Math.max(behind(px, py + e2), low) - Math.max(behind(px, py - e2), low)) / (2 * e2), f = Math.sqrt(1 + gx * gx + gy * gy), d = (z - pz) / f - INTO * size; if (d > 0) { deep = Math.max(deep, d); const k = CUSHION * much[i] * (1 + (Math.min(d, 0.1) / 0.03) ** 2), p = k * Math.min(d, 0.1) / f; push(n, px, py, pz, -gx * p, -gy * p, p, k); }
        }
      }
      for (let i = 9; i > 0; i -= 3) for (let c = 0; c < 3; c++) { F[i - 3 + c] += F[i + c]; M[i - 3 + c] += M[i + c]; }
      // Every joint turns a little the way it is pushed, and back towards the pose it holds.
      let most = 0; const step = it < 60 ? 0.12 : 0.25;
      for (let i = 0; i < 4; i++) {
        const o = i * 3, above = i ? w : cq, a = i ? i * 4 - 4 : 0, k = HOLD[i] * hold * (i ? ease : 1); let mx = M[o] - (x[o + 1] * F[o + 2] - x[o + 2] * F[o + 1]), my = M[o + 1] - (x[o + 2] * F[o] - x[o] * F[o + 2]), mz = M[o + 2] - (x[o] * F[o + 1] - x[o + 1] * F[o]), stop = 0;
        mul(q1, 0, above, a, t, i * 4); q1[0] = -q1[0]; q1[1] = -q1[1]; q1[2] = -q1[2]; mul(q2, 0, w, i * 4, q1, 0); if (q2[3] < 0) for (let c = 0; c < 4; c++) q2[c] = -q2[c]; const off = 2 * Math.acos(Math.min(1, q2[3]));
        if (off > 1e-5) {
          const sn = Math.sqrt(Math.max(1e-12, 1 - q2[3] * q2[3])), pull = -k * off * (1 + (off / 0.7) ** 2) * (keep && i === 3 ? LOOSE.hand : 1); let dx = q2[0] / sn, dy = q2[1] / sn, dz = q2[2] / sn;
          if (keep && i === 2) { spin(v3, 0, w, 8, lx, ly, lz); const c = (dx * v3[0] + dy * v3[1] + dz * v3[2]) * (1 - LOOSE.twist); dx -= v3[0] * c; dy -= v3[1] * c; dz -= v3[2] * c; } mx += dx * pull; my += dy * pull; mz += dz * pull;
        }
        if (i === 2) { const bend = -2 * Math.atan2(l[8] * (l[11] < 0 ? -1 : 1), Math.abs(l[11])); if (bend < 0.12) { spin(v3, 0, w, 4, -1, 0, 0); const c = 60 * (0.12 - bend); mx += v3[0] * c; my += v3[1] * c; mz += v3[2] * c; } }      // no elbow bends backwards
        if (i > 1) { const e = wrap(twist(l, i * 4) - roll[i]), over = Math.abs(e) - ROLL; if (over > 0) { stop = 25; spin(v3, 0, w, i * 4, lx, ly, lz); const c = -Math.sign(e) * over * stop; mx += v3[0] * c; my += v3[1] * c; mz += v3[2] * c; } }      // no hand rolls over
        const by = step / (k + stop + I[i] * 1.1 + 0.4), far = Math.sqrt(mx * mx + my * my + mz * mz), way = Math.min(far * by, 0.03); most = Math.max(most, way); if (way < 1e-9) continue;
        about(q1, 0, mx / far, my / far, mz / far, way); mul(q2, 0, q1, 0, above, a); q3[0] = -above[a]; q3[1] = -above[a + 1]; q3[2] = -above[a + 2]; q3[3] = above[a + 3]; mul(q1, 0, q3, 0, q2, 0); mul(q2, 0, q1, 0, l, i * 4); const len = Math.hypot(q2[0], q2[1], q2[2], q2[3]); for (let c = 0; c < 4; c++) l[i * 4 + c] = q2[c] / len;
      }
      share(l, 0.3);
      if (!keep && it > 100 && it % 80 === 0 && hands < 0.35 * g * WEIGHT[3] && it < rounds - 160 && ease > 0.02) ease *= 0.35;      // a hand that nothing carries lets go
      if (it > 260 && most < 3e-5) break;
    }
    fk(); return { ...drawn(x, w), local: Object.fromEntries(CHAIN.map((n, i) => [n, Q().fromArray(l, i * 4)])), deep: deep + (deep > 0 ? INTO * size : 0) };
  }
  // Which way the elbow points tells motion.js how to draw the same arm.
  function drawn(x, w) { const root = V().fromArray(x, 3), elbow = V().fromArray(x, 6), wrist = V().fromArray(x, 9), way = wrist.clone().sub(root).normalize(), pole = elbow.clone().sub(root); return { root, elbow, wrist, pole: pole.addScaledVector(way, -pole.dot(way)).normalize(), turn: Q().fromArray(w, 12) }; }
  function reach(s, chest, want) { const q = Q().setFromRotationMatrix(chest), p = V().setFromMatrixPosition(chest), x = [], w = []; CHAIN.forEach((n, i) => { p.add(offs[s][i].clone().applyQuaternion(q)); q.multiply(want[n]); p.toArray(x, i * 3); q.toArray(w, i * 4); }); return drawn(x, w); }
  // out: where to write which way leads out of the trunk
  const within = (tubes, x, y, z, out) => { const d = trunk(tubes, x, y, z); if (d) { out[0] = tx; out[1] = ty; out[2] = tz; } return d; };
  return { settle, reach, skin, within, forget() { made = {}; } };
}
