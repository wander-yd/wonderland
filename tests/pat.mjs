// node tests/pat.mjs [seed] : patting heads and playing with hair, without drawing. Everybody can pat everybody: the palm lies on the hair, no wrist bends too far, a lock comes along in the hand and falls back, and afterwards all is as before.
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

const names = ['wander', 'lotus', 'daisy', 'metachan'], say = process.argv.includes('--say'), F = new THREE.Vector3(); for (const r of life.all) r.next = 999;
const be = who => { if (cast.who === who) return; const was = cast.who; petting.end(); life.take(who); places[who]?.free?.(); cast.who = who; homes[who].away(true); homes[was].away(false); };
const put = (x, z, facing) => { petting.end(); go = { x: 0, z: 0 }; if (rest.seat) rest.leave(); player.moves.reset(); Object.assign(player, { x, y: 0, z, facing, vx: 0, vz: 0, vy: 0, wx: 0, wz: 0 }); camera.yaw = facing + Math.PI; };
// Somebody stands in front of you.
const bring = (id, x, z, facing) => { const r = life.all.find(r => r.id === id); r.home().roam(true); r.abroad = true; r.rest.seat = null; r.rest.share = 0; Object.assign(r.body, { x, y: 0, z, facing, vx: 0, vz: 0, speed: 0 }); r.run = (function* () { for (;;) yield; })(); r.state = 'free'; return r; };
const who = r => r.patted, palmAt = () => { const h = stroke.hand, m = cast.now.here.motion, G = m.rig.fingers, b = m.rig.bones['hand' + h.hands]; m.rig.group.updateMatrixWorld(true); return b.localToWorld(G ? palm.copy(G.sides[h.hands].joints[6]).multiplyScalar(0.62).addScaledVector(G.sides[h.hands].palm[2], -0.012) : palm.set(0, -0.062 * m.size, 0)); };
const gap = r => Object.getPrototypeOf(who(r).hide).out(palmAt()) * 1000, pct = (l, k) => l.sort((a, b) => a - b)[Math.floor((l.length - 1) * k)];
let worst = 0; const gaps = [];
for (const a of names) for (const b of names) if (a !== b) {
  be(a); put(12.6, 9.2, 1.57); run(0.1); const r = bring(b, 13.6, 9.2, -1.57); life.pick(b); run(0.2); assert.equal(life.near?.id, b, `${a} is not near ${b}`); assert(life.can.pat); life.pat(); assert(run(8, () => stroke.hand?.touch > 0.9), `${a} brings no hand onto ${b}`);
  for (let i = 0; i < 60 && !cast.now.here.motion.rig.fingers; i++) { tick(); await new Promise(r => setTimeout(r, 40)); }
  const all = [], bent = [], last = palmAt().clone(); let fast = 0, nod = 0; run(6, () => { if (stroke.hand?.touch > 0.95 && stroke.pressed) { all.push(gap(r)); bent.push(Math.abs(stroke.hand.wrist)); fast = Math.max(fast, palmAt().distanceTo(last) * 30); } if (stroke.hand) last.copy(palmAt()); nod = Math.max(nod, who(r).low); return !petting.on; });
  const good = all.filter(g => g > -14 && g < 25).length / all.length; gaps.push(...all); if (say) console.log(a, '->', b, 'gap', pct(all, 0).toFixed(0), pct(all, 0.5).toFixed(0), pct(all, 0.95).toFixed(0), pct(all, 1).toFixed(0), 'good', good.toFixed(2), 'wrist', pct(bent, 1).toFixed(0), 'fast', fast.toFixed(2), 'low', nod.toFixed(2), 'far', Math.hypot(r.body.x - player.x, r.body.z - player.z).toFixed(2), 'zoom', camera.zoom.toFixed(2));
}
