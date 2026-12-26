// 替整隻手做成一塊的角色加上手指的骨頭。
// Fingers for a figure whose file has whole hands: adds the bones, and tells every point of the hands which of them to follow. Nothing changes for a figure until its fingers are first asked for.
//
//   const fingers = createFingers(rig, shape)                 null if this hand is another shape than the one in hand-shape.js
//   fingers.bend(side, { bend, thumb }, much)                  what fingersOf() in camera/track.js found; null for the hand as it was modelled
//   fingers.points(side)                                       wrist, knuckles and tips as seen from the wrist, before the hand is turned
//
// bend: for index to little finger [sideways, first, second, last joint] in degrees. thumb: the way its three pieces point, seen from the palm: [towards the fingers, towards the index finger, towards the back of the hand] each.
import * as THREE from 'three';
import { raw } from '../bytes.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), D = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), SIDES = [['L', 1], ['R', -1]], NAMES = ['thumb', 'fingerIndex', 'fingerMiddle', 'fingerRing', 'fingerLittle'];
const LIMIT = [[-22, 22], [-20, 95], [0, 108], [0, 80]], CLOSE = 0.005;

// The palm as three ways: towards the fingers, towards the index finger, towards the back of the hand.
export function palmOf(wrist, index, middle, little, j) { const d = middle.clone().sub(wrist).normalize(), b = index.clone().sub(little); b.addScaledVector(d, -b.dot(d)).normalize(); return [d, b, V().crossVectors(b, d).multiplyScalar(j)]; }

export function createFingers({ group, bones, at }, shape) {
  const skins = () => group.children.filter(o => o.isSkinnedMesh), skin = skins().find(m => m.name === 'skin'); if (!skin) return null;
  const { skeleton } = skin, wrists = { L: skeleton.bones.indexOf(bones.handL), R: skeleton.bones.indexOf(bones.handR) }, box = {}, sides = {}, p = V(), q = V();
  // How large this hand is, next to the one in the file.
  const { position, skinIndex, skinWeight } = skin.geometry.attributes, held = (j, w, i, bone) => { let s = 0; for (let c = 0; c < 4; c++) if (j.getComponent(i, c) === bone) s += w.getComponent(i, c); return s; };
  for (const [s, k] of SIDES) { const lo = V(9, 9, 9), hi = V(-9, -9, -9); for (let i = 0; i < position.count; i++) if (held(skinIndex, skinWeight, i, wrists[s]) > 0.5) { p.fromBufferAttribute(position, i).sub(at['hand' + s]); p.x *= k; lo.min(p); hi.max(p); } if (hi.x < lo.x) return null; box[s] = { lo, size: hi.sub(lo) }; }
  const [from, to] = shape.box, own = V(...to).sub(V(...from)), here = (s, k, a) => { const { lo, size } = box[s]; return V((lo.x + (a[0] - from[0]) / own.x * size.x) * k, lo.y + (a[1] - from[1]) / own.y * size.y, lo.z + (a[2] - from[2]) / own.z * size.z); };

  // The points of the file in boxes of 5 mm, so that each point of the figure finds its nearest quickly.
  const packed = new Uint16Array(raw(shape.pos)), many = packed.length / 3, spots = new Float32Array(packed.length), bone = new Uint8Array(raw(shape.bone)), share = new Uint8Array(raw(shape.share)), cells = new Map(), cell = (x, y, z) => ((x + 200) * 512 + y + 200) * 512 + z + 200, into = v => Math.floor(v / CLOSE);
  for (let i = 0; i < many; i++) { for (let a = 0; a < 3; a++) spots[i * 3 + a] = shape.lo[a] + packed[i * 3 + a] / 65535 * (shape.hi[a] - shape.lo[a]); const c = cell(into(spots[i * 3]), into(spots[i * 3 + 1]), into(spots[i * 3 + 2])); if (!cells.has(c)) cells.set(c, []); cells.get(c).push(i); }
  function nearest(x, y, z) { let best = -1, far = CLOSE * CLOSE; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) for (const i of cells.get(cell(into(x) + a, into(y) + b, into(z) + c)) ?? []) { const e = (spots[i * 3] - x) ** 2 + (spots[i * 3 + 1] - y) ** 2 + (spots[i * 3 + 2] - z) ** 2; if (e < far) { far = e; best = i; } } return best; }
  const match = (s, k, v) => { const { lo, size } = box[s]; v.sub(at['hand' + s]); return nearest(from[0] + (v.x * k - lo.x) / size.x * own.x, from[1] + (v.y - lo.y) / size.y * own.y, from[2] + (v.z - lo.z) / size.z * own.z); };
  { let all = 0, no = 0; for (let i = 0; i < position.count; i++) if (held(skinIndex, skinWeight, i, wrists.L) > 0.5) { all++; if (match('L', 1, p.fromBufferAttribute(position, i)) < 0) no++; } if (no > all * 0.03) return null; }

  const first = {};
  for (const [s, k] of SIDES) {
    const joints = shape.joints.map(a => here(s, k, a)), tips = shape.tips.map(a => here(s, k, a)), list = []; first[s] = skeleton.bones.length;
    joints.forEach((a, i) => { const b = new THREE.Bone(), f = Math.floor(i / 3), n = i % 3; b.name = `${NAMES[f]}${n + 1}${s}`; b.position.copy(n ? a.clone().sub(joints[i - 1]) : a); (n ? list[i - 1] : bones['hand' + s]).add(b); list.push(b); skeleton.bones.push(b); q.copy(a).add(at['hand' + s]); skeleton.boneInverses.push(new THREE.Matrix4().makeTranslation(-q.x, -q.y, -q.z)); });
    const palm = palmOf(V(), joints[3], joints[6], joints[12], k), seen = v => palm.map(w => w.dot(v)), ways = joints.map((a, i) => (i % 3 < 2 ? joints[i + 1] : tips[(i - 2) / 3]).clone().sub(a).normalize());
    sides[s] = { list, palm, ways, seen, joints, tips };
  }
  skeleton.dispose(); skeleton.init(); group.updateMatrixWorld(true);

  // New clothes and gloves come later, so this is looked at again.
  const done = new WeakSet();
  function fit() {
    for (const m of skins()) { const { position: pos, skinIndex: j, skinWeight: w } = m.geometry.attributes; if (m.skeleton !== skeleton || done.has(j)) continue; done.add(j); let any = false;
      for (let i = 0; i < pos.count; i++) { const s = pos.getX(i) > 0 ? 'L' : 'R', k = s === 'L' ? 1 : -1, much = held(j, w, i, wrists[s]); if (much < 0.02) continue; const n = match(s, k, p.fromBufferAttribute(pos, i)); if (n < 0 || bone[n * 4] === 0 && share[n * 4] === 255) continue;
        const sum = []; for (let c = 0; c < 4; c++) { if (j.getComponent(i, c) !== wrists[s] && w.getComponent(i, c) > 0) sum.push([j.getComponent(i, c), w.getComponent(i, c)]); const v = share[n * 4 + c] / 255 * much; if (v) sum.push([bone[n * 4 + c] ? first[s] + bone[n * 4 + c] - 1 : wrists[s], v]); }
        sum.sort((a, b) => b[1] - a[1]); const all = sum.slice(0, 4).reduce((t, a) => t + a[1], 0); for (let c = 0; c < 4; c++) { j.setComponent(i, c, sum[c]?.[0] ?? 0); w.setComponent(i, c, (sum[c]?.[1] ?? 0) / all); } any = true; }
      if (any) j.needsUpdate = w.needsUpdate = true; }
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
