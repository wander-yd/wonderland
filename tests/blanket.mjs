// node tests/blanket.mjs [0..3] : in every bed everybody gets under the blanket: nothing of them comes through it, their face stays out, and afterwards the bed is as it was (src/covers.js). The number is a quarter of the people and beds.
import assert from 'node:assert/strict';
import { PEOPLE } from '../tools/contact.mjs';
const THREE = await import('three'), { wholeWorld, wear, takeOff } = await import('../tools/world.mjs'), { upstairs, shapesOf } = await import('../src/room/shapes-of.js'), { groundOf } = await import('../src/people/ground.js'), { createCovers } = await import('../src/covers.js'), { FLOOR_Y } = await import('../src/layout.js');
const part = process.argv[2] === undefined ? null : +process.argv[2], world = wholeWorld(), ground = groundOf(world), people = [], v = new THREE.Vector3(), DT = 1 / 60; for (const p of PEOPLE) people.push([p.id, await p.make(ground, 0, { outfit: p.outfit })]);
// The room's shapes as meshes, without anything that draws.
function drawn(shapes) {
  const main = new THREE.Group(); for (const [name, g] of Object.entries(shapes.groups)) { const b = new THREE.BufferGeometry(), n = g.pos.length / 3; b.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3)); b.setAttribute('light', new THREE.BufferAttribute(new Uint8Array(n * 4).fill(90), 4, true)); b.setIndex(g.idx); const m = new THREE.Mesh(b, new THREE.MeshBasicMaterial()); m.name = name; main.add(m); } return main;
}
// How high the cloth is over a spot, or nothing where there is none: its triangles in cells of 4 cm.
function heights(mesh) {
  const P = mesh.geometry.attributes.position.array, I = mesh.geometry.index.array, cells = new Map(), S = 0.04, key = (x, z) => Math.floor(x / S) * 4096 + Math.floor(z / S);
  for (let t = 0; t < I.length; t += 3) { const q = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], xs = q.map(i => P[i]), zs = q.map(i => P[i + 2]); for (let a = Math.floor(Math.min(...xs) / S); a <= Math.floor(Math.max(...xs) / S); a++) for (let b = Math.floor(Math.min(...zs) / S); b <= Math.floor(Math.max(...zs) / S); b++) { const k = a * 4096 + b; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(q); } }
  return (x, z) => { let top = -Infinity; for (const [a, b, c] of cells.get(key(x, z)) ?? []) { const bx = P[b] - P[a], bz = P[b + 2] - P[a + 2], cx = P[c] - P[a], cz = P[c + 2] - P[a + 2], all = bx * cz - bz * cx; if (Math.abs(all) < 1e-10) continue; const px = x - P[a], pz = z - P[a + 2], k = (px * cz - pz * cx) / all, m = (bx * pz - bz * px) / all; if (k >= -1e-6 && m >= -1e-6 && k + m <= 1.000001) top = Math.max(top, P[a + 1] + k * (P[b + 1] - P[a + 1]) + m * (P[c + 1] - P[a + 1])); } return top; };
}
let n = 0, most = 0, turn = 0, turns = 0, marks = 0; const faults = [];
// Looks for points of a body that come through the cloth.
function covered(where, bed, y, mesh, group, loose = new Set(), least = 0.004) {
  const high = heights(mesh);  let out = 0, through = 0, under = 0, spot = ''; group.updateMatrixWorld(true);
  group.traverse(o => { if (!o.isSkinnedMesh || !o.visible || o.name === 'ink' || o.name.endsWith('Line')) return; const { position: { count }, skinIndex: I, skinWeight: W } = o.geometry.attributes, swings = o.skeleton.bones.map(q => loose.has(q));
    for (let i = 1; i < count; i += 3) { if ([0, 1, 2, 3].some(j => W.getComponent(i, j) > 0.05 && swings[I.getComponent(i, j)])) continue; o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld); const w = bed.foot - bed.along(v.x, v.z); if (v.y < y + bed.bed || w > bed.rim - 0.03) continue; under++; const over = v.y - high(v.x, v.z); if (over > least) { through++; if (over !== Infinity && over > out) { out = over; spot = `${o.name} at ${w.toFixed(2)}, ${bed.across(v.x, v.z).toFixed(2)}`; } else if (over === Infinity) spot ||= `${o.name} beside it at ${w.toFixed(2)}, ${bed.across(v.x, v.z).toFixed(2)}`; } } });
  assert(under > 100, `${where}: only ${under} points under the blanket`); most = Math.max(most, out); if (through) faults.push(`${where}: ${through} points come through, ${(out * 100).toFixed(1)} cm at most, ${spot}`);
}
for (const at of ['room', 'daisy', 'meta', 'bedroom']) for (const { id } of (await import(`../src/${at}/styles.js`)).styles) {
  const look = await import(`../src/${at}/${id}.js`), put = wear(world, look), shapes = shapesOf(look), main = drawn(shapes), scene = new THREE.Scene(), covers = createCovers({ scene, rooms: [{ room: { shapes, main, look } }] }), beds = upstairs(look.seats).filter(s => s.pose === 'lie'); assert(!beds.length || shapes.covers.length, `${at}/${id}: a bed without a blanket to get under (Shapes.cover)`);
  for (const s of beds) for (const [who, her] of people) {
    if (part !== null && turn++ % 4 !== part) continue; const where = `${who} in ${at}/${id}, ${s.zh}`, y = FLOOR_Y[s.f], player = { x: s.at[0] + 1, y, z: s.at[1] + 1 }, rest = { seat: null, share: 0, up: false }, list = [{ rest, who: her }]; n++;
    const go = steps => { for (let i = 0; i < steps; i++) { her.update(DT); rest.share = her.share; rest.up = her.up; if (!her.seat) rest.seat = null; covers.update(DT, player, list); } };
    her.place(s.at[0] + Math.sin(s.facing), y, s.at[1] + Math.cos(s.facing), s.facing); rest.seat = s; her.sit({ ...s, x: s.at[0], z: s.at[1], y }); go(330);
    const bed = covers.beds.at(-1), mesh = scene.getObjectByName('blanket'); assert(mesh, `${where}: no blanket`); assert.equal(bed.state, 'covering', `${where}: not covered yet`); assert.equal(bed.open, 1, `${where}: not pulled up`); assert(mesh.geometry.attributes.position.array.every(Number.isFinite), `${where}: a point of the cloth is nowhere`);
    covered(where, bed, y, mesh, her.motion.rig.group, new Set(her.springs.all.filter(q => q.c.hair).map(q => q.bone)));
    const head = bed.foot - bed.along(...['x', 'z'].map(k => her.bones.head.getWorldPosition(v)[k])); if (head < bed.rim + 0.02) faults.push(`${where}: the blanket is over the face`);
    // Turning over under it: a hand or a knee never comes far through.
    if (n % 3 === 1 && her.motion.lie.turn()) { let i = 0, seen = 0; while (her.motion.lie.turning === null && i++ < 3000) go(1); while (her.motion.lie.turning !== null) { go(1); if (++seen % 24 === 0) covered(`${where}, turning over`, bed, y, mesh, her.motion.rig.group, new Set(her.springs.all.map(q => q.bone)), 0.02); } assert(seen, `${where}: does not turn over`); marks = Math.max(marks, bed.marks.length); go(120); covered(`${where}, turned over`, bed, y, mesh, her.motion.rig.group, new Set(her.springs.all.map(q => q.bone))); turns++; }
    // Folded back while they go on lying there, and pulled up again.
    list[0].bare = true; go(70); assert.equal(bed.open, bed.small, `${where}: not folded back`); const chest = bed.foot - bed.along(...['x', 'z'].map(k => her.bones.hips.getWorldPosition(v)[k])); { const P = mesh.geometry.attributes.position.array; let top = -9; for (let i = 0; i < P.length; i += 3) top = Math.max(top, bed.foot - bed.along(P[i], P[i + 2])); assert(top < chest - 0.1, `${where}: folded back it still covers them up to ${top.toFixed(2)} of ${chest.toFixed(2)} m`); }
    list[0].bare = false; go(100); assert.equal(bed.open, 1, `${where}: not pulled up again`); covered(where + ', pulled up again', bed, y, mesh, her.motion.rig.group, new Set(her.springs.all.map(q => q.bone)));
    her.stand(); go(300); assert.equal(scene.children.length, 0, `${where}: the cloth stays behind`); for (const { mat, corners: [a, b] } of shapes.covers) { const { array } = main.children.find(m => m.name === mat).geometry.index; for (let i = a; i < b; i++) assert.equal(array[i], shapes.groups[mat].idx[i], `${where}: the old blanket is not back`); }
    assert(her.springs.all.every(q => q.bone.scale.x === 1), `${where}: hair stays put away`);
  }
  takeOff(world, put);
}
// Small things don't lie on a blanket: it moves and they don't.
const { propKit } = await import('../src/room/kit.js');
const any = () => new Proxy(function () {}, { get: (_, k) => k === Symbol.toPrimitive ? () => 0 : k === 'data' ? new Uint8ClampedArray(4 << 20) : k === 'width' ? 10 : any(), apply: any, set: () => true });
const thing = () => ({ style: {}, getContext: any, addEventListener() {}, setAttribute() {}, play: async () => {} }); globalThis.document = { createElement: thing, createElementNS: thing };
for (const at of ['room', 'daisy', 'meta', 'bedroom']) for (const { id } of (await import(`../src/${at}/styles.js`)).styles) {
  const look = await import(`../src/${at}/${id}.js`), kit = propKit(THREE, FLOOR_Y[look.floor ?? 1]), covers = shapesOf(look).covers ?? []; look.props?.(THREE, kit); kit.G.updateMatrixWorld(true);
  kit.G.traverse(o => { if (!o.isMesh) return; const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()); for (const { box: [lo, hi] } of covers) if (c.x > lo[0] && c.x < hi[0] && c.z > lo[2] && c.z < hi[2] && b.min.y < hi[1] + 0.06 && b.max.y > lo[1]) faults.push(`${at}/${id}: something lies on the blanket at ${c.toArray().map(q => q.toFixed(2))}`); });
}
// And models that players bring, of any size, in one bed.
const { createFigure } = await import('../src/guest/figure.js'), { findBones } = await import('../src/guest/bones.js');
for (const p of PEOPLE) for (const height of [0.6, 1.2, 1.6, 2.1]) {
  if (part !== null && turn++ % 4 !== part) continue; const look = await import('../src/bedroom/maps.js'), put = wear(world, look), shapes = shapesOf(look), main = drawn(shapes), scene = new THREE.Scene(), covers = createCovers({ scene, rooms: [{ room: { shapes, main, look } }] }), s = upstairs(look.seats).find(s => s.pose === 'lie'), y = FLOOR_Y[s.f];
  const her = await p.make(() => 0, 0, { outfit: p.outfit }); her.place(0, 0, 0, 0); const model = her.motion.rig.group; model.updateMatrixWorld(true); const fig = createFigure({ scene: model, vrm: null, bones: findBones(model), clips: [] }, world, { height }), here = { x: s.at[0], y, z: s.at[1], facing: s.facing }, rest = { seat: s, share: 0, up: false, from: { ...here, z: here.z - 0.5 } };
  for (let i = 0; i < 330; i++) { rest.share = Math.min(1, i / 60); fig.update(DT, here, rest); fig.group.updateMatrixWorld(true); covers.update(DT, here, [{ rest, who: fig }]); }
  const mesh = scene.getObjectByName('blanket'), where = `${p.id} as an uploaded model, ${height} m`; assert(mesh, `${where}: no blanket`); const hair = new Set(); fig.bones.head.traverse(b => { if (b.isBone && b !== fig.bones.head) hair.add(b); }); covered(where, covers.beds[0], y, mesh, fig.group, hair);      // their hair is as loose as ours, which is left out above
  n++; takeOff(world, put);
}
assert(!faults.length, `a blanket does not cover:\n  ${faults.join('\n  ')}`);
console.log(`blanket: ${n} times somebody gets under it, nothing comes through by more than ${(most * 1000).toFixed(0)} mm; ${turns} times turned over under it, ${marks} points followed at most`);
