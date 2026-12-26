// node tests/sight.mjs : whoever stands in the picture is drawn, whatever room you are in and whatever room they are in.
// One of them goes with you by the hand through the door of every room, and the camera looks at them from all round.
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
let seed = +(process.argv[2] ?? 7); const random = () => { let t = (seed = (seed + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
 Math.random = random;      // Lumo's own chance too

const which = 0, names = [['study', 'water', 'snow'], ['boxbed', 'den', 'window'], ['halo', 'orbit', 'maple'], ['billiards', 'lounge', 'arcade']].map(l => l[which]), looks = await Promise.all([import(`../src/room/${names[0]}.js`), import(`../src/daisy/${names[1]}.js`), import(`../src/meta/${names[2]}.js`), import(`../src/game/${names[3]}.js`)]), tv = looks[3].TV; let on = 'game'; seats.push(...upstairs(looks[3].seats));
const world = buildWorld(); for (const l of looks) { const put = furnish(upstairs(l.blocks)); for (const k in put) world[k].push(...put[k]); }
const lens = new THREE.PerspectiveCamera(62, 1, 0.06, 150), scene = new THREE.Scene(), tracer = { lamp: () => 0.1, cast: () => ({ t: 0 }) }, player = createPlayer(world, undefined, 'you'), camera = createCamera(lens, world), rest = createRest(world, player, camera), common = { scene, lens, tracer, world };
const daisysPlace = daisys.keepPlace(world), wandersPlace = wanders.keepPlace(world), homes = { wander: await wanders.createHome({ ...common, place: wandersPlace }), lotus: await createLotus(common), daisy: await daisys.createHome(common), metachan: await createMetachanHome({ ...common, player }) };
homes.lotus.settle(looks[0]); homes.metachan.settle(looks[2]); homes.daisy.away(false);
const habits = createHabits(), far = new THREE.PerspectiveCamera(20, 1, 0.1, 5); far.position.set(300, 50, 300); far.lookAt(400, 90, 400);
globalThis.matchMedia = () => ({ matches: false }); const lumo = await (await import('../src/lumo/visit.js')).createVisit(scene, lens, tracer, world, []);
const { createCast } = await import('../src/cast.js'), cast = createCast({ world, player, camera, rest, scene, quality: { follow: f => f('high') } });
const life = createLife({ lumo: () => cast.who === 'lumo' ? null : lumo, world, player, rest, cast, people: [{ id: 'wander', zh: 'Wander', home: () => homes.wander, place: wandersPlace }, { id: 'lotus', zh: 'Lotus', home: () => homes.lotus }, { id: 'daisy', zh: 'Daisy', home: () => homes.daisy, place: daisysPlace }, { id: 'metachan', zh: 'Metachan', home: () => homes.metachan }], habits, lens, random, screen: () => tv && on !== 'off' ? { mode: on, at: tv.at } : null });
const by = id => life.all.find(r => r.id === id), others = () => life.all.filter(r => r.id !== cast.who); 
for (const [id, eye, place] of [['wander', 1.5, wandersPlace], ['lotus', 1.44], ['daisy', 1.48, daisysPlace], ['metachan', 1.6], ['lumo', 1.2]]) cast.add({ id, zh: id, eye, place, flies: id === 'lumo', home: Promise.resolve(homes[id] ?? lumo) });
cast.house = life; await new Promise(k => setTimeout(k));
let go = { x: 0, z: 0 }, time = 0; const inSolid = b => world.solids.some(s => b.x + 0.2 > s.x0 && b.x - 0.2 < s.x1 && b.z + 0.2 > s.z0 && b.z - 0.2 < s.z1 && s.y1 > b.y + 0.36 && s.y0 < b.y + 1.6);
function tick(dt = 1 / 30, draw = false) {
  time += dt; const seated = rest.update(dt, Math.hypot(go.x, go.z) > 0.2); if (!seated) player.update(dt, go.x, go.z, go.run, life.pace(go.run)); if (cast.who !== 'lumo') lumo.update(dt, player, camera, seated); life.update(dt, { eyes: 1.5 });
  if (cast.who !== 'lotus') homes.lotus.update(dt, player, camera, life.watch('lotus')); if (cast.who !== 'metachan') homes.metachan.update(dt, camera, life.watch('metachan')); if (cast.who !== 'daisy') homes.daisy.update(dt, player, 1.5, life.watch('daisy')); if (cast.who !== 'wander') homes.wander.update(dt, player, 1.5, life.watch('wander'));
  cast.update(dt, { seen: true, who: life.eyes, felt: { sum: new THREE.Color(1, 1, 1), dir: new THREE.Vector3(0, 1, 0) }, eye: lens.position }); life.after(dt);
  for (const r of others()) { r.deep = r.abroad && !r.rest.seat && Math.hypot(r.body.x - homes[r.id].door.x, r.body.z - homes[r.id].door.z) > 0.4 && inSolid(r.body) ? (r.deep ?? 0) + dt : 0; assert(r.deep < 1.5, `${r.id} is in the furniture at ${r.body.x.toFixed(2)}, ${r.body.y.toFixed(2)}, ${r.body.z.toFixed(2)} (${r.state})`); }
}
const run = (s, stop = () => false, dt) => { for (let t = 0; t < s; t += dt ?? 1 / 30) { tick(dt); if (stop()) return true; } return false; }, put = (x, y, z, facing = 0) => { if (rest.seat) rest.leave(); Object.assign(player, { x, y, z, facing, vx: 0, vz: 0, vy: 0 }); };


const E = Math.PI / 2, ids = ['wander', 'lotus', 'daisy', 'metachan', 'lumo'], V = () => new THREE.Vector3(), group = id => id === 'lumo' ? lumo.group : homes[id].motion.rig.group;
const hips = id => { const g = group(id); g.updateMatrixWorld(true); return id === 'lumo' ? g.getWorldPosition(V()) : homes[id].motion.rig.bones.hips.getWorldPosition(V()); };
const { hides } = await import('../src/mirror.js'), { createUnseen } = await import('../src/unseen.js'), { roomAt } = await import('../src/world.js'), { rooms } = await import('../src/layout.js');
const walls = world.blocks.filter(b => ['wall', 'slab', 'stone', 'door'].includes(b.kind)), unseen = createUnseen({ world, bodies: () => cast.list().map(p => p.body) }), view = new THREE.Frustum(), m = new THREE.Matrix4(), people = ids.filter(id => id !== 'lumo'), eye = V();
let looks2 = 0; const inside = {};
// Whoever has their hips or their head in the picture, with no wall before them, has to be drawn.
function look(what) {
  for (const id of ids) if (id !== cast.who) scene.updateMatrixWorld(true); lens.updateMatrixWorld(); view.setFromProjectionMatrix(m.multiplyMatrices(lens.projectionMatrix, lens.matrixWorldInverse)); eye.setFromMatrixPosition(lens.matrixWorld); unseen.hide(lens);
  for (const id of ids) {
    if (id === cast.who) continue; const bones = id === 'lumo' ? [V().setFromMatrixPosition(group(id).matrixWorld)] : by(id).abroad && !by(id).rest.seat ? [0.9, 1.35].map(h => V().set(by(id).body.x, by(id).body.y + h, by(id).body.z)) : ['hips', 'head'].map(b => V().setFromMatrixPosition(homes[id].motion.rig.bones[b].matrixWorld)); if (id === 'lumo' && eye.distanceTo(bones[0]) < 0.8) continue;      // he makes way for the camera
    const p = bones.find(p => view.containsPoint(p) && !hides(walls, eye.toArray(), p.toArray())); if (!p) continue;
    looks2++; const room = roomAt(player.x, player.y + 0.5, player.z).id; inside[room] = (inside[room] ?? 0) + 1; assert(group(id).visible, `${what}: ${id} is not drawn, ${eye.distanceTo(p).toFixed(1)} m from the camera; you are in ${room}, they are at ${p.toArray().map(v => v.toFixed(1))}`);
  }
  unseen.back();
}
const aim = to => { camera.yaw = Math.atan2(player.x - to.x, player.z - to.z); camera.dist = 3.4; for (let i = 0; i < 20; i++) camera.update(0.1, player); };

// Everybody in turn stands in, or just outside, every room while you stand in the next one, and the other way round.
const spots = []; for (const { id, f, r: [x, z, w, d] } of rooms) for (let a = 0.35; a < w; a += 0.55) for (let b = 0.35; b < d; b += 0.55) if (life.nav.free(x + a, FLOOR_Y[f], z + b)) spots.push({ id, x: x + a, y: FLOOR_Y[f], z: z + b });
const small = ['toilet', 'bath', 'ensuite', 'dressing', 'storage'], stands = (id, p) => life.stay(id, { x: p.x, y: p.y, z: p.z, facing: 0, stance: 'stand', crouch: 0, prone: 0, rest: null });
for (const mine of spots.filter(s => small.includes(s.id) || random() < 0.06)) {
  const near = spots.filter(s => s.y === mine.y && Math.hypot(s.x - mine.x, s.z - mine.z) > 0.7 && Math.hypot(s.x - mine.x, s.z - mine.z) < 6 && !hides(walls, [mine.x, mine.y + 1.4, mine.z], [s.x, s.y + 1.4, s.z])); if (!near.length) continue;
  put(mine.x, mine.y, mine.z); for (const id of people) if (id !== cast.who) stands(id, near[Math.floor(random() * near.length)]);
  for (const id of people) if (id !== cast.who) { aim(by(id).body); tick(); aim(by(id).body); tick(); look('standing'); }
}
// At home, in their own places, seen from wherever you are.
const t0 = performance.now(); for (const id of people) if (id !== cast.who) stands(id, spots.find(s => s.id === 'living')); for (let i = 0; i < 4 && others().some(r => r.abroad); i++) { life.home(); for (const r of others()) r.next = 60; run(40, () => others().every(r => !r.abroad)); } assert(others().every(r => !r.abroad), `still about: ${others().filter(r => r.abroad).map(r => [r.id, r.state, r.body.x, r.body.y, r.body.z])}`);
for (const mine of spots.filter(() => random() < 0.25)) { put(mine.x, mine.y, mine.z); for (const id of people) if (id !== cast.who) { aim(homes[id].door); tick(); look('at home'); } life.home(); }

// By the hand into every small room.
for (const id of people.filter(id => id !== cast.who)) for (const room of small.filter(r => r !== 'storage')) {
  const { f, r: [x, z, w, d] } = rooms.find(r => r.id === room), there = spots.filter(s => s.id === room).sort((p, q) => Math.hypot(p.x - x - w / 2, p.z - z - d / 2) - Math.hypot(q.x - x - w / 2, q.z - z - d / 2))[0]; if (!there) continue;
  const out = spots.filter(s => !small.includes(s.id) && s.y === there.y).map(s => ({ s, way: life.nav.way(s, there, { near: 0.2 }) })).filter(o => o.way && Math.hypot(o.s.x - there.x, o.s.z - there.z) > 1.6).sort((p, q) => Math.hypot(p.s.x - there.x, p.s.z - there.z) - Math.hypot(q.s.x - there.x, q.s.z - there.z))[0]; if (!out) continue;
  const { s } = out; put(s.x, s.y, s.z); const beside = spots.filter(p => p.y === s.y && p.id === s.id && Math.hypot(p.x - s.x, p.z - s.z) > 0.5).sort((p, q) => Math.hypot(p.x - s.x, p.z - s.z) - Math.hypot(q.x - s.x, q.z - s.z))[0]; stands(id, beside); camera.yaw = Math.atan2(s.x - beside.x, s.z - beside.z); for (const o of people) if (o !== id && o !== cast.who) stands(o, spots.find(p => p.id === 'game')); run(0.3);
  if (life.near?.id !== id) { player.facing = Math.atan2(beside.x - s.x, beside.z - s.z); run(0.3); } life.hand(); run(6, () => life.holding?.on); assert(life.holding, `${id}: no hand to hold before ${room}, near ${life.near?.id}`); run(1.5);
  for (const p of life.nav.way(player, there, { near: 0.1 })) for (let t = 0; t < 8; t += 1 / 30) { const d = Math.hypot(p.x - player.x, p.z - player.z); if (d < 0.12) break; go = { x: (p.x - player.x) / d, z: (p.z - player.z) / d }; camera.yaw = player.facing + Math.PI; camera.update(1 / 30, player); tick(); look(`hand in hand into ${room}`); }
  go = { x: 0, z: 0 }; for (let i = 0; i < 24; i++) { camera.yaw = i / 24 * Math.PI * 2; camera.update(0.5, player); tick(); look(`hand in hand in ${room}`); } run(4); assert(life.holding?.on && Math.hypot(by(id).body.x - player.x, by(id).body.z - player.z) < 1.2, `${id} does not come along into ${room}`); life.hand();
}
for (const r of small.filter(r => r !== 'storage')) assert(inside[r] > 20, `hardly looked in ${r}`);
console.log(`Looked at somebody ${looks2} times, from ${Object.keys(inside).length} rooms, and they were always drawn.`);
