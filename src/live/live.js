// 讓角色照着鏡頭前的人動。
// Lets someone in the house move as a person in front of a camera does. The camera page (camera/) sends numbers, this puts them on the figure:
//
//   const live = createLive(); live.take({ n, face, head, arms });       what came in
//   live.take({ body: [to their left, forward, to their right side] })       degrees, how the upper body leans and turns
//   live.take({ body: [those three, the same three of the hips, the hips moved to their left, up, ahead in cm] })       from a camera page that also knows the face
//   motion.live = live.on(motion)                                         after the walking and the gestures, before a pose set by hand
//   live.face(feeling)                                                    what goes to face.drive, or null
//
// head: [to their left, down, to the right shoulder] in degrees. arms: { L: { up, low, sure, hand }, R }, ways the upper and lower arm point, x to their left, y up, z ahead.
// An arm may also have palm, bend and thumb (how the hand lies and how the fingers bend, see camera/track.js), and near: where the hand is as seen from the face, when it is close to it.
// Copying angles alone leaves a gap there, because nobody's arms and head are as long and as large as yours; so near the face the hand goes to the same place on their face.
// When nothing comes any more, everything goes back to how the figure moves by itself.
import * as THREE from 'three';
import { REST } from '../face/face.js';
import { createFingers, palmOf } from './fingers.js';
import { clamp, D, glide } from '../maths.js';
// Which share of the upper body's [turning, leaning] each bone does. A lean adds up to more than 1: you lean from the seat up, the figure bends further up its back, and its shoulders have to get as far over as yours.
const BEND = { hips: [0, 0.4], spine: [0.5, 0.6], chest: [0.5, 0.35] }, LEANS = 1.35;
const SKIN = 0.012;       // half the thickness of a hand; above the eyes there is hair too
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), LATE = 0.8, SIDES = [['L', 1], ['R', -1]];
const list = (a, n, most) => Array.isArray(a) && a.length === n && a.every(x => Number.isFinite(x) && Math.abs(x) <= most) ? a : null, share = v => Number.isFinite(v) ? clamp(v, 0, 1) : 0;

// Only what is understood gets in; it came over the network.
export function read(m) {
  const arm = a => {
    const up = list(a?.up, 3, 1.01), low = list(a?.low, 3, 1.01), out = up && low && Math.hypot(...up) > 0.5 && Math.hypot(...low) > 0.5 ? { up, low, sure: share(a.sure), hand: share(a.hand) } : { up: null, low: null, sure: 0, hand: 0 };
    const palm = list(a?.palm, 6, 1.01), thumb = list(a?.thumb, 9, 1.01), bend = Array.isArray(a?.bend) && a.bend.length === 4 && a.bend.every(f => list(f, 4, 180)) ? a.bend : null, at = a?.near?.at; if (palm) out.palm = palm; if (bend && thumb) Object.assign(out, { bend, thumb });
    if (Array.isArray(at) && [4, 9].includes(at.length) && at.every(q => list(q, 2, 20))) out.near = { at, touch: share(a.near.touch) }; return out.up || out.bend ? out : null;
  };
  const face = m?.face && typeof m.face === 'object' ? Object.fromEntries(Object.keys(REST).filter(k => Number.isFinite(m.face[k])).map(k => [k, clamp(m.face[k], -2, 2.2)])) : null;
  return { face, head: list(m?.head, 3, 180), body: list(m?.body, 9, 180) ?? list(m?.body, 3, 180), arms: m?.arms && typeof m.arms === 'object' ? { L: arm(m.arms.L), R: arm(m.arms.R) } : null };
}
// As in a mirror: their left is his right.
const OTHER = { shutL: 'shutR', shutR: 'shutL', browL: 'browR', browR: 'browL' };
export function mirrored({ face, head, body, arms }) {
  const over = v => v && v.map((x, i) => i % 3 ? x : -x), arm = a => a && { ...a, up: over(a.up), low: over(a.low), ...a.palm && { palm: over(a.palm) }, ...a.near && { near: { ...a.near, at: a.near.at.map(([x, y]) => [-x, y]) } } };
  return { face: face && Object.fromEntries(Object.entries(face).map(([k, v]) => [OTHER[k] ?? k, ['lookX', 'side', 'uneven'].includes(k) ? -v : v])), head: head && [-head[0], head[1], -head[2]], body: body && body.map((x, i) => [0, 2, 3, 5, 6].includes(i) ? -x : x), arms: arms && { L: arm(arms.R), R: arm(arms.L) } };
}

// A hand as it hangs, the left one, in metres from the wrist: index, middle and little knuckle, then the tips from the thumb on. For figures without fingers of their own.
const KNUCKLES = [[0.0157, -0.08, 0.0344], [0.0195, -0.084, 0.0177], [0.0237, -0.078, -0.0169]], TIPS = [[-0.03, -0.089, 0.055], [-0.007, -0.151, 0.042], [-0.011, -0.16, 0.019], [-0.011, -0.15, -0.005], [-0.005, -0.129, -0.025]];
// The head from chin to crown as a rounded box in the frame of its bone: its middle, half its size, and where chin and forehead are.
function skull({ group, bones, at }, size) {
  const lo = V(9, 9, 9), hi = V(-9, -9, -9), p = V(), face = group.children.find(o => o.isSkinnedMesh && o.name === 'face');
  if (face) { const { position, skinIndex, skinWeight } = face.geometry.attributes, me = face.skeleton.bones.indexOf(bones.head); for (let i = 0; i < position.count; i++) if (skinIndex.getX(i) === me && skinWeight.getX(i) > 0.8) { p.fromBufferAttribute(position, i).sub(at.head); lo.min(p); hi.max(p); } }
  if (hi.x < lo.x) { lo.set(-0.065, -0.02, -0.07).multiplyScalar(size); hi.set(0.065, 0.2, 0.09).multiplyScalar(size); } lo.z = Math.min(lo.z, -0.07 * size);
  const high = (hi.y - lo.y) * 0.8; return { half: hi.x, chin: lo.y, high, middle: V(0, (lo.y + hi.y) / 2, (lo.z + hi.z) / 2), round: hi.clone().sub(lo).divideScalar(2) };
}

// How large the hands are, next to KNUCKLES and TIPS, from the wrist to the furthest point: everybody's own, not Wander's for all.
const LONG = 0.163, handOf = ({ group, bones, at }, size) => {
  for (const names of [/^(skin|hands|body)$/, /^satin$/]) { let far = 0; for (const o of group.children) if (o.isSkinnedMesh && names.test(o.name)) { const { position, skinIndex, skinWeight } = o.geometry.attributes, me = o.skeleton.bones.indexOf(bones.handL); for (let i = 0; i < position.count; i++) if (skinIndex.getX(i) === me && skinWeight.getX(i) > 0.5) far = Math.max(far, at.handL.y - position.getY(i)); } if (far > 0.05) return far / LONG; }
  return size;
};

export function createLive() {
  const set = { face: true, head: true, body: true, arms: true, hands: true, mirror: true }; let age = { face: 9, head: 9, body: 9, arms: 9 };
  const hip = [0, 0, 0, 0, 0, 0], turn = [0, 0, 0], lean = [0, 0, 0], w = { head: 0, body: 0, L: 0, R: 0 }, arm = { L: null, R: null }, was = [0, 0, 0].map(() => new THREE.Quaternion()), m = new THREE.Matrix4(), e = new THREE.Euler();
  // Small shaking is held back, quick movement is let through.
  const near = (from, to, dt, still, quick, far) => from + (to - from) * (1 - Math.exp(-dt * (still + (quick - still) * Math.min(1, Math.abs(to - from) / far))));
  let shape = null, asked = false; const getShape = () => { if (!asked) { asked = true; import('./hand-shape.js').then(m => { shape = m.default; }, () => {}); } return shape; };
  // Between two results the numbers glide from one to the next, in about the time the camera needs for one. A slow tablet is then late, but doesn't jerk. The fingers come more seldom than the arms, so each kind has a pace of its own.
  const between = (a, b, k) => typeof b === 'number' ? typeof a === 'number' ? a + (b - a) * k : b : Array.isArray(b) ? b.map((v, i) => between(a?.[i], v, k)) : b && typeof b === 'object' ? Object.fromEntries(Object.entries(b).map(([n, v]) => [n, between(a?.[n], v, k)])) : b;
  // What comes is already about a tenth of a second old, so a movement is carried on a little (AHEAD, a share of the last step), and taken back if nothing follows. Only for places and turns: a lid or a mouth must not overshoot.
  const AHEAD = 0.5, further = (a, b) => typeof b === 'number' ? b : Array.isArray(b) ? b.map((v, i) => typeof v !== 'number' ? further(a?.[i], v) : typeof a?.[i] === 'number' ? v + (v - a[i]) * AHEAD : v) : b && typeof b === 'object' ? Object.fromEntries(Object.entries(b).map(([n, v]) => [n, further(a?.[n], v)])) : b;
  const flow = () => {
    let from = null, to = null, real = null, seen = null, text = '', t = 0, every = 0.1;
    return {
      put(v) { const s = JSON.stringify(v); if (s === text) return; text = s; if (real) every += (clamp(t, 0.02, 0.35) - every) * (t < every ? 0.6 : 0.3); from = seen ?? v; to = t < 0.4 ? further(real, v) : v; real = v; t = 0; },
      step(dt) { t += dt; const late = t / every - 1.3; if (late > 0 && to !== real) { from = seen; to = real; t = 0; } seen = to && from !== to ? between(from, to, Math.min(1, t / (every * 0.85))) : to; },
      get now() { return seen ?? to; },
    };
  };
  const HAND = ['bend', 'thumb'], flows = Object.fromEntries(['face', 'head', 'body', 'armL', 'armR', 'handL', 'handR'].map(n => [n, flow()])), now = { get face() { return flows.face.now; }, get head() { return flows.head.now; }, get body() { return flows.body.now; }, get arms() { const both = s => { const a = flows['arm' + s].now, h = flows['hand' + s].now; return a || h ? { up: null, sure: 0, hand: 0, ...a, ...h } : null; }; return { L: both('L'), R: both('R') }; } };
  const live = {
    set, get active() { return Math.min(...Object.values(age)) < LATE; }, get has() { return { face: age.face < LATE, head: age.head < LATE, body: age.body < LATE, arms: age.arms < LATE }; },
    take(data) { let d = read(data); if (set.mirror) d = mirrored(d); for (const k of ['face', 'head', 'body', 'arms']) if (d[k]) { age[k] = 0; if (k !== 'arms') flows[k].put(d[k]); else for (const s of 'LR') { const a = d.arms[s], own = a && Object.entries(a), part = f => { const e = own?.filter(f) ?? []; return e.length ? Object.fromEntries(e) : null; }; flows['arm' + s].put(part(([n]) => !HAND.includes(n))); flows['hand' + s].put(part(([n]) => HAND.includes(n))); } } },
    end() { age = { face: 9, head: 9, body: 9, arms: 9 }; },
    step(dt) { for (const k in age) age[k] += dt; for (const k in flows) flows[k].step(dt); },
    // An expression chosen by key stays; then only the lids, the eyes and the opening of the mouth follow.
    face(feeling = null) { if (!set.face || age.face > LATE || !now.face) return null; if (!feeling) return now.face; const { shutL, shutR, lookX, lookY, open } = now.face; return { ...shutL > 0.3 && { shutL }, ...shutR > 0.3 && { shutR }, lookX, lookY, ...open > 0.1 && { open } }; },
    on(motion) {
      const { bones, at } = motion.rig, size = motion.size; let fingers, head = null; const hands = { L: null, R: null }, bent = { L: 0, R: 0 }, soon = (rate, dt) => 1 - Math.exp(-dt * rate), long = handOf(motion.rig, size), rest = Object.fromEntries(SIDES.map(([s, j]) => { const k = KNUCKLES.map(a => V(a[0] * j, a[1], a[2]).multiplyScalar(long)); return [s, { palm: palmOf(V(), ...k, j), points: [V(), ...k, ...TIPS.map(a => V(a[0] * j, a[1], a[2]).multiplyScalar(long))] }]; }));
      const basis = (d, b, j, out) => { const y = V(...d).normalize(), x = V(...b); x.addScaledVector(y, -x.dot(y)); if (y.lengthSq() < 0.5 || x.lengthSq() < 0.01) return null; x.normalize(); return out.setFromRotationMatrix(m.makeBasis(x, y, V().crossVectors(x, y))); }, lies = Object.fromEntries(SIDES.map(([s, j]) => [s, basis(rest[s].palm[0].toArray(), rest[s].palm[1].toArray(), j, new THREE.Quaternion()).invert()]));
      // Where the hand has to be so that it touches the face where yours does. dir: how it is turned. All in the frame of the chest.
      const toChest = new THREE.Matrix4(), toHead = new THREE.Matrix4(), depth = p => { const q = p.clone().applyMatrix4(toHead).sub(head.middle), r = head.round, more = (SKIN + 0.022 * glide(clamp(q.y / r.y * 1.6, 0, 1))) * size; return Math.hypot(q.x / (r.x + more), q.y / (r.y + more), q.z / (r.z + more)); }, look = () => { head ??= skull(motion.rig, size); bones.neck.updateMatrix(); bones.head.updateMatrix(); toChest.multiplyMatrices(bones.neck.matrix, bones.head.matrix); toHead.copy(toChest).invert(); };
      // Straight ahead out of the head, for a spot that is in it.
      const out = p => { if (depth(p) >= 1) return 0; let a = 0, b = 0.3 * size; for (let i = 0; i < 12; i++) { const c = (a + b) / 2; if (depth(V(p.x, p.y, p.z + c)) < 1) a = c; else b = c; } return b; };
      const atFace = (spots, points, dir) => {
        const middle = V(0, head.chin + head.high / 2, head.middle.z).applyMatrix4(toChest), sum = V(); let all = 0;
        spots.forEach(([x, y], i) => { const far = Math.max(0, Math.hypot(x / 1.1, (y - 0.5) / 0.65) - 1), w = Math.exp(-far / 0.2) * (i ? 1 : 0.5) + 1e-4, t = V(middle.x + x * head.half, middle.y + (y - 0.5) * head.high, middle.z), chin = V(middle.x + clamp(x, -0.55, 0.55) * head.half, middle.y + (Math.max(y, 0.12) - 0.5) * head.high, middle.z); t.z += Math.max(out(t), out(chin) * glide(clamp((0.2 - y) / 0.35, 0, 1)));       // below the chin as far ahead as the chin, not in the neck
          sum.addScaledVector(t.sub(points[i].clone().applyQuaternion(dir)), w); all += w; });
        return sum.divideScalar(all);
      };
      const clear = (hand, points, dir) => { let most = 0; for (const q of points) most = Math.max(most, out(q.clone().applyQuaternion(dir).add(hand))); hand.z += most; return hand; };
      const turned = Object.keys(bones).some(n => /^cuff[LR]/.test(n)) ? 0 : 0.5;
      const chestAt = { L: at.upperArmL.clone().sub(at.chest), R: at.upperArmR.clone().sub(at.chest) };
      // The fingers: the bones are added when the first ones come, and new clothes and gloves are looked after.
      const pose = { L: null, R: null };
      function curl(s, a, dt) {
        const on = !!a?.bend; if (on && fingers === undefined) { const s = getShape(); if (s) fingers = createFingers(motion.rig, s); } if (!fingers) return; if (s === 'L') fingers.fit();
        bent[s] = clamp(bent[s] + (on ? dt : -dt) / 0.35, 0, 1); if (on) { const p = pose[s] ??= { bend: a.bend.map(f => [...f]), thumb: [...a.thumb] }; a.bend.forEach((f, i) => f.forEach((v, c) => { p.bend[i][c] = near(p.bend[i][c], v, dt, 7, 24, 25); })); a.thumb.forEach((v, c) => { p.thumb[c] = near(p.thumb[c], v, dt, 7, 24, 0.4); }); }
        fingers.bend(s, bent[s] ? pose[s] : null, glide(bent[s])); if (!bent[s]) pose[s] = null;
      }
      return {
        legs: false, get head() { return set.head && w.head > 0.02; },
        // The upper body, before the arms and legs find their places (src/people/motion.js calls it): so hands on the lap stay there. Not while lying, crawling or flying, and not while someone holds a hand.
        body(dt, seated = false) {
          const st = motion.state, on = set.body && age.body < LATE && !motion.act?.link && !(st.prone > 0.02 || st.fly > 0.05 || st.lie > 0.3); w.body = clamp(w.body + (on ? dt : -dt) / 0.5, 0, 1); if (!w.body) return;
          if (on && now.body) for (let i = 0; i < 3; i++) lean[i] = near(lean[i], clamp(now.body[i], ...[[-45, 45], [seated ? -5 : -12, 30], [-22, 22]][i]), dt, 4, 16, 12);
          const k = glide(w.body) * D;
          if (now.body?.length === 9) {                      // the hips are told too: they turn, tip and shift on the seat or over the feet, and the back does the rest
            if (on) for (let i = 0; i < 6; i++) hip[i] = near(hip[i], clamp(now.body[3 + i], ...[[-30, 30], [-12, 22], [-14, 14], [-12, 12], [-8, 2], [-8, 14]][i]), dt, 4, 14, i < 3 ? 10 : 5);
            const h = hip, most = seated ? 0.6 : 1, H = bones.hips; H.rotation.y += h[0] * k; H.rotation.x += h[1] * k; H.rotation.z += h[2] * k; const c = glide(w.body) * 0.01 * size * most; H.position.x += h[3] * c; if (!seated) H.position.y += Math.min(0, h[4]) * c; H.position.z += h[5] * c;
            for (const [b, part] of [['spine', 0.55], ['chest', 0.45]]) { bones[b].rotation.y += (lean[0] - h[0]) * part * k; bones[b].rotation.x += (lean[1] - h[1]) * part * 1.15 * k; bones[b].rotation.z += (lean[2] - h[2]) * part * 1.15 * k; } return;
          }
          for (const b in BEND) { const [turns, leans] = BEND[b]; bones[b].rotation.y += lean[0] * turns * k; bones[b].rotation.x += lean[1] * leans * k; bones[b].rotation.z += lean[2] * leans * k; }
        },
        apply(rig, dt) {
          const heads = set.head && age.head < LATE; w.head = clamp(w.head + (heads ? dt : -dt) / 0.4, 0, 1);
          if (w.head > 0) {
            if (heads) for (let i = 0; i < 3; i++) turn[i] = near(turn[i], clamp(now.head[i], ...[[-65, 65], [-35, 38], [-32, 32]][i]), dt, 7, 22, 12);
            const k = glide(w.head) * D; for (const [b, part] of [['chest', 0.12], ['neck', 0.33], ['head', 0.55]]) { const own = i => (turn[i] - lean[i] * (i ? now.body?.length === 9 ? 1.1 : LEANS : 1) * glide(w.body)) * part * k; bones[b].rotation.y += own(0); bones[b].rotation.x += own(1); bones[b].rotation.z += own(2); }       // where you look, less what the body already does
          }
          const st = motion.state, busy = !!motion.act?.name || motion.act && !('name' in motion.act) || st.prone > 0.02 || st.crouch > 0.3 || st.fly > 0.05 || st.lie > 0.3;      // a gesture, a jump and lying down have their own arms, and so has a hand that someone holds (link)
          look();
          for (const [s, j] of SIDES) {
            const seen = age.arms < LATE && !busy && !motion.act?.link?.[s] ? now.arms[s] : null, a = set.arms && seen?.up ? seen : null, on = a && a.sure > 0.45; curl(s, set.hands ? seen : null, dt); w[s] = clamp(w[s] + (on ? dt : -dt) / 0.45, 0, 1); if (!w[s]) { arm[s] = null; continue; }
            if (on) {                                       // a hand that is out of the picture hangs on from where the elbow is
              const low = a.hand > 0.35 ? a.low : arm[s]?.low.toArray() ?? a.up, t = arm[s] ??= { up: V(...a.up), low: V(...low) };
              for (const [v, to] of [[t.up, a.up], [t.low, low]]) { const d = Math.min(1, Math.hypot(v.x - to[0], v.y - to[1], v.z - to[2])), f = 1 - Math.exp(-dt * (5 + 15 * Math.min(1, d / 0.35))); v.lerp(V(...to), f); if (v.lengthSq() < 0.01) v.set(...to); v.normalize(); }
            } if (!arm[s]) continue;
            const l = motion.arms[s], u = l.u.length(), f = l.l.length(), root = chestAt[s], up = arm[s].up.clone(), least = 0.1 - 0.25 * Math.max(0, up.z); if (up.x * j < least) up.setX(least * j).normalize();          // the elbow stays beside the ribs
            const elbow = root.clone().addScaledVector(up, u), hand = elbow.clone().addScaledVector(arm[s].low, f), out = hand.x * j, front = 0.15 * size * glide(clamp((0.2 * size - out) / (0.12 * size), 0, 1)) * glide(clamp((0.33 * size - Math.abs(hand.y - 0.05 * size)) / (0.12 * size), 0, 1)); if (front) hand.z = Math.max(hand.z, front);      // and the hand in front of the chest, not in it
            // How the hand lies: as yours, or straight on from the arm.
            const lower = new THREE.Quaternion().setFromUnitVectors(l.l.clone().normalize(), arm[s].low), h = hands[s] ??= { dir: lower.clone(), own: 0, touch: 0, at: null }, palm = a?.palm && (set.hands || a.near) ? basis(a.palm.slice(0, 3), a.palm.slice(3), j, new THREE.Quaternion())?.multiply(lies[s]) : null;
            h.own = clamp(h.own + (palm ? dt : -dt) / 0.3, 0, 1); if (palm) h.dir.slerp(palm, soon(h.own < 0.3 ? 40 : 14, dt)); const dir = lower.clone().slerp(h.dir, glide(h.own)), points = fingers ? fingers.points(s) : rest[s].points;
            const near = a?.near; h.touch += ((near?.touch ?? 0) - h.touch) * soon(9, dt); if (near) { if (h.at?.length !== near.at.length) h.at = near.at.map(q => [...q]); else h.at.forEach((q, i) => { for (let c = 0; c < 2; c++) q[c] += (near.at[i][c] - q[c]) * soon(6 + 14 * Math.min(1, Math.abs(near.at[i][c] - q[c]) / 0.5), dt); }); }
            const spots = fingers && h.at?.length === 9 ? h.at : h.at?.slice(0, 4);       // without fingers that bend, only the palm can go where yours is
            if (h.at && h.touch > 0.01) hand.lerp(atFace(spots, points, dir), glide(h.touch)); clear(hand, points, dir);
            const sh = bones['shoulder' + s], A = bones['upperArm' + s], B = bones['lowerArm' + s], H = bones['hand' + s], three = [A, B, H], k = glide(w[s]); three.forEach((b, i) => was[i].copy(b.quaternion));
            sh.rotation.z += j * 12 * D * clamp(up.y + 0.1, 0, 1) * k; if (now.body?.length === 9) { const out = clamp((up.z * 0.7 + arm[s].low.z * 0.3 - 0.25) / 0.75, 0, 1) + 0.5 * clamp(-up.x * j + 0.1, 0, 1); sh.rotation.y -= j * 13 * D * clamp(out, 0, 1.2) * k; sh.rotation.z += j * 5 * D * clamp(up.y + 0.75, 0, 1) * k; } sh.updateMatrix(); m.copy(sh.matrix).invert(); const to = hand.applyMatrix4(m), line = to.clone().sub(A.position), pole = elbow.applyMatrix4(m).sub(A.position), straight = pole.clone().addScaledVector(line, -pole.dot(line) / Math.max(1e-6, line.lengthSq())).length() / u;
            pole.addScaledVector(V(j * 0.35, -0.75, -0.55).transformDirection(m), 0.35 * u * (1 - glide(clamp(straight / 0.22, 0, 1))));       // a straight arm doesn't say where its elbow points: down and back
            motion.solve(A, B, l, to, V(0, 0, -1), pole); H.quaternion.setFromEuler(e.set(-6 * D, 0, 0));
            if (h.own > 0 || h.touch > 0.01) {                      // half of a turn about the forearm is done by the forearm, as in a real arm; not under wide cuffs, which would swing into the face
              const world = sh.quaternion.clone().multiply(A.quaternion).multiply(B.quaternion).invert().multiply(dir), axis = l.l.clone().normalize(), along = axis.x * world.x + axis.y * world.y + axis.z * world.z; let turn = 2 * Math.atan2(along, world.w); turn = Math.atan2(Math.sin(turn), Math.cos(turn));
              const roll = new THREE.Quaternion().setFromAxisAngle(axis, turn), tip = world.multiply(roll.clone().invert()), far = 2 * Math.acos(clamp(Math.abs(tip.w), 0, 1)), most = 80 * D; if (far > most) tip.slerp(new THREE.Quaternion(), 1 - most / far);
              const held = clamp(turn, -125 * D, 125 * D), k = glide(Math.max(h.own, clamp(h.touch * 2, 0, 1))), half = new THREE.Quaternion().setFromAxisAngle(axis, held * turned); H.quaternion.slerp(half.clone().invert().multiply(tip).multiply(new THREE.Quaternion().setFromAxisAngle(axis, held)), k); B.quaternion.multiply(half.slerp(new THREE.Quaternion(), 1 - k));
            } three.forEach((b, i) => { b.quaternion.copy(was[i].slerp(b.quaternion, k)); });
          }
        },
      };
    },
  };
  return live;
}
