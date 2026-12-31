// 讓上傳模型的裙子和外套下擺，在坐下和蹲下時鋪在大腿上；也讓頭髮跟着走路和跑步，不會整把飛平。
// Cloth and hair of a model that somebody brought. Its skirt knows nothing of our seats: it hangs from the hips, so a thigh that comes up goes straight through it.
// Here everything that hangs from the hips below the leg joints turns with the thigh once that is well bent. Standing and walking it is exactly where the model has it.
// Cloth with bones of its own (a VRM's swinging bones) has those bones moved; cloth without them gets two bones more, one for each thigh, that lie on the hips until then.
import * as THREE from 'three';
import { clamp, smoothstep } from '../maths.js';
import { halves } from '../bytes.js';
import { PACE } from '../people/springs.js';

// 可以改：大腿抬到 FROM 度時布開始跟着，到 FULL 度就完全鋪在腿上。
const FROM = 38, FULL = 66;
// 可以改：布鋪在腿上時，前面往膝蓋多伸多少（REACH），和離大腿近多少（CLOSE，0 是站着時那麼遠）。
const REACH = 0.5, CLOSE = 0.1;
const SIDES = ['L', 'R'], D = Math.PI / 180, MOST = 60000;

// its: the model's bones, at: the joints at rest and body: the group they are measured in, rig: the hidden skeleton, whose thighs are not turned at rest.
export function createLap({ scene, vrm, its, at, rig, body, owner }) {
  body.updateMatrixWorld(true); const toBody = body.matrixWorld.clone().invert(), rest = o => toBody.clone().multiply(o.matrixWorld), H = rest(its.hips), Hi = H.clone().invert(), size = at.upperLegL.y - at.lowerLegL.y, joint = SIDES.map(s => at['upperLeg' + s]), wide = Math.max(0.02, joint[0].x);
  const top = joint[0].y, depth = (y, from = -0.3, to = 0.05) => smoothstep(from * size, to * size, top - y), left = x => clamp(0.5 + x / (1.6 * wide), 0, 1);
  const known = new Map(), home = o => { if (!known.has(o)) { let p = o; while (p && !owner.has(p)) p = p.parent; known.set(o, p ? owner.get(p) : null); } return known.get(o); };

  // The bones of a skirt: they swing, and hang from the hips or a thigh.
  const swings = [...vrm?.springBoneManager?.joints ?? []].map(j => j.bone), chain = new Set(swings.flatMap(b => [b, ...b.children.filter(c => c.isBone && !owner.has(c))]).filter(b => !owner.has(b) && /^(hips|upperLeg[LR])$/.test(home(b)) && b.getWorldPosition(new THREE.Vector3()).applyMatrix4(toBody).y < at.spine.y + 0.1 * size));
  const far = o => { let d = 0; for (; o; o = o.parent) d++; return d; }, cloth = [...chain].sort((a, b) => far(a) - far(b)).map(bone => { const R = rest(bone), p = new THREE.Vector3().setFromMatrixPosition(R); return { bone, rest: R, p: bone.position.clone(), q: bone.quaternion.clone(), left: left(p.x), w: depth(p.y) }; });

  // Is it a skirt? Then there is cloth in the middle before the legs. Long hair and trousers have nothing there that hangs from the hips.
  const v = new THREE.Vector3(), skins = []; scene.traverse(o => { if (o.isSkinnedMesh && o.geometry.attributes.skinIndex) skins.push(o); });
  const heavy = (j, w, i) => { let b = 0; for (let c = 1; c < 4; c++) if (w.getComponent(i, c) > w.getComponent(i, b)) b = c; return j.getComponent(i, b); };
  let middle = 0; for (const o of skins) { const { position, skinIndex: j, skinWeight: w } = o.geometry.attributes, step = Math.ceil(position.count / MOST); for (let i = 0; i < position.count; i += step) { const n = home(o.skeleton.bones[heavy(j, w, i)]); if (n !== 'hips' && !/^upperLeg/.test(n)) continue; o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld).applyMatrix4(toBody); if (v.y < top - 0.36 * size && v.y > at.lowerLegL.y - 0.2 * size && Math.abs(v.x) < 0.2 * wide && v.z > joint[0].z + 0.05 * size) middle++; } }
  const skirt = middle >= 3;

  // What hangs from the hips themselves: the part of its weight that lies low goes to the two new bones. Of trousers and a jacket only the front, or their seat would come along.
  const laps = SIDES.map((s, i) => { const b = new THREE.Bone(); b.name = 'lap' + s; b.matrixAutoUpdate = false; return b; }), extended = new Map(), done = new Set(); let moved = 0;
  for (const o of skins) {
    const g = o.geometry, { position, skinIndex: j, skinWeight: w } = g.attributes, bones = o.skeleton.bones, hips = bones.indexOf(its.hips); if (hips < 0 || done.has(g)) continue; done.add(g);
    let J = null, W = null; const first = extended.get(o.skeleton) ?? bones.length;
    for (let i = 0; i < position.count; i++) {
      let own = 0; for (let c = 0; c < 4; c++) if (j.getComponent(i, c) === hips) own += w.getComponent(i, c); if (own < 0.05) continue;
      o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld).applyMatrix4(toBody); const share = own * (skirt ? depth(v.y) : depth(v.y, -0.04, 0.15) * smoothstep(0.06 * size, 0.2 * size, v.z - joint[0].z)); if (!(share > 0.02)) continue;
      const parts = []; for (let c = 0; c < 4; c++) { const b = j.getComponent(i, c), x = w.getComponent(i, c); if (b !== hips && x > 0) parts.push([b, x]); }
      const l = left(v.x); parts.push([hips, own - share], [first, share * l], [first + 1, share * (1 - l)]); parts.sort((a, b) => b[1] - a[1]); parts.length = Math.min(4, parts.length); const sum = parts.reduce((n, p) => n + p[1], 0);
      if (!J) { J = halves(position.count * 4); W = new Float32Array(position.count * 4); for (let a = 0; a < position.count; a++) for (let c = 0; c < 4; c++) { J[a * 4 + c] = j.getComponent(a, c); W[a * 4 + c] = w.getComponent(a, c); } }
      for (let c = 0; c < 4; c++) { J[i * 4 + c] = parts[c]?.[0] ?? 0; W[i * 4 + c] = (parts[c]?.[1] ?? 0) / sum; } moved++;
    }
    if (!J) continue; g.setAttribute('skinIndex', new THREE.BufferAttribute(J, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4));
    if (!extended.has(o.skeleton)) { const k = o.skeleton; extended.set(k, first); k.bones.push(...laps); k.boneInverses.push(k.boneInverses[hips].clone(), k.boneInverses[hips].clone()); k.boneMatrices = new Float32Array(k.bones.length * 16); k.boneTexture?.dispose(); k.boneTexture = null; }
  }
  if (moved) for (const b of laps) { its.hips.add(b); b.updateMatrixWorld(true); }

  const q = new THREE.Quaternion(), one = new THREE.Quaternion(), turn = SIDES.map(() => new THREE.Quaternion()), k = [0, 0], S = new THREE.Matrix4(), M = new THREE.Matrix4(), F = new THREE.Matrix4(), c = new THREE.Vector3(), p = new THREE.Vector3(), s = new THREE.Vector3(), p1 = new THREE.Vector3(), q1 = new THREE.Quaternion(), down = new THREE.Vector3(), unit = new THREE.Vector3(1, 1, 1); let bent = false;
  // A turn about a point between the two leg joints.
  // Before it the cloth is drawn along the thigh and closer to it: what stood off the belly lies on the lap now, so it reaches further.
  const lay = new THREE.Matrix4(), about = (l, w) => { q.copy(turn[1]).slerp(turn[0], l); if (w < 1) q1.copy(one).slerp(q, w), q.copy(q1); c.lerpVectors(joint[1], joint[0], l); const e = w * (k[1] + (k[0] - k[1]) * l); lay.set(1, 0, 0, 0, 0, 1, -REACH * e, REACH * e * c.z, 0, 0, 1 - CLOSE * e, CLOSE * e * c.z, 0, 0, 0, 1); return S.compose(p.copy(c).applyQuaternion(q).negate().add(c), q, unit).multiply(lay); };
  return {
    skirt, moved, cloth: cloth.length,
    // After the bones were turned and before the swinging ones are worked out.
    before() {
      let most = 0; SIDES.forEach((n, i) => { const t = rig['upperLeg' + n].quaternion; down.set(0, -1, 0).applyQuaternion(t); const up = Math.atan2(Math.max(0, down.z), -down.y) / D; k[i] = down.z <= 0 ? 0 : smoothstep(FROM, FULL, up); turn[i].copy(one).slerp(t, k[i]); most = Math.max(most, k[i]); });
      if (bent) for (const b of cloth) { b.bone.position.copy(b.p); b.bone.quaternion.copy(b.q); b.bone.updateMatrix(); }
      if (moved && (most || bent)) laps.forEach((b, i) => { b.matrix.copy(Hi).multiply(about(1 - i, 1)).multiply(H); b.matrixWorldNeedsUpdate = true; });
      bent = most > 0;
    },
    after() {
      if (!bent) return; F.copy(its.hips.matrixWorld).multiply(Hi);
      for (const b of cloth) {
        const e = k[1] + (k[0] - k[1]) * b.left, o = b.bone; if (e <= 0) { o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix); continue; }
        M.copy(o.parent.matrixWorld).invert().multiply(F).multiply(about(b.left, b.w)).multiply(b.rest).decompose(p1, q1, s);
        o.position.copy(b.p).lerp(p1, e); o.quaternion.slerp(q1, e); o.updateMatrix(); o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix);
      }
    },
  };
}

// 可以改：起跑後幾秒頭髮跟上（START），停下時幾秒跟着停（STOP）。太久頭髮會飛平或飛到前面。
const START = 0.08, STOP = 0.04;
// A VRM's hair is held back by the air it runs through, in the room and not on the person, so at our running speed it stands out flat behind them, whatever its stiffness.
// It goes along with most of a steady pace instead, as our own hair does (src/people/springs.js), and still swings when the pace changes. Hair whose file says what it moves with is left alone.
export function createPace(vrm) {
  const joints = [...vrm?.springBoneManager?.joints ?? []].filter(j => !j.center), mid = new THREE.Object3D(), pace = new THREE.Vector3(), was = new THREE.Vector3(), way = new THREE.Vector3(); let fresh = true;
  mid.matrixAutoUpdate = false; for (const j of joints) j.center = mid;
  return {
    reset() { fresh = true; },
    // here: where the person stands, in the room.
    update(dt, here) {
      if (fresh) { fresh = false; was.copy(here); pace.set(0, 0, 0); mid.position.copy(here); }
      if (dt > 0) { way.copy(here).sub(was).divideScalar(dt); was.copy(here); pace.lerp(way, 1 - Math.exp(-dt / (way.lengthSq() < pace.lengthSq() ? STOP : START))); mid.position.addScaledVector(pace, PACE * dt); }
      mid.updateMatrix(); mid.matrixWorld.copy(mid.matrix);
    },
  };
}
