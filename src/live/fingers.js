// 替每位角色的手加上手指的骨頭。
// Fingers for a figure whose file has whole hands: adds the bones, and tells every point of the hands which of them to follow. Nothing changes for a figure until its fingers are first asked for.
//
//   const fingers = createFingers(rig, shape)                 null if this hand is another shape than the one in hand-shape.js
//   fingers.bend(side, { bend, thumb }, much)                  what fingersOf() in camera/track.js found; null for the hand as it was modelled
//   fingers.points(side)                                       wrist, knuckles and tips as seen from the wrist, before the hand is turned
//
// bend: for index to little finger [sideways, first, second, last joint] in degrees. thumb: the way its three pieces point, seen from the palm: [towards the fingers, towards the index finger, towards the back of the hand] each.
import * as THREE from 'three';
import { raw } from '../bytes.js';
import { clamp, D } from '../maths.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), SIDES = [['L', 1], ['R', -1]], NAMES = ['thumb', 'fingerIndex', 'fingerMiddle', 'fingerRing', 'fingerLittle'];
const PIECE = 0.3, SCRAP = 20;      // a piece of clothes of which fewer points than this are near a finger is no glove and no ring, nor is one of so few points
const LIMIT = [[-22, 22], [-20, 95], [0, 108], [0, 80]], CLOSE = 0.005, SOFT = 0.005;      // SOFT: how far from a joint both sides still have a share, metres

// The palm as three ways: towards the fingers, towards the index finger, towards the back of the hand.
export function palmOf(wrist, index, middle, little, j) { const d = middle.clone().sub(wrist).normalize(), b = index.clone().sub(little); b.addScaledVector(d, -b.dot(d)).normalize(); return [d, b, V().crossVectors(b, d).multiplyScalar(j)]; }

// Everybody's fingers, made once and shared by the camera and by what they hold. Null while their file is on its way, and for hands that nobody has measured (rig.hand, from measures.js).
// They stay on the rig, so rig.fingers tells who has some without making any.
export function fingersOf({ rig }) {
  if (!rig?.hand) return null; if (rig.fingers !== undefined) return rig.fingers; rig.fingers = null;
  if (typeof rig.hand === 'function') { rig.hand().then(shape => { rig.fingers = createFingers(rig, shape); }, () => {}); return null; }
  return rig.fingers = createFingers(rig, rig.hand);
}

export function createFingers({ group, bones, at }, shape) {
  const skins = () => group.children.filter(o => o.isSkinnedMesh), skin = skins().find(m => (shape.parts ?? ['skin']).includes(m.name)); if (!skin) return null;
  const { skeleton } = skin, wrists = { L: skeleton.bones.indexOf(bones.handL), R: skeleton.bones.indexOf(bones.handR) }, box = {}, sides = {}, p = V(), q = V();
  // How large this hand is, next to the one in the file.
  const { position, skinIndex, skinWeight } = skin.geometry.attributes, held = (j, w, i, bone) => { let s = 0; for (let c = 0; c < 4; c++) if (j.getComponent(i, c) === bone) s += w.getComponent(i, c); return s; };
  const { here, follow } = shape.pos ? asInFile() : byJoints(); if (!follow) return null;
  // A hand whose file says for every point which finger it follows.
  function asInFile() {
    for (const [s, k] of SIDES) { const lo = V(9, 9, 9), hi = V(-9, -9, -9); for (let i = 0; i < position.count; i++) if (held(skinIndex, skinWeight, i, wrists[s]) > 0.5) { p.fromBufferAttribute(position, i).sub(at['hand' + s]); p.x *= k; lo.min(p); hi.max(p); } if (hi.x < lo.x) return {}; box[s] = { lo, size: hi.sub(lo) }; }
    const [from, to] = shape.box, own = V(...to).sub(V(...from)), here = (s, k, a) => { const { lo, size } = box[s]; return V((lo.x + (a[0] - from[0]) / own.x * size.x) * k, lo.y + (a[1] - from[1]) / own.y * size.y, lo.z + (a[2] - from[2]) / own.z * size.z); };

    // The points of the file in boxes of 5 mm, so that each point of the figure finds its nearest quickly.
    const packed = new Uint16Array(raw(shape.pos)), many = packed.length / 3, spots = new Float32Array(packed.length), bone = new Uint8Array(raw(shape.bone)), share = new Uint8Array(raw(shape.share)), cells = new Map(), cell = (x, y, z) => ((x + 200) * 512 + y + 200) * 512 + z + 200, into = v => Math.floor(v / CLOSE);
    for (let i = 0; i < many; i++) { for (let a = 0; a < 3; a++) spots[i * 3 + a] = shape.lo[a] + packed[i * 3 + a] / 65535 * (shape.hi[a] - shape.lo[a]); const c = cell(into(spots[i * 3]), into(spots[i * 3 + 1]), into(spots[i * 3 + 2])); if (!cells.has(c)) cells.set(c, []); cells.get(c).push(i); }
    function nearest(x, y, z) { let best = -1, far = CLOSE * CLOSE; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) for (const i of cells.get(cell(into(x) + a, into(y) + b, into(z) + c)) ?? []) { const e = (spots[i * 3] - x) ** 2 + (spots[i * 3 + 1] - y) ** 2 + (spots[i * 3 + 2] - z) ** 2; if (e < far) { far = e; best = i; } } return best; }
    const match = (s, k, v) => { const { lo, size } = box[s]; v.sub(at['hand' + s]); return nearest(from[0] + (v.x * k - lo.x) / size.x * own.x, from[1] + (v.y - lo.y) / size.y * own.y, from[2] + (v.z - lo.z) / size.z * own.z); };
    { let all = 0, no = 0; for (let i = 0; i < position.count; i++) if (held(skinIndex, skinWeight, i, wrists.L) > 0.5) { all++; if (match('L', 1, p.fromBufferAttribute(position, i)) < 0) no++; } if (no > all * 0.03) return {}; }
    return { here, follow: (s, k, v) => { const n = match(s, k, v); return n < 0 || bone[n * 4] === 0 && share[n * 4] === 255 ? null : [0, 1, 2, 3].map(c => [bone[n * 4 + c], share[n * 4 + c] / 255]); } };
  }
  // A hand of which only the joints were measured: a point follows the finger it is closest to, and at a joint a little of both sides.
  function byJoints() {
    let low = 0; for (const m of skins()) if (shape.parts.includes(m.name)) { const { position: P, skinIndex: j, skinWeight: w } = m.geometry.attributes; for (let i = 0; i < P.count; i++) if (P.getX(i) > 0 && held(j, w, i, wrists.L) > 0.5) low = Math.min(low, P.getY(i) - at.handL.y); }
    if (!low) return {}; const g = -low / shape.long, lines = [0, 1, 2, 3, 4].map(f => [...shape.joints.slice(f * 3, f * 3 + 3), shape.tips[f]].map(a => V(...a))), d = V(), r = V();
    return { here: (s, k, a) => V(a[0] * k, a[1], a[2]).multiplyScalar(g), follow: (s, k, v) => {
      v.sub(at['hand' + s]).divideScalar(g); v.x *= k; let least = Infinity, finger = 0, piece = 0, along = 0, long = 0;
      for (let f = 0; f < 5; f++) for (let i = 0; i < 3; i++) { const a = lines[f][i], l = d.subVectors(lines[f][i + 1], a).length(), t = r.subVectors(v, a).dot(d) / l, far = r.addScaledVector(d, -clamp(t, i ? 0 : -0.006, l) / l).length(); if (far < least - 1e-9) { least = far; finger = f; piece = i; along = t; long = l; } }
      const wide = finger ? 0.0125 : piece ? 0.014 : 0.017, all = 1 - clamp((least - wide) / 0.004, 0, 1); if (!all) return null;
      const me = finger * 3 + piece + 1, up = clamp(0.5 + along / (2 * SOFT), 0, 1), on = piece < 2 ? clamp(0.5 + (along - long) / (2 * SOFT), 0, 1) : 0, out = [[piece ? me - 1 : 0, (1 - up) * all], [me, up * (1 - on) * all], [me + 1, up * on * all]].filter(a => a[1] > 0); if (all < 1) out.push([0, 1 - all]); return out;
    } };
  }

  const first = {};
  for (const [s, k] of SIDES) {
    const joints = shape.joints.map(a => here(s, k, a)), tips = shape.tips.map(a => here(s, k, a)), list = []; first[s] = skeleton.bones.length;
    joints.forEach((a, i) => { const b = new THREE.Bone(), f = Math.floor(i / 3), n = i % 3; b.name = `${NAMES[f]}${n + 1}${s}`; b.position.copy(n ? a.clone().sub(joints[i - 1]) : a); (n ? list[i - 1] : bones['hand' + s]).add(b); list.push(b); skeleton.bones.push(b); q.copy(a).add(at['hand' + s]); skeleton.boneInverses.push(new THREE.Matrix4().makeTranslation(-q.x, -q.y, -q.z)); });
    const palm = palmOf(V(), joints[3], joints[6], joints[12], k), seen = v => palm.map(w => w.dot(v)), ways = joints.map((a, i) => (i % 3 < 2 ? joints[i + 1] : tips[(i - 2) / 3]).clone().sub(a).normalize());
    sides[s] = { list, palm, ways, seen, joints, tips };
  }
  skeleton.dispose(); skeleton.init(); group.updateMatrixWorld(true);

  // New clothes and gloves come later, so this is looked at again. fitted: a copy of something that was (src/cutting/sleeves.js).
  const done = new WeakSet();
  // The points of cuffs and the like: a piece that goes with the hand and of which only a few points are near a finger. They stay with the hand, or a single point of a cuff would follow a finger and stand out like a thorn.
  function cuffs(m) {
    if ((shape.parts ?? ['skin']).includes(m.name)) return null; const { position: P, skinIndex: j, skinWeight: w } = m.geometry.attributes, near = [], own = []; let some = false;
    for (let i = 0; i < P.count; i++) { const s = P.getX(i) > 0 ? 'L' : 'R'; if (held(j, w, i, wrists[s]) < 0.02) continue; own.push(i); if (follow(s, s === 'L' ? 1 : -1, p.fromBufferAttribute(P, i))) { near[i] = some = true; } } if (!some) return null;
    const up = Int32Array.from({ length: P.count }, (_, i) => i), root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, at = new Map(), ix = m.geometry.index.array;
    for (let t = 0; t < ix.length; t += 3) { const a = root(ix[t]); up[root(ix[t + 1])] = a; up[root(ix[t + 2])] = a; }
    for (const i of own) { const k = [P.getX(i), P.getY(i), P.getZ(i)].map(x => Math.round(x * 2e4)).join(), o = at.get(k); if (o === undefined) at.set(k, i); else up[root(i)] = root(o); }
    const count = new Map(); for (const i of own) { const c = count.get(root(i)) ?? [0, 0]; c[0]++; if (near[i]) c[1]++; count.set(root(i), c); } return new Set(own.filter(i => { const [all, few] = count.get(root(i)); return few < all * PIECE || all < SCRAP; }));
  }
  function fit() {
    for (const m of skins()) { const { position: pos, skinIndex: j, skinWeight: w } = m.geometry.attributes; if (m.skeleton !== skeleton || done.has(j) || j.fitted) continue; done.add(j); let any = false; const stays = cuffs(m);
      for (let i = 0; i < pos.count; i++) { if (stays?.has(i)) continue; const s = pos.getX(i) > 0 ? 'L' : 'R', k = s === 'L' ? 1 : -1, much = held(j, w, i, wrists[s]); if (much < 0.02) continue; const f = follow(s, k, p.fromBufferAttribute(pos, i)); if (!f) continue;
        const sum = []; for (let c = 0; c < 4; c++) { if (j.getComponent(i, c) !== wrists[s] && w.getComponent(i, c) > 0) sum.push([j.getComponent(i, c), w.getComponent(i, c)]); const v = (f[c]?.[1] ?? 0) * much; if (v) sum.push([f[c][0] ? first[s] + f[c][0] - 1 : wrists[s], v]); }
        sum.sort((a, b) => b[1] - a[1]); const all = sum.slice(0, 4).reduce((t, a) => t + a[1], 0); for (let c = 0; c < 4; c++) { j.setComponent(i, c, sum[c]?.[0] ?? 0); w.setComponent(i, c, (sum[c]?.[1] ?? 0) / all); } any = true; }
      if (any) j.needsUpdate = w.needsUpdate = true; }
  }

  // How thick each piece of a finger is, and some points of the skin of the palm, as seen from the wrist: what holding a thing has to keep out of it (src/live/grip.js).
  fit(); for (const [s, k] of SIDES) {
    const { joints, tips } = sides[s], far = joints.map(() => []), skinOf = [], line = new THREE.Line3(); for (let i = 0; i < position.count; i++) { if (position.getX(i) * k < 0) continue; let c = 0; for (let a = 1; a < 4; a++) if (skinWeight.getComponent(i, a) > skinWeight.getComponent(i, c)) c = a; const b = skinIndex.getComponent(i, c), n = b - first[s]; p.fromBufferAttribute(position, i).sub(at['hand' + s]); if (b === wrists[s] && p.y < joints[3].y * 0.3) skinOf.push(p.clone()); else if (n >= 0 && n < 15) { line.set(joints[n], n % 3 < 2 ? joints[n + 1] : tips[(n - 2) / 3]); line.closestPointToPoint(p, true, q); far[n].push(p.distanceTo(q)); } }
    sides[s].thick = far.map(l => l.sort((a, b) => a - b)[Math.floor(l.length * 0.8)] ?? 0.006); sides[s].skin = skinOf.filter((_, i) => i % Math.max(1, Math.floor(skinOf.length / 40)) === 0);
  }

  const NONE = new THREE.Quaternion(), turn = new THREE.Quaternion(), step = new THREE.Quaternion(), way = V(), aim = V();
  return {
    sides, fit,
    // Each piece of a finger is turned from where the piece before it carries it to where it should point, so nothing twists.
    bend(s, hand, much = 1) {
      const { list, palm: [d, b, n], ways } = sides[s]; for (let f = 0; f < 5; f++) { turn.identity(); const angles = hand && f ? hand.bend[f - 1].map((v, i) => clamp(v, ...LIMIT[i]) * D) : null; let sum = 0;
        for (let i = 0; i < 3; i++) { const o = list[f * 3 + i]; if (!hand) { o.quaternion.identity(); continue; } way.copy(ways[f * 3 + i]);
          if (f) { sum += angles[i + 1]; const c = Math.cos(angles[0]); aim.set(0, 0, 0).addScaledVector(d, Math.cos(sum) * c).addScaledVector(n, -Math.sin(sum) * c).addScaledVector(b, Math.sin(angles[0])); }
          else { const t = hand.thumb; aim.set(0, 0, 0).addScaledVector(d, t[i * 3]).addScaledVector(b, t[i * 3 + 1]).addScaledVector(n, t[i * 3 + 2]).normalize(); const a = aim.angleTo(way), most = [45, 65, 85][i] * D; if (a > most) aim.lerpVectors(way, aim, most / a).normalize(); }
          way.applyQuaternion(turn); step.setFromUnitVectors(way, aim); o.quaternion.copy(turn).invert().multiply(step).multiply(turn); turn.premultiply(step); } }
      if (hand && much < 1) for (const o of list) o.quaternion.slerp(NONE, 1 - much);
    },
    // [wrist, index, middle and little knuckle, tips from thumb to little finger] from the wrist, in the frame of the hand.
    points(s) { const { list, tips, joints } = sides[s], end = f => { const v = tips[f].clone().sub(joints[f * 3 + 2]); for (let i = 2; i >= 0; i--) { const o = list[f * 3 + i]; v.applyQuaternion(o.quaternion).add(o.position); } return v; }; return [V(), joints[3].clone(), joints[6].clone(), joints[12].clone(), ...[0, 1, 2, 3, 4].map(end)]; },
  };
}
