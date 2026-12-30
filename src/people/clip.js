// 播放做好的動作（坐下、起身），並把頭尾接到每個人自己的站姿和坐姿上，所以高矮和椅子高低都合適。
// Plays a movement that was made beforehand, bent so that it begins in the pose somebody is in and ends in the pose they are going to.
//
// A clip says how each bone is turned from a T-pose, and where hips and ankles are, in the frame of the seat (facing 0, the seat in the middle of the room).
// What it lacks at both ends is measured when it begins, and shared out on the way: turns and hips evenly, each foot only while that foot moves. So a foot that stands does not slide.
// The legs are then worked out from hips and ankles with the solver of motion.js, so every length of leg fits.
import * as THREE from 'three';
import { clamp, mix, smooth, turn, D } from '../maths.js';

const Q = () => new THREE.Quaternion(), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), SIDES = ['L', 'R'];
const OF = { hips: 'Hips', spine: 'Spine2', chest: 'Chest', neck: 'Neck2', head: 'Head' };
for (const [s, S] of [['L', 'Left'], ['R', 'Right']]) Object.assign(OF, { ['shoulder' + s]: S + 'Shoulder', ['upperArm' + s]: S + 'Arm', ['lowerArm' + s]: S + 'ForeArm', ['hand' + s]: S + 'Hand', ['upperLeg' + s]: S + 'Leg', ['lowerLeg' + s]: S + 'Shin', ['foot' + s]: S + 'Foot', ['toe' + s]: S + 'ToeBase' });
const NAMES = Object.keys(OF), NEXT = { upperArm: 'lowerArm', lowerArm: 'hand', upperLeg: 'lowerLeg', lowerLeg: 'foot' };

// A clip on one figure: at(t) fills W (turns), hips and ankles (places), t from 0 to 1. way: per foot, how much of its whole way it has gone by then.
export function fit(clip, { at }) {
  const rest = n => V(...clip.rest[n]), col = n => clip.names.indexOf(OF[n]), A = {}, last = clip.q.length - 1;
  for (const n of NAMES) { const s = n.at(-1), next = NEXT[n.slice(0, -1)]; A[n] = Q(); if (next) A[n].setFromUnitVectors(at[next + s].clone().sub(at[n]).normalize(), rest(OF[next + s]).sub(rest(OF[n])).normalize()); }
  for (const s of SIDES) A['hand' + s].copy(A['lowerArm' + s]);
  const leg = p => p[0].distanceTo(p[1]) + p[1].distanceTo(p[2]), k = leg([at.upperLegL, at.lowerLegL, at.footL]) / leg([rest('LeftLeg'), rest('LeftShin'), rest('LeftFoot')]);
  const hip0 = rest('Hips').y - clip.floor, ankle0 = rest('LeftFoot').y - clip.floor, now = { W: Object.fromEntries(NAMES.map(n => [n, Q()])), hips: V(), ankles: { L: V(), R: V() }, way: { L: 0, R: 0 }, along: 0 }, a = Q(), b = Q(), p = V();
  // along: how much of its way the body has gone over the floor: between the two feet, and evenly, so that it is never left leaning away from them.
  const along = clip.way.map((_, i) => { let sum = 0, n = 0; for (let j = Math.max(0, i - 7); j <= Math.min(last, i + 7); j++) { sum += clip.way[j][0] + clip.way[j][1]; n += 2; } return sum / n; });
  const between = (list, i, u, out) => out.fromArray(list[i]).lerp(p.fromArray(list[i + 1]), u);
  return { seconds: last / clip.fps, now, at(t) {
    const f = clamp(t, 0, 1) * (last - 1e-3), i = Math.floor(f), u = f - i;
    for (const n of NAMES) { const c = col(n); now.W[n].copy(a.fromArray(clip.q[i][c]).slerp(b.fromArray(clip.q[i + 1][c]), u)).multiply(A[n]); }
    between(clip.root, i, u, now.hips); now.hips.set(now.hips.x * k, at.hips.y + (now.hips.y - hip0) * k, now.hips.z * k);
    now.along = along[i] + (along[i + 1] - along[i]) * u;
    SIDES.forEach((s, j) => { between(clip.feet.map(v => v[j]), i, u, now.ankles[s]); const o = now.ankles[s]; o.set(o.x * k, at.footL.y + (o.y - ankle0) * k, o.z * k); now.way[s] = clip.way[i][j] + (clip.way[i + 1][j] - clip.way[i][j]) * u; });
    return now;
  } };
}

// The pose the bones are in, as turns and places in the frame of a seat: { x, y, z, facing }.
function read({ group, bones, at }, seat) {
  group.updateMatrixWorld(true); const back = Q().setFromAxisAngle(UP, -seat.facing), o = V(seat.x, seat.y, seat.z), out = { W: {}, ankles: {} }, place = b => b.getWorldPosition(V()).sub(o).applyQuaternion(back);
  for (const n of NAMES) out.W[n] = bones[n].getWorldQuaternion(Q()).premultiply(back); out.hips = place(bones.hips); for (const s of SIDES) out.ankles[s] = place(bones['foot' + s]); return out;
}

// clips: { sit: [{ turn, clip }, ...], rise: clip }. turn: how far round from the seat one stands at the beginning, in degrees.
// ghost(): another motion on bones of its own that nobody sees, to ask where somebody will end up.
export function createClips(motion, clips, ghost, pace = { sit: 1.1, rise: 1 }) {
  const { rig, legs, solve } = motion, { group, bones } = rig, fits = new Map(), of = c => { if (!fits.has(c)) fits.set(c, fit(c, rig)); return fits.get(c); };
  let run = null, before = null;                       // before: what was shown last, for going on from there when somebody changes their mind
  const q = Q(), p = V(), W = Object.fromEntries(NAMES.map(n => [n, Q()])), hips = V(), ankles = { L: V(), R: V() }, own = {}, inv = Q(), flat = Q(), pole = V(), knee = V();
  const less = (from, clip) => { const o = { W: {}, hips: from.hips.clone().sub(clip.hips), ankles: {} }; for (const n of NAMES) o.W[n] = from.W[n].clone().multiply(clip.W[n].clone().invert()); for (const s of SIDES) o.ankles[s] = from.ankles[s].clone().sub(clip.ankles[s]); return o; };
  // The one that begins nearest to how they stand. Half a turn goes the shorter way round.
  const pick = ({ facing, from }) => { const off = turn(from.facing - facing) / D, far = c => Math.abs(c.turn - off); return clips.sit.reduce((a, b) => far(b) < far(a) ? b : a).clip; };
  const suits = s => s && s.pose === 'sit' && !s.along && s.h >= 0.35;
  function begin(seat) {
    const g = ghost(), { x, y, z, facing, from } = seat; Object.assign(g.manner, motion.manner);
    const clip = of(seat.up ? clips.rise : pick(seat));
    if (seat.up) { g.stand(from); for (let i = 0; i < 20; i++) g.update(0.05, from, null, 0); } else { g.stand(from); g.update(1e-4, { x, y, z, facing }, { ...seat, share: 1 }, 0); }
    const a = read(rig, seat), b = read(g.rig, seat); return { up: !!seat.up, low: (seat.up ? a : b).hips.y, clip, start: less(a, clip.at(0)), end: less(b, clip.at(1)), soft: before && seat.share > 0.02 && seat.share < 0.98 ? 1 : 0 };
  }
  // Nobody can sit down or get up without bringing the weight over the feet first. As long as the seat doesn't carry them, the trunk leans forward as far as that takes: hips, back and chest a share each, the head less.
  const trunk = rig.at.chest.clone().sub(rig.at.hips), ahead = V(), side = V(), lean = Q(), LEAN = [['hips', 0.45], ['spine', 0.8], ['chest', 1], ['shoulderL', 1], ['shoulderR', 1], ['neck', 0.75], ['head', 0.45]];
  function balance(W, hips, ankles, low) {
    const loose = smooth(hips.y - low, 0.02, 0.14); if (!loose) return; ahead.set(0, 0, 1).applyQuaternion(W.hips).setY(0).normalize(); side.crossVectors(UP, ahead);
    const feet = p.copy(ankles.L).add(ankles.R).multiplyScalar(0.5).addScaledVector(ahead, 0.04 * motion.size), top = knee.copy(trunk).applyQuaternion(W.spine).add(hips), mass = pole.copy(top).multiplyScalar(0.68).addScaledVector(hips, 0.2).addScaledVector(feet, 0.12), behind = feet.sub(mass).dot(ahead);
    const a = clamp(Math.atan2(behind - 0.02, 0.3 * motion.size), 0, 34 * D) * loose; for (const [n, share] of LEAN) W[n].premultiply(lean.setFromAxisAngle(side, a * share));
  }
  return {
    // How long it takes them, for whoever moves them there: b as in body.js. pace: how much quicker than it was made.
    seconds({ seat, up }) { if (!suits(seat)) return 0; return of(up ? clips.rise : pick(seat)).seconds / (up ? pace.rise : pace.sit); },
    // After motion.js has set the bones as it always does. Those are kept at both ends, so nothing jumps.
    apply(seat, dt) {
      if (!suits(seat) || seat.share >= 1 || seat.share <= 0) { run = before = null; return false; }
      if (!run || run.up !== !!seat.up) run = begin(seat);
      const t = run.up ? 1 - seat.share : seat.share, c = run.clip.at(t), k = smooth(t, 0.05, 0.95), w = smooth(t, 0, 0.06) * (1 - smooth(t, 0.94, 1)), { start, end } = run;
      for (const n of NAMES) W[n].copy(start.W[n]).slerp(end.W[n], k).multiply(c.W[n]);
      hips.copy(start.hips).lerp(end.hips, c.along).setY(start.hips.y + (end.hips.y - start.hips.y) * k).add(c.hips);
      for (const s of SIDES) { const w = c.way[s]; ankles[s].copy(start.ankles[s]).lerp(end.ankles[s], w).add(c.ankles[s]); W['foot' + s].copy(start.W['foot' + s]).slerp(end.W['foot' + s], w).multiply(c.W['foot' + s]); W['toe' + s].copy(start.W['toe' + s]).slerp(end.W['toe' + s], w).multiply(c.W['toe' + s]); }
      // Shoes are as wide on short people as on tall ones: the foot in the air keeps clear of the one that stands.
      { const near = 1 - smooth(Math.abs(ankles.L.z - ankles.R.z), 0.16, 0.26), push = Math.max(0, 0.12 - ankles.L.x + ankles.R.x) * near * w, up = s => Math.max(0, ankles[s].y - rig.at.footL.y - 0.004); run.push = mix(run.push ?? push, push, Math.min(1, dt * 12)); if (up('L') !== up('R')) run.left = mix(run.left ?? 0.5, up('L') > up('R') ? 1 : 0, Math.min(1, dt * 10)); ankles.L.x += run.push * (run.left ?? 0.5); ankles.R.x -= run.push * (1 - (run.left ?? 0.5)); }
      // Whoever goes down or comes up does it on whole soles, not on heels.
      { const low = smooth(rig.at.hips.y - hips.y, 0.03, 0.12) * w * 0.85; for (const s of SIDES) { knee.set(0, 0, 1).applyQuaternion(W['foot' + s]); flat.setFromAxisAngle(UP, Math.atan2(knee.x, knee.z)); W['foot' + s].slerp(flat, low); W['toe' + s].slerp(flat, low); } }
      balance(W, hips, ankles, run.low);
      // From the frame of the seat into the frame of the figure.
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
      for (const n of NAMES) bones[n].quaternion.copy(own[n].slerp(bones[n].quaternion, w)); bones.hips.position.copy(was.lerp(hips, w));
      if (run.soft && before) { run.soft = Math.max(0, run.soft - dt / 0.35); const e = smooth(run.soft); run.from ??= { q: Object.fromEntries(NAMES.map(n => [n, before.q[n].clone()])), hips: before.hips.clone() }; for (const n of NAMES) bones[n].quaternion.slerp(run.from.q[n], e); bones.hips.position.lerp(run.from.hips, e); }
      before ??= { q: Object.fromEntries(NAMES.map(n => [n, Q()])), hips: V() }; for (const n of NAMES) before.q[n].copy(bones[n].quaternion); before.hips.copy(bones.hips.position); return true;
    },
  };
}

// The same bones once more, on their own.
export function bonesOf({ bones, at }) {
  const group = new THREE.Group(), out = {}; for (const n of NAMES) { out[n] = new THREE.Bone(); out[n].name = n; const up = bones[n].parent.name; out[n].position.copy(at[n]).sub(at[up] ?? V()); (out[up] ?? group).add(out[n]); }
  return { group, bones: out, at };
}

// How long somebody's hand is, and where their chin is as seen from the head joint, read from what is drawn. Somebody without a face of their own gets Wander's, at their size.
const OUT = 0.2;      // 可以改：手摸下巴時，手肘往外張多少
const sizes = new WeakMap();
function sizesOf(rig, size) {
  if (sizes.has(rig)) return sizes.get(rig); const { group, bones, at } = rig, p = V(), out = { hand: 0, chin: null };
  group.traverse(({ isSkinnedMesh, name, geometry, skeleton }) => {
    if (!isSkinnedMesh) return; const { position, skinIndex, skinWeight } = geometry.attributes, hand = skeleton.bones.indexOf(bones.handR), middle = [];
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i); if (name === 'face' && Math.abs(p.x) < 0.012) middle.push(p.clone());
      if (name !== 'ink') for (let c = 0; c < 4; c++) if (skinIndex.getComponent(i, c) === hand && skinWeight.getComponent(i, c) > 0.5) out.hand = Math.max(out.hand, p.distanceTo(at.handR));
    }
    if (middle.length) { const front = Math.max(...middle.map(v => v.z)); out.chin = V(0, Math.min(...middle.filter(v => v.z > front * 0.62).map(v => v.y)), front).sub(at.head); }
  });
  out.hand ||= 0.175 * size; out.chin ??= V(0, -0.015, 0.12).multiplyScalar(size); sizes.set(rig, out); return out;
}

// A gesture that was made beforehand, for acts.play2 or motion.act: { apply(rig, dt), done, stop(), legs, hands }.
// The arms that do something point the way the clip says, seen from the figure. Everything else keeps doing what it did, and only what the clip adds to it comes on top:
// so the same wave fits somebody who stands, walks or sits. Standing still, the weight shifts as well, over feet that stay where they are.
// clip.aim: { R: { on, to: [x, y, z], from, till } }: where the fingertips (chin) or the wrist (elbow) belong, counted in lengths of their own hand (x outwards), and when. Heads and arms differ too much between people to leave that to the clip.
// on: 'chin', or 'elbow' for the other elbow, for an arm that carries the other one.
// clip.still: when (0 to 1) the clip is in the pose that counts as simply standing, if that isn't its beginning.
// clip.hands: 'L', 'R' or 'both'. still(): whether they stand still. ease: seconds it takes to come and to go.
export function createGesture(motion, clip, { pace = 1, ease = clip.ease ?? 0.4, still = () => false } = {}) {
  const { rig, legs, arms, solve } = motion, { bones } = rig, back = new THREE.Matrix4(), c = fit(clip, rig), first = Object.fromEntries(NAMES.map(n => [n, Q()])), from = V(), along = V(); c.at(clip.still ?? 0); for (const n of NAMES) first[n].copy(c.now.W[n]).invert(); from.copy(c.now.hips);
  const busy = n => /^(shoulder|upperArm|lowerArm|hand)/.test(n) && (clip.hands === 'both' || clip.hands === n.at(-1)), W = {}, live = {}, a = Q(), inv = Q(), own = Q(), UPPER = NAMES.filter(n => !/Leg|foot|toe/.test(n) && n !== 'hips');
  const size = clip.aim && sizesOf(rig, motion.size);
  let t = 0, w = 0, stand = 0, leaving = false, share = 0;
  // From how the arm hangs to where the clip has it, always round the same side: the short way flips over when the two are half a turn apart, from hanging down to stretched up.
  const side = {}, blend = (out, from, to, k, n) => {
    let d = from.dot(to); side[n] ??= d < 0 ? -1 : 1; if (d * side[n] < -0.5) side[n] *= -1; const s = side[n], half = Math.acos(clamp(d * s, -1, 1)), sin = Math.sin(half); if (sin < 1e-4) return out.copy(from).slerp(to, k);
    const a = Math.sin((1 - k) * half) / sin, b = s * Math.sin(k * half) / sin; return out.set(from.x * a + to.x * b, from.y * a + to.y * b, from.z * a + to.z * b, from.w * a + to.w * b).normalize();
  };
  // Fingertips to the chin, wrist to the other elbow. again: after guard.js has moved the arm out of chest and clothes: the elbow stays where it was put, the hand goes back to the face.
  function reach(again = false) {
    for (const l in clip.aim) {
      const { on, to, from: a0, till } = clip.aim[l], much = share * smooth(t, a0 - 0.35, a0 + 0.05) * (1 - smooth(t, till, till + 0.4)); if (much <= 0 || (again && on !== 'chin')) continue; const sh = bones['shoulder' + l], up = bones['upperArm' + l], lo = bones['lowerArm' + l], hand = bones['hand' + l], j = l === 'L' ? 1 : -1;
      for (const n of ['neck', 'head', 'shoulder' + l]) bones[n].updateMatrix(); const goal = V(to[0] * j, to[1], to[2]).multiplyScalar(size.hand); if (on === 'elbow') { const o = l === 'L' ? 'R' : 'L'; for (const n of ['shoulder', 'upperArm']) bones[n + o].updateMatrix(); goal.add(bones['lowerArm' + o].position.clone().applyMatrix4(bones['upperArm' + o].matrix).applyMatrix4(bones['shoulder' + o].matrix)); } else goal.add(size.chin).applyMatrix4(bones.head.matrix).applyMatrix4(bones.neck.matrix).addScaledVector(along.copy(rig.at['hand' + l]).sub(rig.at['lowerArm' + l]).normalize().applyQuaternion(W['hand' + l]).applyQuaternion(own.copy(W.chest).invert()), -0.75 * size.hand); goal.applyMatrix4(back.copy(sh.matrix).invert());
      const el = arms[l].u.clone().applyQuaternion(up.quaternion), now = el.clone().add(arms[l].l.clone().applyQuaternion(own.copy(up.quaternion).multiply(lo.quaternion))), line = now.clone().normalize(), keep = [up, lo].map(b => b.quaternion.clone());      // the elbow stays on the side where the clip has it
      if (on === 'chin') el.normalize().add(V(j * OUT, 0, OUT / 2).multiplyScalar(again ? 0.5 : much));      // away from the chest, which many clothes make deeper
      const aim = up.position.clone().add(now).lerp(goal, much); line.copy(aim).sub(up.position).normalize(); solve(up, lo, arms[l], aim, V(0, 0, -1), el.addScaledVector(line, -el.dot(line)).normalize()); own.copy(W['shoulder' + l]).multiply(up.quaternion).multiply(lo.quaternion); hand.quaternion.copy(own.invert()).multiply(W['hand' + l]);
    }
  }
  const me = {
    get legs() { return stand > 0 && w > 0; }, hands: clip.hands, name: null, get done() { return leaving ? w <= 0 : t >= c.seconds; }, stop() { leaving = true; }, follow() { reach(true); },
    apply(_, dt) {
      t += dt * pace; w = clamp(w + (leaving || t > c.seconds - ease * pace ? -dt : dt) / ease); stand = clamp(stand + (still() ? dt : -dt) / 0.4); const e = smooth(w), s = e * smooth(stand), { W: C, hips } = c.at(t / c.seconds);
      live.hips = (live.hips ?? Q()).copy(bones.hips.quaternion); for (const n of UPPER) live[n] = (live[n] ?? Q()).copy(live[bones[n].parent.name]).multiply(bones[n].quaternion);
      const add = (n, k) => a.identity().slerp(own.copy(C[n]).multiply(first[n]), k);
      W.hips = (W.hips ?? Q()).copy(add('hips', s)).multiply(live.hips);
      for (const n of UPPER) { W[n] ??= Q(); if (busy(n)) blend(W[n], live[n], C[n], e, n); else W[n].copy(add(n, e)).multiply(live[n]); }
      if (s > 0) {
        const old = Object.fromEntries(SIDES.map(l => { const up = bones['upperLeg' + l], lo = bones['lowerLeg' + l], q = live.hips.clone().multiply(up.quaternion), k = up.position.clone().applyQuaternion(live.hips).add(bones.hips.position), knee = legs[l].u.clone().applyQuaternion(q), q2 = q.clone().multiply(lo.quaternion), to = k.clone().add(knee).add(legs[l].l.clone().applyQuaternion(q2)); return [l, { to, foot: q2.multiply(bones['foot' + l].quaternion), knee: V(0, 0, 1).applyQuaternion(q) }]; }));
        const d = hips.clone().sub(from).multiplyScalar(s); d.y = Math.min(0, d.y); bones.hips.position.add(d); bones.hips.quaternion.copy(W.hips); inv.copy(W.hips).invert();
        for (const l of SIDES) { const up = bones['upperLeg' + l], lo = bones['lowerLeg' + l], o = old[l]; solve(up, lo, legs[l], o.to.sub(bones.hips.position).applyQuaternion(inv), V(0, 0, 1), o.knee.applyQuaternion(inv)); bones['foot' + l].quaternion.copy(W.hips.clone().multiply(up.quaternion).multiply(lo.quaternion).invert()).multiply(o.foot); }
      } else W.hips.copy(live.hips);
      for (const n of UPPER) bones[n].quaternion.copy(inv.copy(W[bones[n].parent.name]).invert()).multiply(W[n]);
      share = e; reach();
    },
  };
  return me;
}
