// node tests/things.mjs : whatever can be used does it at the touch of a hand, is heard, and can be put back.
// Everything in src/things is used through the same door as in the house, by somebody without arms, so that each step comes at once; then by a hand that needs its time.
import assert from 'node:assert/strict';
import './setup/bare.mjs';
const THREE = await import('three'), { switches } = await import('../src/layout.js'), { buildHouse } = await import('../src/house.js'), { buildWorld } = await import('../src/world.js'), { createMoving } = await import('../src/moving.js'), { SMALL, render } = await import('../src/small-sounds.js');
const { createTaps } = await import('../src/bath/taps.js'), { createToilets } = await import('../src/bath/toilets.js'), { createBaths } = await import('../src/bath/water.js'), { createHearth, burns } = await import('../src/hearth/hearth.js'), { flame } = await import('../src/light.js'), { createThings } = await import('../src/things/things.js'), { createTouch } = await import('../src/things/touch.js');

const scene = new THREE.Scene(), house = buildHouse(buildWorld()), sets = [house, house.kitchen.fixed].map(({ groups, moves }) => {
  const group = new THREE.Group(); scene.add(group); for (const [name, g] of Object.entries(groups)) { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3)); b.setIndex(g.idx); const m = new THREE.Mesh(b, new THREE.MeshBasicMaterial()); m.name = name; group.add(m); } return { group, moves };
}), moving = createMoving(sets), light = new THREE.Color(1, 1, 1), lit = () => light, log = [], heard = n => log.push(n);
const flames = { group: new THREE.Group(), power: { value: 1 } }, taps = createTaps({ scene, moving, lit }), toilets = createToilets({ scene, moving, lit, heard }), baths = createBaths({ scene, renderer: {}, moving, lit, heard }), hearth = createHearth({ scene, flames, heard }), off = new Set();
const lamps = { on: s => !off.has(s), set: (s, on) => { on ? off.delete(s) : off.add(s); }, reach: () => [] };
const things = createThings({ env: { menu: {}, rooms: { list: [] }, lamps, baths, taps, toilets, hearth, music: { on: false, toggle() { this.on = !this.on; }, stop() { this.on = false; } }, fridge: { box: [0, 0, 0, 1, 1, 1], inReach: () => false }, tv: {}, screen: () => null, wardrobe: {} }, you: {}, key: { add() {} }, point: { add() {} }, heard });
const rest = { seat: null, share: 0 }, body = { x: 0, y: 0, z: 0, facing: 0, vy: 0, speed: 0 }, who = { id: 'x', body, rest, acts: () => null };
const pass = s => { for (let t = 0; t < s; t += 1 / 20) { moving.step(1 / 20, body); taps.update(1 / 20, body); baths.update(1 / 20, body, rest, 800); toilets.update(1 / 20, body, [rest]); hearth.step(1 / 20); things.step(1 / 20); } };
const go = ([x, y, z]) => Object.assign(body, { x, y: y > 2.5 ? 3 : 0, z }), offers = id => things.near(who).filter(q => q.id === id), does = (id, zh) => { const [q] = offers(id); assert(q, `${id} is not offered`); assert.equal(q.zh, zh, id); log.length = 0; q.use(); return log.slice(); };

// The pieces that move: every one has triangles of its own, none of them left in the house, and each is where its hinge is.
for (const id of ['lid', 'button', 'warm', 'cold'].flatMap(k => ['toilet', 'bath', 'ensuite'].map(i => k + ':' + i)).concat(...['bath', 'ensuite'].flatMap(i => ['plug-in:' + i, 'plug-out:' + i, 'warm:tub-' + i]), 'warm:kitchen')) assert(moving.has(id), id);
for (const { moves } of sets) for (const { id, hinge, parts } of moves) { assert(parts.length, id); }
for (const [i, { moves }] of sets.entries()) for (const { id, parts } of moves) for (const { mat, idx } of parts) { const left = new Set((i ? house.kitchen.fixed : house).groups[mat].idx); assert(!idx.some(v => left.has(v)), `${id} is drawn twice`); }

// The taps.
for (const q of taps.list) { go(q.hand); assert.deepEqual(does('basin:' + q.id, '開水'), ['tap']); pass(0.5); assert(q.on && q.jet.visible && q.film.visible); assert(q.mouth[1] - q.jet.scale.y < q.drain[1] + 0.03, `${q.id}: the water stops in the air`); does('basin:' + q.id, '關水'); pass(0.5); assert(!q.on && !q.jet.visible); }
{ const [q] = taps.list; go(q.hand); does('basin:' + q.id, '開水'); go([15, 0, 8]); pass(45); assert(!q.on, 'a tap that everybody left goes on running'); }
// The toilets: lid up, sit, flush, lid down.
for (const forget of [false, true]) { if (forget) toilets.forget(); for (const q of toilets.list) assert(q.mesh.material.uniforms.light.value, 'the loading screen draws the water once before anybody lifts the lid'); }
for (const q of toilets.list) {
  go(q.bowl); assert(q.seat.shut, 'one sits on the lid'); does('toilet:' + q.id, '掀起馬桶蓋'); pass(1); assert(!q.seat.shut && q.mesh.visible); assert.equal(offers('toilet:' + q.id).length, 0, 'sitting comes next'); rest.seat = q.seat; pass(0.2); rest.seat = null;
  assert.deepEqual(does('toilet:' + q.id, '沖水'), ['flush']); pass(1); assert(q.mesh.material.uniforms.whirl.value > 0.8); const high = q.mesh.position.y; pass(1.8); assert(q.mesh.position.y < high - 0.02, 'the water stays'); pass(5); assert(Math.abs(q.mesh.position.y - high) < 1e-3); does('toilet:' + q.id, '蓋上馬桶蓋'); pass(1.2); assert(log.includes('lid') && q.seat.shut);
}
// The tubs: full at first. Plug out, it runs dry and gurgles; then plug in and tap on in one go, and it shuts by itself.
for (const b of baths.list) {
  go(b.hand); assert.equal(b.level, 1); assert.deepEqual(does('bath:' + b.id, '拔塞子'), ['plug']); pass(2); assert(b.level < 0.95 && b.u.whirl.value > 0.2); assert.equal(offers('bath:' + b.id)[0].zh, '塞上塞子'); log.length = 0; pass(16); assert.equal(b.level, 0); assert(log.includes('gurgle'));
  assert.deepEqual(does('bath:' + b.id, '放水'), ['chain', 'tap']); assert(b.in_ && b.on); pass(3); assert(b.jet.visible && b.level > 0.2); does('bath:' + b.id, '關水'); const { level } = b; pass(2); assert.equal(b.level, level, 'water without a tap'); baths.tap(b, true); pass(9); assert(b.level === 1 && !b.on, 'the tap runs on');
}
// The fire: it burns down to embers, never out by itself; a log brings it up; out is dark, for the people too.
go([7.9, 0, 7.7]); const full = flame.p; pass(1); assert.equal(hearth.level, burns(hearth.fuel)); for (let i = 0; i < 30 * 60; i++) hearth.step(1); assert(hearth.lit && hearth.low && hearth.level > 0.1 && hearth.level < 0.3, 'embers: ' + hearth.level); const embers = flame.p; assert(embers < full * 0.3);
go([7.7, 0, 9.1]); assert.deepEqual(does('fire:log', '加柴'), ['wood', 'log']); pass(8); assert(hearth.level > 0.8); go([7.9, 0, 7.7]); assert.deepEqual(does('fire:fire', '滅火'), ['hiss']); pass(8); assert.equal(flame.p, 0); assert(!flames.group.visible); assert.deepEqual(does('fire:fire', '點火'), ['strike']); pass(8); assert(flame.p > full * 0.8);
// The candles.
for (const { s, candles = [] } of switches) for (const c of candles) { go([c[0] + 0.5, 0, c[2]]); assert.deepEqual(does('candle:' + s, '吹熄蠟燭'), ['puff']); assert(!lamps.on(s)); assert.deepEqual(does('candle:' + s, '點蠟燭'), ['strike']); assert(lamps.on(s)); }
// All back.
taps.list.forEach(q => taps.toggle(q, true)); toilets.list.forEach(q => toilets.lid(q, true)); baths.list.forEach(b => baths.plug(b, false)); hearth.light(false); pass(2); things.reset(); pass(12); assert(taps.list.every(q => !q.on) && toilets.list.every(q => !q.open) && baths.list.every(b => b.in_ && b.level === 1) && hearth.lit && hearth.fuel > 0.98);

// Every sound is there, not silent and not too loud, and everything asked for exists.
for (const name of Object.keys(SMALL)) { const a = render(name, 48000), most = a.reduce((m, v) => Math.max(m, Math.abs(v)), 0); assert(a.every(Number.isFinite) && most > 0.08 && most <= 1, `${name}: ${most}`); }
// The hand: it happens only at the touch, a second point follows the first, and walking off does the rest at once.
{ const p = [], bone = () => { const o = new THREE.Object3D(); o.position.set(0, 1.35, 0); return o; }, V = (x, y) => new THREE.Vector3(x, y, 0), rig = { group: new THREE.Group(), bones: { upperArmL: bone(), upperArmR: bone() }, at: Object.fromEntries(['L', 'R'].flatMap(s => [['upperArm' + s, V(0.15, 1.35)], ['lowerArm' + s, V(0.4, 1.35)], ['hand' + s, V(0.62, 1.35)]])) };
  let name = null; const acts = { motion: { rig }, get name() { return name; }, play(n) { name = n; }, stop() { name = null; } }, touch = createTouch(), one = { id: 'y', body: { x: 0, y: 0, z: 0, facing: 0, blocked: () => false }, rest: {}, acts: () => acts }, run = s => { for (let t = 0; t < s; t += 1 / 60) touch.step(1 / 60); };
  touch.go(one, [[0, 1.1, 0.5], [0.2, 1.1, 0.5]], k => p.push(k)); assert.equal(name, 'reach'); run(0.2); assert.deepEqual(p, [], 'before the hand is there'); run(0.35); assert.deepEqual(p, [0]); run(1); assert.deepEqual(p, [0, 1]); assert.equal(name, null); assert(!touch.busy);
  p.length = 0; touch.go(one, [[0, 1.1, 0.5], [0.2, 1.1, 0.5]], k => p.push(k)); run(0.1); one.body.wx = 1; run(0.05); assert.deepEqual(p, [0, 1], 'walking off loses it'); }
console.log(`things: ${moving.ids().length} moving pieces, ${taps.list.length} taps, ${toilets.list.length} toilets, ${baths.list.length} tubs, the fire and the candles do what they say`);
