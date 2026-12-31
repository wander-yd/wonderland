// 坐著時身體的樣子：照真人靜止時的姿勢，加上真人會有的小動作。
// How somebody holds themselves while they sit: a still moment of a real person, on this body and on this seat, and the little a real person moves meanwhile.
// motion.js asks this before it works out legs and arms, so feet stay on the real floor, and every seat, height and outfit gets it at once.
// A seat is looked at once (ground.under): where its front edge is, so that no calf goes into a cushion, and what stands behind, so that nobody's back goes into it.
//
//   motion.posture = createPosture(motion, lists)      lists: which recordings, for each kind of seat (seated in measures.js). The first one says how trunk and legs are, the others are only tried for the arms (hands.js)
//   posture.step(dt, seat, calm)       every picture, first
//   posture.sits                       on a chair or a sofa: { now, drift, goal, hips }, otherwise null;  posture.front: how far ahead of the middle that seat ends, null where nobody looked or a table hides it;  posture.rise: how much higher the hips have to be because they are tipped to one side, or because the seat is higher there than its number says
//   posture.part                       on a seat that has a pose of its own (half lying, kneeling, legs on the seat): then the trunk is only turned a little, and moves a little. Otherwise null
//   posture.foot(s, sole)              where a foot goes, seen from the middle of the seat: { p, up, yaw }. sole: how high above the floor of the seat
//   posture.apart(s)                   half lying with the feet on the floor: how far this foot is from where both would stand side by side
//   posture.trunk(k, breath)           turns hips, back, neck and head that far (0 to 1) into it;  posture.partly(k) for a seat with a pose of its own
//   posture.arms                       the names whose arms may be tried here, in turn;  posture.wants(name) => { L, R }, each { shoulder, upperArm, lowerArm, hand }: turns from joint to joint
//   posture.key                        changes when they sit another way
//   posture.fixed(other)               the same on other bones and without any movement, for whoever wants to know where they will end up (sitting.js, seated.js)
import * as THREE from 'three';
import { clamp, mix, D } from '../../maths.js';
import { raw } from '../../bytes.js';
import { FROM, STEP, LONG, WALL } from '../resting.js';
import { OF, JOINTS } from '../sitting.js';
import { NAMES } from '../lying/tree.js';
import { STILLS, MOVES } from './recordings.js';

// 可以改：LIVE 是小動作的大小（1 是跟錄影一樣），HEAD 是頭跟著錄影轉多少（0 到 1；其他時候頭看哪裏由 look.js 決定）。
const LIVE = 0.7, HEAD = 0.35;
// 可以改：PRESS 是背可以壓進靠背多深（公尺）。FAR 是臀部離椅子正中間最多往後、往前多少（公尺）。LOOSE 是披在背後的長髮和鋪在身後的外套下擺可以被壓扁多少；為了它們最多往前坐到 ROOM 那裏。
const PRESS = 0.012, FAR = [-0.07, 0.17], LOOSE = 0.03, ROOM = 0.02;
// 可以改：ROUND 是上背最多比下背多彎幾度，太大就像駝背（被錄的人坐凳子，常有 12 到 23 度）；每個人自己的寫在 measures.js 的 seated。BOW 是身體最多往後、往前傾幾度。NOD 是頭最多低幾度。
const ROUND = 9, BOW = [-3, 5], NOD = 4;
const BUTTOCK = 0.085;      // metres from the middle of the hips to where one sits, to the side
// 可以改：CALF 是小腿從骨頭到後面有多厚，HEEL 是腳跟離椅子前緣至少多遠，THIGH 是大腿骨在椅子前緣上方至少多高（公尺）。
const CALF = 0.055, HEEL = 0.07, THIGH = 0.035;
// 可以改：穿裙子的人坐著時，兩邊膝蓋、兩腳離多開（公尺）。
const KNEES = 0.135, FEET = 0.105;
// 可以改：名字後面寫 ~sL 或 ~sR 時，兩腿一起斜向一邊：兩腳往旁邊、那一側的腳往前、膝蓋往旁邊（公尺）、腳尖轉多少（弧度）。
const SLANT = { aside: 0.1, ahead: 0.02, knee: -0.025, toes: 0.22 };
// 可以改：COLLAR 是肩膀跟著錄影抬多少（0 到 1）。
const COLLAR = 0.6;
const Q = () => new THREE.Quaternion(), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), X = V(1), Y = V(0, 1), SIDES = ['L', 'R'], J = { L: 1, R: -1 }, TRUNK = ['hips', 'spine', 'chest', 'neck', 'head'], ARM = ['shoulder', 'upperArm', 'lowerArm', 'hand'];
// Leaning by a degree: the hips take most of it, and neck and head go the other way, so that somebody goes on looking ahead.
const BACK = { hips: -0.92, spine: 0.03, chest: 0.05, neck: 0.32, head: 0.38 };
const moves = (() => { let rows = null; return () => rows ??= Float32Array.from(new Int16Array(raw(MOVES.data)), v => v / 100); })();

// What is around a seat, seen from its middle: front, the edge in front; behind(y), where the backrest begins at this height over the seat, -9 without one.
function around(under, seat) {
  const n = u => Math.round((u - FROM) / STEP), out = { front: 0.22, behind: () => -9 }; if (!under) return out; let i = n(0.06); while (i < LONG - 1 && under[i] > seat.h - 0.3 && under[i] < seat.h + 0.15) i++;
  const table = under[i] >= seat.h + 0.15, edge = FROM + (i - 0.5) * STEP; out.table = table; out.front = table ? Math.min(edge, 0.22) : i < LONG - 1 ? edge : 0.3;
  const wall = []; for (let y = 0; y <= 16; y++) { let z = -9; for (let k = n(-0.03); k > n(-0.75); k--) if (under[k] >= seat.h + 0.04 + y * 0.05) { z = FROM + (k + 0.5) * STEP; break; } wall.push(z); }
  const stands = y => { const f = clamp((y - 0.04) / 0.05, 0, 15.999), a = Math.floor(f); return wall[a + 1] < -8 ? f - a < 0.5 ? wall[a] : -9 : mix(wall[a], wall[a + 1], f - a); }; const upright = y => { let i = 0; while (i < WALL.length - 1 && WALL[i + 1] <= y) i++; const a = under.wall?.[i] ?? -9, b = under.wall?.[i + 1] ?? a; return b < -8 || a < -8 ? Math.max(a, y > WALL[i] + 0.03 ? b : -9) : mix(a, b, clamp((y - WALL[i]) / (WALL[i + 1] - WALL[i] || 1), 0, 1)); };
  out.top = z => under[n(z)] - seat.h; out.behind = y => y < 0.04 ? -9 : Math.max(stands(y), upright(y)); return out;
}

// Which list a seat takes: a big pad, a bean bag, legs up along a bench or in a tub, a cushion on the floor. sit: a chair or a sofa. null: a flat pad, on which one lies more than one sits, and beds.
export const kindOf = seat => seat.pose === 'lounge' ? seat.floor ? 'bag' : seat.flat ? null : 'pad' : seat.pose === 'lie' ? null : seat.pose === 'sit' && seat.along ? seat.tub ? 'tub' : 'bench' : seat.pose === 'sit' && seat.h < 0.35 ? 'low' : 'sit';

export function createPosture(motion, lists, { much = 1 } = {}) {
  const { rig: { at, bones }, legs, manner: M, size } = motion, legTop = at.upperLegL.clone().sub(at.hips), ankleH = at.footL.y, u = legs.L.u.length(), l = legs.L.l.length(), links = Object.fromEntries(TRUNK.map((n, i) => [n, TRUNK[i + 1] ? at[TRUNK[i + 1]].clone().sub(at[n]) : V(0, 0.12 * size)]));
  const skirt = () => !M.casual;      // whoever sits neatly keeps the knees together

  // One recording on this figure: every joint seen from the one before it, and where thighs and shins point.
  function prepare(name) {
    const [still, way] = name.split('~'), { turns, rest, arms } = STILLS[still], W = {}, place = n => V(...rest[OF[n]]), out = { name, q: {}, turns: {}, thigh: {}, shin: {}, yaw: {}, feet: {}, z: 0, lean: 0 };
    for (const n of NAMES) W[n] = Q().fromArray(turns[JOINTS.indexOf(OF[n])]).normalize();
    // The recorded person stood in a T-pose and this figure's arms hang, so each arm is first brought to where theirs was.
    for (const s of SIDES) for (const [n, a, b] of [['upperArm', 'upperArm', 'lowerArm'], ['lowerArm', 'lowerArm', 'hand'], ['hand', 'lowerArm', 'hand']]) W[n + s].multiply(Q().setFromUnitVectors(at[b + s].clone().sub(at[a + s]).normalize(), place(b + s).sub(place(a + s)).normalize()));
    // Whoever was recorded sat with nothing behind them, and nearly everybody lets the back hang there; on a sofa that reads as hunched. The line from the hips to the neck stays, the bend in it gets a limit (hollow backs too). The shoulders go along.
    { const e = {}, long = {}, part = TRUNK.slice(0, 3), had = SIDES.map(s => W.chest.clone().invert().multiply(W['shoulder' + s])), most = (lists.round ?? ROUND) * D; let sum = 0, line = 0; for (const n of part) { e[n] = new THREE.Euler().setFromQuaternion(W[n], 'YXZ'); long[n] = links[n].length(); sum += long[n]; line += long[n] * e[n].x; } line /= sum;
      const bend = e.chest.x - (e.hips.x * long.hips + e.spine.x * long.spine) / (long.hips + long.spine), k = Math.min(1, most / Math.max(Math.abs(bend), 1e-6)); for (const n of part) { e[n].x = line + (e[n].x - line) * k; W[n].setFromEuler(e[n]); } SIDES.forEach((s, i) => W['shoulder' + s].copy(W.chest).multiply(had[i])); }
    // How far the back leans, forward counted as more.
    { const v = V(); let up = 'hips'; for (const n of ['spine', 'chest', 'neck']) { v.add(links[up].clone().applyQuaternion(W[up])); up = n; } out.pitch = Math.atan2(v.z, v.y) / D; }
    // The head: where somebody looks is not part of the posture, so most of its turning is left out. How it is held to the side stays.
    { const e = new THREE.Euler().setFromQuaternion(W.head, 'YXZ'), c = new THREE.Euler().setFromQuaternion(W.chest, 'YXZ'); e.y = c.y * 0.5 + (e.y - c.y) * HEAD * 0.5; e.x = clamp(e.x * 0.5, -5 * D, NOD * D); e.z *= 0.8; const h = Q().setFromEuler(e); W.neck = W.chest.clone().slerp(h, 0.6); W.head = h; }
    let up = null; for (const n of TRUNK) { out.q[n] = up ? W[up].clone().invert().multiply(W[n]) : W[n].clone(); const e = new THREE.Euler().setFromQuaternion(out.q[n], 'YXZ'); out.turns[n] = [clamp(e.y, -9 * D, 9 * D), clamp(e.z, -7 * D, 7 * D)]; up = n; }
    for (const s of SIDES) { let up = 'chest'; for (const n of ARM) { out.q[n + s] = W[up].clone().invert().multiply(W[n + s]); up = n + s; } }
    for (const n in arms) out.q[n] = Q().fromArray(arms[n]).normalize();      // arms somebody liked, on the body of another recording
    for (const s of SIDES) {
      const j = way ? J[way[1]] : 0, toes = V(0, 0, 1).applyQuaternion(W['foot' + s]); out.thigh[s] = place('lowerLeg' + s).sub(place('upperLeg' + s)).applyQuaternion(W['upperLeg' + s]).normalize(); out.shin[s] = place('foot' + s).sub(place('lowerLeg' + s)).applyQuaternion(W['lowerLeg' + s]).normalize(); out.yaw[s] = Math.atan2(toes.x, toes.z);
      out.feet[s] = { aside: SLANT.aside * j, ahead: j && way[1] === s ? SLANT.ahead : 0, knee: SLANT.knee * j, toes: SLANT.toes * j };
    }
    return out;
  }
  const made = new Map(), of = name => { if (!made.has(name)) made.set(name, prepare(name)); return made.get(name); };

  const S = { now: null, drift: [0, 0], live: 0, goal: { L: { p: V(), knee: V() }, R: { p: V(), knee: V() } }, get hips() { return bent('hips', S.now, S.now.lean, hipsQ); } }, a = new Float32Array(MOVES.wide), r = V(), q = Q(), one = Q(), hipsQ = Q(), W = Q(), foot0 = V(), at0 = V(), v = V(), knee = V(), ankle = V();
  let clock = Math.random() * 40, place = null, spot = '', full = false, kind = null, high = 0.45, rise = 0; const pace = 0.85 + 0.3 * Math.random();

  // A bone of the trunk in this posture, leaning by so many degrees more.
  function bent(n, p, lean, out) { out.copy(p.q[n]); if (lean) { q.setFromAxisAngle(X, BACK[n] * lean * D); if (n === 'hips') out.premultiply(q); else out.multiply(q); } return out; }
  // How far the back is from what stands behind it, at its nearest. z: how far ahead of the middle of the seat the hips are. top: how many bones count, from the hips up.
  const rear = (n, k) => n === 'neck' ? 0.05 * size : n === 'head' ? motion.guard?.skull.back ?? 0.1 * size : motion.guard?.rear(n, k) ?? 0.1 * size;
  function gap(p, lean, z, top = 5) {
    let least = 9; W.identity(); at0.set(0, M.seatThick, z); for (const n of TRUNK.slice(0, top)) { W.multiply(bent(n, p, lean, one)); for (const k of [0.15, 0.5, 0.85]) { v.copy(links[n]).multiplyScalar(k); v.z -= rear(n, k); v.applyQuaternion(W).add(at0); least = Math.min(least, v.z - place.behind(v.y)); } at0.add(v.copy(links[n]).applyQuaternion(W)); } return least;
  }
  // Long hair down the back, and the hem of a coat that lies on the seat behind them, need room too: how far these are from what stands behind, with the hips over the middle of the seat.
  function loose() {
    let least = 9; const { guard } = motion, hem = at.hem6, long = guard?.flap.long; if (guard) for (let y = 0.05; y < 0.5; y += 0.05) least = Math.min(least, at.hips.z - guard.trail(at.hips.y + y * size - M.seatThick) - place.behind(y * size));
    if (hem && long) { const up = Math.max(0.01, M.seatThick + hem.y - at.hips.y); least = Math.min(least, hem.z - at.hips.z - Math.sqrt(Math.max(0, long * long - up * up)) - place.behind(0.06) - 0.015); } return least;
  }
  // The same posture on this seat: as far back as the thighs allow, and upright enough to stay out of the backrest.
  function fit(p) {
    const o = { ...p }; if (!full) return o; o.z = 0; let need = -9; for (const s of SIDES) { leg(o, s, 0); need = Math.max(need, place.front + CALF * size - knee.z); } const upright = (p.pitch - clamp(p.pitch, ...BOW)) / 0.88, back = -gap(p, upright, 0, 2) - PRESS; o.z = clamp(Math.max(need, back, Math.min(ROOM * size, -loose() - LOOSE)), ...FAR.map(v => v * size)); o.lean = upright;
    if (gap(p, upright, o.z) < -PRESS) { let a = upright - 24, b = upright; for (let i = 0; i < 8; i++) { const m = (a + b) / 2; if (gap(p, m, o.z) > -PRESS) a = m; else b = m; } o.lean = a; } return o;
  }
  // Thighs and shins point as in the recording, for legs and seats of any size. Leaves the knee in `knee` and the ankle in `ankle`, seen from the middle of the seat on its floor. sole: how high the sole is.
  function leg(p, s, sole) {
    const j = J[s], other = s === 'L' ? 'R' : 'L', way = p.feet[s], hip = foot0.copy(legTop); hip.x *= j; hip.applyQuaternion(bent('hips', p, p.lean, hipsQ)); hip.y += high + rise + M.seatThick; hip.z += p.z; const T = p.thigh[s], shin = r.copy(p.shin[s]); if (shin.y > -0.35) shin.y = -0.35; shin.normalize();
    let drop = clamp(hip.y - (sole + ankleH - shin.y * l), -0.35 * u, 0.93 * u); const most = place && place.front > hip.z + 0.05 ? u * Math.sin(Math.atan2(Math.max(0.01, hip.y - high - THIGH * size), place.front - hip.z)) : u;
    if (drop > most) { drop = most; const tall = clamp((hip.y - drop - sole - ankleH) / l, 0.2, 0.999), k = Math.sqrt(1 - tall * tall) / (Math.hypot(shin.x, shin.z) || 1); shin.set(shin.x * k, -tall, shin.z * k); }      // no thigh goes through the edge of the seat: the knee stays up, and the foot comes nearer
    const flat = Math.sqrt(u * u - drop * drop), neat = skirt(); let yaw = Math.atan2(T.x, T.z), sx = shin.x;
    if (neat) { const both = Math.atan2(p.thigh.L.x + p.thigh.R.x, p.thigh.L.z + p.thigh.R.z), most = Math.asin(clamp((KNEES * size / 2 - legTop.x) / u, -0.4, 0.4)); yaw = clamp(both, -0.3, 0.3) + clamp(yaw - both, j > 0 ? -0.2 : -most, j > 0 ? most : 0.2); sx = (p.shin.L.x + p.shin.R.x) / 2; }
    knee.set(hip.x + Math.sin(yaw) * flat + way.knee * size, hip.y - drop, hip.z + Math.cos(yaw) * flat); ankle.set(knee.x + sx * l, sole, knee.z + shin.z * l);
    if (neat) { const mid = hip.x - j * legTop.x + Math.sin(yaw) * flat * 0.6, k = clamp(ankle.x - mid - j * FEET * size / 2, -0.1, 0.1); ankle.x = mid + j * FEET * size / 2 + k * 0.5; }
    ankle.x += way.aside * size; const lead = clamp((p.shin[s].z - p.shin[other].z) * l + (T.y - p.thigh[other].y) * -0.2, 0, 0.14);
    if (place) { ankle.z = Math.max(ankle.z, place.front + HEEL * size + lead); const over = place.front + CALF * size * 0.8 - knee.z; if (over > 0) ankle.z = Math.max(ankle.z, knee.z + Math.min(0.16, over * 5)); }      // the calf in front of the cushion, the heel in front of the seat, and the foot that was ahead stays ahead
    ankle.z += way.ahead * size;
  }
  // The small movements at this moment.
  function sample() { const list = moves(), n = list.length / a.length, f = clock * MOVES.fps * pace % n, i = Math.floor(f), e = f - i, o = i * a.length, p = (i + 1) % n * a.length; for (let c = 0; c < a.length; c++) a[c] = list[o + c] + (list[p + c] - list[o + c]) * e; }
  const add = (n, c, k) => { r.set(a[c], a[c + 1], a[c + 2]).multiplyScalar(k * D); const l = r.length(); if (l > 1e-6) bones[n].quaternion.multiply(q.setFromAxisAngle(r.divideScalar(l), l)); };

  const me = {
    falls: !!lists.falls,
    get sits() { return S.now && full ? S : null; }, get part() { return S.now && !full ? S : null; }, get front() { return S.now && place && !place.table ? place.front : null; }, get rise() { return S.now ? rise : 0; }, get key() { return S.now ? `${S.now.name} ${S.now.z.toFixed(2)} ${S.now.lean.toFixed(0)}` : ''; },
    get arms() { return S.now ? [...new Set((lists[kind] ?? lists.sit).map(n => n.split('~')[0]))] : []; },
    wants(name) { const { q } = of(name); return Object.fromEntries(SIDES.map(s => [s, { shoulder: Q().slerp(q['shoulder' + s], COLLAR), upperArm: q['upperArm' + s], lowerArm: q['lowerArm' + s], hand: q['hand' + s] }])); },
    step(dt, seat, calm) {
      clock += dt; const next = seat ? kindOf(seat) : null; if (!next) { S.now = null; spot = ''; return; }
      const key = `${seat.x.toFixed(2)},${seat.z.toFixed(2)},${seat.h.toFixed(2)},${seat.pose}`; if (key !== spot) { spot = key; kind = next; full = next === 'sit' && seat.pose === 'sit'; high = seat.h; place = full ? around(motion.ground?.under?.(seat), seat) : null; rise = 0; S.now = fit(of((lists[kind] ?? lists.sit)[0])); rise = (kind === 'low' ? 0 : (Math.abs(Math.sin(S.now.turns.hips[1])) + (full ? Math.max(0, -v.copy(Y).applyQuaternion(bent('hips', S.now, S.now.lean, one)).z) * 0.7 : 0)) * BUTTOCK * size) + clamp(place?.top?.(S.now.z) ?? 0, 0, 0.03); }
      S.live = LIVE * Math.min(1, calm * 1.2) * much; sample(); S.drift[0] = a[0] * 0.01 * S.live * size; S.drift[1] = a[2] * 0.01 * S.live * size;
    },
    foot(s, sole = 0) { const g = S.goal[s]; leg(S.now, s, sole); g.p.copy(ankle); g.knee.copy(knee); g.yaw = clamp(S.now.yaw[s], -0.7, 0.7) * (skirt() ? 0.5 : 1) + S.now.feet[s].toes; return g; },
    apart(s) { const p = S.now, neat = skirt(), at = t => [u * p.thigh[t].x + l * p.shin[t].x, u * p.thigh[t].z + l * p.shin[t].z], A = at(s), B = at(s === 'L' ? 'R' : 'L'), side = neat ? 0.02 : 0.05; return { x: clamp((A[0] + B[0]) / 2, -side, side) + p.feet[s].aside * size, z: clamp((A[1] - B[1]) / 2, -0.09, 0.09) * size + p.feet[s].ahead * size, yaw: clamp(p.yaw[s], -0.5, 0.5) * (neat ? 0.5 : 1) + p.feet[s].toes }; },
    trunk(k, breath) { const { now, live } = S, m = live * k; for (const n of TRUNK) bones[n].quaternion.slerp(bent(n, now, now.lean, one), k); add('hips', 3, m); add('spine', 6, m); add('chest', 9, m); add('neck', 12, m * 0.35); add('head', 15, m * 0.35); bones.chest.rotateX(breath * 0.55 * D * k); },
    partly(k) { const { now, live } = S, m = live * k; for (const n of TRUNK) { const [y, z] = now.turns[n]; bones[n].rotateY(y * k); bones[n].rotateZ(z * k); } add('spine', 6, m); add('chest', 9, m); add('neck', 12, m * 0.35); add('head', 15, m * 0.35); },
    fixed(other) { if (!S.now) return null; const o = createPosture(other, lists, { much: 0 }); o.like({ now: S.now, place, full, high, kind, rise }); return o; },
    like(o) { ({ place, full, high, kind, rise } = o); S.now = o.now; me.step = () => {}; },
  };
  return me;
}
