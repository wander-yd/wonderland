// node tests/together.mjs : a hold belongs to the two who hold hands, not to the way you look, sit or lie.
// Standing you turn all the way round and the other one stays where they are; through your own eyes you see them while you walk; they stay when you only look on, when you lie down on the soft floor or in bed, and side by side on the edge of every bed, and from there face to face in it.
import assert from 'node:assert/strict';
import { THREE } from './setup/plain.mjs';
const { wholeWorld } = await import('../tools/world.mjs'), { upstairs } = await import('../src/room/shapes-of.js'), { createPlayer } = await import('../src/player.js'), { createCamera } = await import('../src/camera.js'), { createRest } = await import('../src/rest.js'), { seats, FLOOR_Y } = await import('../src/layout.js');
const { createLife } = await import('../src/life/life.js'), { createHabits, HABITS } = await import('../src/life/habits.js'), { RESIDENTS: PEOPLE } = await import('../src/people/all.js'), { createPlace } = await import('../src/place.js'), { createCast } = await import('../src/cast.js'), { edges, beside, shared } = await import('../src/bedside.js'), { createSitting } = await import('../src/sitting.js'), { groundOf } = await import('../src/people/ground.js');
let seed = 7; const random = Math.random = () => { let t = (seed = (seed + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// node tests/together.mjs turn : only that part, by name or number.
const PARTS = ['beds', 'turn', 'walk', 'look', 'lie', 'bed', 'share', 'hold-lotus', 'hold-daisy', 'hold-metachan'], only = PARTS[process.argv[2]] ?? process.argv[2], part = (name, f) => !only || only === name ? f() : null;

// ---- Every bed in every look has two places on its edge, on the bed, with a floor in front of them, and one beside whoever lies there.
const LOOKS = { room: ['study', 'water', 'snow'], daisy: ['boxbed', 'den', 'window'], meta: ['halo', 'orbit', 'maple'], bedroom: ['cabin', 'maps'] }, looks = {};
for (const [d, list] of Object.entries(LOOKS)) for (const n of list) looks[n] = await import(`../src/${d}/${n}.js`);
for (const n of ['lounge']) looks[n] = await import(`../src/game/${n}.js`);
part('beds', () => {
  const none = []; let n = 0;
  for (const [name, look] of Object.entries(looks)) for (const s of upstairs(look.seats ?? []).filter(s => s.pose === 'lie' && !s.pad && !s.flat)) {
    const f = s.f ?? 1, world = wholeWorld([look]), player = createPlayer(world, { x: s.at[0], y: FLOOR_Y[f], z: s.at[1] }, 'you'), bed = { ...s, f }, two = edges(world, player, bed), one = beside(world, player, bed); n++;
    if (two.length !== 2 || !one) { none.push(name); continue; }
    const apart = Math.hypot(two[0].at[0] - two[1].at[0], two[0].at[1] - two[1].at[1]); assert(apart > 0.5 && apart < 0.75, `${name}: ${apart.toFixed(2)} m apart`); assert(two[0].pair === two[1] && two[1].pair === two[0]);
    // Two of any height have room to lie in it together, and one so broad that they don't get none.
    groundOf(world); const mate = { x: two[0].at[0], z: two[0].at[1] }, of = sizes => { let p; for (let i = 0; i < 2000 && p === undefined; i++) p = shared(world, player, bed, sizes, mate); return p; }; for (const sizes of [[1, 1], [1.05, 0.9], [0.9, 1.05]]) { const p = of(sizes); assert(p?.you.pair === p?.them && p.you.beside === -p.them.beside, `${name}: no room for two in the bed`); assert(Math.hypot(p.them.at[0] - mate.x, p.them.at[1] - mate.z) < Math.hypot(p.you.at[0] - mate.x, p.you.at[1] - mate.z) + 0.01, `${name}: they climb over you`); } assert.equal(of([4, 4]), null);
    for (const q of [...two, one]) { const x = q.at[0] + Math.sin(q.facing) * 0.36, z = q.at[1] + Math.cos(q.facing) * 0.36; assert(!player.solid(x, z, FLOOR_Y[f], 0.24, 1.5, 0.12), `${name}: no room for the legs before the edge of the bed`); }
  }
  console.log(`${n} beds, no edge to sit on: ${none.join(', ') || 'none'}`); assert(!none.length, `no place on the edge of the bed: ${none.join(', ')}`);
});

const mine = ['study', 'boxbed', 'halo', 'lounge', 'cabin'].map(n => looks[n]), world = wholeWorld(mine); seats.push(...upstairs(looks.lounge.seats)); for (const n of ['study', 'boxbed', 'halo', 'cabin']) for (const s of upstairs(looks[n].seats ?? [])) if (!seats.includes(s)) seats.push(s);
const lens = new THREE.PerspectiveCamera(62, 1, 0.06, 150), scene = new THREE.Scene(), tracer = { lamp: () => 0.1, cast: () => ({ t: 0 }) }, player = createPlayer(world, undefined, 'you'), camera = createCamera(lens, world), rest = createRest(world, player, camera), common = { scene, lens, tracer, world };
const places = Object.fromEntries(PEOPLE.filter(p => p.place).map(p => [p.id, createPlace(world, p.place, p.id)])), homes = Object.fromEntries(await Promise.all(PEOPLE.map(async p => [p.id, await p.home({ ...common, player, place: places[p.id] })]))); homes.lotus.settle(looks.study); homes.metachan.settle(looks.halo);
const cast = createCast({ world, player, camera, rest, scene, quality: { follow: f => f('high') } }); for (const p of PEOPLE) cast.add({ id: p.id, zh: p.zh, eye: p.eye, home: Promise.resolve(homes[p.id]), place: places[p.id] }); cast.add({ id: 'observer', bodiless: true, load: async () => ({ group: new THREE.Group(), motion: null, update() {}, detail() {} }) });
const life = createLife({ world, player, rest, cast, people: PEOPLE.map(p => ({ id: p.id, zh: p.zh, home: () => homes[p.id], place: places[p.id] })), habits: createHabits(), random }); cast.house = { take: id => life.take(id), stay: (id, was) => life.stay(id, was), get holds() { return life.holds; } }; await new Promise(f => setTimeout(f, 50));
const by = id => life.all.find(r => r.id === id); let go = { x: 0, z: 0 }, first = false;
function tick(dt = 1 / 30) {
  const seated = rest.update(dt, Math.hypot(go.x, go.z) > 0.2, go); if (!seated) player.update(dt, go.x, go.z, !!go.run, life.pace(!!go.run)); player.looks = first ? camera.yaw + Math.PI : undefined; life.update(dt, { eyes: 1.5 });
  for (const id in homes) if (cast.who !== id) homes[id].update(dt, player, 1.5, life.watch(id)); cast.update(dt, { seen: true, who: life.eyes, felt: { sum: new THREE.Color(1, 1, 1), dir: new THREE.Vector3(0, 1, 0) }, eye: lens.position }); life.after(dt);
}
const run = (s, stop = () => false) => { for (let t = 0; t < s; t += 1 / 30) { tick(); if (stop()) return true; } return false; };
const palm = (id, s) => { const m = homes[id].motion, o = m.rig.bones['hand' + s]; m.rig.group.updateMatrixWorld(true); return o.localToWorld(new THREE.Vector3(0, -0.075 * m.size, 0)); }, gap = (a, b) => Math.min(...['LL', 'LR', 'RL', 'RR'].map(([s, o]) => palm(a, s).distanceTo(palm(b, o)))) * 100;
for (const id in HABITS) life.habits.choose(id, 'calm');
// Takes this one's hand, both on their feet at x, z.
function take(id, x, z, y = 0, facing = 0) {
  if (life.holding) life.hand(); if (rest.seat) rest.leave(); run(0.2); const r = by(id); for (const o of life.all) if (o !== r) o.next = 600; first = false; Object.assign(player, { x, y, z, facing, vx: 0, vz: 0, vy: 0 }); go = { x: 0, z: 0 };
  if (!r.abroad) { life.pick(id); r.run?.return(); homes[id].rise(true); run(9, () => homes[id].up); homes[id].roam(true); r.place?.empty(true); r.abroad = true; } if (r.rest.seat) { r.rest.seat.taken = null; Object.assign(r.rest, { seat: null, share: 0, up: false }); } r.run?.return(); r.run = null; r.state = 'idle'; const [bx, bz] = [0, Math.PI, Math.PI / 2, -Math.PI / 2, 0.8, -0.8].map(w => [x + Math.cos(facing + w) * 0.7, z - Math.sin(facing + w) * 0.7]).find(([a, b]) => life.nav.free(a, y, b)) ?? [x, z]; Object.assign(r.body, { x: bx, y, z: bz, facing, vx: 0, vz: 0 }); life.pick(id); tick(); life.pick(id); assert.equal(life.near?.id, id); life.hand(); assert(run(14, () => life.holding?.on), `${id} does not take your hand`); run(1.5); return r;
}
const others = ['lotus', 'daisy', 'metachan'];

part('turn', () => {
  for (const eyes of [false, true]) for (const id of others) for (const way of [1, -1]) {
    const r = take(id, 14.3, 9.6), at = [r.body.x, r.body.z]; first = eyes; camera.yaw = player.facing + Math.PI; run(1); let went = 0, worst = [0, 0], sum = 0, n = 0;
    for (let k = 1; k <= 12; k++) { for (let i = 0; i < 6; i++) { player.facing += way * Math.PI / 36; camera.yaw += way * Math.PI / 36; tick(); } run(1.2); went = Math.max(went, Math.hypot(r.body.x - at[0], r.body.z - at[1])); const g = gap('wander', id), hands = () => ['wander', id].flatMap(k => ['L', 'R'].map(s => palm(k, s))), was = hands(); tick(); const jump = Math.max(...hands().map((p, i) => p.distanceTo(was[i]))); assert(jump < 0.01, `${id}, at ${k * 30} degrees: nobody moves, and a hand jumps ${(jump * 100).toFixed(1)} cm from one picture to the next`); sum += g; n++; if (g > worst[0]) worst = [g, k * 30]; }
    console.log(`${id}, you turn all the way ${way > 0 ? 'left' : 'right'}${eyes ? ' through your own eyes' : ''}: goes ${(went * 100).toFixed(0)} cm, palms ${(sum / n).toFixed(1)} cm apart, at most ${worst[0].toFixed(1)} at ${worst[1]} degrees`); assert(life.holding?.on, 'the hand is let go'); assert(went < 0.03, `${id} moves when you turn`); assert(worst[0] < 4, 'the hands do not stay together');
  }
  // A slow turn: hands that change sides go there, they don't jump.
  const r = take('lotus', 14.3, 9.6), at = () => palm('lotus', 'R'); let old = at(), most = 0; for (let i = 0; i < 150; i++) { player.facing += Math.PI / 72; tick(); const now = at(); most = Math.max(most, now.distanceTo(old)); old = now; } console.log(`turning slowly, her hand moves at most ${(most * 100).toFixed(0)} cm from one picture to the next`); assert(most < 0.14 && r.state === 'with', 'the held hand jumps');
});
part('walk', () => {
  for (const id of others) {
    const r = take(id, 10.4, 10.4, 0, Math.PI / 2); first = true; camera.yaw = player.facing + Math.PI; go = { x: 1, z: 0 }; run(1); let seen = 0, n = 0; run(1.4, () => { const x = r.body.x - player.x, z = r.body.z - player.z, off = Math.abs(Math.atan2(z, x)); n++; if (off - Math.asin(0.2 / Math.hypot(x, z)) < 40 * Math.PI / 180) seen++; return false; }); go = { x: 0, z: 0 };
    const x = r.body.x - player.x, z = r.body.z - player.z; console.log(`${id} walks ahead of your shoulder ${(seen / n * 100).toFixed(0)}% of the time, ${(Math.atan2(Math.abs(z), x) * 57.3).toFixed(0)} degrees to the side at the end`); assert(seen / n > 0.8, 'you don\'t see them while you walk');
    // Your palm is below, so that your sleeve doesn't hide their hand from you.
    const palmUp = Math.max(...['L', 'R'].map(q => { const m = homes.wander.motion.rig.bones['hand' + q]; return Math.min(...['L', 'R'].map(o => palm('wander', q).distanceTo(palm(id, o)))) < 0.1 ? homes[id].motion.rig.bones['hand' + (palm(id, 'L').distanceTo(palm('wander', q)) < palm(id, 'R').distanceTo(palm('wander', q)) ? 'L' : 'R')].getWorldPosition(new THREE.Vector3()).y - m.getWorldPosition(new THREE.Vector3()).y : -1; })); console.log(`   their wrist is ${(palmUp * 100).toFixed(1)} cm above yours`); assert(palmUp > 0.01, 'your sleeve hides their hand');
  }
});
// Walking and running, with sudden starts, sharp turns, round the furniture, through doors, up and down the stairs and outdoors: the hands stay together. Only while they change sides may the palms part, for a moment.
for (const id of others) for (const [how, fast, eyes] of [['walk', false, false], ['run', true, false], ['run, own eyes', true, true]]) part(`hold-${id}`, () => {
  let n, off, now, long, far, lost; const r = by(id);
  const step = () => { tick(); n++; const on = life.holding?.on, apart = !on || gap('wander', id) > 12; if (!on) lost++; now = apart ? now + 1 : 0; off += apart; long = Math.max(long, now); far = Math.max(far, Math.hypot(r.body.x - player.x, r.body.z - player.z)); };
  const still = s => { go = { x: 0, z: 0 }; for (let t = 0; t < s; t += 1 / 30) step(); };
  const to = (x, z) => { for (let t = 0; t < 8; t += 1 / 30) { const dx = x - player.x, dz = z - player.z, d = Math.hypot(dx, dz); if (d < 0.15) return; go = { x: dx / d, z: dz / d, run: fast }; if (eyes) { const a = Math.atan2(dx, dz) + Math.PI - camera.yaw; camera.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * 0.25; } step(); } assert.fail(`you don't get to ${x}, ${z}`); };
  const path = (x, y, z) => { for (const p of life.nav.way(player, { x, y, z }, { near: 0.1 })) to(p.x, p.z); };
  const ways = {
    'sudden starts': [[9.2, 10.4], () => { for (let i = 0; i < 2; i++) { to(12.6, 10.4); still(0.7); to(9.2, 10.4); still(0.7); } }],
    'sharp turns': [[13.3, 9.6], () => { for (const [x, z] of [[15.3, 9.6], [15.3, 10.8], [13.3, 10.8], [13.3, 9.4], [15.3, 10.8], [13.3, 10.8], [15.3, 9.5]]) to(x, z); }],
    furniture: [[14.3, 9.6], () => { path(12.2, 0, 7.5); path(14.6, 0, 2.6); path(8.6, 0, 10.4); }],
    doors: [[8.6, 10.4], () => { path(2.2, 0, 10.2); path(9.2, 0, 10.4); path(2.5, 0, 2.6); path(10.4, 0, 5); }],
    stairs: [[10.4, 5], () => { path(11.4, 0, 5.2); path(7.6, 3, 1.7); path(11.4, 0, 5.2); }],
    outdoors: [[6, 15], () => { for (const [x, z] of [[8, 16], [8, 20], [4, 18], [6, 15]]) path(x, player.y, z); }],
  };
  for (const [name, [[x, z], walk]] of Object.entries(ways)) {
    take(id, x, z, 0, Math.PI / 2); first = eyes; camera.yaw = player.facing + Math.PI; run(0.3); n = off = now = long = far = lost = 0; walk(); still(0.5);
    const text = `${id}, ${how}, ${name}: palms apart ${(off / n * 100).toFixed(0)}% of the time, ${(long / 30).toFixed(1)} s at a stretch, let go ${(lost / 30).toFixed(1)} s, at most ${far.toFixed(2)} m between you`; console.log(text); assert(long <= 12 && off / n < 0.16 && lost <= 3 && far < 1.15, text);
  }
});
if (!only || only === 'look') {
  for (const id of others) {
    let r = take(id, 14.3, 9.6); const at = [r.body.x, r.body.z], here = [player.x, player.z]; assert(await cast.play('observer', true)); Object.assign(player, { x: -29, y: 0, z: -31 }); let away = 0; run(20, () => { away = Math.max(away, Math.hypot(r.body.x - at[0], r.body.z - at[1]), Math.hypot(by('wander').body.x - here[0], by('wander').body.z - here[1])); return false; });
    const g = gap('wander', id); assert(life.holds, `${id} walks off when you only look on`); assert.equal(life.holding, null); assert(away < 0.05 && g < 6, `apart by ${away} m, palms ${g} cm`); await cast.play('wander'); run(1); assert(life.holding?.on && life.holding.id === id, `${id} lets go when you are back`); assert(Math.hypot(r.body.x - at[0], r.body.z - at[1]) < 0.1); console.log(`${id} stays while you only look on for 20 s, palms ${g.toFixed(1)} cm apart, and is still there afterwards`);
    if (id === 'daisy') { cast.add({ id: 'guest', zh: '客人', load: async () => ({ group: new THREE.Group(), motion: null, update() {} }) }); await cast.play('guest'); run(1); assert(!life.holds, 'you became somebody else, and the hand is still held'); await cast.play('wander'); run(0.5); }
    if (id === 'lotus') { await cast.play('observer', true); run(1); await cast.play('daisy'); run(1); assert(!life.holds, 'a hand is held by somebody you are not'); await cast.play('wander'); run(0.5); }
  }
}
part('lie', () => {
  const pad = seats.find(s => s.pad && !s.lent && s.f === 0); assert(pad); const [x0, z0, x1, z1] = pad.pad;
  for (const id of others) {
    const r = take(id, (x0 + x1) / 2, (z0 + z1) / 2); assert(rest.sit(pad), 'no soft floor'); run(30, () => r.rest.seat && r.rest.share === 1); run(2.5); const g = gap('wander', id); console.log(`you lie on the soft floor: ${id} ${r.rest.seat?.pose ?? r.state}, palms ${g.toFixed(1)} cm apart`); assert(life.holding?.on && r.rest.seat && rest.seat, `${id} walks off when you lie down`); assert(g < 7);
    go = { x: 1, z: 0 }; run(1.5); go = { x: 0, z: 0 }; run(12, () => !r.rest.seat); run(25, () => r.rest.seat && r.rest.share === 1); run(1); assert(life.holding, 'rolling over lets go'); console.log(`   after you roll over: ${r.rest.seat?.pose ?? r.state}, ${gap('wander', id).toFixed(1)} cm`); rest.stand(); run(14, () => !rest.seat && !r.rest.seat && life.holding?.on); assert(life.holding?.on, `${id} does not get up with you`);
  }
});
part('bed', () => {
  for (const [name, id] of [['study', 'daisy'], ['boxbed', 'lotus'], ['halo', 'metachan'], ['cabin', 'lotus'], ['study', 'metachan']]) {
    const bed = seats.find(s => s.pose === 'lie' && upstairsOf(name).some(q => q.at[0] === s.at[0] && q.at[1] === s.at[1])), y = FLOOR_Y[bed.f], two = edges(world, player, bed); assert(two.length, name); const s0 = two[0]; let put = null; for (let far = 0.5; far < 1.6 && !put; far += 0.1) for (const w of [0, 0.4, -0.4, 0.8, -0.8]) { const x = s0.at[0] + Math.sin(s0.facing + w) * far, z = s0.at[1] + Math.cos(s0.facing + w) * far; if (life.nav.free(x, y, z)) { put = [x, z]; break; } } assert(put, `${name}: nowhere to stand`);
    const r = take(id, ...put, y, s0.facing); const [a, b] = edges(world, player, bed); assert(rest.sit(a)); run(25, () => r.rest.seat && r.rest.share === 1); run(2); let g = gap('wander', id); console.log(`${name}: on the edge with ${id}: ${r.rest.seat ? 'sits' : r.state}, palms ${g.toFixed(1)} cm apart`); assert(r.rest.seat === b || r.rest.seat?.bed === bed, `${id} does not sit down beside you on the bed`); assert(life.holding?.on && g < 7);
    assert(rest.then(bed)); run(4, () => rest.seat === bed && rest.share === 1); assert.equal(rest.seat, bed, 'you don\'t get from the edge into bed'); run(25, () => r.rest.seat && r.rest.share === 1 && rest.share === 1); run(2.5); g = gap('wander', id); console.log(`   then you lie down: ${id} ${r.rest.seat?.pose ?? r.state}, palms ${g.toFixed(1)} cm apart`); assert(life.holding?.on && r.rest.seat, `${id} walks off when you lie down`); assert(g < 9);
    life.hand(); rest.stand(); run(6, () => !rest.seat && !r.rest.seat); run(1); assert(!seats.some(s => s.lent && !life.all.some(q => q.rest.seat === s)), 'a borrowed place is left in the list of seats');
  }
});
// From the edge of the bed into it, as with F: both lie down in the one bed, face to face, their upper hands in each other between them, the arms clear of the other one's body; up again, and nothing borrowed is left.
const sitting = createSitting({ rest, player, world, sound: { sit() {} }, held: () => life.held, place: s => life.placeIn(s) }), ANGLE = 180 / Math.PI;
await part('share', async () => {
  for (const [name, id] of [['study', 'daisy'], ['boxbed', 'lotus'], ['halo', 'metachan'], ['cabin', 'lotus'], ['study', 'metachan'], ['halo', 'daisy']]) {
    const bed = seats.find(s => s.pose === 'lie' && !s.lent && upstairsOf(name).some(q => q.at[0] === s.at[0] && q.at[1] === s.at[1])), y = FLOOR_Y[bed.f], [s0] = edges(world, player, bed); let put = null; for (let far = 0.5; far < 1.6 && !put; far += 0.1) for (const w of [0, 0.4, -0.4, 0.8, -0.8]) { const x = s0.at[0] + Math.sin(s0.facing + w) * far, z = s0.at[1] + Math.cos(s0.facing + w) * far; if (life.nav.free(x, y, z)) { put = [x, z]; break; } } assert(put, `${name}: nowhere to stand`);
    const r = take(id, ...put, y, s0.facing); sitting.toggle(edges(world, player, bed)[0]); run(25, () => r.rest.seat && r.rest.share === 1); run(1); assert.equal(sitting.up()?.id, 'lie', `${name}: no way into bed`); sitting.up().use();
    run(25, () => rest.seat?.pose === 'lie' && r.rest.seat?.pose === 'lie' && r.rest.share === 1 && rest.share === 1); const mine = homes.wander.motion, its = homes[id].motion, where = `${name}, with ${id}`; assert(rest.seat?.beside && r.rest.seat === rest.seat.pair, `${where}: ${r.rest.seat?.pose ?? r.state} instead of sharing the bed`); assert.equal(sitting.up()?.id, 'up');
    run(6, () => mine.lie.w === 1 && its.lie.w === 1); run(1.5); assert(life.holding?.on, `${where}: the hand is let go`); for (const m of [mine, its]) m.rig.group.updateMatrixWorld(true); const g = gap('wander', id);
    const at = (m, n, v = [0, 0, 0]) => m.rig.bones[n].localToWorld(new THREE.Vector3(...v)), face = m => at(m, 'head', [0, 0.09 * m.size, 0]), looks = (m, o) => at(m, 'head', [0, 0, 1]).sub(at(m, 'head')).angleTo(face(o).sub(face(m))) * ANGLE, apart = face(mine).distanceTo(face(its));
    const bent = Math.max(...['L', 'R'].flatMap(s => [mine, its].map(m => [m, s])).filter(([m, s]) => (m === mine) === (rest.seat.beside > 0) ? s === 'R' : s === 'L').map(([m, s]) => at(m, 'hand' + s).sub(at(m, 'lowerArm' + s)).angleTo(palm(m === mine ? 'wander' : id, s).sub(at(m, 'hand' + s))) * ANGLE));
    let deep = -9, what = ''; for (const [m, o] of [[mine, its], [its, mine]]) for (const s of 'LR') for (const [from, to] of [['upperArm', 'lowerArm'], ['lowerArm', 'hand']]) for (let i = 0; i <= 8; i++) { const p = at(m, from + s).lerp(at(m, to + s), i / 8), line = [at(o, 'hips'), at(o, 'chest')]; for (let j = 0; j <= 8; j++) for (const [q, wide] of [[line[0].clone().lerp(line[1], j / 8), 0.13], [face(o), 0.12]]) { const d = wide * o.size - p.distanceTo(q); if (d > deep) { deep = d; what = from + s; } } }
    console.log(`${where}: heads ${apart.toFixed(2)} m apart, looking ${looks(mine, its).toFixed(0)} and ${looks(its, mine).toFixed(0)} degrees past each other, palms ${g.toFixed(1)} cm apart, wrists bent ${bent.toFixed(0)} degrees, arms ${(deep * 100).toFixed(1)} cm into the other one (${what})`);
    assert(apart > 0.28 && apart < 0.95 && looks(mine, its) < 25 && looks(its, mine) < 25, `${where}: they don't lie face to face`); assert(g < 4 && bent < 75, `${where}: the hands don't meet, or a wrist is broken`); assert(deep < 0.03, `${where}: an arm goes into the other one`);
    if (name === 'cabin') { const were = [rest.seat, r.rest.seat]; assert(await cast.play('observer', true)); run(4); assert(life.holds && r.rest.seat === were[1], `${where}: they get up when you only look on`); await cast.play('wander'); run(2); assert(life.holding?.on && rest.seat === were[0] && r.rest.seat === were[1], `${where}: not as before when you are back`); }
    rest.stand(); run(14, () => !rest.seat && !r.rest.seat && life.holding?.on); assert(life.holding?.on, `${where}: they don't get up with you`); life.hand(); run(1); assert(!seats.some(s => s.lent && !life.all.some(q => q.rest.seat === s)), 'a borrowed place is left in the list of seats');
  }
});
function upstairsOf(n) { return looks[n].seats ?? []; }
process.exit(0);
