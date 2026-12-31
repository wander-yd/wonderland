// node tests/lap.mjs : cloth and hair of models that players bring, without drawing. A skirt lies over the thighs when they sit, whether it hangs from the hips or from swinging bones,
// a jacket does so in front only, all of it is back where it was modelled when they stand, and hair does not stand out flat behind somebody who runs.
import assert from 'node:assert/strict';
import './setup/bare.mjs';
const THREE = await import('three'), kit = await import('../vendor/three-vrm/three-vrm.module.min.js'), { createFigure } = await import('../src/guest/figure.js');
const { buildWorld } = await import('../src/world.js'), { createPlayer } = await import('../src/player.js'), { createRest } = await import('../src/rest.js'), { createCamera } = await import('../src/camera.js'), { seats } = await import('../src/layout.js');
const V = (...a) => new THREE.Vector3(...a), world = buildWorld(), MIDDLE = { hips: [0, 0.95, 0], spine: [0, 1.05, 0], chest: [0, 1.2, 0], neck: [0, 1.38, 0], head: [0, 1.45, 0] }, SIDE = { shoulder: [0.03, 1.33, 0], upperArm: [0.13, 1.32, 0], lowerArm: [0.36, 1.32, 0], hand: [0.58, 1.32, 0], upperLeg: [0.08, 0.88, 0], lowerLeg: [0.08, 0.48, 0.01], foot: [0.08, 0.08, 0], toe: [0.08, 0.02, 0.12] };
const ABOVE = { spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', shoulder: 'chest', upperArm: 'shoulder', lowerArm: 'upperArm', hand: 'lowerArm', upperLeg: 'hips', lowerLeg: 'upperLeg', foot: 'lowerLeg', toe: 'foot' };

// cloth: 'hips' or 'swings', what the ring of cloth hangs from. low: where it ends. trousers: nothing between the legs, so it is a jacket.
function build({ cloth, low }) {
  const scene = new THREE.Group(), bones = {}, all = [], spot = {}, pos = [], idx = [], wei = [], rings = [];
  const bone = (n, p, up) => { const o = new THREE.Bone(); spot[n] = V(...p); o.position.copy(spot[n]).sub(up ? spot[up] : V()); (up ? bones[up] : scene).add(o); bones[n] = o; all.push(o); };
  for (const n in MIDDLE) bone(n, MIDDLE[n], ABOVE[n]); for (const [s, k] of [['L', 1], ['R', -1]]) for (const n in SIDE) bone(n + s, [SIDE[n][0] * k, SIDE[n][1], SIDE[n][2]], ABOVE[n] === 'chest' || ABOVE[n] === 'hips' ? ABOVE[n] : ABOVE[n] + s);
  const point = (p, n) => { pos.push(...p); idx.push(all.indexOf(bones[n]), 0, 0, 0); wei.push(1, 0, 0, 0); };
  for (const n in spot) for (const [x, z] of [[0.05, 0], [-0.05, 0], [0, 0.05], [0, -0.05]]) point([spot[n].x + x, Math.max(0, spot[n].y), spot[n].z + z], n); point([0, 1.65, 0], 'head');
  const manager = new kit.VRMSpringBoneManager(), swing = (names, set) => names.slice(0, -1).forEach((n, i) => { const j = new kit.VRMSpringBoneJoint(bones[n], bones[names[i + 1]], { stiffness: 1, dragForce: 0.4, gravityPower: 0, ...set }, []); manager.addJoint(j); });
  const N = 12, hang = (c, y) => { const a = c / N * Math.PI * 2, r = 0.13 + (0.95 - y) * 0.15; return [Math.sin(a) * r * 1.2, y, Math.cos(a) * r]; }, chains = [];
  for (let c = 0; c < N; c++) { if (cloth === 'swings') { const names = [0, 1, 2, 3].map(i => `cloth${c}_${i}`); names.forEach((n, i) => bone(n, hang(c, 0.95 - i * (0.95 - low) / 3), i ? names[i - 1] : 'hips')); chains.push(names); }
    for (let i = 0; i <= 6; i++) { rings.push({ i: pos.length / 3, c, down: i / 6 }); point(hang(c, 0.95 - i * (0.95 - low) / 6), cloth === 'swings' ? `cloth${c}_${Math.min(3, Math.round(i / 2))}` : 'hips'); } }
  [0, 1, 2, 3].forEach(i => bone('hair' + i, [0, 1.55 - i * 0.18, -0.12], i ? 'hair' + (i - 1) : 'head'));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(wei, 4));
  scene.updateMatrixWorld(true); const mesh = new THREE.SkinnedMesh(g, new THREE.MeshBasicMaterial()); scene.add(mesh); mesh.bind(new THREE.Skeleton(all)); for (const c of chains) swing(c, { gravityPower: 0.1 }); swing(['hair0', 'hair1', 'hair2', 'hair3']); for (const j of manager.joints) j.setInitState();
  const its = Object.fromEntries(Object.entries(bones).filter(([n]) => !/^(cloth|hair)/.test(n))), fig = createFigure({ scene, vrm: { springBoneManager: manager }, bones: its, clips: [] }, world, { height: 1.65 });
  const p = createPlayer(world), rest = createRest(world, p, createCamera({ position: { set() {} }, lookAt() {} }, world)), go = (n, x = 0, z = 0, run = false) => { for (let i = 0; i < n; i++) { if (!rest.update(1 / 60, false)) p.update(1 / 60, x, z, run); fig.update(1 / 60, p, rest); } };
  // Where a point is, seen from the hips.
  const seen = i => bones.hips.worldToLocal(mesh.getVertexPosition(i, V()).applyMatrix4(mesh.matrixWorld)); return { bones, rings, p, rest, go, seen, model: i => V(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]).sub(spot.hips) };
}
const start = f => { Object.assign(f.p, { x: 0, z: 16, y: -0.12, facing: 0, vx: 0, vz: 0 }); f.go(90); };
const sit = f => { const s = seats[3]; Object.assign(f.p, { x: s.at[0], z: s.at[1] + 0.6, y: 0, facing: 0 }); f.go(2); f.rest.sit(s); f.go(100); };
const away = f => Math.max(...f.rings.map(r => f.seen(r.i).distanceTo(f.model(r.i))));
// How far the cloth at the front is over the line from the hip to the knee, at its lowest. It has to be the cloth right above a thigh.
const over = f => Math.min(...f.rings.filter(r => (r.c === 1 || r.c === 11) && r.down > 0.6).map(r => { const s = r.c === 1 ? 'L' : 'R', a = f.bones['upperLeg' + s].position, b = a.clone().add(f.bones['lowerLeg' + s].position.clone().applyQuaternion(f.bones['upperLeg' + s].quaternion)), q = f.seen(r.i); return q.y - (a.y + (b.y - a.y) * (q.z - a.z) / (b.z - a.z)); }));

for (const cloth of ['hips', 'swings']) {
  const f = build({ cloth, low: 0.62 }); start(f); const still = away(f); assert(still < (cloth === 'hips' ? 0.001 : 0.03), `a skirt on ${cloth} is ${still} m from its place in somebody who stands`);
  sit(f); const high = over(f), knees = f.bones.lowerLegL.getWorldPosition(V()).distanceTo(f.bones.lowerLegR.getWorldPosition(V())); assert(high > 0.06, `a skirt on ${cloth} lies ${high} m over the middle of the thigh: the thigh comes through`); assert(knees < 0.2, `sits in a skirt with the knees ${knees} m apart`);
  f.rest.leave?.(); start(f); const back = away(f); assert(back < still + 0.01, `after sitting a skirt on ${cloth} stays ${back} m from its place`); console.log(`skirt on ${cloth}: ${high.toFixed(3)} m over the thigh when sitting, ${back.toFixed(3)} m from its place after it`);
}
{ const f = build({ cloth: 'hips', low: 0.8 }); start(f); assert(away(f) < 0.001); sit(f); const front = f.rings.filter(r => r.c === 0 && r.down === 1)[0], behind = f.rings.filter(r => r.c === 6 && r.down === 1)[0]; const up = f.seen(front.i).y - f.model(front.i).y, stays = f.seen(behind.i).distanceTo(f.model(behind.i)); assert(up > 0.02, `the front of a jacket rises ${up} m`); assert(stays < 0.001, `the back of a jacket moves ${stays} m`); console.log(`jacket: its front rises ${up.toFixed(3)} m with the thighs, its back stays`); }
{ const f = build({ cloth: 'hips', low: 0.8 }); start(f); let most = 0; f.go(60, 1, 0, true); for (let i = 0; i < 15; i++) { f.go(1, 1, 0, true); const a = f.bones.hair0.getWorldPosition(V()), b = f.bones.hair3.getWorldPosition(V()); most = Math.max(most, Math.atan2(Math.hypot(b.x - a.x, b.z - a.z), a.y - b.y) * 180 / Math.PI); } assert(f.p.speed > 4.5, 'does not run'); assert(most < 50, `hair stands out ${most} degrees behind a runner`); console.log(`running: hair ${most.toFixed(0)} degrees from hanging down`); }
