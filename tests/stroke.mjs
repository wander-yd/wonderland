// node tests/stroke.mjs [seed] : stroking Lumo, without drawing. The palm lies on his skin wherever he is stroked, never jumps, and his fur gets up again.
// Asleep on the floor he stays where he is and you go down beside him. Whatever else happens meanwhile, in any order, everything ends as it began.
import assert from 'node:assert/strict';
import { THREE } from './setup/plain.mjs';
const { wholeWorld } = await import('../tools/world.mjs'), { createPlayer } = await import('../src/player.js'), { createCamera } = await import('../src/camera.js'), { createRest } = await import('../src/rest.js'), { seats } = await import('../src/layout.js');
const { createLife } = await import('../src/life/life.js'), { createHabits } = await import('../src/life/habits.js'), { actsOf } = await import('../src/life/acts.js'), { RESIDENTS: PEOPLE } = await import('../src/people/all.js'), { createPlace } = await import('../src/place.js'), { SPOTS } = await import('../src/lumo/mind.js');
let seed = +(process.argv[2] ?? 7); const random = () => { let t = (seed = (seed + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; Math.random = random;

const looks = await Promise.all(['room/study', 'daisy/boxbed', 'meta/halo', 'game/billiards'].map(n => import(`../src/${n}.js`))), world = wholeWorld(looks), lens = new THREE.PerspectiveCamera(62, 900 / 700, 0.06, 150), scene = new THREE.Scene(), tracer = { lamp: () => 0.1, cast: () => ({ t: 0 }) };
globalThis.innerWidth = 900; globalThis.innerHeight = 700; globalThis.matchMedia = () => ({ matches: false });
const player = createPlayer(world, undefined, 'you'), camera = createCamera(lens, world), rest = createRest(world, player, camera), common = { scene, lens, tracer, world }, places = Object.fromEntries(PEOPLE.filter(p => p.place).map(p => [p.id, createPlace(world, p.place, p.id)])), homes = Object.fromEntries(await Promise.all(PEOPLE.map(async p => [p.id, await p.home({ ...common, player, place: places[p.id] })])));
homes.lotus.settle(looks[0]); homes.metachan.settle(looks[2]); homes.wander.away(false); homes.daisy.away(false); const lumo = await (await import('../src/lumo/visit.js')).createVisit(scene, lens, tracer, world, []);
const cast = { who: 'wander', get now() { return { here: homes[this.who], eye: 1.5 }; } }, life = createLife({ lumo: () => lumo, world, player, rest, cast, camera, lens, random, habits: createHabits(), people: PEOPLE.map(p => ({ id: p.id, zh: p.zh, home: () => homes[p.id], place: places[p.id] })) });
const { petting } = life, { stroke } = petting, { me } = lumo.mind; places.wander.free(); homes.wander.away(true);
let go = { x: 0, z: 0 }; const at = new THREE.Vector3(), n = new THREE.Vector3(), palm = new THREE.Vector3();
function tick(dt = 1 / 30) {
  const seated = rest.update(dt, Math.hypot(go.x, go.z) > 0.2, go); if (!seated) player.update(dt, go.x, go.z, false, life.pace(false)); camera.update(dt, petting.focus ?? player); lens.updateMatrixWorld(); life.update(dt, { eyes: 1.5 }); lumo.update(dt, player, camera, seated); petting.step(dt);
  for (const id in homes) if (cast.who !== id) homes[id].update(dt, player, 1.5, life.watch(id));
  cast.now.here.play(dt, { player, rest, seen: true, who: life.eyes, felt: { sum: new THREE.Color(1, 1, 1), dir: new THREE.Vector3(0, 1, 0) }, eye: lens.position }); life.after(dt);
  assert([me.x, me.y, me.z, me.facing, player.x, player.z, player.facing, camera.yaw, camera.zoom].every(Number.isFinite)); cast.now.here.motion.rig.group.traverse(o => { assert(!o.isBone || Number.isFinite(o.quaternion.x + o.position.x), `${o.name} is nowhere`); });
}
const run = (s, stop = () => false, dt = 1 / 30) => { for (let t = 0; t < s; t += dt) { tick(dt); if (stop()) return true; } return false; };
// Where on the screen a point of his skin is.
const hide = lumo.hide, screen = q => { const v = hide.at(hide.find(at.set(...q)), at, n).project(lens); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; };
// The middle of the palm, and how far it is out of his skin, in millimetres.
const middle = () => { const h = stroke.hand, m = cast.now.here.motion, F = m.rig.fingers, b = m.rig.bones['hand' + h.hands]; m.rig.group.updateMatrixWorld(true); return b.localToWorld(F ? palm.copy(F.sides[h.hands].joints[6]).multiplyScalar(0.62).addScaledVector(F.sides[h.hands].palm[2], -0.012) : palm.set(0, -0.062 * m.size, 0)); }, gap = () => hide.out(middle()) * 1000;
const put = (x, z, facing, who) => { petting.end(); go = { x: 0, z: 0 }; if (rest.seat) rest.leave(); player.moves.reset(); Object.assign(player, { x, y: 0, z, facing, vx: 0, vz: 0, vy: 0, wx: 0, wz: 0 }); camera.yaw = facing + Math.PI; if (who) { Object.assign(me, { x: x + Math.sin(facing) * who, y: 1.15, z: z + Math.cos(facing) * who, down: 0, vx: 0, vy: 0, vz: 0 }); lumo.mind.start('hover'); } };
const pct = (l, k) => l.sort((a, b) => a - b)[Math.floor((l.length - 1) * k)];

// By the key: he comes, the hand goes by itself, and after a while it is over and the view as before.
put(12.6, 9.2, 1.57, 1.6); run(0.3); const zoom = camera.zoom; life.hug(); assert(petting.on && run(4, () => stroke.hand?.touch > 0.9), 'the key brings no hand onto him'); assert(Math.abs(gap()) < 25); assert(run(25, () => !petting.on), 'it never ends'); run(1.5); assert(Math.abs(camera.zoom - zoom) < 1e-6 && !petting.focus && !camera.least, 'the view does not come back');
assert(run(9, () => !lumo.coat.many), 'his fur stays flat'); assert(!actsOf(cast.now.here.motion).busy);

// By pressing on him, all over him, as everybody.
const P = lumo.group.getObjectByName('body').geometry.attributes.position, all = [], bent = []; let fast = 0;
for (const who of ['wander', 'lotus', 'daisy', 'metachan']) {
  if (cast.who !== who) { const was = cast.who; petting.end(); places[who]?.free?.(); cast.who = who; homes[who].away(true); homes[was].away(false); } put(12.6, 9.2, 1.57, 0.7); run(0.2); assert(petting.begin(false) && run(4, () => stroke.on), `${who} does not begin`); run(1);
  for (let i = 0; i < 100 && !cast.now.here.motion.rig.fingers; i++) { petting.down(...screen([0, 0.315, 0.14])); tick(); petting.up(); await new Promise(r => setTimeout(r, 50)); } assert(cast.now.here.motion.rig.fingers);      // their shapes are read when a hand first needs them
  let there = 0; for (let i = 0; i < 90 && there < 16; i++) {
    const v = Math.floor(random() * P.count); if (!petting.on) { petting.begin(false); run(4, () => stroke.on); } if (!petting.down(...screen([P.getX(v), P.getY(v), P.getZ(v)]))) continue; run(1.4); there++; all.push(gap()); bent.push(Math.abs(stroke.hand.wrist)); petting.up(); run(random() * 0.8);
  }
  assert(there === 16, `${who}: only ${there} places could be pressed`);
}
const good = all.filter(g => g > -4 && g < 10).length / all.length; assert(good > 0.8 && pct(all, 0) > -14, `the palm is ${pct(all, 0).toFixed(1)} to ${pct(all, 1).toFixed(1)} mm from his skin, ${(good * 100).toFixed(0)}% where it should be`); assert(pct(bent, 1) < 53, `a wrist bends ${pct(bent, 1).toFixed(0)} degrees`);

// The pointer jumps from his head to his tail and back: the hand goes there, it doesn't jump. The same for a second press right after letting go.
if (cast.who !== 'wander') { const was = cast.who; petting.end(); cast.who = 'wander'; homes.wander.away(true); homes[was].away(false); } put(12.6, 9.2, 1.57, 0.7); run(0.3); petting.begin(false); run(4, () => stroke.on); run(1); const HEAD = [0, 0.315, 0.14], TAIL = [0.03, 0.14, -0.2]; assert(petting.down(...screen(HEAD))); run(1.5);
const last = middle().clone(), steady = (s, f = () => {}) => run(s, () => { f(); if (!stroke.hand) return false; fast = Math.max(fast, middle().distanceTo(last) * 30); last.copy(palm); return false; });
steady(2.5, () => petting.move(...screen(TAIL))); steady(2.5, () => petting.move(...screen(HEAD))); petting.up(); steady(0.3); petting.down(...screen(TAIL)); steady(1.5); assert(fast < 2.2, `the hand jumps, ${fast.toFixed(1)} m/s`);
// Walking off ends it, and he goes on with his day.
go = { x: 0, z: 1 }; run(0.4); assert(!petting.on && !stroke.on && !lumo.mind.petted, 'walking off does not end it'); go = { x: 0, z: 0 }; petting.up(); run(8); assert(!lumo.coat.many);

// On the floor he goes on sleeping, you go down beside him, and get up again. Nobody's hand strokes the air where the arm is too short; straight down on him a wrist bends no further, so that the palm may stand up on its fingers, 5 cm at most in the middle.
for (const who of ['lotus', 'daisy', 'metachan', 'wander']) { if (cast.who !== who) { const was = cast.who; petting.end(); cast.who = who; homes[who].away(true); homes[was].away(false); }
for (const [id, way] of [['fire', 'sleep'], ['rug', 'lie']]) {
  const s = SPOTS.find(s => s.id === id); let free = null; for (let i = 0; i < 24 && !free; i++) { const a = i * Math.PI / 12, x = s.at[0] + Math.sin(a) * 0.95, z = s.at[2] + Math.cos(a) * 0.95; if (!player.blocked(x, z, 0)) free = [x, z]; }
  put(12.6, 9.2, 1.57); for (let i = 0; i < 5 && !(me.doing === way && me.down === 1); i++) { Object.assign(me, { x: s.at[0], y: s.at[1] + 0.9, z: s.at[2], down: 0 }); lumo.mind.start('travel', s, way); run(5, () => me.down === 1); } put(...free, Math.atan2(s.at[0] - free[0], s.at[2] - free[1])); run(0.2); assert.equal(me.doing, way); const x = me.x, z = me.z;
  assert(petting.begin()); assert(run(5, () => stroke.hand?.touch > 0.9), `${who}, ${id}: no hand on him`); let lay = 0; run(2, () => (lay = gap() > -12 && gap() < 30 ? lay + 1 : 0) > 9); assert.equal(player.moves.stance, 'crouch'); assert(me.down === 1 && Math.hypot(me.x - x, me.z - z) < 0.05 && me.asleep === (way === 'sleep'), `${who}, ${id}: he does not stay lying`); assert(lay > 9, `${who}, ${id}: the palm doesn't lie on him, ${gap().toFixed(0)} mm`);
  { let n = 0, off = 0; run(4.2, () => { if (stroke.hand?.touch > 0.9) { n++; if (gap() > 50) off++; } return false; }); assert(n > 40 && off / n < 0.05, `${who}, ${id}: the hand strokes the air in ${off} of ${n} pictures`); }
  petting.end(); run(1); assert(player.moves.stance === 'stand' && me.down === 1, `${who}, ${id}: ${player.moves.stance}, ${me.doing}`);
} }
// On a seat he comes to you.
{ const s = seats.find(s => s.pose === 'sit' && s.f === 0 && !s.taken && !s.shut && !s.tv && Math.hypot(s.at[0] - 9.3, s.at[1] - 7.6) < 3); put(s.at[0] + Math.sin(s.facing) * 0.6, s.at[1] + Math.cos(s.facing) * 0.6, s.facing); rest.sit(s); run(1.5); Object.assign(me, { x: player.x + Math.sin(s.facing) * 1.2, y: 1.3, z: player.z + Math.cos(s.facing) * 1.2, down: 0 }); lumo.mind.start('hover'); assert(petting.begin() && run(6, () => stroke.hand?.touch > 0.9), 'no hand on him from a seat'); run(1); const g = gap(); assert(g > -15 && g < 40, `seated: ${g.toFixed(0)} mm`); rest.stand(); run(0.3); assert(!petting.on); run(1.5); }

// A fingertip counts further beside him than the mouse, and no finger walks you off while it is on, or in the moment after it ended by itself: you may just be going on.
{ put(12.6, 9.2, 1.57, 0.7); camera.zoom = 4; run(0.1); assert(!petting.stays); hide.move(); const s = screen([0, 0.17, 0]), out = f => { for (let i = 0; i < 400; i++) if (!stroke.over(s[0] - i, s[1], f)) return i; return 400; }; const far = out(true) - out(false); assert(far > 3 && far <= 40, `a finger reaches ${far} points further than the mouse`);
  assert(petting.begin(false) && run(8, () => stroke.on)); assert(petting.stays); assert(run(20, () => !petting.on), 'it never ends by itself'); assert(petting.stays, 'a finger just after it walks'); run(2); assert(!petting.stays); assert(petting.begin()); run(1); petting.end(); assert(!petting.stays, 'after the button you may walk at once'); }

// Anything, in any order.
put(12.6, 9.2, 1.57, 0.7); for (let i = 0; i < 160; i++) {
  const k = Math.floor(random() * 11), v = Math.floor(random() * P.count), s = screen([P.getX(v), P.getY(v), P.getZ(v)]); go = { x: 0, z: 0 };
  if (k < 3) petting.down(...s); else if (k === 3) petting.move(...s); else if (k === 4) petting.up(); else if (k === 5) go = { x: Math.sin(i), z: Math.cos(i) }; else if (k === 6) life.wave(); else if (k === 7) life.hug(); else if (k === 8) life.hand(); else if (k === 9) player.moves.take('crouch'); else life.gesture('stretch');
  run(random() * 0.8, undefined, random() < 0.1 ? 0.1 : 1 / 30);
}
go = { x: 0, z: 0 }; petting.up(); if (life.holding) life.hand(); petting.end(); run(9); assert(!petting.on && !petting.focus && !lumo.mind.petted && !lumo.coat.many && !camera.least, 'something is left over');
console.log(`stroking Lumo: ${all.length} places, ${(good * 100).toFixed(0)}% of them within -4 to 10 mm, worst ${pct(all, 0).toFixed(0)} and ${pct(all, 1).toFixed(0)}; at most ${fast.toFixed(1)} m/s from head to tail`);
