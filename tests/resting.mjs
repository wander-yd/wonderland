// node tests/resting.mjs : models that players bring do the same at any size. In every bed and wherever one lies flat, everybody's head ends up on the pillow and their back on the mattress (src/people/resting.js).
import assert from 'node:assert/strict';
import { PEOPLE } from '../tools/contact.mjs';
const { wholeWorld, wear, takeOff } = await import('../tools/world.mjs'), { upstairs } = await import('../src/room/shapes-of.js'), { groundOf } = await import('../src/people/ground.js'), { rest, pillowOf } = await import('../src/people/resting.js'), { FLOOR_Y } = await import('../src/layout.js');
const world = wholeWorld(), ground = groundOf(world), people = [], shapeOf = ({ guard: g, manner: m, rig, size }) => ({ at: rig.at, back: g.rear, skull: g.skull.back, top: 0.21 * size, seatThick: m.seatThick, backThick: m.backThick });
for (const p of PEOPLE) people.push([p.id, await p.make(ground, 0, { outfit: p.outfit })]);
let n = 0, most = -1, drawn = world.drawn.length;
for (const at of ['game', 'room', 'daisy', 'meta', 'bedroom']) for (const { id } of (await import(`../src/${at}/styles.js`)).styles) {
  const look = await import(`../src/${at}/${id}.js`), put = wear(world, look);
  for (const s of upstairs(look.seats)) if (s.pose === 'lie' && !s.pad) { const [a, b] = pillowOf(ground.under(s), s) ?? [0, 0]; assert(b - a > 0.25 && b - a < 0.65, `${at}/${id}, ${s.zh}: ${((b - a) * 100).toFixed(0)} cm is no pillow, but a headboard or a blanket`); }
  for (const s of upstairs(look.seats)) if (!s.pad && (s.pose === 'lie' || s.flat)) for (const [who, her] of people) {
    const under = ground.under(s), f = rest(under, s, shapeOf(her.motion)), where = `${who} in ${at}/${id}, ${s.zh}`; n++; assert.equal(ground.under(s), under, 'the same seat is measured twice');
    assert(f, `${where}: no way to lie there`); assert(f.gap < 0.07 && f.gap > -0.05, `${where}: the head is ${(f.gap * 100).toFixed(1)} cm off the pillow`); assert(f.pillow > 0.9, `${where}: the head is not on a pillow`); most = Math.max(most, f.gap);
    // And the figure does what was worked out: the head comes down as far as that.
    const y = FLOOR_Y[s.f]; her.place(s.at[0], y, s.at[1], s.facing); her.sit({ ...s, x: s.at[0], z: s.at[1], y }); for (let i = 0; i < 120; i++) her.update(1 / 30); const { h } = her.seat; assert(Math.abs(h - s.h - f.up) < 1e-6 && Math.abs(her.seat.tilt - f.tilt) < 1e-6, `${where}: sits another way than was worked out`);
  }
  takeOff(world, put); assert.equal(world.drawn.length, drawn, `${at}/${id} leaves its shapes behind`);
}
// Furniture that is changed is measured afresh, and a seat with nothing under it leaves everybody as they were.
{ const s = { at: [40, 40], f: 0, h: 0.5, facing: 0, pose: 'lie' }; assert.equal(rest(ground.under(s), s, shapeOf(people[0][1].motion)), null, 'lies on nothing'); }
console.log(`resting: ${n} times somebody lies down, the head at most ${(most * 100).toFixed(1)} cm off its pillow`);
// Models that players bring: the same bodies, brought in as somebody else's model, from 60 cm to 2.1 m, and once with a head half as big again. Measured on the model itself, not on what was worked out.
const THREE = await import('three'), { createFigure } = await import('../src/guest/figure.js'), { findBones } = await import('../src/guest/bones.js'), { FROM, STEP, LONG } = await import('../src/people/resting.js'), v = new THREE.Vector3(); let brought = 0, far = -1;
for (const p of PEOPLE) for (const [height, big] of [[0.6, 1], [1.2, 1], [1.6, 1], [2.1, 1], [1.6, 1.5]]) {
  const her = await p.make(() => 0, 0, { outfit: p.outfit }); her.place(0, 0, 0, 0); const { group: scene, bones: its } = her.motion.rig; its.head.scale.setScalar(big); scene.updateMatrixWorld(true);
  const bones = findBones(scene), fig = createFigure({ scene, vrm: null, bones, clips: [] }, world, { height }), head = [];
  scene.traverse(o => { if (!o.isSkinnedMesh || !o.visible) return; const { skinIndex: j, skinWeight: w, position } = o.geometry.attributes; for (let i = 0; i < position.count; i += 4) { let b = 0; for (let c = 1; c < 4; c++) if (w.getComponent(i, c) > w.getComponent(i, b)) b = c; if (o.skeleton.bones[j.getComponent(i, b)] === bones.head) head.push([o, i]); } });
  for (const at of ['daisy', 'meta', 'bedroom']) {
    const { styles } = await import(`../src/${at}/styles.js`), look = await import(`../src/${at}/${styles[0].id}.js`), put = wear(world, look);
    for (const s of upstairs(look.seats)) if (!s.pad && s.pose === 'lie') {
      const y = FLOOR_Y[s.f], here = { x: s.at[0], y, z: s.at[1], facing: s.facing }, rest = { seat: s, share: 0, up: false, from: { ...here, z: here.z + 0.5 } }; for (let i = 0; i < 80; i++) { rest.share = Math.min(1, i / 40); fig.update(1 / 30, here, rest); } scene.updateMatrixWorld(true);
      const under = ground.under(s), sn = Math.sin(s.facing), c = Math.cos(s.facing), gaps = []; for (const [o, i] of head) { o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld); const x = v.x - s.at[0], z = v.z - s.at[1], n = (x * sn + z * c - FROM) / STEP, a = Math.floor(n); if (Math.abs(x * c - z * sn) < 0.07 && a >= 0 && a < LONG - 1) gaps.push([v.y - y - under[a] - (under[a + 1] - under[a]) * (n - a), v.y, FROM + n * STEP]); }
      gaps.sort((a, b) => a[0] - b[0]); const gap = gaps[Math.floor(gaps.length * 0.02)][0], low = gaps.sort((a, b) => a[1] - b[1]).slice(0, gaps.length / 5), mid = low.reduce((n, g) => n + g[2], 0) / low.length, [p0, p1] = pillowOf(under, s), beside = Math.max(p0 - mid, mid - p1); brought++; far = Math.max(far, gap); assert(gap < 0.05, `${p.id} as an uploaded model, ${height} m, head times ${big}, in ${at}/${styles[0].id}: the head floats ${(gap * 100).toFixed(1)} cm over the pillow`); assert(beside < 0.14, `${p.id} as an uploaded model, ${height} m, head times ${big}, in ${at}/${styles[0].id}: the head is ${(beside * 100).toFixed(0)} cm beside the pillow`);
    }
    takeOff(world, put);
  }
}
console.log(`resting: ${brought} times an uploaded model lies down, the head at most ${(far * 100).toFixed(1)} cm over its pillow`);
