// 坐下和起身：用真人錄影的動作，頭尾接到每個人自己的站姿和坐姿，所以高矮和椅子高低都合適。
// Plays a movement that was made beforehand, bent so that it begins in the pose somebody is in and ends in the pose they are going to.
//
// A clip says how each bone is turned from a T-pose, and where hips and ankles are, in the frame of the seat (facing 0, the seat in the middle of the room).
// What it lacks at both ends is measured when it begins, and shared out on the way: turns and hips evenly, each foot only while that foot moves. So a foot that stands does not slide.
// The legs are then worked out from hips and ankles with the solver of motion.js, so every length of leg fits.
import * as THREE from 'three';
import { clamp, mix, smooth, turn, D } from '../maths.js';
import { raw } from '../bytes.js';
import { createMotion } from './motion.js';
import recorded from './sittings.js';

// 可以改：什麼時候踏小步（0 開始，1 結束）。early：錄影裡沒有踏步的腳，先踏到錄影的位置。late：坐好以後，再踏到自己習慣的位置。RISE：起身時的同一件事。
const STEP = { early: { L: [0, 0.18], R: [0.12, 0.3] }, late: { L: [0.66, 0.84], R: [0.8, 0.98] } };
const RISE = { early: { L: [0, 0.17], R: [0.14, 0.32] }, late: { L: [0.56, 0.78], R: [0.72, 0.98] } };
// 可以改：人自己的站姿用多久換成錄影的動作（into，0 到 1），什麼時候開始換成自己的坐姿（out）。DOWN：頭最多低幾度。LEAN_MOST：上身最多往前彎幾度。
const FADE = { into: 0.32, out: 0.66 }, DOWN = 32 * D, LEAN_MOST = 38 * D;
// 可以改：手什麼時候開始離開錄影、往自己腿上去（HANDS，0 到 1），途中手腕離大腿和椅面至少幾公尺（CLEAR）。
const HANDS = [0.42, 0.9], CLEAR = 0.05;
// 可以改：腳跟離椅子前緣至少幾公尺。
const HEEL = 0.09;
const Q = () => new THREE.Quaternion(), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), SIDES = ['L', 'R'];
// Our joints, and what they are called in the recordings.
export const OF = { hips: 'Hips', spine: 'Spine2', chest: 'Chest', neck: 'Neck2', head: 'Head' };
for (const [s, S] of [['L', 'Left'], ['R', 'Right']]) Object.assign(OF, { ['shoulder' + s]: S + 'Shoulder', ['upperArm' + s]: S + 'Arm', ['lowerArm' + s]: S + 'ForeArm', ['hand' + s]: S + 'Hand', ['upperLeg' + s]: S + 'Leg', ['lowerLeg' + s]: S + 'Shin', ['foot' + s]: S + 'Foot', ['toe' + s]: S + 'ToeBase' });
export const JOINTS = Object.values(OF), RATE = 15;
const NAMES = Object.keys(OF), ARM = /^(upperArm|lowerArm|hand)/, NEXT = { upperArm: 'lowerArm', lowerArm: 'hand', upperLeg: 'lowerLeg', lowerLeg: 'foot' };

// A clip as tools/sittings.mjs packs it, opened once for everybody. A name that ends in ~ is the same one with left and right changed over.
const opened = new Map(), WIDE = JOINTS.length * 3 + 13, swap = j => j.startsWith('Left') ? 'Right' + j.slice(4) : j.startsWith('Right') ? 'Left' + j.slice(5) : j;
export function open(name) {
  if (opened.has(name)) return opened.get(name);
  const flip = name.endsWith('~'), c = recorded[flip ? name.slice(0, -1) : name], data = new Int16Array(raw(c.data)), m = flip ? -1 : 1, from = JOINTS.map(j => JOINTS.indexOf(flip ? swap(j) : j)), base = JOINTS.length * 3, sides = flip ? [1, 0] : [0, 1], out = { names: JOINTS, floor: 0, turn: c.turn * m, seconds: c.seconds, still: sides.map(k => c.still[k]), rest: Object.fromEntries(JOINTS.map((j, i) => { const [x, y, z] = c.rest[from[i]]; return [j, [x * m, y, z]]; })), q: [], root: [], feet: [], way: [], up: [] };
  for (let k = 0; k < data.length; k += WIDE) {
    const n = i => data[k + base + i] / 10000; out.q.push(from.map(j => { const x = data[k + j * 3] / 32767, y = data[k + j * 3 + 1] / 32767, z = data[k + j * 3 + 2] / 32767; return [x, y * m, z * m, Math.sqrt(Math.max(0, 1 - x * x - y * y - z * z))]; }));
    out.root.push([n(0) * m, n(1), n(2)]); out.feet.push(sides.map(j => [n(3 + j * 3) * m, n(4 + j * 3), n(5 + j * 3)])); out.way.push(sides.map(j => n(9 + j))); out.up.push(sides.map(j => n(11 + j)));
  }
  opened.set(name, out); return out;
}

const glideOf = t => smooth(t, 0, 0.3);
// A clip on one figure: at(t) fills W (turns), hips and ankles (places), t from 0 to 1. way: per foot, how much of its whole way it has gone by then.
function fit(clip, { at }) {
  const rest = n => V(...clip.rest[n]), col = n => clip.names.indexOf(OF[n]), A = {}, last = clip.q.length - 1;
  for (const n of NAMES) { const s = n.at(-1), next = NEXT[n.slice(0, -1)]; A[n] = Q(); if (next) A[n].setFromUnitVectors(at[next + s].clone().sub(at[n]).normalize(), rest(OF[next + s]).sub(rest(OF[n])).normalize()); }
  for (const s of SIDES) A['hand' + s].copy(A['lowerArm' + s]);
  const leg = p => p[0].distanceTo(p[1]) + p[1].distanceTo(p[2]), k = leg([at.upperLegL, at.lowerLegL, at.footL]) / leg([rest('LeftLeg'), rest('LeftShin'), rest('LeftFoot')]);
  const hip0 = rest('Hips').y - clip.floor, ankle0 = rest('LeftFoot').y - clip.floor, now = { W: Object.fromEntries(NAMES.map(n => [n, Q()])), hips: V(), ankles: { L: V(), R: V() }, way: { L: 0, R: 0 }, lift: { L: 0, R: 0 }, along: 0 }, a = Q(), b = Q(), p = V();
  // along: how much of its way the body has gone over the floor: between the two feet, and evenly, so that it is never left leaning away from them.
  const along = clip.way.map((_, i) => { let sum = 0, n = 0; for (let j = Math.max(0, i - 3); j <= Math.min(last, i + 3); j++) { for (const f of [0, 1]) { sum += clip.still?.[f] ? glideOf(j / last) : clip.way[j][f]; n++; } } return sum / n; });
  const between = (list, i, u, out) => out.fromArray(list[i]).lerp(p.fromArray(list[i + 1]), u);
  return { seconds: clip.seconds, now, at(t) {
    const f = clamp(t, 0, 1) * (last - 1e-3), i = Math.floor(f), u = f - i;
    for (const n of NAMES) { const c = col(n); now.W[n].copy(a.fromArray(clip.q[i][c]).slerp(b.fromArray(clip.q[i + 1][c]), u)).multiply(A[n]); }
    between(clip.root, i, u, now.hips); now.hips.set(now.hips.x * k, at.hips.y + (now.hips.y - hip0) * k, now.hips.z * k);
    now.along = along[i] + (along[i + 1] - along[i]) * u;
    SIDES.forEach((s, j) => { between(clip.feet.map(v => v[j]), i, u, now.ankles[s]); const o = now.ankles[s]; o.set(o.x * k, at.footL.y + (o.y - ankle0) * k, o.z * k); now.lift[s] = clip.up[i][j] + (clip.up[i + 1][j] - clip.up[i][j]) * u; now.way[s] = clip.still?.[j] ? null : clip.way[i][j] + (clip.way[i + 1][j] - clip.way[i][j]) * u; });
    return now;
  } };
}

// The pose the bones are in, as turns and places in the frame of a seat: { x, y, z, facing }.
function read({ group, bones, at }, seat) {
  group.updateMatrixWorld(true); const back = Q().setFromAxisAngle(UP, -seat.facing), o = V(seat.x, seat.y, seat.z), out = { W: {}, ankles: {} }, place = b => b.getWorldPosition(V()).sub(o).applyQuaternion(back);
  for (const n of NAMES) out.W[n] = bones[n].getWorldQuaternion(Q()).premultiply(back); out.hips = place(bones.hips); for (const s of SIDES) out.ankles[s] = place(bones['foot' + s]); return out;
}

// sits: { sit: [names], rise: name, pace: { sit, rise } } as in src/<who>/measures.js. Each way down is there both ways round; which one is taken depends on how they stand to the seat. pace: how much quicker than it was made.
export function createClips(motion, { sit, rise, pace: { sit: down = 1, rise: up = 1 } = {} }) {
  const { rig, legs, solve } = motion, { group, bones } = rig, fits = new Map(), of = name => { if (!fits.has(name)) fits.set(name, fit(open(name), rig)); return fits.get(name); }, ways = sit.flatMap(n => [n, n + '~'].map(name => ({ name, turn: recorded[n].turn * (name === n ? 1 : -1) })));
  // Another motion on bones of its own that nobody sees, to ask where somebody will end up.
  let other = null; const ghost = () => other ??= createMotion(bonesOf(rig), motion.ground);
  const sole = rig.at.toeL.clone().sub(rig.at.footL).setX(0);
  let run = null, before = null;                       // before: what was shown last, for going on from there when somebody changes their mind
  const q = Q(), p = V(), W = Object.fromEntries(NAMES.map(n => [n, Q()])), hips = V(), ankles = { L: V(), R: V() }, side = V(), lean = Q(), own = {}, inv = Q(), flat = Q(), pole = V(), knee = V();
  const less = (from, clip) => { const o = { W: {}, hips: from.hips.clone().sub(clip.hips), ankles: {} }; for (const n of NAMES) o.W[n] = from.W[n].clone().multiply(clip.W[n].clone().invert()); for (const s of SIDES) o.ankles[s] = from.ankles[s].clone().sub(clip.ankles[s]); return o; };
  // The one that begins nearest to how they stand. Half a turn goes the shorter way round.
  const pick = ({ facing, from }) => { const off = turn(from.facing - facing) / D, far = c => Math.abs(c.turn - off); return ways.reduce((a, b) => far(b) < far(a) ? b : a).name; };
  const suits = s => s && s.pose === 'sit' && !s.along && s.h >= 0.35;
  function begin(seat) {
    const g = ghost(), { x, y, z, facing, from } = seat; Object.assign(g.manner, motion.manner); g.palms = null; g.posture = motion.posture?.fixed(g) ?? null;
    const clip = of(seat.up ? rise : pick(seat));
    // The other end, and also this one when they aren't there any more: somebody who changes their mind halfway, or whom one becomes in the middle.
    const at = seat.up ? 1 - seat.share : seat.share, stands = () => { g.stand(from); for (let i = 0; i < (seat.up ? 20 : 1); i++) g.update(0.05, from, null, 0); return read(g.rig, seat); }, sits = () => { g.stand(from); g.update(1e-4, { x, y, z, facing }, { ...seat, up: false, share: 1 }, 0); if (motion.palms) { g.palms = motion.palms.known(); g.update(1e-4, { x, y, z, facing }, { ...seat, up: false, share: 1 }, 0); } return read(g.rig, seat); }, here = at < 0.04;
    const a = here ? read(rig, seat) : seat.up ? sits() : stands(), b = seat.up ? stands() : sits(); return { up: !!seat.up, sits, tip: { L: 0, R: 0 }, clip, start: less(a, clip.at(0)), end: less(b, clip.at(1)), soft: before && seat.share > 0.02 && seat.share < 0.98 ? 1 : 0 };
  }
  // On the way to the lap a hand goes over the thigh, not through it, and over the seat, not into it. Only the arm bends for that; the hand keeps its direction.
  // by, o: from the frame of the seat into that of the figure. share: how much of it counts.
  const where = n => n === 'hips' ? hips.clone() : bones[n].position.clone().applyQuaternion(W[bones[n].parent.name]).add(where(bones[n].parent.name)), thick = s => { const t = motion.guard?.tubes.find(t => t.name === 'upperLeg' + s)?.bent, l = t ? [...t].filter(Boolean).sort((a, b) => a - b) : []; return Math.min(l.length ? l[l.length >> 2] : 0.08 * motion.size, 0.1 * motion.size); };
  function over(seat, dt, by, o, share) {
    const back = by.clone().invert(), across = V(1).applyQuaternion(W.hips), size = motion.size; run.thick ??= { L: thick('L'), R: thick('R') }; run.lift ??= { L: V(), R: V() }; run.aim ??= { L: V(), R: V() };
    for (const s of SIDES) {
      const [up, lo, hand] = ['upperArm', 'lowerArm', 'hand'].map(n => bones[n + s]), wrist = where('hand' + s), palm = V(0, -0.08 * size, 0).applyQuaternion(W['hand' + s]), away = V();
      if (share > 0) for (const at of [0, 1, 2]) {      // wrist, knuckles, fingertips; the tips only keep off the seat
        const x = wrist.clone().add(away).addScaledVector(palm, at), was = x.clone(); let up = 0;
        if (at < 2) for (const l of SIDES) {
          const leg = bones['upperLeg' + l], a = leg.position.clone().applyQuaternion(W.hips).add(hips), b = bones['lowerLeg' + l].position.clone().applyQuaternion(leg.quaternion).applyQuaternion(W.hips), long = b.lengthSq(), k = x.clone().sub(a).dot(b) / long, lies = smooth(Math.hypot(b.x, b.z) / Math.sqrt(long), 0.45, 0.85) * smooth(k, -0.1, 0.1) * (1 - smooth(k, 0.95, 1.15)), d = x.clone().sub(a).addScaledVector(b, -k), R = run.thick[l] + CLEAR * size, r = d.length(), beside = d.dot(across) * (l === 'L' ? 1 : -1);
          if (r >= R || !lies) continue;
          // Beside its own thigh it goes out, above or between the two it goes up, and in between a share of both.
          const out = l === s ? smooth(beside, 0, 0.03 * size) * (1 - smooth(d.y - beside, -0.03 * size, 0.03 * size)) : 0; up = Math.max(up, (Math.sqrt(Math.max(0, R * R - d.x * d.x - d.z * d.z)) - d.y) * lies * (1 - out)); d.y += 0.03 * size; x.addScaledVector(d.normalize(), (R - r) * lies * out);
        }
        x.y += Math.min(up, Math.max(0, 0.18 * size - away.y));
        const p = x.clone().sub(o).applyQuaternion(back), side = Math.abs(p.x) - (seat.wide ?? 0.5) / 2, front = p.z - Math.max(seat.front ?? 0.2, motion.posture?.front ?? 0), low = seat.h + (at < 2 ? CLEAR : 0.01) * size - p.y, near = 1 - smooth(Math.max(side, front), 0, 0.1); if (low > 0 && low < 0.5) x.y += low * near;
        away.add(x.sub(was));
      }
      const e = 1 - Math.exp(-dt * 24), lift = run.lift[s].lerp(run.aim[s].lerp(away.multiplyScalar(share), e), e);      // twice, so that it neither starts nor stops with a jolt
      if (lift.lengthSq() < 1e-6) continue;
      const root = where('upperArm' + s), elbow = where('lowerArm' + s), Sh = W['shoulder' + s], inSh = Sh.clone().invert(), line = wrist.clone().sub(root).normalize(), bend = elbow.sub(root); bend.addScaledVector(line, -bend.dot(line)).add(V(s === 'L' ? 0.02 : -0.02, 0, -0.03).applyQuaternion(W.chest)); bend.normalize().lerp(pole.set(s === 'L' ? 0.5 : -0.5, 0, -0.5).applyQuaternion(W.hips).setY(-0.9).normalize(), smooth(lift.length(), 0, 0.05 * size));      // a hand that is lifted lets its elbow hang
      solve(up, lo, motion.arms[s], wrist.add(lift).sub(where('shoulder' + s)).applyQuaternion(inSh), V(0, 0, -1), bend.normalize().applyQuaternion(inSh)); hand.quaternion.copy(Sh.clone().multiply(up.quaternion).multiply(lo.quaternion).invert()).multiply(W['hand' + s]);
    }
  }
  return {
    // On the way down or up: the hands aren't on the lap yet.
    get running() { return !!run; },
    get busy() { return !!run && (run.up ? run.t > 0.12 : run.t < 0.92); },
    // It is known better by now where the arms go at the end (seated/seated.js). Returns whether that was in time: later the hands are already on their way to where they were told before.
    renew() { if (!run || run.up || run.t >= HANDS[0]) return false; run.end = less(run.sits(), run.clip.at(1)); return true; },
    // How long it takes them, for whoever moves them there. { seat, up }: the seat as motion.js gets it, and whether they get up from it. 0: not from a recording.
    seconds({ seat, up: rising }) { if (!suits(seat)) return 0; return of(rising ? rise : pick(seat)).seconds / (rising ? up : down); },
    // After motion.js has set the bones as it always does. Those are kept at both ends, so nothing jumps.
    apply(seat, dt) {
      if (!suits(seat) || seat.share >= 1 || seat.share <= 0) { run = before = null; return false; }
      if (!run || run.up !== !!seat.up) run = begin(seat);
      const t = run.up ? 1 - seat.share : seat.share, c = run.clip.at(t), w = smooth(t, 0, run.up ? 0.16 : 0.06) * (1 - smooth(t, 0.94, 1)), { start, end } = run;
      run.t = t;
      // What the figure stands and sits like at both ends goes over into the recording and out of it again. In the middle it is the recording alone.
      const { into, out } = FADE, a0 = 1 - smooth(t, 0, into), a1 = smooth(t, out, 1), a2 = run.up ? a1 : smooth(t, ...HANDS);
      for (const n of NAMES) { const b = ARM.test(n) ? a2 : a1; W[n].identity(); if (a0 > 0) W[n].slerp(start.W[n], a0); if (b > 0) W[n].slerp(end.W[n], b); W[n].multiply(c.W[n]); }
      // A hand that leaned on something in the recording has nothing here to lean on: half of that bend goes.
      for (const s of SIDES) W['hand' + s].slerp(W['lowerArm' + s], 0.5 * (1 - a0) * (1 - a2));
      // Nobody folds up like a pocket knife: the chest leans forward this far and hardly further, and what hangs from it comes along.
      { p.set(0, 1, 0).applyQuaternion(W.chest); const flatOf = Math.hypot(p.x, p.z), over = Math.atan2(flatOf, p.y) - LEAN_MOST; if (over > 0 && flatOf > 1e-3) { const back = over - 8 * D * (1 - Math.exp(-over / (8 * D))); knee.crossVectors(UP, p.setY(0).normalize()); for (const n of NAMES) if (/^(spine|chest|neck|head|shoulder|upperArm|lowerArm|hand)/.test(n)) W[n].premultiply(lean.setFromAxisAngle(knee, -back * (n === 'spine' ? 0.5 : 1))); } }
      // Nobody buries their face in their lap: the head never looks further down than this.
      { p.set(0, 0, 1).applyQuaternion(W.head); const flatOf = Math.hypot(p.x, p.z), deep = Math.atan2(-p.y, flatOf), over = deep - DOWN; if (over > 0 && flatOf > 1e-3) { const back = over - 12 * D * (1 - Math.exp(-over / (12 * D))); knee.crossVectors(UP, p.setY(0).normalize()); for (const [n, share] of [['neck', 0.5], ['head', 1]]) W[n].premultiply(lean.setFromAxisAngle(knee, -back * share)); } }
      const y0 = 1 - smooth(t, 0, into), y1 = smooth(t, 0.55, 0.95); hips.copy(start.hips).multiplyScalar(1 - c.along).addScaledVector(end.hips, smooth(t, 0.62, 1)).setY(start.hips.y * y0 + end.hips.y * y1).add(c.hips);
      // Each foot leaves the place where it was while it steps, and only when that is done goes to where it belongs at the end.
      for (const s of SIDES) {
        const { early, late } = run.up ? RISE : STEP, u0 = clamp((t - early[s][0]) / (early[s][1] - early[s][0])), u1 = clamp((t - late[s][0]) / (late[s][1] - late[s][0])), gone = c.way[s] ?? smooth(u0, 0.08, 0.86), come = smooth(u1, 0.08, 0.86), A = start.ankles[s], B = end.ankles[s], high = (d, bell) => Math.min(run.up ? 0.025 : 0.05, 0.3 * Math.hypot(d.x, d.z)) * bell;
        ankles[s].copy(A).multiplyScalar(1 - gone).addScaledVector(B, come).add(c.ankles[s]); ankles[s].y += high(A, c.way[s] === null ? Math.sin(Math.PI * u0) : c.lift[s]) + high(B, Math.sin(Math.PI * u1));
        for (const n of ['foot' + s, 'toe' + s]) { W[n].identity(); if (gone < 1) W[n].slerp(start.W[n], 1 - gone); if (come > 0) W[n].slerp(end.W[n], come); W[n].multiply(c.W[n]); }
      }
      // Shoes are as wide on short people as on tall ones: the foot in the air keeps clear of the one that stands.
      { side.set(1, 0, 0).applyQuaternion(W.hips).setY(0).normalize(); knee.copy(ankles.L).sub(ankles.R).setY(0); const wide = knee.dot(side), long = Math.abs(knee.x * side.z - knee.z * side.x), near = 1 - smooth(long, 0.16, 0.26), push = Math.max(0, 0.12 - wide) * near * w, up = s => Math.max(0, ankles[s].y - rig.at.footL.y - 0.004);
        run.push = mix(run.push ?? push, push, Math.min(1, dt * 12)); if (up('L') !== up('R')) run.left = mix(run.left ?? 0.5, up('L') > up('R') ? 1 : 0, Math.min(1, dt * 10)); ankles.L.addScaledVector(side, run.push * (run.left ?? 0.5)); ankles.R.addScaledVector(side, -run.push * (1 - (run.left ?? 0.5))); }
      // No foot goes back into a sofa: the heels stay in front of the seat as it is drawn, softly.
      { const front = Math.max(seat.front ?? 0.2, motion.posture?.front ?? 0) + HEEL * motion.size, soft = 0.04; for (const s of SIDES) { const o = ankles[s], d = o.z - front; const under = 1 - smooth(Math.abs(o.x) - (seat.wide ?? 0.5) / 2, 0.02, 0.16); if (under > 0 && d < soft) o.z += (soft * Math.exp((d - soft) / soft) - d) * w * under; } }
      // Whoever goes down or comes up does it on whole soles, not on heels.
      { const low = smooth(rig.at.hips.y - hips.y, 0.03, 0.12) * w * 0.85; for (const s of SIDES) { knee.set(0, 0, 1).applyQuaternion(W['foot' + s]); flat.setFromAxisAngle(UP, Math.atan2(knee.x, knee.z)); W['foot' + s].slerp(flat, low); W['toe' + s].slerp(flat, low); } }
      // The tip of a shoe doesn't go into the floor, and a foot on its way is really off it.
      for (const s of SIDES) { knee.copy(sole).applyQuaternion(W['foot' + s]).add(ankles[s]); const low = rig.at.footL.y + sole.y + 0.02 * smooth(c.lift[s], 0, 0.05) - knee.y; run.tip[s] += (Math.max(0, low) - run.tip[s]) * Math.min(1, dt * 25); ankles[s].y += run.tip[s] * w; }
      // From the frame of the seat into the frame of the figure.
      // The figure itself faces where the hips face, not halfway to where they are going: skirts, wings and the look in the eyes go by that.
      { const y0 = group.rotation.y; knee.set(0, 0, 1).applyQuaternion(W.hips); group.rotation.y = y0 + turn(seat.facing + Math.atan2(knee.x, knee.z) - y0) * w; }
      const yaw = seat.facing - group.rotation.y, by = q.setFromAxisAngle(UP, yaw).clone(), o = V(seat.x, seat.y, seat.z).sub(group.position).applyAxisAngle(UP, -group.rotation.y);
      for (const n of NAMES) { W[n].premultiply(by); own[n] ??= Q(); own[n].copy(bones[n].quaternion); } hips.applyQuaternion(by).add(o); const was = bones.hips.position.clone();
      for (const n of NAMES) { const up = bones[n].parent.name; bones[n].quaternion.copy(W[up] ? inv.copy(W[up]).invert().multiply(W[n]) : W[n]); }
      bones.hips.position.copy(hips); inv.copy(W.hips).invert();
      for (const s of SIDES) {
        const to = p.copy(ankles[s]).applyQuaternion(by).add(o), up = bones['upperLeg' + s], lo = bones['lowerLeg' + s], root = up.position.clone().applyQuaternion(W.hips).add(hips);
        knee.copy(legs[s].u).applyQuaternion(W['upperLeg' + s]); const line = to.clone().sub(root).normalize(); pole.copy(knee).addScaledVector(line, -knee.dot(line)).addScaledVector(V(0, 0, 0.06).applyQuaternion(W['foot' + s]), 1);
        solve(up, lo, legs[s], to.clone().sub(hips).applyQuaternion(inv), V(0, 0, 1), pole.normalize().applyQuaternion(inv));
        const leg = W.hips.clone().multiply(up.quaternion).multiply(lo.quaternion); bones['foot' + s].quaternion.copy(leg.invert()).multiply(W['foot' + s]);
      }
      over(seat, dt, by, o, smooth(t, 0, 0.12) * (1 - smooth(t, 0.86, 1)));
      for (const n of NAMES) bones[n].quaternion.copy(own[n].slerp(bones[n].quaternion, w)); bones.hips.position.copy(was.lerp(hips, w));
      if (run.soft && before) { run.soft = Math.max(0, run.soft - dt / 0.35); const e = smooth(run.soft); run.from ??= { q: Object.fromEntries(NAMES.map(n => [n, before.q[n].clone()])), hips: before.hips.clone(), yaw: before.yaw }; for (const n of NAMES) bones[n].quaternion.slerp(run.from.q[n], e); bones.hips.position.lerp(run.from.hips, e); group.rotation.y += turn(run.from.yaw - group.rotation.y) * e; }
      before ??= { q: Object.fromEntries(NAMES.map(n => [n, Q()])), hips: V() }; for (const n of NAMES) before.q[n].copy(bones[n].quaternion); before.hips.copy(bones.hips.position); before.yaw = group.rotation.y; return true;
    },
  };
}

// The same bones once more, on their own.
export function bonesOf({ bones, at }) {
  const group = new THREE.Group(), out = {}; for (const n of NAMES) { out[n] = new THREE.Bone(); out[n].name = n; const up = bones[n].parent.name; out[n].position.copy(at[n]).sub(at[up] ?? V()); (out[up] ?? group).add(out[n]); }
  return { group, bones: out, at };
}

