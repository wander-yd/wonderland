// Lets someone in the house move as a person in front of a camera does. The camera page (camera/) sends numbers, this puts them on the figure:
//
//   const live = createLive(); live.take({ n, face, head, arms });       what came in
//   motion.live = live.on(motion)                                         after the walking and the gestures, before a pose set by hand
//   live.face(feeling)                                                    what goes to face.drive, or null
//
// head: [to their left, down, to the right shoulder] in degrees. arms: { L: { up, low, sure, hand }, R }, ways the upper and lower arm point, x to their left, y up, z ahead.
// When nothing comes any more, everything goes back to how the figure moves by itself.
import * as THREE from 'three';
import { REST } from '../face/face.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), D = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = t => t * t * (3 - 2 * t), LATE = 0.8, SIDES = [['L', 1], ['R', -1]];
const list = (a, n, most) => Array.isArray(a) && a.length === n && a.every(x => Number.isFinite(x) && Math.abs(x) <= most) ? a : null, share = v => Number.isFinite(v) ? clamp(v, 0, 1) : 0;

// Only what is understood gets in; it came over the network.
export function read(m) {
  const arm = a => { const up = list(a?.up, 3, 1.01), low = list(a?.low, 3, 1.01); return up && low && Math.hypot(...up) > 0.5 && Math.hypot(...low) > 0.5 ? { up, low, sure: share(a.sure), hand: share(a.hand) } : null; };
  const face = m?.face && typeof m.face === 'object' ? Object.fromEntries(Object.keys(REST).filter(k => Number.isFinite(m.face[k])).map(k => [k, clamp(m.face[k], -1, 1.3)])) : null;
  return { face, head: list(m?.head, 3, 180), arms: m?.arms && typeof m.arms === 'object' ? { L: arm(m.arms.L), R: arm(m.arms.R) } : null };
}
// As in a mirror: their left is his right.
const OTHER = { shutL: 'shutR', shutR: 'shutL', browL: 'browR', browR: 'browL' };
export function mirrored({ face, head, arms }) {
  const arm = a => a && { ...a, up: [-a.up[0], a.up[1], a.up[2]], low: [-a.low[0], a.low[1], a.low[2]] };
  return { face: face && Object.fromEntries(Object.entries(face).map(([k, v]) => [OTHER[k] ?? k, k === 'lookX' ? -v : v])), head: head && [-head[0], head[1], -head[2]], arms: arms && { L: arm(arms.R), R: arm(arms.L) } };
}

export function createLive() {
  const set = { face: true, head: true, arms: true, mirror: true }; let now = { face: null, head: null, arms: null }, age = { face: 9, head: 9, arms: 9 };
  const turn = [0, 0, 0], w = { head: 0, L: 0, R: 0 }, arm = { L: null, R: null }, was = [0, 0, 0].map(() => new THREE.Quaternion()), m = new THREE.Matrix4(), e = new THREE.Euler();
  // Small shaking is held back, quick movement is let through.
  const near = (from, to, dt, still, quick, far) => from + (to - from) * (1 - Math.exp(-dt * (still + (quick - still) * Math.min(1, Math.abs(to - from) / far))));
  const live = {
    set, get active() { return Math.min(age.face, age.head, age.arms) < LATE; }, get has() { return { face: age.face < LATE, head: age.head < LATE, arms: age.arms < LATE }; },
    take(data) { let d = read(data); if (set.mirror) d = mirrored(d); for (const k of ['face', 'head', 'arms']) if (d[k]) { now[k] = d[k]; age[k] = 0; } },
    end() { age = { face: 9, head: 9, arms: 9 }; },
    step(dt) { for (const k in age) age[k] += dt; },
    // An expression chosen by key stays; then only the lids, the eyes and the opening of the mouth follow.
    face(feeling = null) { if (!set.face || age.face > LATE || !now.face) return null; if (!feeling) return now.face; const { shutL, shutR, lookX, lookY, open } = now.face; return { ...shutL > 0.3 && { shutL }, ...shutR > 0.3 && { shutR }, lookX, lookY, ...open > 0.1 && { open } }; },
    on(motion) {
      const { bones, at } = motion.rig, size = motion.size, chestAt = { L: at.upperArmL.clone().sub(at.chest), R: at.upperArmR.clone().sub(at.chest) };
      return {
        legs: false, get head() { return set.head && w.head > 0.02; },
        apply(rig, dt) {
          const heads = set.head && age.head < LATE; w.head = clamp(w.head + (heads ? dt : -dt) / 0.4, 0, 1);
          if (w.head > 0) {
            if (heads) for (let i = 0; i < 3; i++) turn[i] = near(turn[i], clamp(now.head[i], ...[[-65, 65], [-35, 38], [-32, 32]][i]), dt, 7, 22, 12);
            const k = smooth(w.head) * D; for (const [b, part] of [['chest', 0.12], ['neck', 0.33], ['head', 0.55]]) { bones[b].rotation.y += turn[0] * part * k; bones[b].rotation.x += turn[1] * part * k; bones[b].rotation.z += turn[2] * part * k; }
          }
          const st = motion.state, busy = !!motion.act?.name || motion.act && !('name' in motion.act) || st.prone > 0.02 || st.crouch > 0.3 || st.fly > 0.05 || st.lie > 0.3;      // a gesture, a jump and lying down have their own arms
          for (const [s, j] of SIDES) {
            const a = set.arms && age.arms < LATE && !busy ? now.arms[s] : null, on = a && a.sure > 0.45; w[s] = clamp(w[s] + (on ? dt : -dt) / 0.45, 0, 1); if (!w[s]) { arm[s] = null; continue; }
            if (on) {                                       // a hand that is out of the picture hangs on from where the elbow is
              const low = a.hand > 0.35 ? a.low : arm[s]?.low.toArray() ?? a.up, t = arm[s] ??= { up: V(...a.up), low: V(...low) };
              for (const [v, to] of [[t.up, a.up], [t.low, low]]) { const d = Math.min(1, Math.hypot(v.x - to[0], v.y - to[1], v.z - to[2])), f = 1 - Math.exp(-dt * (5 + 15 * Math.min(1, d / 0.35))); v.lerp(V(...to), f); if (v.lengthSq() < 0.01) v.set(...to); v.normalize(); }
            } if (!arm[s]) continue;
            const l = motion.arms[s], u = l.u.length(), f = l.l.length(), root = chestAt[s], up = arm[s].up.clone(), least = 0.1 - 0.25 * Math.max(0, up.z); if (up.x * j < least) up.setX(least * j).normalize();          // the elbow stays beside the ribs
            const elbow = root.clone().addScaledVector(up, u), hand = elbow.clone().addScaledVector(arm[s].low, f), out = hand.x * j, front = 0.15 * size * smooth(clamp((0.2 * size - out) / (0.12 * size), 0, 1)) * smooth(clamp((0.33 * size - Math.abs(hand.y - 0.05 * size)) / (0.12 * size), 0, 1)); if (front) hand.z = Math.max(hand.z, front);      // and the hand in front of the chest, not in it
            const sh = bones['shoulder' + s], A = bones['upperArm' + s], B = bones['lowerArm' + s], H = bones['hand' + s], three = [A, B, H], k = smooth(w[s]); three.forEach((b, i) => was[i].copy(b.quaternion));
            sh.rotation.z += j * 12 * D * clamp(up.y + 0.1, 0, 1) * k; sh.updateMatrix(); m.copy(sh.matrix).invert(); const to = hand.applyMatrix4(m), line = to.clone().sub(A.position), pole = elbow.applyMatrix4(m).sub(A.position), straight = pole.clone().addScaledVector(line, -pole.dot(line) / Math.max(1e-6, line.lengthSq())).length() / u;
            pole.addScaledVector(V(j * 0.35, -0.75, -0.55).transformDirection(m), 0.35 * u * (1 - smooth(clamp(straight / 0.22, 0, 1))));       // a straight arm doesn't say where its elbow points: down and back
            motion.solve(A, B, l, to, V(0, 0, -1), pole); H.quaternion.setFromEuler(e.set(-6 * D, 0, 0)); three.forEach((b, i) => { b.quaternion.copy(was[i].slerp(b.quaternion, k)); });
          }
        },
      };
    },
  };
  return live;
}
