// node tests/life.mjs [0..2] : everyone's life of their own, without drawing, in one set of looks of the three rooms.
// Everybody reaches every place and gets home again, lives through a long busy time without getting stuck, in a wall or on a taken seat,
// and does what you ask: waves, talks, hugs, follows you upstairs and sits down with you.
import assert from 'node:assert/strict';
import { THREE } from './setup/plain.mjs';
const { wholeWorld } = await import('../tools/world.mjs'), { upstairs } = await import('../src/room/shapes-of.js'), { createPlayer } = await import('../src/player.js'), { createCamera } = await import('../src/camera.js'), { createRest } = await import('../src/rest.js'), { seats, FLOOR_Y } = await import('../src/layout.js');
const { createLife, SPOTS } = await import('../src/life/life.js'), { createHabits, HABITS, MODES } = await import('../src/life/habits.js'), { ACTS, actsOf } = await import('../src/life/acts.js');
const { RESIDENTS: PEOPLE } = await import('../src/people/all.js'), { createPlace } = await import('../src/place.js');
let seed = +(process.argv[3] ?? 7); const random = () => { let t = (seed = (seed + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

const which = +(process.argv[2] ?? 0), names = [['study', 'water', 'snow'], ['boxbed', 'den', 'window'], ['halo', 'orbit', 'maple'], ['billiards', 'lounge', 'arcade'], ['maps', 'cabin', 'maps']].map(l => l[which]), looks = await Promise.all([import(`../src/room/${names[0]}.js`), import(`../src/daisy/${names[1]}.js`), import(`../src/meta/${names[2]}.js`), import(`../src/game/${names[3]}.js`), import(`../src/bedroom/${names[4]}.js`)]), tv = looks[3].TV; let on = 'game'; seats.push(...upstairs(looks[3].seats), ...upstairs(looks[4].seats));
const world = wholeWorld(looks);
const lens = new THREE.PerspectiveCamera(62, 1, 0.06, 150), scene = new THREE.Scene(), tracer = { lamp: () => 0.1, cast: () => ({ t: 0 }) }, player = createPlayer(world, undefined, 'you'), camera = createCamera(lens, world), rest = createRest(world, player, camera), common = { scene, lens, tracer, world };
const places = Object.fromEntries(PEOPLE.filter(p => p.place).map(p => [p.id, createPlace(world, p.place, p.id)])), { wander: wandersPlace, daisy: daisysPlace } = places, homes = Object.fromEntries(await Promise.all(PEOPLE.map(async p => [p.id, await p.home({ ...common, player, place: places[p.id] })])));
homes.lotus.settle(looks[0]); homes.metachan.settle(looks[2]); homes.wander.away(false); homes.daisy.away(false);
let bodiless = false; const cast = { who: 'wander', get now() { return { here: homes[this.who], eye: 1.5, bodiless }; } }, habits = createHabits(), far = new THREE.PerspectiveCamera(20, 1, 0.1, 5); far.position.set(300, 50, 300); far.lookAt(400, 90, 400);
const life = createLife({ world, player, rest, cast, people: PEOPLE.map(p => ({ id: p.id, zh: p.zh, home: () => homes[p.id], place: places[p.id] })), habits, lens: far, random, whim: Math.random, screen: () => tv && on !== 'off' ? { mode: on, at: tv.at } : null });
const by = id => life.all.find(r => r.id === id), others = () => life.all.filter(r => r.id !== cast.who); wandersPlace.free(); homes.wander.away(true);
let go = { x: 0, z: 0 }, time = 0; const inSolid = b => world.solids.some(s => b.x + 0.2 > s.x0 && b.x - 0.2 < s.x1 && b.z + 0.2 > s.z0 && b.z - 0.2 < s.z1 && s.y1 > b.y + 0.36 && s.y0 < b.y + 1.6);
function tick(dt = 1 / 30, draw = false) {
  time += dt; const seated = rest.update(dt, Math.hypot(go.x, go.z) > 0.2); if (!seated) player.update(dt, go.x, go.z, false); life.update(dt, { eyes: 1.5 });
  for (const id in homes) if (cast.who !== id) homes[id].update(dt, player, 1.5, life.watch(id));
  homes[cast.who].play(dt, { player, rest, seen: true, who: life.eyes, felt: { sum: new THREE.Color(1, 1, 1), dir: new THREE.Vector3(0, 1, 0) }, eye: lens.position });
  for (const r of others()) { r.deep = r.abroad && !r.rest.seat && Math.hypot(r.body.x - homes[r.id].door.x, r.body.z - homes[r.id].door.z) > 0.4 && inSolid(r.body) ? (r.deep ?? 0) + dt : 0; assert(r.deep < 1.5, `${r.id} is in the furniture at ${r.body.x.toFixed(2)}, ${r.body.y.toFixed(2)}, ${r.body.z.toFixed(2)} (${r.state})`); }
}
const run = (s, stop = () => false, dt) => { for (let t = 0; t < s; t += dt ?? 1 / 30) { tick(dt); if (stop()) return true; } return false; }, put = (x, y, z, facing = 0) => { if (rest.seat) rest.leave(); Object.assign(player, { x, y, z, facing, vx: 0, vz: 0, vy: 0 }); };

// The modes.
assert.deepEqual(Object.keys(HABITS.wander), Object.keys(HABITS.daisy)); for (const [m] of MODES) for (const id in HABITS) { habits.choose(id, m); for (const v of Object.values(habits.now(id))) assert(v >= 0 && v <= 100); } habits.set('daisy', 'yawn', 12); assert(habits.mode('daisy') === 'custom' && createHabits().get('daisy', 'yawn') === 12); for (const id in HABITS) habits.choose(id, 'own');

// Every place from every home and back.
for (const id of ['lotus', 'daisy', 'metachan']) homes[id].roam(true); daisysPlace.empty(true); life.nav.clear();
let longest = 0; for (const id of ['lotus', 'daisy', 'metachan']) { const d = homes[id].door; for (const p of SPOTS) { const to = { x: p.at[0], y: p.at[1], z: p.at[2] }, a = life.nav.way(d, to, { near: 0.05 }) ?? life.nav.way(d, to), t0 = performance.now(), b = life.nav.way(to, d, { near: 0.3 }); longest = Math.max(longest, performance.now() - t0); assert(a && b && Math.hypot(a.at(-1).x - to.x, a.at(-1).z - to.z) < 0.06, `${id} can't reach ${p.kind} at ${p.at} (${!!a}, ${!!b}) ${JSON.stringify(a?.at(-1))}`); } }
for (const id of ['lotus', 'daisy', 'metachan']) homes[id].roam(false); daisysPlace.empty(false); life.nav.clear();
console.log(`${names.join(', ')}: every place can be reached and left, slowest thought ${longest.toFixed(0)} ms`);

// A long busy time, with you in and out of everybody's way.
put(10.7, 0, 10.2, -2.3); for (const id in HABITS) habits.choose(id, 'busy'); const seen = {}, stuck = {}, held = []; let away = 0, n = 0, aim = null, tried = 0, talksSeen = 0;
for (let t = 0; t < 1500; t += 1 / 20) {
  if (!aim || (tried += 1 / 20) > 9 || Math.hypot(aim[0] - player.x, aim[1] - player.z) < 0.3) { aim = [5.6 + random() * 11, 3.4 + random() * 8]; tried = 0; } const d = Math.hypot(aim[0] - player.x, aim[1] - player.z); go = Math.floor(t / 40) % 2 ? { x: 0, z: 0 } : { x: (aim[0] - player.x) / d, z: (aim[1] - player.z) / d };
  tick(1 / 20); n++;
  for (const r of others()) { (seen[r.id] ??= new Set()).add(r.last && r.spot ? r.spot.kind : r.state); if (r.abroad) away++; if (r.partner) talksSeen++; const moving = r.go.x || r.go.z, alone = ![...others().filter(o => o !== r && o.abroad).map(o => o.body), player].some(o => Math.hypot(o.x - r.body.x, o.z - r.body.z) < 1.4 && Math.abs(o.y - r.body.y) < 1); if (moving && r.body.speed < 0.05 && alone && Math.abs((stuck[r.id] ?? 0) - 0.4) < 1e-6) held.push(`${r.id} at ${r.body.x.toFixed(2)}, ${r.body.z.toFixed(2)}`); stuck[r.id] = moving && r.body.speed < 0.05 ? (stuck[r.id] ?? 0) + 1 / 20 : 0; assert(stuck[r.id] < 7, `${r.id} (${r.state}) is stuck at ${r.body.x.toFixed(2)}, ${r.body.z.toFixed(2)}`); }
  const sat = others().map(r => r.rest.seat).filter(Boolean); assert(new Set(sat).size === sat.length, 'two on one seat'); for (const s of seats) if (s.taken) assert(others().some(r => r.id === s.taken), 'a seat stays taken');
}
for (const r of others()) assert(seen[r.id].size >= 5, `${r.id} only did ${[...seen[r.id]]}`); console.log(`25 busy minutes: away from home ${(away / n / 3 * 100).toFixed(0)}% of the time; ${others().map(r => `${r.id}: ${[...seen[r.id]].join(' ')}`).join('; ')}`); 
// About five talks in that time, by lot; once in a great while it is none, and then there has to be one in the next.
assert(talksSeen > 100 || run(1500, () => others().some(r => r.partner), 1 / 20), 'nobody talks');
// Nobody cuts a corner too short and then stands against the table for a while.
assert(held.length < 2, `stand against something on their way: ${held.join('; ')}`); console.log(`${held.length} times somebody stood against something on their way`);
go = { x: 0, z: 0 }; for (const id in HABITS) habits.choose(id, 'calm'); put(16, 0, 10); life.home(); assert(run(90, () => others().every(r => !r.abroad)), 'not everyone is home: ' + others().filter(r => r.abroad).map(r => r.id + ' ' + r.state)); run(5); assert(seats.every(s => !s.taken) && SPOTS.every(p => !p.by) && world.solids.includes(daisysPlace.block)); for (const id of ['lotus', 'daisy', 'metachan']) assert(!homes[id].up, `${id} does not sit down again`);

// Through the narrow places, from one spot to the next: nobody stops at an edge that a body is a centimetre too wide for.
{
  const r = by('daisy'), spots = SPOTS.map(p => ({ x: p.at[0], y: p.at[1], z: p.at[2] })), pairs = names[1] === 'den' ? [[{ x: 3.45, y: 0, z: 3.2 }, { x: 1.78, y: 0, z: 3.78 }], [{ x: 4.4, y: 0, z: 3.15 }, { x: 1.78, y: 0, z: 3.78 }]] : [];
  for (let i = 0; i < 40; i++) { const a = spots[Math.floor(random() * spots.length)], b = spots[Math.floor(random() * spots.length)]; if (a !== b && Math.abs(a.y - b.y) < 0.3) pairs.push([a, b]); }
  let walks = 0; const stops = [];
  for (const [a, b] of pairs) {
    life.stay('daisy', { ...a, facing: random() * 6, stance: 'stand', crouch: 0, prone: 0, rest: null }); if (r.body.blocked(a.x, a.z, r.body.y)) continue; if (!life.send('daisy', b)) continue; let held = 0; walks++;
    run(25, () => { const goes = Math.hypot(r.go.x, r.go.z) > 0.1; held = goes && r.body.speed < 0.05 ? held + 1 / 30 : 0; if (held > 0.15) stops.push(`${r.body.x.toFixed(2)}, ${r.body.z.toFixed(2)}`); return held > 0.15 || r.state !== 'walk' || Math.hypot(b.x - r.body.x, b.z - r.body.z) < 0.27 && !goes; });
  }
  assert(walks > 15, `only ${walks} walks`); assert(!stops.length, `stops on the way at ${stops.join('; ')}`); console.log(`${walks} walks through the rooms, no stop at an edge`); life.home(); assert(run(90, () => !r.abroad), 'does not come home from the walks');
}

// Their own seats: anybody may sit there while they are up. They do something else until it is free, and nobody ends up on top of anybody.
for (const id of ['daisy', 'lotus', 'metachan']) {
  const r = by(id), seat = () => r.place?.seat ?? homes[id].chair; assert(!seats.includes(seat()), `${id} sits there, and it is offered all the same`);
  habits.choose(id, 'busy'); assert(run(400, () => r.abroad && Math.hypot(r.body.x - seat().at[0], r.body.z - seat().at[1]) > 1.2), `${id} stays at home`); const s = seat(); assert(seats.includes(s) && s.whose === id, `${id}'s seat is free, but nobody can take it`);
  habits.choose(id, 'calm'); put(s.at[0] + Math.sin(s.facing) * 0.7, FLOOR_Y[s.f], s.at[1] + Math.cos(s.facing) * 0.7); assert(rest.sit(s), `you can't sit on ${id}'s seat`); life.home(); run(60, () => { assert(r.abroad, `${id} sits down on top of you`); return false; });
  rest.leave(); put(16, 0, 10); assert(run(240, () => !r.abroad), `${id} does not come home once the seat is free: ${r.state}`); assert(!seats.includes(s));
}
assert(run(90, () => others().every(r => !r.abroad))); run(5); assert(seats.every(s => !s.taken)); console.log('their own seats: yours too while they are up, and theirs again when you go');

// The television: they go there by themselves, half lie down, play what is a game and put the controller away for a film, and leave when they had enough.
if (tv) {
  far.fov = 100; far.far = 60; far.position.set(12, 2.4, 6); far.lookAt(2, 0.6, 2); far.updateProjectionMatrix(); far.updateMatrixWorld(true);
  const there = () => others().filter(r => r.rest.seat?.tv && r.rest.share === 1); let most = 0, played = 0, held = 0; for (const id in HABITS) { habits.choose(id, 'busy'); for (const k of ['stroll', 'window', 'fire', 'social', 'follow']) habits.set(id, k, 0); habits.set(id, 'games', 100); habits.set(id, 'lively', 100); }
  run(240, () => { for (const r of there()) { assert(r.rest.seat.pose === 'lounge'); const a = actsOf(homes[r.id].motion); if (a.name === 'play') played++; const m = homes[r.id].motion.rig; m.group.updateMatrixWorld(true); const hip = m.bones.hips.getWorldPosition(new THREE.Vector3()), head = m.bones.head.getWorldPosition(new THREE.Vector3()); r.long = (r.long ?? 0) + 1; assert(r.long < 60 || Math.hypot(head.x - hip.x, head.z - hip.z) > 0.15, `${r.id} does not lean back: ${Math.hypot(head.x - hip.x, head.z - hip.z).toFixed(2)} ${r.rest.seat.at}`); held++; } most = Math.max(most, there().length); return most > 1 && played > 300; }); assert(most > 1 && played > 300, `television: ${most} there, ${played} of ${held} playing`);
  on = 'film'; run(6); assert(there().every(r => actsOf(homes[r.id].motion).name !== 'play'), 'still playing during the film'); on = 'game';
  const mine = seats.find(s => s.tv && !s.taken); put(mine.at[0] + Math.sin(mine.facing) * 1.3, 0, mine.at[1] + Math.cos(mine.facing) * 1.3); rest.sit(mine); run(5); assert(actsOf(homes.wander.motion).name === 'play', 'you have no controller'); on = 'off'; run(5); assert(actsOf(homes.wander.motion).name !== 'play', 'you keep playing with the television off'); rest.stand(); run(3); on = 'game';
  put(16, 0, 10); for (const id in HABITS) habits.choose(id, 'calm'); life.home(); assert(run(90, () => others().every(r => !r.abroad)), 'someone stays at the television'); run(3); assert(seats.every(s => !s.taken)); console.log(`television: ${most} at once, and home again`);
}

// With you: from a seat, standing, and sitting down together.
const finite = r => { const { bones, group } = homes[r].motion.rig; group.updateMatrixWorld(true); for (const b of ['head', 'handL', 'handR', 'footL', 'footR']) { const p = bones[b].getWorldPosition(new THREE.Vector3()); assert(Number.isFinite(p.x + p.y + p.z), `${r}: ${b} is nowhere`); } };
far.fov = 100; far.far = 60; far.position.set(12.5, 3, 11); far.lookAt(9, 0.8, 6.5); far.updateProjectionMatrix();
put(9.5, 0, 7.4, Math.PI); player.x = 10.2; player.z = 7.6; run(1); assert(life.near?.id === 'daisy', `near: ${life.near?.id}`); life.wave(); assert(actsOf(homes.wander.motion).name === 'wave'); run(1.5); assert(actsOf(homes.daisy.motion).name === 'wave', 'Daisy does not wave back');
life.chat(); run(8); assert(life.talking === 'daisy' && ['talk', 'listen', 'laugh'].includes(actsOf(homes.daisy.motion).name)); life.chat(); run(2); assert(!life.talking);
life.hug(); let nearest = 9; const v = new THREE.Vector3(), w = new THREE.Vector3(); run(22, () => { finite('wander'); finite('daisy'); if (actsOf(homes.wander.motion).name === 'hug') for (const [a, b] of [['wander', 'daisy'], ['daisy', 'wander']]) { homes[a].motion.rig.bones.handR.getWorldPosition(v); homes[b].motion.rig.bones.chest.getWorldPosition(w); nearest = Math.min(nearest, v.distanceTo(w)); } return !life.busy && nearest < 9; }); assert(nearest < 0.24, `the hands stay ${nearest.toFixed(2)} m away`); console.log(`waves back, talks, hugs with the hand ${(nearest * 100).toFixed(0)} cm from the middle of the back`);
habits.choose('daisy', 'busy'); assert(run(20, () => life.near?.id === 'daisy') && life.along() === true && habits.mode('daisy') === 'follow'); habits.along('daisy'); assert(habits.mode('daisy') === 'busy', 'does not go back to the mode from before'); habits.along('daisy'); habits.choose('lotus', 'follow'); habits.choose('metachan', 'follow'); put(7.2, 3, 1.6); assert(run(60, () => ['daisy', 'lotus'].every(id => by(id).abroad && Math.hypot(by(id).body.x - player.x, by(id).body.z - player.z) < 2.6 && by(id).body.y > 2.9)), `not with you: ${['daisy', 'lotus'].map(id => [by(id).state, by(id).body.x.toFixed(1), by(id).body.y.toFixed(1), by(id).body.z.toFixed(1)])}`);
put(10.2, 0, 7.7); const mine = seats.find(s => s.zh === '沙發' && s.at[1] === 7.7 && s.at[0] > 11); rest.sit(mine); assert(run(60, () => by('lotus').rest.share === 1 && by('daisy').rest.share === 1), `they do not sit down with you: ${others().map(r => [r.id, r.state, r.rest.share, r.body.x.toFixed(2), r.body.z.toFixed(2), JSON.stringify(r.go), r.tired?.toFixed(1)])} ${seats.filter(s => s.f === 0 && s.at[0] < 12).map(s => s.at + ' ' + s.taken)}`); rest.stand(); run(3); put(9.8, 0, 11); run(20); assert(['daisy', 'lotus'].every(id => Math.hypot(by(id).body.x - player.x, by(id).body.z - player.z) < 3.2)); { const all = others(); assert(run(25, () => all.every(a => all.every(b => a === b || Math.hypot(a.body.x - b.body.x, a.body.z - b.body.z) > 0.5))), `they stand inside each other: ${all.map(r => [r.id, r.body.x.toFixed(2), r.body.z.toFixed(2)])}`); } console.log('follows you up the stairs and down again, and sits down with you');
// You become someone who is out: they are you now, and nothing of theirs stays behind.
by('daisy').rest.seat; homes.daisy.spot(); cast.who = 'daisy'; daisysPlace.free(); homes.daisy.away(true); wandersPlace.keep(); homes.wander.away(false); run(1); assert(!by('daisy').abroad && !by('daisy').person.on && seats.every(s => s.taken !== 'daisy')); habits.choose('wander', 'busy'); by('wander').sat = 1; assert(run(60, () => by('wander').abroad)); run(20); console.log('and changing over leaves nobody behind');
// Wander's own room, while you are Daisy: every seat there gets its turn with what belongs to it, nobody talks to a sleeper, and a hug or a new look gets them up.
{
  const w = by('wander'), its = seats.filter(s => s.f === 1 && s.at[0] > 12 && s.at[1] > 7.4), used = new Map(), bed = () => w.rest.seat?.pose === 'lie' && w.rest.share === 1; put(10.7, 0, 10.2); for (const id in HABITS) habits.choose(id, 'calm'); for (const k of ['stroll', 'window', 'fire', 'social', 'games', 'follow']) habits.set('wander', k, 0); habits.set('wander', 'room', 100); habits.set('wander', 'lively', 100);
  assert(its.length > 1 && habits.get('lotus', 'room') === 0); habits.choose('lotus', 'busy'); assert(habits.get('lotus', 'room') === 0, 'Lotus has no way to another room of their own'); habits.choose('lotus', 'calm');
  assert(run(2400, () => { const s = w.rest.seat, a = actsOf(homes.wander.motion); if (its.includes(s) && w.rest.share === 1 && a.name) { assert((s.pose === 'lie' ? ['doze'] : s.does.map(([k]) => k)).includes(a.name) || w.state === 'home', `${a.name} at ${s.zh}`); (used.get(s) ?? used.set(s, new Set()).get(s)).add(a.name); } return used.size === its.length; }, 1 / 20), `only used ${[...used.keys()].map(s => s.zh)}`);
  far.fov = 100; far.far = 60; far.position.set(13, 5, 9); far.lookAt(17, 3.4, 10.8); far.updateProjectionMatrix(); far.updateMatrixWorld(true); assert(run(2400, bed, 1 / 20), 'never lies down');      /* which seat comes next is drawn by lot: with some seeds the bed takes half an hour */ run(2.5); assert(actsOf(homes.wander.motion).shut, 'does not close their eyes'); homes.wander.motion.rig.group.updateMatrixWorld(true); const hip = homes.wander.motion.rig.bones.hips.getWorldPosition(new THREE.Vector3()), head = homes.wander.motion.rig.bones.head.getWorldPosition(new THREE.Vector3()); assert(Math.abs(head.y - hip.y) < 0.35 && hip.y > 3.4, `not lying: ${hip.y.toFixed(2)}, ${head.y.toFixed(2)}`);
  const bedOf = w.rest.seat; seats.splice(seats.indexOf(bedOf), 1); life.changed(); assert(run(6, () => !w.rest.seat), 'stays on a bed that is gone'); assert(run(90, () => !w.abroad), 'does not come home from it'); assert(!homes.wander.up || run(5, () => !homes.wander.up)); console.log(`Wander's room: ${[...used].map(([s, a]) => s.zh + ' ' + [...a].join(' ')).join(', ')}`);
}
// Whoever is on their way stops while you have their small menu open, turns to you, and then goes on. Not for ever.
{
  const r = by('lotus'), walks = () => r.abroad && !r.rest.seat && r.state === 'walk' && r.body.speed > 0.3, faced = () => Math.abs(Math.atan2(Math.sin(Math.atan2(player.x - r.body.x, player.z - r.body.z) - r.body.facing), Math.cos(Math.atan2(player.x - r.body.x, player.z - r.body.z) - r.body.facing))); habits.choose('lotus', 'busy');
  for (const long of [10, 30]) {
    assert(run(400, walks), 'Lotus goes nowhere'); run(0.5); life.wait('lotus'); run(2); const { x, z } = r.body; assert(r.body.speed < 0.05, 'does not stop'); assert(faced() < 0.4, `looks ${faced().toFixed(2)} away from you`); run(5); assert(Math.hypot(r.body.x - x, r.body.z - z) < 0.05, 'does not wait');
    if (long === 10) life.wait(null); assert(run(long === 10 ? 4 : 25, () => Math.hypot(r.body.x - x, r.body.z - z) > 0.3), 'does not go on'); life.wait(null);
  }
  console.log('and somebody on their way waits for you, and goes on');
}
// She finishes her own round before she comes, which may take minutes.
// While you only look on (src/observe) you are nobody: whoever follows you goes back to a life of their own, nobody greets you or looks at you, and nothing can be done with anybody.
{
  const r = by('lotus'); put(10.7, 0, 9.6); habits.choose(r.id, 'own'); habits.set(r.id, 'follow', 100); assert(run(900, () => r.state === 'follow'), `${r.id} does not follow`); bodiless = true; assert(run(60, () => r.state !== 'follow'), 'follows nobody'); run(0.2); r.greeted = 0;
  run(120, () => { assert(r.state !== 'follow' && !life.near, 'you are noticed'); return false; }); assert.equal(life.around().length, 0); bodiless = false; assert(run(900, () => r.state === 'follow'), 'does not come back to you'); console.log('and nobody minds you while you only look on');
}
