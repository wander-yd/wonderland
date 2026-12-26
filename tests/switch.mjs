// node tests/switch.mjs [seed] : changing over from one to another, without drawing. Whoever you leave stays where they are, sitting or standing, and goes on from there;
// whoever you become is where they were. Nobody moves at that moment.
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
const life = createLife({ lumo: () => cast.who === 'lumo' ? null : lumo, world, player, rest, cast, people: [{ id: 'wander', zh: 'Wander', home: () => homes.wander, place: wandersPlace }, { id: 'lotus', zh: 'Lotus', home: () => homes.lotus }, { id: 'daisy', zh: 'Daisy', home: () => homes.daisy, place: daisysPlace }, { id: 'metachan', zh: 'Metachan', home: () => homes.metachan }], habits, lens: null, random, screen: () => tv && on !== 'off' ? { mode: on, at: tv.at } : null });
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
let most = 0, count = 0;
async function change(id, what) {
  tick(); const before = Object.fromEntries(ids.map(i => [i, hips(i)])), was = cast.who, seat = rest.seat, its = by(id), sat = its?.abroad ? its.rest.seat : null; assert(await cast.play(id)); tick();
  for (const i of ids) { const d = hips(i).distanceTo(before[i]); most = Math.max(most, d); assert(d < 0.16, `${what}: ${was} to ${id}, ${i} moves ${d.toFixed(2)} m, from ${before[i].toArray().map(v => v.toFixed(2))} to ${hips(i).toArray().map(v => v.toFixed(2))} (${by(i)?.state}, ${by(i)?.abroad})`); }
  assert(Math.abs(player.y - (rest.seat ? FLOOR_Y[rest.seat.f] : player.y)) < 0.3, 'you are on another floor than your seat');
  if (sat) assert(rest.seat === sat, `${id} does not stay on the seat`); if (seat && was !== 'lumo' && by(was).abroad) assert(by(was).rest.seat === seat && seat.taken === was, `${was} does not stay on the seat`); count++;
}
for (const id of ids) habits.choose(id, 'lively'); run(2);
// In your own seat, on the sofa, standing, crouching.
put(12, 0, 9.6, 1); run(1); await change('daisy', 'at home'); assert(rest.seat, 'Daisy sat at home'); run(1.5); await change('wander', 'back again'); assert(!rest.seat && Math.hypot(player.x - 12, player.z - 9.6) < 0.2); run(1);
player.moves.take('crouch'); run(1); await change('lotus', 'crouching'); run(4.5); assert(by('wander').body.moves.stance === 'stand'); await change('metachan', 'from her own seat');
{ const s = seats.find(s => s.f === 0 && s.pose === 'sit' && !s.taken && s.at[0] === 11.02); put(s.at[0] - 0.7, 0, s.at[1], s.facing); run(0.3); assert(rest.sit(s)); run(2); await change('wander', 'on the sofa'); assert(by('metachan').rest.seat === s); run(3); assert(by('metachan').rest.seat === s, 'she gets up at once'); await change('metachan', 'and back to the sofa'); assert(rest.seat === s && rest.share === 1); run(1); rest.stand(); run(2); assert(!rest.seat); }
assert(run(1) === false); await change('lumo', 'Lumo'); run(3); put(7.2, 3, 1.8, 0); run(2); await change('lotus', 'Lumo upstairs'); assert(run(60, () => !lumo.mind.led), 'Lumo does not find the way down'); run(3);
// A model of your own: whoever you were stays, and the guest comes beside them. Afterwards you are the one who stayed.
put(12, 0, 9.6, 1); run(1); { const was = cast.who; cast.add({ id: 'guest', zh: 'Guest', eye: 1.5, load: async () => ({ group: new THREE.Group(), update() {} }) }); await change('guest', 'an uploaded model'); const { x, z } = player, d = Math.hypot(x - 12, z - 9.6); assert(d > 0.3 && d < 1.5, `the guest is ${d.toFixed(2)} m away`); run(1); await change(was, 'back from the model'); await cast.remove('guest'); run(1); }
// A long day of changing over at any moment.
for (let n = 0; n < 60; n++) {
  if (rest.seat && random() < 0.4) { rest.stand(); run(1.5); } else if (!rest.seat && random() < 0.5) { const s = seats.filter(s => !s.taken && !s.pad && life.nav.free(s.at[0] + Math.sin(s.facing) * 0.7, FLOOR_Y[s.f], s.at[1] + Math.cos(s.facing) * 0.7)); const it = s[Math.floor(random() * s.length)]; put(it.at[0] + Math.sin(it.facing) * 0.7, FLOOR_Y[it.f], it.at[1] + Math.cos(it.facing) * 0.7, it.facing); rest.sit(it); run(random() * 3); }
  run(3 + random() * 25); const rest0 = ids.filter(i => i !== cast.who); await change(rest0[Math.floor(random() * rest0.length)], `change ${n}`);
}
rest.leave(); life.home(); run(90); for (const r of others()) r.next = 0;
console.log(`${count} changes, the furthest anybody moved: ${(most * 100).toFixed(0)} cm`);
