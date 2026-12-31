// node tests/things.mjs : whatever can be used does it at the touch of a hand, is heard, and can be put back.
// Everything in src/things is used through the same door as in the house, by somebody without arms, so that each step comes at once; then by a hand that needs its time.
import assert from 'node:assert/strict';
import './setup/bare.mjs';
const THREE = await import('three'), { switches } = await import('../src/layout.js'), { buildHouse } = await import('../src/house.js'), { buildWorld } = await import('../src/world.js'), { createMoving } = await import('../src/moving.js'), { SMALL, render } = await import('../src/small-sounds.js');
const { createTaps } = await import('../src/bath/taps.js'), { createToilets } = await import('../src/bath/toilets.js'), { createBaths } = await import('../src/bath/water.js'), { createHearth, burns } = await import('../src/hearth/hearth.js'), { flame } = await import('../src/light.js'), { createThings } = await import('../src/things/things.js'), { createTouch } = await import('../src/things/touch.js');

const { createOpening, clash, recall } = await import('../src/kitchen/opening.js'), { createStove } = await import('../src/kitchen/stove.js'), { buildNooks } = await import('../src/kitchen/kitchen.js');
const scene = new THREE.Scene(), house = buildHouse(buildWorld()), sets = [house, house.kitchen.fixed, buildNooks()].map(({ groups, moves }) => {
  const group = new THREE.Group(); scene.add(group); for (const [name, g] of Object.entries(groups)) { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3)); b.setIndex(g.idx); const m = new THREE.Mesh(b, new THREE.MeshBasicMaterial()); m.name = name; group.add(m); } return { group, moves };
}), moving = createMoving(sets.slice(0, 2)), light = new THREE.Color(1, 1, 1), lit = () => light, log = [], heard = n => log.push(n);
const flames = { group: new THREE.Group(), power: { value: 1 } }, taps = createTaps({ scene, moving, lit }), toilets = createToilets({ scene, moving, lit, heard }), baths = createBaths({ scene, renderer: {}, moving, lit, heard }), hearth = createHearth({ scene, flames, heard }), off = new Set();
const lamps = { on: s => !off.has(s), set: (s, on) => { on ? off.delete(s) : off.add(s); }, reach: () => [] };
const colours = [], text = new Map(), store = { getItem: k => text.get(k) ?? null, setItem: (k, v) => text.set(k, v) }; sets[2].daily = on => colours.push(on); const cupboards = createOpening({ list: house.kitchen.fixed.opens, moving, prepare: async () => sets[2], heard, store }), stove = createStove({ scene, moving, lit, heard });
const { createCurtains } = await import('../src/curtains/curtains.js'), { place } = await import('../src/curtains/cloth.js'), { createCloset } = await import('../src/closet/doors.js'), curtains = createCurtains({ moving, heard, store }), closet = createCloset({ moving, heard });
const things = createThings({ env: { curtains, closet, menu: {}, rooms: { list: [] }, lamps, baths, taps, toilets, hearth, music: { on: false, toggle() { this.on = !this.on; }, stop() { this.on = false; } }, cupboards, stove, fridge: { box: [0, 0, 0, 1, 1, 1], inReach: () => false }, tv: {}, screens: () => null, wardrobe: {} }, you: {}, key: { add() {} }, point: { add() {} }, heard });
const rest = { seat: null, share: 0 }, body = { x: 0, y: 0, z: 0, facing: 0, vy: 0, speed: 0 }, who = { id: 'x', body, rest, acts: () => null };
const pass = s => { for (let t = 0; t < s; t += 1 / 20) { moving.step(1 / 20, body); taps.update(1 / 20, body); baths.update(1 / 20, body, rest, 800); toilets.update(1 / 20, body, [rest]); hearth.step(1 / 20); stove.step(1 / 20, body); cupboards.step(1 / 20, [body], true); curtains.step(1 / 20); things.step(1 / 20); } };
const go = ([x, y, z]) => Object.assign(body, { x, y: y > 2.5 ? 3 : 0, z }), offers = id => things.near(who).filter(q => q.id === id), does = (id, zh) => { const [q] = offers(id); assert(q, `${id} is not offered`); assert.equal(q.zh, zh, id); log.length = 0; q.use(); return log.slice(); };

// The pieces that move: every one has triangles of its own, none of them left in the house, and each is where its hinge is.
for (const id of ['lid', 'button', 'warm', 'cold'].flatMap(k => ['toilet', 'bath', 'ensuite'].map(i => k + ':' + i)).concat(...['bath', 'ensuite'].flatMap(i => ['plug-in:' + i, 'plug-out:' + i, 'warm:tub-' + i]), 'warm:kitchen')) assert(moving.has(id), id);
for (const { moves } of sets) for (const { id, hinge, parts } of moves) { assert(parts.length, id); }
for (const [i, { moves }] of sets.slice(0, 2).entries()) for (const { id, parts } of moves) for (const { mat, idx } of parts) { const left = new Set((i ? house.kitchen.fixed : house).groups[mat].idx); assert(!idx.some(v => left.has(v)), `${id} is drawn twice`); }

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
// The cupboards, drawers and the oven. Nothing is offered before the inside is there.
{ const { list } = cupboards, front = q => { go(q.hand); body.x += q.way[0] * 0.6; body.z += q.way[2] * 0.6; }, inside = sets[2].group; body.blocked = () => false;
  front(list[0]); assert(!things.near(who).some(q => q.id.startsWith('cupboard'))); inside.visible = false; await cupboards.load(); assert(moving.has('in:' + list[0].id)); assert(!inside.visible);
  for (const q of list) { const text = { door: ['打開櫃子', '關上櫃子'], drawer: ['拉開抽屜', '推回抽屜'], oven: ['打開焗爐', '關上焗爐'] }[q.kind];
    front(q); does('cupboard:' + q.id, text[0]); assert.equal(log.length, 1, 'no sound'); pass(0.1); assert(inside.visible && !moving.home(q.id)); pass(1.2); assert.equal(q.k, 1); assert(Math.hypot(...q.now.map((v, i) => v - q.hand[i])) > 0.2, 'the handle stays behind');
    assert(q.now.every((v, i) => v > q.wide.lo[i] - 0.06 && v < q.wide.hi[i] + 0.06), `${q.id}: the hand is not at its handle`);
    if (list.indexOf(q) % 2) { front(q); does('cupboard:' + q.id, text[1]); pass(1.2); assert.equal(q.k, 0); assert(moving.home(q.id), 'a shut one costs a draw call'); } }
  for (const a of list) for (const b of list) assert(a === b || !a.open || !b.open || !clash(a, b), `${a.id} and ${b.id} stand in each other`);
  assert(list.filter(q => q.open).length > 5); assert.deepEqual(colours, [true]);
  assert.deepEqual(recall(store), list.filter(q => q.open).map(q => q.id), 'what is open is not kept');
  const q = list.find(q => q.kind === 'door'); cupboards.set(q, true); pass(2); front(q); body.x = (q.wide.lo[0] + q.wide.hi[0]) / 2; pass(2); assert(q.open, 'standing there shuts nothing'); }
// The curtains, from the floor and those of a bed from the bed.
for (const q of curtains.list) { const [x, , z] = place(q, (q.sides[0].from + q.sides[0].end) / 2, 0, 0.7); go([x, q.floor, z]); assert.deepEqual(does('curtain:' + q.id, '拉上窗簾'), ['curtain']); pass(2); assert.equal(q.k, 1); does('curtain:' + q.id, '拉開窗簾'); pass(2); assert.equal(q.k, 0); rest.seat = {}; rest.share = 1; assert.equal(offers('curtain:' + q.id).length, 0); q.bed = true; assert.equal(offers('curtain:' + q.id).length, 1); q.bed = false; rest.seat = null; rest.share = 0; }
// The stove: the kettle boils and whistles, and goes out when everybody has left.
{ const q = stove.list.find(q => q.carries === 'kettle'); go([q.hand[0] - 0.4, 0, q.hand[2]]); assert.deepEqual(does('stove:' + q.id, '開火'), ['gas']); pass(1); assert(q.flame.visible && !q.cloud.visible && !moving.home('knob:' + q.knob)); log.length = 0; pass(26); assert(q.cloud.visible); assert.deepEqual(log, ['whistle']);
  assert.deepEqual(does('stove:' + q.id, '關火'), ['click']); pass(1); assert(!q.flame.visible); stove.toggle(q, true); go([3, 0, 9]); pass(95); assert(!q.on, 'forgotten on the fire'); for (const o of stove.list) assert(o.flame.material.uniforms.power && (!o.cloud || o.cloud.material.uniforms.light.value)); }
// All back.
taps.list.forEach(q => taps.toggle(q, true)); toilets.list.forEach(q => toilets.lid(q, true)); baths.list.forEach(b => baths.plug(b, false)); hearth.light(false); pass(2); things.reset(); pass(12); assert(cupboards.list.every(q => !q.open && q.k === 0) && !sets[2].group.visible && stove.list.every(q => !q.on)); assert(taps.list.every(q => !q.on) && toilets.list.every(q => !q.open) && baths.list.every(b => b.in_ && b.level === 1) && hearth.lit && hearth.fuel > 0.98);

// Every sound is there, not silent and not too loud, and everything asked for exists.
for (const name of Object.keys(SMALL)) { const a = render(name, 48000), most = a.reduce((m, v) => Math.max(m, Math.abs(v)), 0); assert(a.every(Number.isFinite) && most > 0.08 && most <= 1, `${name}: ${most}`); }
// The hand: it happens only at the touch, a second point follows the first, and walking off does the rest at once.
{ const p = [], bone = () => { const o = new THREE.Object3D(); o.position.set(0, 1.35, 0); return o; }, V = (x, y) => new THREE.Vector3(x, y, 0), rig = { group: new THREE.Group(), bones: { upperArmL: bone(), upperArmR: bone() }, at: Object.fromEntries(['L', 'R'].flatMap(s => [['upperArm' + s, V(0.15, 1.35)], ['lowerArm' + s, V(0.4, 1.35)], ['hand' + s, V(0.62, 1.35)]])) };
  let name = null; const acts = { motion: { rig }, get name() { return name; }, play(n) { name = n; }, stop() { name = null; } }, touch = createTouch(), one = { id: 'y', body: { x: 0, y: 0, z: 0, facing: 0, blocked: () => false }, rest: {}, acts: () => acts }, run = s => { for (let t = 0; t < s; t += 1 / 60) touch.step(1 / 60); };
  touch.go(one, [[0, 1.1, 0.5], [0.2, 1.1, 0.5]], k => p.push(k)); assert.equal(name, 'reach'); run(0.2); assert.deepEqual(p, [], 'before the hand is there'); run(0.35); assert.deepEqual(p, [0]); run(1); assert.deepEqual(p, [0, 1]); assert.equal(name, null); assert(!touch.busy);
  p.length = 0; touch.go(one, [[0, 1.1, 0.5], [0.2, 1.1, 0.5]], k => p.push(k)); run(0.1); one.body.wx = 1; run(0.05); assert.deepEqual(p, [0, 1], 'walking off loses it'); }
// Whoever points at a chain, a plug or a tap gets it, from anywhere it can be seen, standing or in the tub: the boxes of small things that lie close together must not swallow each other.
{
  const { aimAt } = await import('../src/point.js'), { buildWorld } = await import('../src/world.js'), { createPlayer } = await import('../src/player.js'), { seats, FLOOR_Y } = await import('../src/layout.js'), { seatBox } = await import('../src/reach.js'), { EYE } = await import('../src/camera.js'), world = buildWorld(), p = createPlayer(world), tub = things.all.find(q => q.id === 'bath');
  const aims = (who, eye, own) => { const spots = [...tub.spots(who), ...seats.filter(q => q.tub && q !== who.rest.seat).map(q => ({ id: 'seat', box: seatBox(q) }))]; return at => { const v = at.map((q, i) => q - eye[i]), l = Math.hypot(...v); return aimAt(world, eye, v.map(q => q / l), spots)?.id; }; };
  for (const b of baths.list) for (const full of [true, false]) {
    b.level = full ? 1 : 0; baths.update(1e-6, { x: 0, y: 0, z: 0, speed: 0 }, { seat: null }, 800); const [x, z, w, d] = b.f.r, water = [b.drain[0], full ? b.y + b.up : b.drain[1], b.drain[2]]; let places = 0, down = 0;
    const seat = seats.find(q => q.tub === b.id), sits = aims({ body: { x: seat.at[0], y: b.y, z: seat.at[1], vy: 0 }, rest: { seat, share: 1 } }, [seat.at[0], b.y + seat.h + 0.75, seat.at[1]]); assert.equal(sits(b.chain), 'plug:' + b.id, `${b.id}: the chain from inside`); assert.equal(sits(b.drain), 'drain:' + b.id, `${b.id}: the plug from inside`);
    for (let X = x - 0.7; X < x + w + 0.7; X += 0.2) for (let Z = z - 0.7; Z < z + d + 0.7; Z += 0.2) {
      if (p.blocked(X, Z, b.y)) continue; const who = { body: { x: X, y: b.y, z: Z, vy: 0 }, rest: { seat: null } }, at = aims(who, [X, b.y + EYE, Z]); if (at(b.chain) === undefined) continue; places++;      // behind a wall
      assert.equal(at(b.chain), 'plug:' + b.id, `${b.id}: the chain from ${X.toFixed(1)}, ${Z.toFixed(1)}`); assert.equal(at([b.hand[0], b.hand[1] + 0.1, b.hand[2]]), 'tap:' + b.id); if (at(water) === 'drain:' + b.id) down++;
    }
    assert(places > 5 && down > places * 0.6, `${b.id}: the drain is found from ${down} of ${places} places, ${full ? 'full' : 'empty'}`);
  }
  baths.list.forEach(b => { b.level = 1; });
}
console.log(`things: ${moving.ids().length} moving pieces, ${taps.list.length} taps, ${toilets.list.length} toilets, ${baths.list.length} tubs, ${cupboards.list.length} cupboards and drawers, the stove, the fire and the candles do what they say`);
