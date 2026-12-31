// node tests/pose.mjs : the new way of posing by hand (src/pose/) and motions, without drawing. The old way: tests/pose-before.mjs.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './setup/bare.mjs';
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

// A slow pull, a centimetre at a time, moves every joint a little at a time: no arm or leg flips. Each pull starts where the drag began, as with a pointer.
{ const line = (a, b) => { const n = Math.ceil(a.distanceTo(b) / 0.01); return Array.from({ length: n + 1 }, (_, i) => a.clone().lerp(b, i / n)); }, ring = (c, u, v, r) => { const n = Math.ceil(2 * Math.PI * r / 0.01); return Array.from({ length: n + 1 }, (_, i) => c.clone().addScaledVector(u, r * Math.cos(i / n * 2 * Math.PI)).addScaledVector(v, r * Math.sin(i / n * 2 * Math.PI))); };
  // Centimetres a joint may move for one of the pointer's. The hips have more: going straight down, the feet start to slide out quickly, which is meant.
  const MOST = { hand: 8, elbow: 8, hips: 14 };
  for (const [name, file] of [['Wander', 'wander/wander.json'], ['Lotus', 'lotus/six/her.json'], ['Daisy', 'daisy-home/base.json'], ['Metachan', 'metachan/base.json']]) {
    const [at] = joints(file), b = createPerson(at), H = at.hips.y, k = H / 0.92, rest = b.copy(), worst = {}, pulls = [];
    for (const s of 'LR') { const j = s === 'L' ? 1 : -1, P = (x, y, z) => V(j * x, y, z).multiplyScalar(k), hand = (path, from = 'rest') => pulls.push(['hand' + s, from, path]), elbow = (path, from = 'rest') => pulls.push(['elbow' + s, from, path]);
      for (const z of [0.14, 0.2, 0.3]) { for (const y of [1, 1.2, 1.4, 1.6]) hand(line(P(0.6, y, z), P(-0.25, y, z))); for (const x of [-0.2, 0.2, 0.4]) hand(line(P(x, 0.8, z), P(x, 1.8, z))); hand(ring(P(0.1, 1.2, z), V(j, 0, 0), V(0, 1, 0), 0.25 * k)); }
      hand(line(P(0.6, 1.2, 0.25), P(-0.25, 1.2, 0.25)), 'reach'); hand(ring(P(0.25, 1.25, 0.3), V(j, 0, 0), V(0, 1, 0), 0.3 * k), 'reach');
      for (const y of [1, 1.3, 1.6]) { elbow(line(P(0.5, y, 0.15), P(-0.05, y, 0.25))); elbow(line(P(0.4, y, 0.3), P(0.35, y, -0.25)), 'reach'); } elbow(ring(P(0.3, 1.2, 0.05), V(0, 0, 1), V(0, 1, 0), 0.2 * k));
    }
    const hips = (path, from = 'rest') => pulls.push(['hips', from, path]); for (const d of [[1, 0, 0], [-1, 0, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [1, -1, 0], [-1, -1, 0], [0, -1, 1], [0, -1, -1]]) hips(line(rest.hip.clone(), rest.hip.clone().addScaledVector(V(...d).normalize(), 0.6 * k)));
    hips(ring(V(0, H - 0.25 * k, 0), V(1, 0, 0), V(0, 1, 0), 0.25 * k)); hips(ring(V(0, H * 0.6, 0), V(0, 0, 1), V(0, 1, 0), 0.25 * k)); for (const d of [[1, 0, 0], [0, 0, 1], [0, 0, -1]]) hips(line(V(0, H * 0.5, 0), V(0, H * 0.5, 0).addScaledVector(V(...d), 0.6 * k)), 'low');
    const start = { rest: () => b.paste(rest), reach: () => { b.paste(rest); for (const [s, j] of [['L', 1], ['R', -1]]) b.drag('hand' + s, b.copy(), V(0.3 * j, 1.2, 0.3).multiplyScalar(k)); }, low: () => { b.paste(rest); b.drag('hips', rest, V(0, H * 0.5, 0)); } };
    for (const [id, how, path] of pulls) { start[how](); const from = b.copy(), part = id.replace(/[LR]$/, ''); let last = null; for (const to of path) { b.drag(id, from, to); const now = b.joints.map(n => b.P[n].clone()); if (last) now.forEach((p, i) => { const d = p.distanceTo(last[i]) * 100; if (d > (worst[part]?.[0] ?? 0)) worst[part] = [d, `${id} from ${how} to ${to.toArray().map(v => v.toFixed(2))}: ${b.joints[i]}`]; }); last = now; } }
    for (const [part, [d, where]] of Object.entries(worst)) assert(d < MOST[part], `${name}: a joint jumps ${d.toFixed(1)} cm in one step, ${where}`);
    console.log(`${name}: ${pulls.length} slow pulls, at most ${Object.entries(worst).map(([p, [d]]) => `${d.toFixed(1)} cm (${p})`).join(', ')} for one`);
  }
  // Left and right together: only the pulled limb is copied to the other side when asked for.
  const [at] = joints('wander/wander.json'), b = createPerson(at), rest = b.copy(); b.drag('footL', rest, V(0.2, 0.3, 0.2)); const one = b.copy(), foot = one.q.upperLegL; b.apart = true; b.drag('handL', one, V(0.3, 1.2, 0.3), true);
  assert(b.q.upperLegL.angleTo(foot) < 1e-6 && b.q.upperLegR.angleTo(one.q.upperLegR) < 1e-6 && Math.abs(b.P.handL.x + b.P.handR.x) < 0.02, 'left and right together also copies the leg'); b.apart = false; b.drag('handL', one, V(0.3, 1.2, 0.3), true); assert(b.q.upperLegR.angleTo(one.q.upperLegR) > 0.1); }
// Motions: go through their poses in time, stop where they are held, go round without a jump, and give the bones back.
// A slider pulled from end to end, one degree at a time, as a hand does: the body turns smoothly, the slider stays where it was put, and the ones beside it stay as they are.
{ const pull = (name, b, starts) => { for (const [how, start] of starts) for (const [id] of b.parts) for (const [i, s] of b.sliders(id).entries()) {
    b.paste(b.copy()); start(b); const list = () => b.sliders(id).map(s => s.get()), was = list(), path = [], now = Math.round(was[i]), what = `${name} ${how}: ${id} ${s.zh}`; let last = b.copy();
    for (let v = now; v > s.min; v--) path.push(v); for (let v = s.min; v < s.max; v++) path.push(v); for (let v = s.max; v >= now; v--) path.push(v);
    let before = null; for (const v of path) {
      b.sliders(id)[i].set(v); const got = list(), to = b.copy();
      if (before !== null) for (const n of b.joints) { const step = last.q[n].angleTo(to.q[n]) / D; assert(step < 6, `${what} at ${v}: ${n} jumps ${step.toFixed(1)}°`); } if (before !== null) assert(last.hip.distanceTo(to.hip) < 0.03, `${what} at ${v}: the body jumps ${last.hip.distanceTo(to.hip).toFixed(3)} m`);
      assert(Math.abs(got[i] - v) < 0.6 || Math.abs(got[i] - (before ?? got[i])) <= Math.abs(v - (before ?? v)) + 1.6, `${what} at ${v}: shows ${got[i].toFixed(1)}, before ${before}`); got.forEach((g, k) => k === i || assert(Math.abs(g - was[k]) < 0.6, `${what} at ${v}: ${b.sliders(id)[k].zh} went from ${was[k].toFixed(1)} to ${g.toFixed(1)}`)); last = to; before = got[i];
    } } };
  const { POSES, solve } = await import('../src/pose/presets.js'), few = (id, a) => b => { a.forEach((v, i) => b.sliders(id)[i]?.set(v)); };
  for (const [name, file] of [['Wander', 'wander/wander.json'], ['Lotus', 'lotus/six/her.json'], ['Daisy', 'daisy-home/base.json'], ['Metachan', 'metachan/base.json']]) {
    const b = createPerson(joints(file)[0]), rest = b.copy(); pull(name, b, [['standing', b => b.paste(rest)], ['turned', b => { b.paste(rest); b.hip.y += 1; b.paste(b.copy()); few('hips', [30, 100, -20])(b); few('head', [20, 15, 10])(b); few('chest', [-20, 15, 8])(b); for (const s of 'LR') { few('hand' + s, [15, 20, -10])(b); few('foot' + s, [10, 15, 5])(b); few('elbow' + s, [70, 25])(b); few('knee' + s, [60, -20])(b); } }], ...['akimbo', 'crouching', 'dancing'].map(p => [p, b => solve(b, POSES.find(x => x.id === p))])]); }
  const [at, parents] = joints('lumo/lumo.json'), l = createLumoBody(at, parents), rest = l.copy(); pull('Lumo', l, [['resting', b => b.paste(rest)], ['turned', b => { b.paste(rest); few('hips', [30, 100, -20])(b); for (const [id] of b.parts) if (id !== 'hips' && id !== 'tail2') few(id, [15, 20, -10])(b); }], ['gliding', b => solve(b, POSES.find(x => x.id === 'gliding'))]]); console.log('sliders: no jumps, and each one minds its own'); }
// The ready poses and motions work on everybody: nothing through the floor, joints within limits, feet of the standing ones on the ground.
{ const { POSES, MOTIONS, solve, solveMotion } = await import('../src/pose/presets.js'); assert(new Set(POSES.map(p => p.id)).size === POSES.length && new Set(MOTIONS.map(p => p.id)).size === MOTIONS.length);
  for (const [name, file] of [['Wander', 'wander/wander.json'], ['Lotus', 'lotus/six/her.json'], ['Daisy', 'daisy-home/base.json'], ['Metachan', 'metachan/base.json']]) {
    const [at] = joints(file), b = createPerson(at), H = at.hips.y, sit = createPerson(at); sit.hip.y = H * 0.55; sit.paste(sit.copy()); for (const s of 'LR') { sit.drag('knee' + s, sit.copy(), V(at['upperLeg' + s].x, H * 0.53, 0.5)); sit.sliders('knee' + s)[0].set(85); } const start = sit.copy();
    const fine = (what, how) => { assert(b.low() > -0.025 || how, `${name}: ${what} is ${b.low()} under the floor`); for (const s of 'LR') assert(bend(b, 'upperArm' + s, 'lowerArm' + s, 'hand' + s) < 152 && bend(b, 'upperLeg' + s, 'lowerLeg' + s, 'foot' + s) < 157, `${name}: ${what} bends too far`); assert(Object.values(b.pose.q).flat().every(Number.isFinite)); };
    for (const p of POSES) if (p.in !== 'lumo') { const how = p.in === 'sit' ? { start } : {}, one = solve(b, p, how); fine(p.id, how.start); if (how.start) assert(b.hip.distanceTo(start.hip) < 1e-9, p.id + ' leaves the seat'); if (p.in === 'stand') assert(b.low() < 0.02, `${name}: ${p.id} floats`); if (p.in === 'floor') assert(b.hip.y < H * 0.62, `${name}: ${p.id} is not down`); assert.deepEqual(solve(b, p, how), one); }
    for (const m of MOTIONS) if (m.in !== 'lumo') { const how = m.in === 'sit' ? { start } : {}; m.keys.forEach((k, i) => { solve(b, k, how); fine(m.id + i, how.start); }); assert(solveMotion(b, m, how).every(k => k.go > 0.1)); }
  }
  const [at, parents] = joints('lumo/lumo.json'), l = createLumoBody(at, parents); for (const p of POSES) if (p.in === 'lumo') assert(Object.values(solve(l, p).q).flat().every(Number.isFinite)); for (const m of MOTIONS) if (m.in === 'lumo') solveMotion(l, m); console.log(`${POSES.length} ready poses, ${MOTIONS.length} ready motions: fine`); }
{ const [at] = joints('wander/wander.json'), rigOf = () => { const [at, parents] = joints('wander/wander.json'), bones = {}; for (const n in at) { bones[n] = new THREE.Bone(); bones[n].name = n; } for (const n in at) { bones[n].position.copy(at[n]); if (parents[n]) { bones[n].position.sub(at[parents[n]]); bones[parents[n]].add(bones[n]); } } return { group: new THREE.Group().add(bones.hips), bones, at }; };
  const lib = createLibrary(), b = createPerson(at), first = b.copy(), pose = to => { b.drag('handR', first, to); return b.pose; }, one = pose(V(-0.3, 1.2, 0.3)), two = pose(V(-0.25, 1.65, 0.1)), three = pose(V(-0.6, 1.3, 0.1));
  let told = 0; lib.motions.follow(() => told++); const m = { id: 'm', name: '揮手', kind: 'person', pose: 'stand', loop: true, speed: 1, keys: [lib.motions.key(one, { go: 0.5, stay: 0.4 }), lib.motions.key(two, { go: 0.5, stay: 0 }), lib.motions.key(three, { go: 0.8, stay: 0 })] }; lib.motions.put(m); assert(told === 1 && Math.abs(lib.motions.list()[0].seconds - 2.2) < 1e-9);
  const track = createTrack(m), at2 = t => { let r; track.read(t, (n, q) => { if (n === 'upperArmR') r = new THREE.Quaternion(...q).normalize(); }); return r; }, key = i => new THREE.Quaternion(...m.keys[i].q.upperArmR).normalize();
  assert(at2(0.7).angleTo(key(0)) < 0.01 && at2(1.4).angleTo(key(1)) < 0.01 && at2(2.2 - 1e-6).angleTo(key(2)) < 0.01); let most = 0; for (let t = 0; t < 4.4; t += 0.01) most = Math.max(most, at2(t).angleTo(at2(t + 0.01))); assert(most < 0.12, 'the motion jumps: ' + most);
  const rig = rigOf(), p = lib.motions.player('m', { loop: false }); let last = rig.bones.upperArmR.quaternion.clone(), jump = 0, high = 0; for (let i = 0; i < 600 && !p.done; i++) { for (const n in rig.bones) rig.bones[n].quaternion.identity(); rig.bones.hips.position.copy(at.hips); p.apply(rig, 1 / 60); jump = Math.max(jump, last.angleTo(rig.bones.upperArmR.quaternion)); last.copy(rig.bones.upperArmR.quaternion); high = Math.max(high, last.angleTo(new THREE.Quaternion())); }
  assert(p.done && jump < 0.25 && high > 1 && last.angleTo(new THREE.Quaternion()) < 0.05, `jump ${jump}, high ${high}`); assert(lengthOf({ ...m, loop: false }) < 2.2);
  const upper = createLibrary(); upper.motions.put({ ...m, id: 'u', pose: 'any' }); const u = upper.motions.player('u'); assert(!u.legs); rig.bones.upperLegL.quaternion.set(0.3, 0, 0, 0.95).normalize(); const leg = rig.bones.upperLegL.quaternion.clone(); for (let i = 0; i < 60; i++) u.apply(rig, 1 / 60); assert(leg.angleTo(rig.bones.upperLegL.quaternion) < 1e-6, 'only the upper body');
  kept.set('wonderland:motions', JSON.stringify({ v: 9, list: [{ id: 'x', keys: [{ hip: [0, 1, 0], q: { head: [0, 0, 0, 'a'] } }, { hip: [0, 1, 0], q: {}, go: 99, extra: 1 }] }, null, 7] })); const odd = createLibrary().motions; assert(odd.all().length === 1 && odd.get('x').keys.length === 1 && odd.get('x').keys[0].go === 5 && odd.player('x'));
  // Another tab or the sync may write in between: a change touches its own entry only, and what can't be read stays stored.
  { const K = 'wonderland:motions', stored = () => JSON.parse(kept.get(K)).list, ids = () => stored().map(x => x.id).join(); kept.set(K, JSON.stringify({ v: 1, list: [{ id: 'new', shape: 'unknown' }, { ...m, id: 'a' }] }));
    const mine = createLibrary().motions; kept.set(K, JSON.stringify({ v: 1, list: [...stored(), { ...m, id: 'b' }] })); mine.put({ ...m, id: 'c' }); assert(ids() === 'new,a,b,c' && stored()[0].shape === 'unknown' && mine.all().length === 3); mine.remove('a'); assert(ids() === 'new,b,c');
    const set = localStorage.setItem; localStorage.setItem = () => { throw new Error('full'); }; assert(mine.put({ ...m, id: 'd' }) === false && mine.get('d')); localStorage.setItem = set; assert(mine.remove('b') && ids() === 'new,c,d'); }
  // Holding somebody: they stay as they were put, a new figure takes the pose over, and letting go gives them back.
  let motion = { rig: rigOf(), hold: null }; const studio = createStudio({ people: () => [{ id: 'wander', motion }] }), tick = (n, dt = 1 / 60) => { for (let i = 0; i < n; i++) { studio.step(); for (const k in motion.rig.bones) motion.rig.bones[k].quaternion.identity(); motion.rig.bones.hips.position.copy(at.hips); motion.hold?.apply(motion.rig, dt); } }, arm = () => motion.rig.bones.upperArmR.quaternion.angleTo(new THREE.Quaternion());
  const h = studio.take('wander'); studio.note(h); h.body.pose = two; tick(90); const held = arm(); assert(held > 1); motion = { rig: rigOf(), hold: null }; tick(1); assert(Math.abs(arm() - held) < 0.02, 'a new figure forgets the pose'); assert(studio.undo(studio.held('wander'))); tick(120); assert(arm() < 0.02); studio.redo(studio.held('wander')); tick(90); studio.release('wander'); tick(60); assert(arm() < 1e-6 && !motion.hold && !studio.any); console.log('motions and holding: fine'); }

// The two ways of posing share what is saved. A saved pose is as it always was; what the new way adds stands in a list of its own (pose-more).
{ const { withMore, readMore } = await import('../src/pose/more.js'), P = 'wonderland:poses', M = 'wonderland:pose-more', stored = k => JSON.parse(kept.get(k) ?? '{"list":[]}').list;
  const pose = { hip: [0, 1, 0], q: { head: [0, 0.6, 0, 0.8] } }, extra = { name: '想一想', hands: { L: 'fist/half', R: null }, feel: 'smile', own: ['R'] };
  kept.delete(P); kept.delete(M);
  // Saved by the new way: the old way reads it, and finds only what it knows.
  const made = withMore(createLibrary()).poses.add(pose, { kind: 'person', sit: false, ...extra }), old = createLibrary().poses;
  assert.deepEqual(Object.keys(stored(P)[0]).sort(), ['hip', 'id', 'kind', 'q', 'sit'], 'the format of a saved pose has changed'); assert.deepEqual(stored(M), [{ id: made.id, ...extra }]);
  assert.deepEqual(old.list(), stored(P)); assert.deepEqual(withMore(createLibrary()).poses.list(), [{ ...stored(P)[0], ...extra }], 'name, hands or face are lost');
  // Saved by the old way, and everything saved before: the new way reads it as it is.
  const before = old.add(pose, { kind: 'person', sit: false }), now = withMore(createLibrary()).poses; assert.deepEqual(now.get(before.id), before, 'a pose from before is changed');
  // Renamed, deleted and brought back by the new way.
  now.put({ ...now.get(made.id), name: 'y' }); assert.equal(now.get(made.id).name, 'y'); assert.deepEqual(now.get(made.id).hands, extra.hands); assert(!('name' in stored(P)[0]));
  const lost = now.get(made.id); now.remove(made.id); assert.deepEqual(stored(M), [], 'what belonged to a deleted pose stays'); now.put(lost); assert.deepEqual(now.get(made.id), lost, 'a pose that is brought back has lost something');
  // Deleted by the old way: its entry is dropped when the new way is next used. One that only a newer version can read keeps its entry.
  createLibrary().poses.remove(made.id); assert.equal(stored(M).length, 1); withMore(createLibrary()); assert.deepEqual(stored(M), [], 'an entry without its pose stays');
  kept.set(P, JSON.stringify({ v: 1, list: [{ id: 'newer', shape: 'unknown' }] })); kept.set(M, JSON.stringify({ v: 1, list: [{ id: 'newer', name: 'z' }, { id: 'gone', name: 'w' }] })); withMore(createLibrary()); assert.deepEqual(stored(M).map(m => m.id), ['newer']);
  // Wrong contents do no harm.
  assert.deepEqual(readMore({ id: 'a', name: 5, hands: { L: 'claw', R: 7 }, feel: 'odd', stick: 3, own: 'x', hip: 'no' }), { id: 'a' }); assert.equal(readMore({ name: 'a' }), null); assert.deepEqual(readMore({ id: 'a', hands: { L: 'open', R: 'no' } }).hands, { L: 'open', R: null });
  for (const wrong of ['nonsense', '{"list":7}', '{"v":1,"list":[null,7,"a",{"id":null}]}']) { kept.set(P, JSON.stringify({ v: 1, list: [{ id: 'a', kind: 'person', sit: false, ...pose }] })); kept.set(M, wrong); assert.deepEqual(withMore(createLibrary()).poses.list().map(p => p.id), ['a'], wrong); }
  kept.delete(P); kept.delete(M);
  console.log('saved poses: the same format in both ways; names, hands and faces beside them'); }

// Undo and redo hold the hands and the face with the pose, and another figure under the same name takes all of it over.
{ const { createStudio } = await import('../src/pose/studio.js'), [at] = joints('wander/wander.json'), figure = () => ({ rig: { at, bones: Object.fromEntries(createPerson(at).joints.map(n => [n, Object.assign(new THREE.Object3D(), { name: n })]).concat([['upperArmL', new THREE.Object3D()]])) } });
  for (const n of ['one']) { let motion = figure(); const face = { feel: 'sad' }, studio = createStudio({ people: () => [{ id: n, motion, face: () => face }] }), h = studio.take(n); studio.step();
    studio.note(h); h.hands = { L: 'fist', R: null }; h.feel = 'smile'; h.stick = { handL: { on: 'head' } }; studio.step(); assert.equal(face.feel, 'smile');
    assert(studio.undo(h) && h.hands === null && h.feel === null && h.stick === null, 'undo leaves hands, face or stuck hand'); studio.step(); assert.equal(face.feel, 'sad', 'the face of before does not come back');
    assert(studio.redo(h) && h.hands.L === 'fist' && h.feel === 'smile' && h.stick.handL.on === 'head'); studio.step();
    motion = figure(); studio.step(); const next = studio.held(n); assert(next !== h && next.hands.L === 'fist' && next.feel === 'smile' && next.stick.handL.on === 'head', 'a new figure loses them'); studio.release(n); assert.equal(face.feel, 'sad', 'letting go keeps the posed face'); }
  console.log('hands, face and stuck hands: undone, redone, passed on and given back'); }

// A hand that lies on the body stays there when the rest of the body moves, or is let go.
{ const { record, again, arrived, beside, follow, spotOf, mirror, readStick } = await import('../src/pose/stick.js'), report = [];
  for (const [name, file] of [['Wander', 'wander/wander.json'], ['Lotus', 'lotus/six/her.json'], ['Daisy', 'daisy-home/base.json'], ['Metachan', 'metachan/base.json']]) {
    const [at] = joints(file), b = createPerson(at), size = at.hips.y / 0.92, rest = b.copy(); let stayed = 0, gone = 0, worst = 0;
    // Where the hand goes, seen from a joint, and which piece of the body it then lies on. Metres for somebody 1.7 m tall.
    const PLACES = [['cheek', 'head', 'head', [-0.09, 0.07, 0.07]], ['chin', 'head', 'head', [-0.03, 0.0, 0.12]], ['hip', 'hips', 'hips', [-0.17, 0.03, 0.02]], ['chest', 'chest', 'chest', [-0.05, 0.02, 0.17]], ['other forearm', 'lowerArmL', 'lowerArmL', [0, -0.1, 0.1]], ['knee, sitting', 'lowerLegR', 'upperLegR', [0, 0.04, 0.09]]];
    for (const [what, near, on, off] of PLACES) {
      const start = () => { b.paste(rest); if (what === 'other forearm') b.drag('handL', b.copy(), V(0.05, 1.1, 0.25).multiplyScalar(size)); if (what === 'knee, sitting') b.drag('hips', b.copy(), b.hip.clone().add(V(0, -0.4, -0.15).multiplyScalar(size))); };
      start(); const to = V(...off).multiplyScalar(size).applyQuaternion(b.W[near]).add(b.P[near]); b.drag('handR', b.copy(), to);
      // What it touches: a point a little way from the wrist towards the joint.
      const way = b.P.handR.clone().sub(b.P[near]).normalize(), point = b.P.handR.clone().addScaledVector(way, -0.02 * size), ready = b.copy();
      const stick = record(b, 'R', on, point, way), grip = point.clone().sub(b.P.handR).applyQuaternion(b.W.handR.clone().invert()); assert(stick && readStick({ handR: stick }), 'nothing to hold on to');
      const CHANGES = [['turns the head', () => b.sliders('head').find(s => s.key === 'y').set(40)], ['bends forward', () => b.sliders('chest').find(s => s.key === 'x').set(30)], ['lowers the hips', () => b.drag('hips', b.copy(), b.hip.clone().add(V(0, -0.2 * size, 0)))]];
      for (const [how, change] of CHANGES) {
        b.paste(ready); change(); const trunk = [b.q.spine.clone(), b.q.chest.clone()], held = { body: b, stick: { handR: stick }, stuckOn: b }; follow(held);
        assert(b.q.spine.angleTo(trunk[0]) < 1e-4 && b.q.chest.angleTo(trunk[1]) < 1e-4, `${name}: the trunk leans after a stuck hand (${what}, ${how})`);
        if (!held.stick) { gone++; continue; }
        const miss = grip.clone().applyQuaternion(b.W.handR).add(b.P.handR).distanceTo(spotOf(b, stick)); worst = Math.max(worst, miss * 100); stayed++; assert(miss < 0.0101 * size, `${name}: the hand on the ${what} slides ${(miss * 100).toFixed(1)} cm when one ${how}`);
      }
    }
    assert(stayed >= 12, `${name}: a stuck hand is let go too easily, ${stayed} stayed and ${gone} came off`); report.push(`${name} ${stayed} stayed (worst ${worst.toFixed(1)} cm), ${gone} let go`);
  }
  // Laid on the chest as a pull lays it, seen from the front or a little to a side, by the middle of the hand or by its fingers: the hand
  // has arrived, sleeves or not, and a turn of the wrist afterwards keeps it there.
  { const { createMover } = await import('../src/pose/mover.js'), lost = []; let laid = 0;
    for (const [name, file] of [['Wander', 'wander/wander.json'], ['Lotus', 'lotus/six/her.json'], ['Daisy', 'daisy-home/base.json'], ['Metachan', 'metachan/base.json']]) {
      const [at] = joints(file), b = createPerson(at), rest = b.copy(), size = at.hips.y / 0.92, up = b.P.head.clone().sub(b.P.hips);
      // A jacket as the guard would measure it: a thick trunk and sleeves.
      const guard = { sleeve: { L: 0.06 * size, R: 0.06 * size }, tubes: [{ name: 'spine', axis: up.normalize(), long: 0.4 * size, wide: new Array(160).fill(0.12 * size) }] };
      const palms = Object.fromEntries([['L', 1], ['R', -1]].map(([s, j]) => [s, [V(0, -1, 0), V(0, 0, 1), V(j, 0, 0)]])), mover = createMover({ body: b, other: createPerson(at), places: {}, lens: null, group: null, guard, palms });
      for (const yaw of [-0.4, -0.2, 0, 0.4]) for (const along of [0.5, 0.95]) {
        b.paste(rest); b.drag('handR', b.copy(), V(-0.05, 0.07, 0.17).multiplyScalar(size).add(b.P.chest));
        const way = V(-Math.sin(yaw), 0, -Math.cos(yaw)), aim = V(-0.02, 0.02, 0.06).multiplyScalar(size).add(b.P.chest), on = mover.skin('handR', { eye: aim.clone().addScaledVector(way, -3), way }); if (!on) continue;
        const spot = mover.tipOf('handR').sub(b.P.handR).multiplyScalar(along).applyQuaternion(b.W.handR.clone().invert()), lies = mover.touch('handR', b.copy(), on, spot); laid++;
        const what = `${name} ${along} from ${yaw}: wrist ${(b.P.handR.distanceTo(on.p) * 100).toFixed(1)} cm off, ${(lies.off * 100).toFixed(1)} lifted`;
        if (!arrived(b, 'R', on.p, lies.off)) lost.push(what); const stick = record(b, 'R', 'chest', on.p, on.n); if (!again(b, 'R', stick)) lost.push(what + ', gone after a turn');
      }
    }
    assert(laid >= 20 && !lost.length, `${lost.length} of ${laid} hands laid on the chest are not held:\n${lost.slice(0, 20).join('\n')}`); report.push(`${laid} laid on the chest, all held`); }
  // A sign at the face stands beside the eye: the fingers up and away from the nose. A flat hand, and a sign on the chest, are left as they lie.
  { const { createMover } = await import('../src/pose/mover.js'), wrong = [];
    for (const [name, file] of [['Wander', 'wander/wander.json'], ['Lotus', 'lotus/six/her.json'], ['Daisy', 'daisy-home/base.json'], ['Metachan', 'metachan/base.json']]) {
      const [at] = joints(file), b = createPerson(at), size = at.hips.y / 0.92, palms = Object.fromEntries([['L', 1], ['R', -1]].map(([s, j]) => [s, [V(0, -1, 0), V(0, 0, 1), V(j, 0, 0)]])), mover = createMover({ body: b, other: createPerson(at), places: {}, lens: null, group: null, palms }), rest = b.copy();
      for (const [s, j] of [['R', -1], ['L', 1]]) {
        const lay = () => { b.paste(rest); const cheek = V(j * 0.05, 0.02, 0.09).multiplyScalar(size).add(b.P.head), n = V(j * 0.3, 0, 1).normalize(); b.drag('hand' + s, b.copy(), cheek.clone().add(V(0, -0.08, 0.04).multiplyScalar(size))); mover.wrist(s, mover.layOn(s, n, V(-j, 1, 0))); return n; };
        const way = () => mover.tipOf('hand' + s).sub(b.P['hand' + s]).normalize();
        const n = lay(), before = way(); assert(!beside(b, mover, s, 'head', 'open', n) && !beside(b, mover, s, 'chest', 'two', n) && way().distanceTo(before) < 1e-6, 'a flat hand or a sign on the chest is turned');
        for (const sign of ['point', 'two', 'good', 'ok']) { const n = lay(); assert(beside(b, mover, s, 'head', sign, n)); const d = way(); if (!(d.x * j > before.x * j + 0.2 && d.y > 0.3)) wrong.push(`${name} ${s} ${sign}: fingers ${d.toArray().map(v => v.toFixed(2))}, before ${before.toArray().map(v => v.toFixed(2))}`); }
      }
    }
    assert(!wrong.length, wrong.join('\n')); report.push('signs stand beside the eye'); }
  // Far out of reach it comes off and stays where it is; mirrored it is the other hand.
  const [at] = joints('wander/wander.json'), b = createPerson(at); b.drag('handR', b.copy(), V(-0.1, 1.45, 0.12)); const stick = record(b, 'R', 'head', b.P.handR.clone().add(V(0.02, 0, 0)), V(-1, 0, 0)), held = { body: b, stick: { handR: { ...stick, p: [-1.5, 0, 0], at: [-1.5, 0, 0] } } }, arm = b.q.upperArmR.clone(); follow(held);
  assert(!held.stick && b.q.upperArmR.angleTo(arm) < 1e-6, 'a hand out of reach stays stuck, or moves'); const other = mirror({ handR: stick }).handL; assert(other && other.at[0] === -stick.at[0] && mirror(mirror({ handR: stick })).handR.q.every((v, i) => v === stick.q[i]));
  console.log('stuck hands: ' + report.join('; ')); }

// Every ready arm, foot and head pose, on everybody, standing and sitting: nothing through the floor, no joint past its limits.
{ const { ARMS, FEET, HEADS, layArm, layFoot, layHead } = await import('../src/pose/parts.js'), { createMover } = await import('../src/pose/mover.js'); let count = 0;
  for (const [name, file] of [['Wander', 'wander/wander.json'], ['Lotus', 'lotus/six/her.json'], ['Daisy', 'daisy-home/base.json'], ['Metachan', 'metachan/base.json']]) {
    const [at] = joints(file), b = createPerson(at), H = at.hips.y, rest = b.copy(), mover = createMover({ body: b, other: createPerson(at), places: {}, lens: null, group: null });
    const sitting = () => { b.paste(rest); b.hip.y = H * 0.55; b.paste(b.copy()); for (const s of 'LR') { b.drag('knee' + s, b.copy(), V(at['upperLeg' + s].x, H * 0.53, 0.5)); b.sliders('knee' + s)[0].set(85); } };
    for (const [how, start, standing] of [['standing', () => b.paste(rest), true], ['sitting', sitting, false]]) {
      const check = (what, parts) => { count++; for (const n of b.joints) assert(Number.isFinite(b.P[n].x + b.q[n].w), `${name} ${how}: ${n} is nowhere after ${what}`); assert(b.low() > low - 0.006, `${name} ${how}: ${what} goes ${(-b.low()).toFixed(3)} m into the floor`);
        for (const s of 'LR') assert(bend(b, 'upperArm' + s, 'lowerArm' + s, 'hand' + s) < 153 && bend(b, 'upperLeg' + s, 'lowerLeg' + s, 'foot' + s) < 158, `${name} ${how}: ${what} bends too far`);
        for (const id of parts) for (const a of b.sliders(id)) assert(a.get() > a.min - 1.5 && a.get() < a.max + 1.5, `${name} ${how}: ${what} has ${id} ${a.zh} at ${a.get().toFixed(1)}, outside ${a.min} to ${a.max}`); };
      let low = 0; start(); low = Math.min(0, b.low());
      for (const tile of ARMS) for (const s of 'LR') { start(); layArm(b, mover, tile, s, rest.q); check(`arm ${tile.id} ${s}`, ['hand' + s, 'elbow' + s]); }
      for (const tile of FEET) for (const sides of [['L'], ['R'], ['L', 'R']]) { start(); layFoot(b, mover, tile, sides, standing); check(`foot ${tile.id} ${sides.join('')}`, sides.map(s => 'foot' + s)); }
      for (const tile of HEADS) { start(); layHead(b, tile); check(`head ${tile.id}`, ['head']); }
    }
  }
  console.log(`ready arm, foot and head poses: ${count} tried, over the floor and within limits`); }

// Pulled onto the other forearm as it hangs, or laid across the front, a hand lies down on it: an arm is thinner than a body.
{ const { createMover } = await import('../src/pose/mover.js'), { loadPlaces } = await import('../src/pose/places.js'), places = loadPlaces(), wrong = []; await places.ready; let tried = 0; const was = [globalThis.innerWidth, globalThis.innerHeight]; globalThis.innerWidth = 390; globalThis.innerHeight = 780;
  for (const [name, file] of [['Wander', 'wander/wander.json'], ['Lotus', 'lotus/six/her.json'], ['Daisy', 'daisy-home/base.json'], ['Metachan', 'metachan/base.json']]) {
    const [at] = joints(file), b = createPerson(at), rest = b.copy(), size = at.hips.y / 0.92, group = new THREE.Group(), lens = new THREE.PerspectiveCamera(50, 0.5, 0.05, 50);
    const palms = Object.fromEntries([['L', 1], ['R', -1]].map(([s, j]) => [s, [V(0, -1, 0), V(0, 0, 1), V(j, 0, 0)]])), mover = createMover({ body: b, other: createPerson(at), places, lens, group, palms });
    for (const [s, o, j] of [['R', 'L', -1], ['L', 'R', 1]]) for (const yaw of [0, 0.3 * j]) for (const k of [0.1, 0.35]) {
      b.paste(rest); lens.position.set(Math.sin(yaw) * 2.6, 1.2, Math.cos(yaw) * 2.6); lens.lookAt(0, 1.0, 0); lens.updateMatrixWorld();
      // Only where the arm is long enough to get there.
      if (b.P['lowerArm' + o].clone().lerp(b.P['hand' + o], k).distanceTo(b.P['upperArm' + s]) > at['lowerArm' + s].distanceTo(at['upperArm' + s]) + at['hand' + s].distanceTo(at['lowerArm' + s])) continue;
      const to = mover.screen(b.P['lowerArm' + o].clone().lerp(b.P['hand' + o], k)), from = mover.screen(b.P['hand' + s].clone().lerp(mover.tipOf('hand' + s), 0.5)); mover.grab('hand' + s, from.x, from.y, 'hand' + s);
      for (let i = 1; i <= 30; i++) mover.pull(from.x + (to.x - from.x) * Math.min(1, i / 20), from.y + (to.y - from.y) * Math.min(1, i / 20), 1 / 30); mover.drop(); tried++;
      const lies = mover.lies('hand' + s), hit = {}; if (lies) mover.gap(lies.on.p, 'arm' + s, hit);
      if (!lies || !hit.on.endsWith(o)) wrong.push(`${name} ${s} on ${o} at ${k} from ${yaw.toFixed(1)}: ${lies ? 'lies on ' + hit.on : 'in the air'}`);
    }
  }
  [globalThis.innerWidth, globalThis.innerHeight] = was; assert(!wrong.length, `${wrong.length} of ${tried} hands do not lie on the other forearm:\n${wrong.slice(0, 30).join('\n')}`); assert(tried >= 20); console.log(`the other forearm: ${tried} hands laid on it`); }

// An arm tile does what it is called, on each of the four, by their own measures: the hand at the waist, the arms folded close before
// the chest, the fingers under the chin and not over the mouth, at the brow and not over the eyes, the arm straight ahead.
{ const { ARMS, layArm } = await import('../src/pose/parts.js'), { createMover } = await import('../src/pose/mover.js'), wrong = [];
  for (const [name, file] of [['Wander', 'wander/wander.json'], ['Lotus', 'lotus/six/her.json'], ['Daisy', 'daisy-home/base.json'], ['Metachan', 'metachan/base.json']]) {
    const [at] = joints(file), b = createPerson(at), rest = b.copy(), size = at.hips.y / 0.92;
    const guard = { sleeve: { L: 0.035 * size, R: 0.035 * size }, tubes: [{ name: 'spine', axis: V(0, 1, 0), long: 0.4 * size, wide: new Array(160).fill(0.11 * size) }] };
    const palms = Object.fromEntries([['L', 1], ['R', -1]].map(([s, j]) => [s, [V(0, -1, 0), V(0, 0, 1), V(j, 0, 0)]])), mover = createMover({ body: b, other: createPerson(at), places: {}, lens: null, group: null, guard, palms });
    // A point of the hand, 0 the wrist and 1 the finger tips, and a place as a joint sees it, in metres for somebody 1.7 m tall.
    const hand = (s, k) => b.P['hand' + s].clone().lerp(mover.tipOf('hand' + s), k), from = (p, n) => p.clone().sub(b.P[n]).applyQuaternion(b.W[n].clone().invert()).divideScalar(size), cm = v => (v * 100 * size).toFixed(1);
    for (const tile of ARMS) for (const [s, j] of [['L', 1], ['R', -1]]) {
      const no = what => wrong.push(`${name} ${tile.id} ${s}: ${what}`); b.paste(rest); layArm(b, mover, tile, s, rest.q);
      const tip = from(hand(s, 1), 'head'), over = [0.5, 0.75, 1].map(k => from(hand(s, k), 'head'));
      if (tile.id === 'chin') { if (over.some(p => p.y > 0.008)) no(`over the mouth, ${cm(Math.max(...over.map(p => p.y)))} cm above the chin`); if (tip.distanceTo(V(j * 0.012, -0.022, 0.085)) > 0.035) no(`${cm(tip.distanceTo(V(j * 0.012, -0.022, 0.085)))} cm from the chin`); }
      if (tile.id === 'salute') { if (tip.distanceTo(V(j * 0.068, 0.09, 0.078)) > 0.03) no(`${cm(tip.distanceTo(V(j * 0.068, 0.09, 0.078)))} cm from the brow`); if (over.some(p => p.x * j < 0.03)) no('over the eyes'); }
      if (tile.id === 'ahead') { const v = b.P['hand' + s].clone().sub(b.P['upperArm' + s]).normalize(); if (Math.abs(Math.asin(v.y)) > 8 * D || v.z < 0.9) no(`points ${(Math.asin(v.y) / D).toFixed(0)}° up, ${(Math.atan2(v.x * j, v.z) / D).toFixed(0)}° out`); }
      if (tile.id === 'folded') { const v = b.P['hand' + s].clone().sub(b.P['lowerArm' + s]), w = from(b.P['hand' + s], 'chest'); if (Math.abs(v.x) < 2 * Math.abs(v.z)) no(`the forearm sticks out forwards, ${cm(v.z / size)} cm, ${cm(v.x / size)} across`); if (from(hand(s, 0.6), 'chest').x * j > 0) no('the hand does not cross'); if (w.z > 0.21) no(`the hand is in the air, ${cm(w.z)} cm before the chest`); }
      if (tile.id === 'akimbo') { const p = hand(s, 0.55), d = mover.gap(p, 'arm' + s); if (d < -0.02 * size || d > 0.03 * size) no(`${cm(d / size)} cm off the side`); if (p.y < b.P.spine.y - 0.05 * size) no(`by the thigh, ${cm((b.P.spine.y - p.y) / size)} cm under the waist`); if (p.x * j < 0.06 * size) no('not at the side'); }
    }
  }
  assert(!wrong.length, `${wrong.length} arm tiles miss:\n${wrong.slice(0, 40).join('\n')}`); console.log('arm tiles: each hand where its card says, on all four'); }

// A foot tile turns the foot. It moves the hips only of somebody who stands on straight legs: on a seat, kneeling or on the floor they stay, and nothing is pushed into the floor.
{ const { FEET, layFoot } = await import('../src/pose/parts.js'), { createMover } = await import('../src/pose/mover.js'), { POSES, solve } = await import('../src/pose/presets.js'), wrong = [];
  for (const [name, file] of [['Wander', 'wander/wander.json'], ['Lotus', 'lotus/six/her.json'], ['Daisy', 'daisy-home/base.json'], ['Metachan', 'metachan/base.json']]) {
    const [at] = joints(file), b = createPerson(at), H = at.hips.y, mover = createMover({ body: b, other: createPerson(at), places: {}, lens: null, group: null }), sit = createPerson(at);
    sit.hip.y = H * 0.55; sit.paste(sit.copy()); for (const s of 'LR') { sit.drag('knee' + s, sit.copy(), V(at['upperLeg' + s].x, H * 0.53, 0.5)); sit.sliders('knee' + s)[0].set(85); } const start = sit.copy();
    for (const pose of POSES) if (pose.in !== 'lumo') for (const tile of FEET) for (const sides of [['L'], ['R'], ['L', 'R']]) {
      const seat = pose.in === 'sit'; solve(b, pose, seat ? { start } : {}); if (!seat && b.P.hips.y > H * 0.85) continue;
      const hips = b.P.hips.clone(), low = Math.min(0, b.low()); layFoot(b, mover, tile, sides, !seat);
      if (b.P.hips.distanceTo(hips) > 0.005) wrong.push(`${name} ${pose.id} ${tile.id} ${sides.join('')}: hips move ${(b.P.hips.distanceTo(hips) * 100).toFixed(1)} cm`); else if (b.low() < low - 0.025) wrong.push(`${name} ${pose.id} ${tile.id} ${sides.join('')}: ${((low - b.low()) * 100).toFixed(1)} cm into the floor`);
    }
  }
  assert(!wrong.length, `${wrong.length} foot tiles move the body or go through the floor:\n${wrong.slice(0, 30).join('\n')}`); console.log('foot tiles: the hips stay where the legs are not straight'); }

// The view of the whole figure, on a floor of the house wherever one can stand: asked for from the front, the back or a side, the camera
// goes to a place where no wall or post is in front of them and it is not held nearer than it should be, if there is such a place.
{ const { createView } = await import('../src/pose/view.js'), { buildWorld } = await import('../src/world.js'), { clearShare } = await import('../src/camera.js'), world = buildWorld(), [at] = joints('wander/wander.json'), b = createPerson(at);
  globalThis.innerWidth = 390; globalThis.innerHeight = 780; const wrong = []; let asked = 0;
  const camera = { fov: 76, yaw: 0, pitch: 0, zoom: 0, close: 1 }, lens = new THREE.PerspectiveCamera(76, 0.5, 0.06, 150), group = new THREE.Group(), view = createView({ camera, lens, world, room: () => ({ x: 0, y: 0, w: 390, h: 420 }), figure: () => ({ body: b, group, kind: 'person', size: 1 }) });
  const stands = (x, y, z) => !world.solids.some(o => x > o.x0 - 0.3 && x < o.x1 + 0.3 && z > o.z0 - 0.3 && z < o.z1 + 0.3 && y + 0.3 < o.y1 && y + 1.6 > o.y0);
  // Whether the hips and the head can be seen from a place, and the camera is not held much nearer than asked.
  const good = (yaw, pitch, far, spot) => { const to = [spot.x + Math.sin(yaw) * Math.cos(pitch) * far, spot.y + Math.sin(pitch) * far, spot.z + Math.cos(yaw) * Math.cos(pitch) * far];
    if (clearShare(world, spot.toArray(), to) < 0.8) return false; return ['hips', 'head'].every(n => { const p = b.P[n].clone().applyMatrix4(group.matrixWorld).toArray(); return clearShare(world, p, to, world.blocks.filter(o => o.kind !== 'hidden' && o.kind !== 'someone' && !(p[0] > o.x0 - 0.2 && p[0] < o.x1 + 0.2 && p[2] > o.z0 - 0.2 && p[2] < o.z1 + 0.2))) > 0.98; }); };
  for (const [x, z] of [[10, 3], [7, 9], ...Array.from({ length: 60 }, () => [some(1, 17), some(1, 11)])]) {
    if (!stands(x, 0, z)) continue; group.position.set(x, 0, z); group.rotation.y = 0; group.updateMatrixWorld(true);
    for (const [what, round] of [['behind', Math.PI], ['the front', 0], ['the left', Math.PI / 2], ['the right', -Math.PI / 2]]) {
      camera.yaw = 0; camera.pitch = 0.1; camera.close = 1; view.open(); view.step(1); view.turn(round); for (let i = 0; i < 300; i++) view.step(1 / 30); asked++;
      const t = view.focus, spot = V(t.x, t.y + t.eye, t.z); if (good(camera.yaw, camera.pitch, camera.zoom, spot)) continue;
      if (Array.from({ length: 36 }, (_, i) => i * Math.PI / 18).some(yaw => good(yaw, 0.1, camera.zoom, spot))) wrong.push(`at ${x.toFixed(1)}, ${z.toFixed(1)} from ${what}`);
    }
  }
  assert(!wrong.length, `${wrong.length} of ${asked} views have something in the way:\n${wrong.slice(0, 20).join('\n')}`); console.log(`views: ${asked} asked for, each with a free look where there is one`);
  // It opens from the front, at most 0.2 rad to a side, wherever every joint can truly be seen from there, on a phone, a narrow phone and a computer.
  // Truly: furniture and posts as large as they are, rugs and other flat things hiding nothing, and no wall holding the camera nearer.
  const tall = world.blocks.filter(o => o.kind !== 'hidden' && o.kind !== 'someone' && o.y1 - o.y0 > 0.1), side = [], holds = (o, p) => p[0] > o.x0 && p[0] < o.x1 && p[1] > o.y0 && p[1] < o.y1 && p[2] > o.z0 && p[2] < o.z1; let opened = 0;
  const free = (yaw, pitch, far, spot) => { const to = [spot.x + Math.sin(yaw) * Math.cos(pitch) * far, spot.y + Math.sin(pitch) * far, spot.z + Math.cos(yaw) * Math.cos(pitch) * far];
    return clearShare(world, spot.toArray(), to) >= 0.98 && b.joints.filter(n => b.P[n]).every(n => { const p = b.P[n].clone().applyMatrix4(group.matrixWorld).toArray(); return clearShare(world, p, to, tall.filter(o => !holds(o, p)), 0.01) > 0.98; }); };
  const places = [[10.7, 10.2, -2.3], ...Array.from({ length: 120 }, () => [some(1, 17), some(1, 11), some(-Math.PI, Math.PI)])];
  let screen = { x: 0, y: 0, w: 390, h: 420 };
  const eye = createView({ camera, lens, world, room: () => screen, figure: () => ({ body: b, group, kind: 'person', size: 1 }) });
  for (const [w, h, under] of [[390, 780, 420], [360, 640, 320], [1280, 800, 560]]) {
    globalThis.innerWidth = w; globalThis.innerHeight = h; screen = { x: 0, y: 0, w, h: under }; camera.fov = lens.fov = w < h ? 76 : 62;
    for (const [x, z, f] of places) {
      if (!stands(x, 0, z)) continue; group.position.set(x, 0, z); group.rotation.y = f; group.updateMatrixWorld(true);
      camera.yaw = 0; camera.pitch = 0.1; camera.close = 1; eye.open(); eye.step(1); for (let i = 0; i < 200; i++) eye.step(1 / 30); opened++;
      if (Math.abs(Math.atan2(Math.sin(camera.yaw - f), Math.cos(camera.yaw - f))) <= 0.21) continue;
      const t = eye.focus, spot = V(t.x, t.y + t.eye, t.z); if ([0, 0.1, -0.1, 0.2, -0.2].some(d => [0.1, 0.3, 0.45].some(pitch => free(f + d, pitch, camera.zoom, spot)))) side.push(`${w}x${h} at ${x.toFixed(1)}, ${z.toFixed(1)} facing ${f.toFixed(2)}`);
    }
  }
  camera.fov = lens.fov = 76; globalThis.innerWidth = 390; globalThis.innerHeight = 780;
  assert(!side.length, `${side.length} of ${opened} openings are from a side although the front is free:\n${side.slice(0, 20).join('\n')}`); console.log(`views: ${opened} openings, from the front wherever that is free`); }
