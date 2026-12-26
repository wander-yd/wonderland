// node tests/live.mjs : from what a camera sees to how someone in the house moves, without a camera.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve: (s, c, next) => s === 'three' ? { url: new URL('../vendor/three/three.module.js', import.meta.url).href, shortCircuit: true } : next(s, c) });
const THREE = await import('three'), { faceOf, headOf, armsOf, createCenter } = await import('../camera/track.js'), { createLive, read, mirrored } = await import('../src/live/live.js'), { createMotion } = await import('../src/wander/motion.js'), { REST } = await import('../src/face/face.js'), { readFileSync } = await import('node:fs');
const D = Math.PI / 180, close = (a, b, e, what) => assert(Math.abs(a - b) < e, `${what}: ${a}, not ${b}`), V = (...a) => new THREE.Vector3(...a);

// The head: turned left, down and to the right shoulder, also from a rest that is askew, as with a tablet that looks up at you.
const turned = (y, x, z) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x * D, y * D, z * D, 'YXZ'));
for (const [i, a] of [[25, 0, 0], [0, 20, 0], [0, 0, 15]].entries()) { const h = headOf(turned(...a).elements); a.forEach((v, k) => close(h[k], v, 0.2, `head ${i} ${k}`)); }
{ const tilt = turned(0, -18, 0), h = headOf(tilt.clone().premultiply(turned(30, 0, 0)).elements, tilt.elements); close(h[0], 30, 1, 'turned from a tablet below'); close(h[1], 0, 1, 'and not nodding'); }
// The face: nothing at rest; one eye; a smile is no blink; a face whose brows always sit high rests too.
{ const f = faceOf({}, {}); for (const k in f) close(f[k], REST[k], 0.02, k); assert.deepEqual(Object.keys(f).sort(), Object.keys(REST).sort()); }
{ const f = faceOf({ eyeBlinkLeft: 0.7 }); assert(f.shutL > 0.95 && f.shutR < 0.05); const s = faceOf({ mouthSmileLeft: 0.9, mouthSmileRight: 0.9, eyeBlinkLeft: 0.2, eyeBlinkRight: 0.2 }); assert(s.lift > 0.8 && s.shutL < 0.2, 'smile'); assert(faceOf({ browInnerUp: 0.4, browOuterUpLeft: 0.3 }, { browInnerUp: 0.4, browOuterUpLeft: 0.3 }).browL === 0); assert(faceOf({ jawOpen: 0.7 }).open > 0.8); assert(faceOf({ eyeLookOutLeft: 0.6, eyeLookInRight: 0.6 }).lookX > 0.5, 'to their left'); }
{ const c = createCenter(); for (const v of [0.1, 0.2, 0.9]) c.add({ a: v }, [v]); assert.deepEqual(c.take(), { face: { a: 0.2 }, turn: [0.2] }); assert.equal(c.n, 0); }
// The arms, from a body in metres as MediaPipe gives it: x to the person's left, y down, z away from the camera.
const body = (up, low, yaw = 0) => { const p = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: 1 })), put = (i, v) => { const q = v.clone().applyAxisAngle(V(0, 1, 0), yaw); p[i] = { x: q.x, y: -q.y, z: -q.z, visibility: 0.9 }; }; for (const [j, a, b, c] of [[1, 11, 13, 15], [-1, 12, 14, 16]]) { const s = V(0.18 * j, 0.4, 0), e = s.clone().addScaledVector(V(up[0] * j, up[1], up[2]).normalize(), 0.28), h = e.clone().addScaledVector(V(low[0] * j, low[1], low[2]).normalize(), 0.25); put(a, s); put(b, e); put(c, h); } return p; };
{ const a = armsOf(body([1, 0, 0], [0, 1, 0])); close(a.L.up[0], 1, 0.01, 'left arm out'); close(a.R.up[0], -1, 0.01, 'right arm out'); close(a.L.low[1], 1, 0.01, 'and up'); assert(armsOf(body([0, -1, 0], [0, 0, 1], 0.5)).L.low[2] > 0.95, 'a body that stands askew'); assert.equal(armsOf(null), null); }
// What comes over the network is checked.
assert.deepEqual(read({ head: [1, 2, 'x'], arms: { L: { up: [9, 0, 0], low: [0, 0, 1] } }, face: { open: 0.5, junk: 3, shutL: NaN, lift: 99 } }), { face: { open: 0.5, lift: 1.3 }, head: null, arms: { L: null, R: null } }); assert.deepEqual(read(null), { face: null, head: null, arms: null });
{ const m = mirrored(read({ head: [10, 5, 3], face: { shutL: 1, lookX: 0.4 }, arms: { L: { up: [1, 0, 0], low: [0, 1, 0], sure: 1, hand: 1 } } })); assert.deepEqual(m.head, [-10, 5, -3]); assert.deepEqual(m.face, { shutR: 1, lookX: -0.4 }); assert.equal(m.arms.L, null); assert.equal(m.arms.R.up[0], -1); }

// On a real figure: Wander's own bones.
const data = JSON.parse(readFileSync(new URL('../src/wander/wander.json', import.meta.url))), group = new THREE.Group(), bones = {}, at = {}; for (const b of data.bones) { const o = bones[b.name] = new THREE.Bone(), p = at[b.parent] ?? V(); at[b.name] = V(...b.at); o.position.copy(at[b.name]).sub(p); (bones[b.parent] ?? group).add(o); }
const motion = createMotion({ group, bones, at }, () => 0), me = { x: 0, y: 0, z: 0, facing: 0, speed: 0 }, live = createLive(); live.set.mirror = false; motion.live = live.on(motion);
const dir = (a, b) => { group.updateMatrixWorld(true); return bones[b].getWorldPosition(V()).sub(bones[a].getWorldPosition(V())).normalize(); }, spin = n => { const v = V(0, 0, 1).applyQuaternion(bones[n].getWorldQuaternion(new THREE.Quaternion())); return [Math.atan2(v.x, v.z) / D, -Math.asin(v.y) / D]; };
const go = (packet, seconds = 1.5, see = () => {}) => { for (let t = 0, n = 0; t < seconds; t += 1 / 60, n++) { if (packet && n % 4 === 0) live.take(packet); live.step(1 / 60); motion.update(1 / 60, me, null, 1); see(); } group.updateMatrixWorld(true); };
go(null); const quiet = Object.fromEntries(Object.entries(bones).map(([n, b]) => [n, b.quaternion.clone()]));
for (const [name, up, low] of [['out', [1, 0, 0], [1, 0, 0]], ['waving', [0.9, 0.3, 0.2], [0, 1, 0.1]], ['ahead', [0.15, -0.2, 1], [0.1, 0.2, 1]], ['overhead', [0.3, 1, 0.1], [-0.2, 1, 0]], ['on the hip', [0.6, -0.8, -0.2], [-0.35, -0.45, 0.6]]]) {
  go({ arms: armsOf(body(up, low)) }, 2.5); for (const [s, j] of [['L', 1], ['R', -1]]) { const a = dir('upperArm' + s, 'lowerArm' + s), b = dir('lowerArm' + s, 'hand' + s), wa = V(up[0] * j, up[1], up[2]).normalize(), wb = V(low[0] * j, low[1], low[2]).normalize(); assert(a.angleTo(wa) / D < 22, `${name}: upper arm ${s} is ${(a.angleTo(wa) / D).toFixed(0)}° off`); assert(b.angleTo(wb) / D < 24, `${name}: lower arm ${s} is ${(b.angleTo(wb) / D).toFixed(0)}° off`); }
}
// Hands on the chest stay in front of it, and arms that hang stay beside the body.
{ go({ arms: armsOf(body([0.1, -0.9, -0.1], [-0.9, 0.3, 0.1])) }, 2.5); const c = bones.chest.getWorldPosition(V()); for (const s of 'LR') { const h = bones['hand' + s].getWorldPosition(V()); assert(h.z - c.z > 0.1, `hand ${s} is in the chest: ${(h.z - c.z).toFixed(3)}`); } go({ arms: armsOf(body([-0.2, -1, 0], [0, -1, 0])) }, 2.5); for (const [s, j] of [['L', 1], ['R', -1]]) assert(dir('upperArm' + s, 'lowerArm' + s).x * j > 0.05, 'an elbow in the ribs'); }
{ go({ head: [40, 10, 0] }, 2); const [y, p] = spin('head'); close(y, 40, 5, 'he turns left'); close(p, 10, 5, 'and looks down'); assert(motion.live.head); go({ head: [179, 0, 0] }, 2); assert(spin('head')[0] < 72, 'no owl'); }
// Shaking of a degree or two hardly shows, quick turns do. When nothing comes any more he is himself again.
{ go({ head: [0, 0, 0] }, 2); let least = 9, most = -9, i = 0; for (let k = 0; k < 40; k++) { go({ head: [i++ % 2 ? 1.5 : -1.5, 0, 0] }, 0.066); const y = spin('head')[0]; if (k > 5) { least = Math.min(least, y); most = Math.max(most, y); } } assert(most - least < 2, `it shakes by ${(most - least).toFixed(1)}°`); go({ head: [30, 0, 0] }, 0.2); assert(spin('head')[0] > 18, `after 0.2 s only ${spin('head')[0].toFixed(0)}°`); }
go(null, 3); for (const n of ['head', 'neck', 'upperArmL', 'lowerArmR', 'handL']) assert(bones[n].quaternion.angleTo(quiet[n]) / D < 4, `${n} does not come back`); assert(!live.active && !motion.live.head && live.face() === null);
// One arm hidden: only the other one follows.
{ const a = armsOf(body([1, 0, 0], [1, 0, 0])); a.R.sure = 0.1; go({ arms: a }, 2); assert(dir('upperArmL', 'lowerArmL').x > 0.9 && dir('upperArmR', 'lowerArmR').y < -0.8); }
// An expression by key stays, and the lids still follow.
live.take({ face: { shutL: 1, lift: -1, open: 0 } }); assert.deepEqual(live.face('smile'), { shutL: 1, lookX: undefined, lookY: undefined }); assert.equal(live.face().lift, -1); live.set.face = false; assert.equal(live.face(), null);
console.log('live: head, face and arms go from the camera to the figure, and back to rest');
