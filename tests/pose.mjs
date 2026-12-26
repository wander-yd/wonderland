// node tests/pose.mjs : posing by hand and motions, without drawing.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
registerHooks({ resolve: (s, c, next) => s === 'three' ? { url: new URL('../vendor/three/three.module.js', import.meta.url).href, shortCircuit: true } : next(s, c) });
const kept = new Map(); globalThis.localStorage = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) };
const THREE = await import('three'), { createPerson, PARTS } = await import('../src/pose/person.js'), { createLumoBody, PARTS: LUMO } = await import('../src/pose/lumo.js'), { createLibrary, createTrack, lengthOf } = await import('../src/pose/library.js'), { createStudio } = await import('../src/pose/studio.js');
const V = (...a) => new THREE.Vector3(...a), D = Math.PI / 180, read = f => JSON.parse(readFileSync(new URL('../src/' + f, import.meta.url))), joints = f => { const d = read(f); return [Object.fromEntries(d.bones.map(b => [b.name, V(...b.at)])), Object.fromEntries(d.bones.map(b => [b.name, b.parent ?? null]))]; };
let seed = 7; const random = () => (seed = seed * 16807 % 2147483647) / 2147483647, some = (a, b) => a + (b - a) * random();
const bend = (b, u, l, e) => V().subVectors(b.P[l], b.P[u]).angleTo(V().subVectors(b.P[e], b.P[l])) / D;

for (const [name, file] of [['Wander', 'wander/wander.json'], ['Lotus', 'lotus/six/her.json'], ['Daisy', 'daisy-home/base.json'], ['Metachan', 'metachan/base.json']]) {
  const [at] = joints(file), b = createPerson(at), first = b.copy(), H = at.hips.y, near = (id, to) => b.point(id).distanceTo(to);
  // What is within reach is reached, and the feet stay where they are while the hips move.
  for (const to of [V(-0.3, 1.2, 0.3), V(-0.25, 1.65, 0.1), V(-0.45, 1.0, 0.1)].map(v => v.multiplyScalar(H / 0.92))) { b.drag('handR', first, to); assert(near('handR', to) < 0.03, `${name}: the hand is ${near('handR', to).toFixed(3)} m off`); }
  const L = b.P.footL.clone(), R = b.P.footR.clone(); b.drag('hips', first, V(0.05, H * 0.8, 0)); assert(b.P.footL.distanceTo(L) < 0.02 && b.P.footR.distanceTo(R) < 0.02 && b.P.hips.y < H * 0.83, `${name}: the feet slip`);
  b.drag('hips', first, V(0, 0.05, 0)); assert(b.P.hips.y < H * 0.25 && b.low() > -0.005, `${name} can't sit on the floor: hips ${b.P.hips.y.toFixed(3)}, lowest ${b.low().toFixed(3)}`);
  // Whatever you pull, nothing goes through the floor, no joint bends the wrong way, and no bone changes its length.
  const lengths = Object.fromEntries(b.joints.map(n => [n, at[n].clone()])); b.paste(first);
  for (let i = 0; i < 600; i++) {
    const [id] = PARTS[Math.floor(random() * PARTS.length)], both = random() < 0.2, from = b.copy(); b.drag(id, from, b.point(id).add(V(some(-0.6, 0.6), some(-0.6, 0.6), some(-0.6, 0.6))), both); if (random() < 0.3) { const l = b.sliders(id), s = l[Math.floor(random() * l.length)]; s.set(some(s.min, s.max), both); }
    for (const n of b.joints) assert(Number.isFinite(b.P[n].x + b.q[n].w), `${name}: ${n} is nowhere after ${id}`); assert(b.low() > -0.006, `${name}: ${id} goes ${(-b.low()).toFixed(3)} m into the floor`);
    for (const s of 'LR') { assert(bend(b, 'upperArm' + s, 'lowerArm' + s, 'hand' + s) < 153 && bend(b, 'upperLeg' + s, 'lowerLeg' + s, 'foot' + s) < 158, `${name}: ${id} bends too far`); const shin = b.q['lowerLeg' + s], back = V(0, -1, 0).applyQuaternion(shin); assert(back.z < 0.25, `${name}: the ${s} knee bends forward after ${id}: ${back.z}`); assert(Math.abs(b.P['foot' + s].distanceTo(b.P['lowerLeg' + s]) - at['foot' + s].distanceTo(at['lowerLeg' + s])) < 1e-6); }
    if (i % 60 === 59) b.paste(first);
  }
  // Going back undoes a drag, a mirror twice is nothing, and a pose survives being written down.
  b.paste(first); b.drag('footL', first, V(0.3, 0.6, 0.4)); const p = JSON.parse(JSON.stringify(b.pose)), hand = b.point('footL'); b.flip(); assert(Math.abs(b.P.footR.x + hand.x) < 0.03); b.flip(); assert(near('footL', hand) < 1e-6); b.paste(first); b.pose = p; assert(near('footL', hand) < 1e-6);
  for (const [id] of PARTS) for (const [i, s] of b.sliders(id).entries()) { b.paste(first); if (/^(elbow|knee)/.test(id)) b.sliders(id)[0].set(60); const v = s.min + (s.max - s.min) * 0.6; b.sliders(id)[i].set(v); assert(Math.abs(b.sliders(id)[i].get() - v) < 6, `${name}: ${id} ${s.key} should be ${v}, is ${b.sliders(id)[i].get()}`); }
  console.log(`${name}: bends within limits, stays over the floor`);
}
{ const [at, parents] = joints('lumo/lumo.json'), b = createLumoBody(at, parents), first = b.copy(); for (const [id] of LUMO) { const to = b.point(id).add(V(0.02, 0.03, 0.01)), far = b.point(id).distanceTo(to); b.drag(id, first, to); assert(b.point(id).distanceTo(to) < far * 0.9, `Lumo: ${id} does not follow`); b.paste(first); } console.log('Lumo: every part follows'); }

// Motions: go through their poses in time, stop where they are held, go round without a jump, and give the bones back.
{ const [at] = joints('wander/wander.json'), rigOf = () => { const [at, parents] = joints('wander/wander.json'), bones = {}; for (const n in at) { bones[n] = new THREE.Bone(); bones[n].name = n; } for (const n in at) { bones[n].position.copy(at[n]); if (parents[n]) { bones[n].position.sub(at[parents[n]]); bones[parents[n]].add(bones[n]); } } return { group: new THREE.Group().add(bones.hips), bones, at }; };
  const lib = createLibrary(), b = createPerson(at), first = b.copy(), pose = to => { b.drag('handR', first, to); return b.pose; }, one = pose(V(-0.3, 1.2, 0.3)), two = pose(V(-0.25, 1.65, 0.1)), three = pose(V(-0.6, 1.3, 0.1));
  let told = 0; lib.motions.follow(() => told++); const m = { id: 'm', name: '揮手', kind: 'person', pose: 'stand', loop: true, speed: 1, keys: [lib.motions.key(one, { go: 0.5, stay: 0.4 }), lib.motions.key(two, { go: 0.5, stay: 0 }), lib.motions.key(three, { go: 0.8, stay: 0 })] }; lib.motions.put(m); assert(told === 1 && Math.abs(lib.motions.list()[0].seconds - 2.2) < 1e-9);
  const track = createTrack(m), at2 = t => { let r; track.read(t, (n, q) => { if (n === 'upperArmR') r = new THREE.Quaternion(...q).normalize(); }); return r; }, key = i => new THREE.Quaternion(...m.keys[i].q.upperArmR).normalize();
  assert(at2(0.7).angleTo(key(0)) < 0.01 && at2(1.4).angleTo(key(1)) < 0.01 && at2(2.2 - 1e-6).angleTo(key(2)) < 0.01); let most = 0; for (let t = 0; t < 4.4; t += 0.01) most = Math.max(most, at2(t).angleTo(at2(t + 0.01))); assert(most < 0.12, 'the motion jumps: ' + most);
  const rig = rigOf(), p = lib.motions.player('m', { loop: false }); let last = rig.bones.upperArmR.quaternion.clone(), jump = 0, high = 0; for (let i = 0; i < 600 && !p.done; i++) { for (const n in rig.bones) rig.bones[n].quaternion.identity(); rig.bones.hips.position.copy(at.hips); p.apply(rig, 1 / 60); jump = Math.max(jump, last.angleTo(rig.bones.upperArmR.quaternion)); last.copy(rig.bones.upperArmR.quaternion); high = Math.max(high, last.angleTo(new THREE.Quaternion())); }
  assert(p.done && jump < 0.25 && high > 1 && last.angleTo(new THREE.Quaternion()) < 0.05, `jump ${jump}, high ${high}`); assert(lengthOf({ ...m, loop: false }) < 2.2);
  const upper = createLibrary(); upper.motions.put({ ...m, id: 'u', pose: 'any' }); const u = upper.motions.player('u'); assert(!u.legs); rig.bones.upperLegL.quaternion.set(0.3, 0, 0, 0.95).normalize(); const leg = rig.bones.upperLegL.quaternion.clone(); for (let i = 0; i < 60; i++) u.apply(rig, 1 / 60); assert(leg.angleTo(rig.bones.upperLegL.quaternion) < 1e-6, 'only the upper body');
  kept.set('wonderland:motions', JSON.stringify({ v: 9, list: [{ id: 'x', keys: [{ hip: [0, 1, 0], q: { head: [0, 0, 0, 'a'] } }, { hip: [0, 1, 0], q: {}, go: 99, extra: 1 }] }, null, 7] })); const odd = createLibrary().motions; assert(odd.all().length === 1 && odd.get('x').keys.length === 1 && odd.get('x').keys[0].go === 5 && odd.player('x'));
  // Holding somebody: they stay as they were put, a new figure takes the pose over, and letting go gives them back.
  let motion = { rig: rigOf(), hold: null }; const studio = createStudio({ people: () => [{ id: 'wander', motion }] }), tick = (n, dt = 1 / 60) => { for (let i = 0; i < n; i++) { studio.step(); for (const k in motion.rig.bones) motion.rig.bones[k].quaternion.identity(); motion.rig.bones.hips.position.copy(at.hips); motion.hold?.apply(motion.rig, dt); } }, arm = () => motion.rig.bones.upperArmR.quaternion.angleTo(new THREE.Quaternion());
  const h = studio.take('wander'); studio.note(h); h.body.pose = two; tick(90); const held = arm(); assert(held > 1); motion = { rig: rigOf(), hold: null }; tick(1); assert(Math.abs(arm() - held) < 0.02, 'a new figure forgets the pose'); assert(studio.undo(studio.held('wander'))); tick(120); assert(arm() < 0.02); studio.redo(studio.held('wander')); tick(90); studio.release('wander'); tick(60); assert(arm() < 1e-6 && !motion.hold && !studio.any); console.log('motions and holding: fine'); }
