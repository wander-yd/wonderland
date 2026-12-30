// node tests/cast.mjs : being someone else, without drawing.
// Everyone walks, climbs the real stairs and uses every seat as Wander does. Wander's own place is free for him, and
// changing over puts the right one at home, leaves you standing somewhere sensible, and is remembered.
import assert from 'node:assert/strict';
import { THREE, kept } from './setup/plain.mjs';
const { buildWorld } = await import('../src/world.js'), { createPlayer } = await import('../src/player.js'), { seats, FLOOR_Y } = await import('../src/layout.js'), { createRest, seatNear } = await import('../src/rest.js'), { createCamera } = await import('../src/camera.js');
const { groundOf } = await import('../src/people/ground.js'), { createSeating, createPlace } = await import('../src/place.js'), { createCast } = await import('../src/cast.js'), { createLotus } = await import('../src/lotus/lotus.js'), { createDaisy } = await import('../src/daisy-home/daisy.js'), { createMetachan } = await import('../src/metachan/metachan.js');
const { default: wander } = await import('../src/wander/person.js'), P = wander.place, { SPOTS } = await import('../src/lumo/mind.js'), { createAir } = await import('../src/lumo/air.js');

const world = buildWorld(), lens = { position: { set() {} }, lookAt() {} };
for (const [name, tall, make] of [['Lotus', 1.58, g => createLotus(g, 1)], ['Lotus in her gown', 1.58, g => createLotus(g, 1, { outfit: 'gown' })], ['Daisy', 1.6, g => createDaisy(g, 1)], ['Metachan', 1.75, g => createMetachan(g, 1)]]) {
  const her = await make(groundOf(world)), p = createPlayer(world), cam = createCamera(lens, world), rest = createRest(world, p, cam), seating = createSeating(world), names = ['head', 'hips', 'handL', 'handR', 'footL', 'footR'], where = n => her.bones[n].getWorldPosition(new THREE.Vector3());
  let before = null, planted = {}, worst = { slide: 0, jump: 0 };
  const step = () => {
    her.update(1 / 60, null, { player: p, seating: seating(rest) }); her.group.updateMatrixWorld(true); const now = Object.fromEntries(names.map(n => [n, where(n)]));
    for (const n of names) { assert(Number.isFinite(now[n].x + now[n].y + now[n].z), `${name}: ${n} is nowhere`); if (before) worst.jump = Math.max(worst.jump, now[n].distanceTo(before[n]) * 60); } before = now;
    if (!rest.seat) for (const s of 'LR') { const F = her.motion.feet[s]; if (F.air) { planted[s] = null; continue; } if (planted[s]) worst.slide = Math.max(worst.slide, Math.hypot(F.p.x - planted[s].x, F.p.z - planted[s].z)); planted[s] = F.p.clone(); } else planted = {};
  };
  const to = (x, y, z, facing) => { Object.assign(p, { x, y, z, facing, vx: 0, vz: 0, speed: 0 }); for (let i = 0; i < 5; i++) her.update(1 / 60, null, { player: p, seating: null }); before = null; planted = {}; };
  const go = (tx, tz, run) => { for (let n = 0, d; (d = Math.hypot(tx - p.x, tz - p.z)) > 0.12; n++) { assert(n < 1500, `${name} is stuck on the way to ${tx}, ${tz}`); p.update(1 / 60, (tx - p.x) / d, (tz - p.z) / d, run); step(); } };
  to(11.4, 0, 5.2, Math.PI); go(11.4, 1.7); go(9, 1.7); go(7.6, 1.7); assert(p.y > 2.9 && where('hips').y > 3.6, `${name} is not upstairs`); go(11.4, 1.7); go(11.4, 5.2, true); assert(p.y < 0.1);
  for (let i = 0; i < 40; i++) { p.update(1 / 60, 0, 0, false); step(); } assert(Math.abs(where('hips').x - p.x) < 0.15 && Math.abs(where('hips').z - p.z) < 0.15, `${name} is not where you are`);
  const head = where('head').y; assert(head > tall * 0.8 && head < tall + 0.08, `${name}: the head starts at ${head.toFixed(2)} m`);
  assert(worst.slide < 0.002 && worst.jump < 20, `${name}: slides ${worst.slide}, jumps ${worst.jump}`); console.log(`${name}: walks, runs and climbs the stairs, slide ${(worst.slide * 1000).toFixed(1)} mm, fastest ${worst.jump.toFixed(1)} m/s`); worst.jump = 0;
  for (const s of seats) {
    const y = FLOOR_Y[s.f]; to(s.at[0] + Math.sin(s.facing) * 0.6, y, s.at[1] + Math.cos(s.facing) * 0.6, s.facing + 2); const run = t => { for (let i = 0; i < t * 60; i++) { rest.update(1 / 60, false); step(); } };
    rest.sit(s); run(2); const hips = where('hips'), top = where('head'); assert(Math.abs(hips.y - y - s.h - 0.13) < 0.1 && Math.hypot(hips.x - s.at[0], hips.z - s.at[1]) < 0.8, `${name} on ${s.zh}: hips ${(hips.y - y).toFixed(2)} over the floor`);
    assert(s.pose === 'lie' ? Math.abs(top.y - hips.y) < 0.25 : top.y - hips.y > 0.4, `${name} on ${s.zh}`); if (s.pose === 'sit') for (const n of ['upperLegL', 'upperLegR']) assert(new THREE.Vector3().setFromMatrixColumn(her.bones[n].matrixWorld, 2).y > -0.1, `${name} on ${s.zh}: the thigh is turned round`);
    rest.stand(); run(1.5); assert(!rest.seat && where('hips').y > y + 0.7, `${name} did not get up from ${s.zh}`);
  }
  assert(worst.jump < 16, `${name} jumps on a seat: ${worst.jump}`); console.log(`${name}: all ${seats.length} seats, fastest ${worst.jump.toFixed(1)} m/s`);
}

// Wander's place: not in anyone's way, and given back while you are him.
const all = seats.length, order = [...seats], place = createPlace(world, P, 'wander'), its = place.block;
assert(seats.length === all - 1 && !seats.includes(place.seat) && world.solids.includes(its));
const air = createAir(world); for (const s of SPOTS) assert(air.free(s.at[0], s.at[1] + (s.land ? 0.79 : 0), s.at[2]), `Lumo can't get to ${s.id}`);
{ const p = createPlayer(world), G = 0.1, key = (i, j) => i + j * 1000, list = [[Math.round(p.x / G), Math.round(p.z / G)]], seen = new Set(list.map(q => key(...q))), found = new Set();
  for (const [i, j] of list) { const s = seatNear(world, { x: i * G, y: 0, z: j * G }); if (s) found.add(s); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, z = j + b; if (seen.has(key(x, z)) || x < 52 || x > 119 || z < 31 || z > 118 || p.blocked(x * G, z * G, 0)) continue; seen.add(key(x, z)); list.push([x, z]); } }
  assert(seats.filter(s => !s.f && s.zh === '沙發').every(s => found.has(s)), 'a sofa can no longer be reached'); }
place.free(); place.free(); assert.deepEqual(seats, order); assert(!world.blocks.includes(its) && !world.solids.includes(its)); place.keep(); console.log("Wander's place: out of everyone's way, and given back");

// He sits there, looks at you from close by, gets up and sits again.
{ const tracer = { lamp: () => 0.1, cast: () => ({ t: 0 }) }, eye = new THREE.PerspectiveCamera(60, 1, 0.1, 100); eye.position.set(9.5, 1.5, 6.5); eye.lookAt(9.5, 0.9, 9.3);
  const h = await wander.home({ scene: new THREE.Scene(), lens: eye, tracer, world, place }), hips = () => h.him.bones.hips.getWorldPosition(new THREE.Vector3()), you = { x: 10.6, y: 0, z: 7.6 }, run = t => { for (let i = 0; i < t * 60; i++) h.update(1 / 60, you, 1.5); };
  h.away(false); run(1); assert(h.share === 1 && Math.abs(hips().y - 0.6) < 0.1 && Math.hypot(hips().x - P.x, hips().z - P.z) < 0.3, 'he is not on his seat'); assert(Math.abs(h.him.gaze.yaw) > 0.2, 'he does not look at you');
  h.seat(false); run(3.5); assert(hips().y > 0.8 && h.share === 0); h.seat(true); run(3.5); assert(h.share === 1); console.log('Wander at home: sits, looks at you, gets up and sits down again'); kept.clear(); }

// Changing over.
{ const player = createPlayer(world), camera = createCamera(lens, world), rest = createRest(world, player, camera), scene = new THREE.Scene(), quality = { follow: f => f('high') }, log = [];
  const body = (id, spot = null) => ({ out: null, away(on) { this.out = on; }, spot: () => spot, play() { log.push(id); } }), w = body('wander', { x: P.x, y: 0, z: P.z - P.step, facing: Math.PI }), l = body('lotus', { x: 3.2, y: 3, z: 9.66, facing: 0 }), start = () => createCast({ world, player, camera, rest, scene, quality });
  const fill = c => { c.add({ id: 'wander', zh: 'Wander', eye: 1.5, home: Promise.resolve(w), place }); c.add({ id: 'lotus', zh: 'Lotus', eye: 1.42, home: Promise.resolve(l) }); }, settled = () => new Promise(r => setTimeout(r));
  let c = start(); fill(c); await settled(); assert(c.who === 'wander' && w.out === true && l.out === false && !world.blocks.includes(its));
  rest.sit(seats.find(s => s.zh === '床')); assert(await c.play('lotus')); assert(!rest.seat && l.out === true && w.out === false && world.blocks.includes(its) && camera.eye === 1.42 && player.y > 2.9 && Math.hypot(player.x - 3.2, player.z - 9.66) < 1 && !player.blocked(player.x, player.z, player.y)); c.update(0.1, {}); assert.deepEqual(log, ['lotus']);
  c = start(); fill(c); await settled(); assert(c.who === 'lotus' && l.out && w.out === false && world.blocks.includes(its), 'you are not remembered');
  // A guest: stays where you were, can fail to come, and goes home for good.
  let gone = 0; const group = new THREE.Group(), at = { x: player.x, z: player.z }; c.add({ id: 'guest', zh: 'Guest', load: async () => ({ group, eye: 1.3, update() {}, detail() {} }) }); c.add({ id: 'broken', zh: 'Broken', load: async () => { gone++; throw Error('no file'); } });
  await assert.rejects(c.play('broken')); assert(c.who === 'lotus' && gone === 1); await assert.rejects(c.play('broken')); assert(gone === 2 && c.who === 'lotus');
  assert(await c.play('guest')); assert(l.out === false && group.parent === scene && camera.eye === 1.3 && Math.hypot(player.x - at.x, player.z - at.z) < 0.5); c.update(0.1, { seen: true }); assert(group.visible);
  // A new person: made when you become them, away as soon as you are somebody else, and only theirs is given another name.
  let made = 0; const n = { ...body('new-1'), gone() { log.push('gone'); } }; c.add({ id: 'new-1', zh: 'New', eye: 1.4, come: async () => { if (!made++) throw Error('no net'); return n; } }); await settled(); assert(!made && !c.list().find(p => p.id === 'new-1').lost); await assert.rejects(c.play('new-1')); assert(c.who === 'guest');
  assert(await c.play('new-1')); assert(n.out === true && camera.eye === 1.4 && !group.visible); c.rename('new-1', 'Newer'); assert(c.now.zh === 'Newer'); await c.play('lotus'); assert(n.out === false && l.out === true); await c.play('new-1'); assert(made === 2, 'made once'); await c.remove('new-1'); assert(c.who === 'wander' && log.at(-1) === 'gone' && !c.list().some(p => p.id === 'new-1')); await c.remove('lotus'); assert(c.list().some(p => p.id === 'lotus'), 'who lives here stays'); await c.play('guest');
  // Only looking on: nobody is listed or remembered for it, a guest stays as they were left, and you come back to that spot.
  c.add({ id: 'observer', bodiless: true, load: async () => ({ group: new THREE.Group(), update() {}, detail() {} }) }); const kept0 = kept.get('wonderland:who'), left = { x: player.x, z: player.z }; assert(await c.play('observer', true)); assert(c.now.bodiless && c.own === 'guest' && !c.list().some(p => p.id === 'observer') && kept.get('wonderland:who') === kept0);
  Object.assign(player, { x: -29, y: 0, z: -31 }); c.update(0.1, { seen: true }); assert(group.visible, 'the guest is gone'); assert(await c.play('guest')); assert(Math.hypot(player.x - left.x, player.z - left.z) < 0.5 && !c.now.waits); await c.play('observer', true); await c.play('lotus'); assert(!group.visible && c.own === 'lotus'); await c.play('guest');
  await c.remove('guest'); assert(c.who === 'wander' && !group.parent && w.out === true && !world.blocks.includes(its) && !c.list().some(p => p.id === 'guest')); console.log('changing over: the right ones are at home, you are remembered, guests come and go');
}
