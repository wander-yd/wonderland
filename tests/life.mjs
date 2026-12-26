// node tests/life.mjs [0..2] : everyone's life of their own, without drawing, in one set of looks of the three rooms.
// Everybody reaches every place and gets home again, lives through a long busy time without getting stuck, in a wall or on a taken seat,
// and does what you ask: waves, talks, hugs, follows you upstairs and sits down with you.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
registerHooks({ resolve: (s, c, next) => s === 'three' ? { url: new URL('../vendor/three/three.module.js', import.meta.url).href, shortCircuit: true } : next(s, c) });
const THREE = await import('three'), kept = new Map();
globalThis.fetch = async u => ({ ok: true, json: async () => { const d = JSON.parse(readFileSync(new URL(u))); for (const p of d.parts) p.map = null; return d; } });      // no pictures without a browser
THREE.TextureLoader.prototype.loadAsync = async () => new THREE.Texture();
globalThis.localStorage = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) };
const { buildWorld, furnish } = await import('../src/world.js'), { upstairs } = await import('../src/room/shapes-of.js'), { createPlayer } = await import('../src/player.js'), { createCamera } = await import('../src/camera.js'), { createRest } = await import('../src/rest.js'), { seats, FLOOR_Y } = await import('../src/layout.js');
const { createLife, SPOTS } = await import('../src/life/life.js'), { createHabits, HABITS, MODES } = await import('../src/life/habits.js'), { ACTS, actsOf } = await import('../src/life/acts.js');
const wanders = await import('../src/wander/home.js'), daisys = await import('../src/daisy-home/home.js'), { createHome: createLotus } = await import('../src/lotus/home.js'), { createMetachanHome } = await import('../src/metachan/home.js');
let seed = +(process.argv[3] ?? 7); const random = () => { let t = (seed = (seed + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

const which = +(process.argv[2] ?? 0), names = [['study', 'water', 'snow'], ['boxbed', 'den', 'window'], ['halo', 'orbit', 'maple']].map(l => l[which]), looks = await Promise.all([import(`../src/room/${names[0]}.js`), import(`../src/daisy/${names[1]}.js`), import(`../src/meta/${names[2]}.js`)]);
const world = buildWorld(); for (const l of looks) { const put = furnish(upstairs(l.blocks)); for (const k in put) world[k].push(...put[k]); }
const lens = new THREE.PerspectiveCamera(62, 1, 0.06, 150), scene = new THREE.Scene(), tracer = { lamp: () => 0.1 }, player = createPlayer(world, undefined, 'you'), camera = createCamera(lens, world), rest = createRest(world, player, camera), common = { scene, lens, tracer, world };
const daisysPlace = daisys.keepPlace(world), wandersPlace = wanders.keepPlace(world), homes = { wander: await wanders.createHome({ ...common, place: wandersPlace }), lotus: await createLotus(common), daisy: await daisys.createHome(common), metachan: await createMetachanHome({ ...common, player }) };
homes.lotus.settle(looks[0]); homes.metachan.settle(looks[2]); homes.wander.away(false); homes.daisy.away(false);
const cast = { who: 'wander', get now() { return { here: homes[this.who], eye: 1.5 }; } }, habits = createHabits(), far = new THREE.PerspectiveCamera(20, 1, 0.1, 5); far.position.set(300, 50, 300); far.lookAt(400, 90, 400);
const life = createLife({ world, player, rest, cast, people: [{ id: 'wander', zh: 'Wander', home: () => homes.wander, place: wandersPlace }, { id: 'lotus', zh: 'Lotus', home: () => homes.lotus }, { id: 'daisy', zh: 'Daisy', home: () => homes.daisy, place: daisysPlace }, { id: 'metachan', zh: 'Metachan', home: () => homes.metachan }], habits, lens: far, random });
const by = id => life.all.find(r => r.id === id), others = () => life.all.filter(r => r.id !== cast.who); wandersPlace.free(); homes.wander.away(true);
let go = { x: 0, z: 0 }, time = 0; const inSolid = b => world.solids.some(s => b.x + 0.2 > s.x0 && b.x - 0.2 < s.x1 && b.z + 0.2 > s.z0 && b.z - 0.2 < s.z1 && s.y1 > b.y + 0.36 && s.y0 < b.y + 1.6);
function tick(dt = 1 / 30, draw = false) {
  time += dt; const seated = rest.update(dt, Math.hypot(go.x, go.z) > 0.2); if (!seated) player.update(dt, go.x, go.z, false); life.update(dt, { eyes: 1.5 });
  if (cast.who !== 'lotus') homes.lotus.update(dt, player, camera, life.watch('lotus')); if (cast.who !== 'metachan') homes.metachan.update(dt, camera, life.watch('metachan')); if (cast.who !== 'daisy') homes.daisy.update(dt, player, 1.5, life.watch('daisy')); if (cast.who !== 'wander') homes.wander.update(dt, player, 1.5, life.watch('wander'));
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
put(10.7, 0, 10.2, -2.3); for (const id in HABITS) habits.choose(id, 'busy'); const seen = {}, stuck = {}; let away = 0, n = 0, aim = null, tried = 0, talksSeen = 0;
for (let t = 0; t < 1500; t += 1 / 20) {
  if (!aim || (tried += 1 / 20) > 9 || Math.hypot(aim[0] - player.x, aim[1] - player.z) < 0.3) { aim = [5.6 + random() * 11, 3.4 + random() * 8]; tried = 0; } const d = Math.hypot(aim[0] - player.x, aim[1] - player.z); go = Math.floor(t / 40) % 2 ? { x: 0, z: 0 } : { x: (aim[0] - player.x) / d, z: (aim[1] - player.z) / d };
  tick(1 / 20); n++;
  for (const r of others()) { (seen[r.id] ??= new Set()).add(r.last && r.spot ? r.spot.kind : r.state); if (r.abroad) away++; if (r.partner) talksSeen++; const moving = r.go.x || r.go.z; stuck[r.id] = moving && r.body.speed < 0.05 ? (stuck[r.id] ?? 0) + 1 / 20 : 0; assert(stuck[r.id] < 7, `${r.id} (${r.state}) is stuck at ${r.body.x.toFixed(2)}, ${r.body.z.toFixed(2)}`); }
  const sat = others().map(r => r.rest.seat).filter(Boolean); assert(new Set(sat).size === sat.length, 'two on one seat'); for (const s of seats) if (s.taken) assert(others().some(r => r.id === s.taken), 'a seat stays taken');
}
for (const r of others()) assert(seen[r.id].size >= 5, `${r.id} only did ${[...seen[r.id]]}`); console.log(`25 busy minutes: away from home ${(away / n / 3 * 100).toFixed(0)}% of the time; ${others().map(r => `${r.id}: ${[...seen[r.id]].join(' ')}`).join('; ')}`); assert(talksSeen > 100, 'nobody talked ' + talksSeen);
go = { x: 0, z: 0 }; for (const id in HABITS) habits.choose(id, 'calm'); put(16, 0, 10); life.home(); assert(run(90, () => others().every(r => !r.abroad)), 'not everyone is home: ' + others().filter(r => r.abroad).map(r => r.id + ' ' + r.state)); run(5); assert(seats.every(s => !s.taken) && SPOTS.every(p => !p.by) && world.solids.includes(daisysPlace.block)); for (const id of ['lotus', 'daisy', 'metachan']) assert(!homes[id].up, `${id} does not sit down again`);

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
