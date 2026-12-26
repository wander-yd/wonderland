// node tests/guest.mjs : models that players bring, without drawing. Finds the bones under the names other tools give them,
// and walks and sits a stick figure of another size, pose and direction: head up, soles on the floor, limbs as long as before.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve: (s, c, next) => s === 'three' ? { url: new URL('../vendor/three/three.module.js', import.meta.url).href, shortCircuit: true } : next(s, c) });
const THREE = await import('three'), { findBones, NEEDED } = await import('../src/guest/bones.js'), { createFigure, heightFor } = await import('../src/guest/figure.js'), { check } = await import('../src/guest/load.js');
const { buildWorld } = await import('../src/world.js'), { createPlayer } = await import('../src/player.js'), { createRest } = await import('../src/rest.js'), { createCamera } = await import('../src/camera.js'), { seats, FLOOR_Y } = await import('../src/layout.js');

// hips, spine, chest, neck, head, then shoulder, upper arm, lower arm, hand, upper leg, lower leg, foot, toe for one side.
const both = f => ['Left', 'Right'].map(f), NAMES = {
  Mixamo: [['Hips', 'Spine', 'Spine1', 'Neck', 'Head'].map(n => 'mixamorig:' + n), both(s => ['Shoulder', 'Arm', 'ForeArm', 'Hand', 'UpLeg', 'Leg', 'Foot', 'ToeBase'].map(n => 'mixamorig:' + s + n))],
  VRoid: [['Hips', 'Spine', 'Chest', 'Neck', 'Head'].map(n => 'J_Bip_C_' + n), both(s => ['Shoulder', 'UpperArm', 'LowerArm', 'Hand', 'UpperLeg', 'LowerLeg', 'Foot', 'ToeBase'].map(n => `J_Bip_${s[0]}_${n}`))],
  Unity: [['Hips', 'Spine', 'Chest', 'Neck', 'Head'], both(s => ['shoulder', 'arm', 'elbow', 'wrist', 'leg', 'knee', 'ankle', 'toe'].map(n => s + ' ' + n))],
  Unreal: [['pelvis', 'spine_01', 'spine_02', 'neck_01', 'head'], both(s => ['clavicle', 'upperarm', 'lowerarm', 'hand', 'thigh', 'calf', 'foot', 'ball'].map(n => n + '_' + s[0].toLowerCase()))],
  Blender: [['DEF-hips', 'DEF-spine', 'DEF-chest', 'DEF-neck', 'DEF-head'], both(s => ['shoulder', 'upper_arm', 'forearm', 'hand', 'thigh', 'shin', 'foot', 'toe'].map(n => `DEF-${n}.${s[0]}`))],
  Wonderland: [['hips', 'spine', 'chest', 'neck', 'head'], both(s => ['shoulder', 'upperArm', 'lowerArm', 'hand', 'upperLeg', 'lowerLeg', 'foot', 'toe'].map(n => n + s[0]))],
  MikuMikuDance: [['下半身', '上半身', '上半身2', '首', '頭'], both(s => ['肩', '腕', 'ひじ', '手首', '足', 'ひざ', '足首', 'つま先'].map(n => (s === 'Left' ? '左' : '右') + n))],
};
const SPOTS = [[0, 1, 0], [0, 1.1, 0], [0, 1.3, 0], [0, 1.5, 0], [0, 1.58, 0]], SIDE = [[0.05, 1.45, 0], [0.18, 1.45, 0], [0.45, 1.45, 0], [0.7, 1.45, 0], [0.1, 0.95, 0], [0.1, 0.52, 0.01], [0.1, 0.09, 0], [0.1, 0.02, 0.13]];
function doll([trunk, sides], extra = []) {
  const scene = new THREE.Group(), all = [], spots = []; const make = (name, spot, parent) => { const o = new THREE.Bone(); o.userData.name = name; o.position.set(...spot).sub(new THREE.Vector3(...(spots[parent] ?? [0, 0, 0]))); (all[parent] ?? scene).add(o); all.push(o); spots.push(spot); return o; };
  trunk.forEach((n, i) => make(n, SPOTS[i], i - 1)); sides.forEach((names, s) => names.forEach((n, i) => make(n, [SIDE[i][0] * (s ? -1 : 1), SIDE[i][1], SIDE[i][2]], i === 0 || i === 4 ? (i ? 0 : 2) : 5 + s * 8 + i - 1)));
  for (const n of extra) make(n, [0, 0, 0], 0);
  const g = new THREE.BufferGeometry(), pos = [], idx = []; [...spots, [0, 1.75, 0], [0.1, 0, 0.05], [-0.1, 0, 0.05]].forEach((p, i) => { pos.push(...p); idx.push(i < all.length ? i : i === all.length ? 4 : i === all.length + 1 ? 11 : 19, 0, 0, 0); });
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(idx.map((_, i) => i % 4 ? 0 : 1), 4));
  scene.updateMatrixWorld(true); const m = new THREE.SkinnedMesh(g, new THREE.MeshBasicMaterial()); scene.add(m); m.bind(new THREE.Skeleton(all)); return scene;
}
for (const [tool, names] of Object.entries(NAMES)) { const found = findBones(doll(names, ['LeftUpLegTwist', 'HeadTop_End', 'LeftHandThumb1'])); assert(found, `${tool}: no person found`); for (const n of [...NEEDED, 'spine', 'chest', 'neck', 'shoulderL', 'handR', 'toeL']) assert(found[n], `${tool}: no ${n}`); assert.equal(found.lowerLegL.userData.name, names[1][0][5], tool); assert.equal(found.upperArmR.userData.name, names[1][1][1], tool); }
assert.equal(findBones(new THREE.Group()), null); console.log('bones: found under the names of', Object.keys(NAMES).join(', '));
for (const [natural, want] of [[1.6, 1.6], [165, 1.65], [0.2, 1.6], [12, 1.6], [2.8, 2.2]]) assert(Math.abs(heightFor(natural) - want) < 1e-9, `${natural}`);
const bytes = t => Uint8Array.from(t, c => c.charCodeAt(0)); check('a.vrm', 10, bytes('glTF\x02')); for (const [n, s, t] of [['a.fbx', 9, 'Kaydara FBX'], ['a.glb', 9, 'nonsense'], ['a.glb', 9, 'glTF\x01'], ['a.glb', 1e9, 'glTF\x02']]) assert.throws(() => check(n, s, bytes(t)));

const world = buildWorld(), where = o => o.getWorldPosition(new THREE.Vector3());
for (const [what, tall, around, size] of [['as made', 1.75, 0, 1], ['small, made facing back', 0.8, Math.PI, 1], ['tall, in centimetres, facing left', 2.1, Math.PI / 2, 100]]) {
  const scene = doll(NAMES.Mixamo), turned = new THREE.Group(); turned.rotation.y = around; turned.scale.setScalar(size); turned.add(scene); const bones = findBones(turned), fig = createFigure({ scene: turned, vrm: null, bones, clips: [] }, world, { height: tall });
  const p = createPlayer(world), cam = createCamera({ position: { set() {} }, lookAt() {} }, world), rest = createRest(world, p, cam), k = tall / 1.75; Object.assign(p, { x: 5, z: 16, y: -0.12, facing: 0 });
  const go = (n, x = 0, z = 0) => { for (let i = 0; i < n; i++) { if (!rest.update(1 / 60, false)) p.update(1 / 60, x, z, false); fig.update(1 / 60, p, rest); } }, long = (a, b) => where(bones[a]).distanceTo(where(bones[b]));
  const body = () => { for (const [a, b, l] of [['upperLegL', 'lowerLegL', 0.43], ['lowerLegR', 'footR', 0.43], ['upperArmL', 'lowerArmL', 0.27], ['lowerArmR', 'handR', 0.25]]) assert(Math.abs(long(a, b) - l * k) < 0.004 * k + 0.002, `${what}: ${a} is ${long(a, b)} long`); };
  go(60); body(); const head = where(bones.head), hand = where(bones.handL); assert(Math.abs(head.y + 0.12 - 1.58 * k) < 0.05 * k, `${what}: head at ${head.y}`); assert(hand.y < head.y - 0.6 * k && hand.x > p.x, `${what}: the left hand is not down at the left`);
  for (const s of 'LR') assert(Math.abs(where(bones['foot' + s]).y + 0.12 - 0.09 * k) < 0.02, `${what}: not on the floor`); assert(where(bones.toeL).z > where(bones.footL).z, `${what}: facing the wrong way`);
  let lifted = 0; for (let i = 0; i < 90; i++) { go(1, 0.7, 0); body(); lifted = Math.max(lifted, where(bones.footL).y + 0.12 - 0.09 * k); assert(where(bones.footL).y > -0.12 + 0.05 * k, `${what}: into the floor`); } assert(lifted > 0.03 * k, `${what}: does not step`);
  const s = seats[3]; Object.assign(p, { x: s.at[0], z: s.at[1] + 0.6, y: 0, facing: 0 }); go(2); rest.sit(s); go(90); body(); const hips = where(bones.hips), on = FLOOR_Y[s.f] + s.h; assert(hips.y > on && hips.y < on + 0.25 * k + 0.05, `${what}: hips at ${hips.y}, seat at ${on}`); assert(Math.abs(hips.x - s.at[0]) < 0.05 && where(bones.lowerLegL).z > hips.z + 0.2 * k, `${what}: not sitting`);
  // Jumping, crouching and lying down work with a body that somebody brought along too.
  rest.leave?.(); Object.assign(p, { x: 6.2, z: 16, y: -0.12, facing: 0, vx: 0, vz: 0 }); go(90); const stood = where(bones.hips).y; p.moves.jump(); go(22); assert(where(bones.footL).y > 0.1, `${what}: does not jump`); body(); go(70);
  p.moves.take('crouch'); go(60); body(); assert(where(bones.hips).y + 0.12 < (stood + 0.12) * 0.72, `${what}: hardly crouches`); p.moves.take('prone'); go(100); body(); assert(where(bones.hips).y + 0.12 < 0.25 * k + 0.03 && where(bones.head).y + 0.12 < 0.6 * k, `${what}: not lying`); go(60, 0.7, 0); body(); p.moves.take('stand'); go(90); assert(Math.abs(where(bones.hips).y - stood) < 0.05 * k, `${what}: does not get up`);
  console.log(`${what}: stands, walks, jumps, crouches, lies and sits at ${tall} m`);
}

// Somebody in a wide coat: the hidden skeleton knows nothing of it, but the coat is measured, so the hands hang beside it and not in it.
{ const width = coat => { const scene = doll(NAMES.Mixamo), old = scene.children.find(o => o.isSkinnedMesh), pos = [], idx = []; for (let r = 0; r < 12; r++) for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; pos.push(Math.sin(a) * coat, 0.8 + r * 0.05, Math.cos(a) * coat); idx.push(0, 0, 0, 0); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(idx.map((_, i) => i % 4 ? 0 : 1), 4)); const m = new THREE.SkinnedMesh(g, new THREE.MeshBasicMaterial()); scene.add(m); m.bind(old.skeleton);
    const fig = createFigure({ scene, vrm: null, bones: findBones(scene), clips: [] }, world, { height: 1.75 }), p = createPlayer(world); Object.assign(p, { x: 5, z: 16, y: -0.12, facing: 0 }); for (let i = 0; i < 120; i++) fig.update(1 / 60, p, null); const { handL: h, hips } = findBones(scene); return Math.hypot(where(h).x - where(hips).x, where(h).z - where(hips).z); };
  const slim = width(0.1), wide = width(0.32); assert(wide > 0.32 && slim < wide - 0.03, `in a wide coat the hand is ${wide} m from the middle, in a slim one ${slim}`); console.log(`a wide coat: hands ${slim.toFixed(2)} m from the middle become ${wide.toFixed(2)}`); }
