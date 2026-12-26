// node tests/hands.mjs : hand in hand, without drawing. Every pair walks about, through a door, up the stairs and down, turns round, crouches, jumps and sits down,
// and the two palms stay together. Lumo flies along by his paw, is carried, and finds his way down again when he is let go upstairs.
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
const { createFlight } = await import('../src/lumo/fly.js');
const world = buildWorld(); for (const l of looks) { const put = furnish(upstairs(l.blocks)); for (const k in put) world[k].push(...put[k]); }
const lens = new THREE.PerspectiveCamera(62, 1, 0.06, 150), scene = new THREE.Scene(), tracer = { lamp: () => 0.1, cast: () => ({ t: 0 }) }, player = createPlayer(world, undefined, 'you'), camera = createCamera(lens, world), rest = createRest(world, player, camera), common = { scene, lens, tracer, world };
const daisysPlace = daisys.keepPlace(world), wandersPlace = wanders.keepPlace(world), homes = { wander: await wanders.createHome({ ...common, place: wandersPlace }), lotus: await createLotus(common), daisy: await daisys.createHome(common), metachan: await createMetachanHome({ ...common, player }) };
homes.lotus.settle(looks[0]); homes.metachan.settle(looks[2]); homes.wander.away(false); homes.daisy.away(false);
const cast = { who: 'wander', get now() { return { here: homes[this.who] ?? lumo, eye: 1.5 }; } }, habits = createHabits(), far = new THREE.PerspectiveCamera(20, 1, 0.1, 5); far.position.set(300, 50, 300); far.lookAt(400, 90, 400);
globalThis.matchMedia = () => ({ matches: false }); const lumo = await (await import('../src/lumo/visit.js')).createVisit(scene, lens, tracer, world, []);
const life = createLife({ lumo: () => cast.who === 'lumo' ? null : lumo, world, player, rest, cast, people: [{ id: 'wander', zh: 'Wander', home: () => homes.wander, place: wandersPlace }, { id: 'lotus', zh: 'Lotus', home: () => homes.lotus }, { id: 'daisy', zh: 'Daisy', home: () => homes.daisy, place: daisysPlace }, { id: 'metachan', zh: 'Metachan', home: () => homes.metachan }], habits, lens: null, random, screen: () => tv && on !== 'off' ? { mode: on, at: tv.at } : null });
const by = id => life.all.find(r => r.id === id), others = () => life.all.filter(r => r.id !== cast.who); wandersPlace.free(); homes.wander.away(true);
let go = { x: 0, z: 0 }, time = 0; const inSolid = b => world.solids.some(s => b.x + 0.2 > s.x0 && b.x - 0.2 < s.x1 && b.z + 0.2 > s.z0 && b.z - 0.2 < s.z1 && s.y1 > b.y + 0.36 && s.y0 < b.y + 1.6);
function tick(dt = 1 / 30, draw = false) {
  time += dt; const seated = rest.update(dt, Math.hypot(go.x, go.z) > 0.2); if (!seated) player.update(dt, go.x, go.z, go.run, life.pace(go.run)); if (cast.who !== 'lumo') lumo.update(dt, player, camera, seated); life.update(dt, { eyes: 1.5 });
  if (cast.who !== 'lotus') homes.lotus.update(dt, player, camera, life.watch('lotus')); if (cast.who !== 'metachan') homes.metachan.update(dt, camera, life.watch('metachan')); if (cast.who !== 'daisy') homes.daisy.update(dt, player, 1.5, life.watch('daisy')); if (cast.who !== 'wander') homes.wander.update(dt, player, 1.5, life.watch('wander'));
  cast.now.here.play(dt, { player, rest, seen: true, who: life.eyes, felt: { sum: new THREE.Color(1, 1, 1), dir: new THREE.Vector3(0, 1, 0) }, eye: lens.position }); life.after(dt); watch(dt);
  for (const r of others()) { r.deep = r.abroad && !r.rest.seat && Math.hypot(r.body.x - homes[r.id].door.x, r.body.z - homes[r.id].door.z) > 0.4 && inSolid(r.body) ? (r.deep ?? 0) + dt : 0; assert(r.deep < 1.5, `${r.id} is in the furniture at ${r.body.x.toFixed(2)}, ${r.body.y.toFixed(2)}, ${r.body.z.toFixed(2)} (${r.state})`); }
}
const run = (s, stop = () => false, dt) => { for (let t = 0; t < s; t += dt ?? 1 / 30) { tick(dt); if (stop()) return true; } return false; }, put = (x, y, z, facing = 0) => { if (rest.seat) rest.leave(); Object.assign(player, { x, y, z, facing, vx: 0, vz: 0, vy: 0 }); };

// How far apart the two palms are.
const a = new THREE.Vector3(), b = new THREE.Vector3(), palm = (id, s, v) => { const m = homes[id].motion, o = m.rig.bones['hand' + s]; m.rig.group.updateMatrixWorld(true); return o.localToWorld(v.set(0, -0.075 * m.size, 0)); };
const paw = (s, v) => { lumo.group.updateMatrixWorld(true); return lumo.move.rig.bones['fore' + s].localToWorld(v.set(0, -0.078, 0.006)); };
let gaps = [], held = 0, time0 = 0, apart = 0;
function watch(dt) {
  const h = life.holding; time0 += dt; if (!h?.on) { apart = 0; return; } held += dt; if ((apart += dt) < 1.2) return; const list = [];
  if (h.kind === 'hand') { const mine = cast.who === 'lumo' ? s => paw(s, a) : s => palm(cast.who, s, a); for (const [s, o] of [['L', 'R'], ['R', 'L']]) list.push(mine(s).distanceTo(palm(h.id, o, b))); } else if (h.kind === 'paw') for (const [s, o] of [['L', 'R'], ['R', 'L']]) list.push(palm(cast.who, s, a).distanceTo(paw(o, b))); else return;
  const g = Math.min(...list); assert(Number.isFinite(g)); gaps.push(g);
}
// Walks along these spots: [x, z] or [x, z, run].
function along(spots, most = 25) {
  for (const [x, z, fast, y = player.y] of spots) for (const p of life.nav.way(player, { x, y, z }, { near: 0.1 })) { let t = 0; for (;;) { const d = Math.hypot(p.x - player.x, p.z - player.z); if (d < 0.12) break; go = { x: (p.x - player.x) / d, z: (p.z - player.z) / d, run: !!fast }; tick(); assert((t += 1 / 30) < most, `stuck on the way to ${p.x}, ${p.z} at ${player.x.toFixed(2)}, ${player.z.toFixed(2)}`); } }
  go = { x: 0, z: 0 };
}
function report(what) { const s = gaps.sort((p, q) => p - q), at = k => s[Math.floor((s.length - 1) * k)] * 100; const line = `${what}: held ${(held / time0 * 100).toFixed(0)}% of the time, palms ${at(0.5).toFixed(1)} cm apart, ${at(0.95).toFixed(1)} at most 95% of the time, worst ${at(1).toFixed(1)}`; console.log(line); const out = { share: held / time0, mid: at(0.5), high: at(0.95) }; gaps = []; held = time0 = 0; return out; }
const UP = [[11.4, 5.2], [7.6, 1.7, false, 3]], DOWN = [[11.4, 5.4, false, 0]];
for (const id in HABITS) habits.choose(id, 'calm');
const E = Math.PI / 2, people = ['wander', 'lotus', 'daisy', 'metachan'];
const become = id => { if (cast.who === id) return; const was = cast.who; cast.who = id; player.flight = id === 'lumo' ? createFlight(player, world) : null; homes[id]?.away(true); if (id === 'lumo') lumo.away(true); homes[was]?.away(false); if (was === 'lumo') lumo.away(false); run(0.5); };

const meet = id => { life.home(); for (const r of others()) r.next = 60; run(40, () => { life.home(); return others().every(r => !r.abroad); }); const d = homes[id].door, f = life.nav.free(d.x + Math.sin(d.facing) * 0.9, d.y, d.z + Math.cos(d.facing) * 0.9) ? 0.9 : 0.6; put(d.x + Math.sin(d.facing) * f, d.y, d.z + Math.cos(d.facing) * f, d.facing + Math.PI); run(1); assert(life.near?.id === id, `${id} is not near but ${life.near?.id}`); life.hand(); assert(run(14, () => life.holding?.on), `${id} does not take your hand: ${JSON.stringify(life.holding)} ${by(id).state}`); };
const quick = process.argv[3] === 'quick';
const pets = process.argv[3] === 'pets';
if (!quick && !pets) for (const me of people) for (const id of people) {
  if (me === id) continue; become(me); meet(id); put(10.2, 0, 10.4, 0); run(16, () => life.holding?.on && Math.hypot(by(id).body.x - player.x, by(id).body.z - player.z) < 1); gaps = []; held = time0 = 0;
  along([[14.5, 9.9], [10.4, 10.6]]); run(1.5); const flat = report(`${me} and ${id}, about the house`); along(UP); run(2); along(DOWN); const steep = report(`${' '.repeat(me.length + id.length + 5)}  up the stairs and down`);
  assert(flat.share > 0.8 && flat.high < 6 && steep.share > 0.5 && steep.high < 13, 'the hands do not stay together'); life.hand(); assert(!life.holding); run(1);
}

// ---- What else happens hand in hand. The numbers are centimetres.
become('wander');
if (!pets) for (const id of people.slice(1)) {
  meet(id); put(14.3, 0, 9.6, 0.6); run(12, () => life.holding?.on); run(2); gaps = []; held = time0 = 0; const say = what => report(`wander and ${id}, ${what}`);
  player.moves.take('crouch'); run(3); const low = say('crouching'); player.moves.take('stand'); run(2); gaps = []; held = time0 = 0;
  along([[13, 9.6], [14.6, 9.6], [13, 9.6], [14.6, 9.6]]); run(1); const about = say('turning round');
const pair = seats.filter(s => s.f === 0 && s.pose === 'sit' && !s.taken && !s.pad && seats.some(o => o !== s && o.f === 0 && o.pose === 'sit' && !o.taken && !o.pad && Math.hypot(o.at[0] - s.at[0], o.at[1] - s.at[1]) < 1.1)); let sitting = null;
  for (const s of pair) { const f = life.nav.free(s.at[0] + Math.sin(s.facing) * 0.75, 0, s.at[1] + Math.cos(s.facing) * 0.75); if (f) { sitting = s; break; } } put(sitting.at[0] + Math.sin(sitting.facing) * 0.75, 0, sitting.at[1] + Math.cos(sitting.facing) * 0.75, sitting.facing); run(20, () => life.holding?.on); run(1); assert(rest.sit(sitting), 'no seat'); run(25, () => by(id).rest.seat && by(id).rest.share === 1); run(2); gaps = []; held = time0 = 0; run(4); assert(rest.seat && by(id).rest.seat && life.holding?.on, `${id} does not sit down next to you: ${by(id).state}`); const sat = say('sitting');
  rest.stand(); assert(run(15, () => !by(id).rest.seat && life.holding?.on), `${id} does not take your hand again after sitting`); player.jump?.(); run(2); assert(life.holding?.on);
  assert(low.high < 7 && about.mid < 6 && sat.high < 7, 'the hands do not stay together'); life.gesture('wave'); run(1); assert(life.holding?.on, 'a wave with the free hand lets go'); run(4); life.hug(); assert(!life.holding, 'a hug needs both arms'); run(12, () => !life.busy); run(2);
}

// ---- Lumo: by his paw, in your arms, let go upstairs, and as yourself.
const fetch0 = kind => { for (const r of others()) r.next = 60; run(40, () => { life.home(); return others().every(r => !r.abroad); }); const { me } = lumo.mind; let last = -9, tries = 0; assert(run(120, () => { if (life.near?.id === 'lumo') return true; if (time - last < 1) return false; last = time; if (!(++tries % 8)) lumo.mind.start('hover'); for (let i = 0; i < 8; i++) { const k = i + tries; const x = me.x + Math.sin(k * E / 2) * 0.9, z = me.z + Math.cos(k * E / 2) * 0.9; if (me.y < 2 && life.nav.free(x, 0, z)) { put(x, 0, z, k * E / 2 + Math.PI); break; } } return false; }), 'Lumo is never near: ' + JSON.stringify([me.x, me.y, me.z, me.doing, player.x, player.z, time])); life[kind](); assert.equal(life.holding?.kind, kind === 'carry' ? 'carry' : 'paw'); assert(run(10, () => life.holding?.on), 'Lumo does not come to your hand'); put(10.4, 0, 10.4); run(8, () => life.holding?.on && Math.hypot(me.x - player.x, me.z - player.z) < 0.7); run(1); gaps = []; held = time0 = 0; };
const chestFar = () => { const c = new THREE.Vector3(), g = new THREE.Vector3(); homes[cast.who].motion.rig.bones.chest.getWorldPosition(c); lumo.group.updateMatrixWorld(true); return c.distanceTo(lumo.group.getWorldPosition(g)); };
for (const me of people) {
  become(me); fetch0('hand'); along([[14.5, 9.9], [10.4, 10.6]]); const flat = report(`${me} and Lumo's paw, about the house`); along(UP); const steep = report(`${' '.repeat(me.length + 16)}up the stairs`); assert(flat.share > 0.8 && flat.high < 10 && steep.share > 0.6 && steep.mid < 5 && steep.high < 19, 'the paw slips out');
  life.carry(); assert(run(8, () => life.holding?.on), 'Lumo is not picked up upstairs'); run(1); along(DOWN); assert(life.holding?.on && chestFar() < 0.6, 'Lumo is left behind on the stairs'); along(UP); life.carry(); assert(!life.holding);
  assert(run(60, () => !lumo.mind.led), 'Lumo does not find the way down again'); assert(lumo.mind.air.free(lumo.mind.me.x, lumo.mind.me.y, lumo.mind.me.z)); console.log(`${me} carried Lumo down and up, and let him fly home`); run(2);
}
become('lumo'); meet('daisy'); put(14.3, 0, 9.6, 0.6); run(12, () => life.holding?.on); run(2); gaps = []; held = time0 = 0; along([[10.4, 10.6]]); const you = report('you as Lumo, with Daisy'); assert(you.share > 0.7 && you.high < 9); life.hand(); assert(!life.holding);
