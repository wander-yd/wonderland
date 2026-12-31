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
  const good = all.filter(g => g > -14 && g < 25).length / all.length; gaps.push(...all); if (say) console.log(a, '->', b, 'gap', pct(all, 0).toFixed(0), pct(all, 0.5).toFixed(0), pct(all, 0.95).toFixed(0), pct(all, 1).toFixed(0), 'good', good.toFixed(2), 'wrist', pct(bent, 1).toFixed(0), 'fast', fast.toFixed(2), 'low', nod.toFixed(2), 'far', Math.hypot(r.body.x - player.x, r.body.z - player.z).toFixed(2));
  assert(all.length > 60, `${a} pats ${b} in ${all.length} pictures only`); assert(good > 0.95, `${a} on ${b}: the palm is off the hair in ${((1 - good) * 100).toFixed(0)}% of the pictures`); assert(pct(bent, 1) < 60, `${a} on ${b}: a wrist bent by ${pct(bent, 1).toFixed(0)} degrees`); assert(fast < 1.2, `${a} on ${b}: the hand jumps`); assert(actsOf(r.home().motion).name === 'patted');
}

// ---- One pair for the rest. A lock is taken where the hair hangs, comes along, slides out when it is pulled further than it is long, and hangs as before.
const start = (a, b, stop = r => stroke.hand?.touch > 0.9) => { be(a); put(12.6, 9.2, 1.57); run(1); const r = bring(b, 13.6, 9.2, -1.57); life.pick(b); run(0.2); life.pat(); assert(run(9, () => stop(r)), `${a} brings no hand onto ${b}`); return r; };
const over = (r, what) => { petting.up(); petting.end(); run(4); assert(!petting.on && !petting.focus && !life.busy && !camera.least && !who(r).lock && actsOf(r.home().motion).name !== 'patted' && !r.body.through, `${what}: something is left over`); };
const c = new THREE.Vector3(), screen = p => { c.copy(p).project(lens); return [(c.x + 1) / 2 * innerWidth, (1 - c.y) / 2 * innerHeight]; };
let locks = 0; for (const b of ['lotus', 'metachan', 'daisy']) {
  const r = start('wander', b), w = who(r), { crown } = w, skin = Object.getPrototypeOf(w.hide), springs = r.home().her.springs; petting.move(0, 0); run(1.5); skin.move(); let best = null;
  for (let y = crown.mid.y - 0.3; y < crown.mid.y - 0.12; y += 0.02) for (let k = 0; k < 40; k++) { const s = skin.find(new THREE.Vector3(crown.mid.x + Math.sin(k / 6.366) * 0.15, y, crown.mid.z + Math.cos(k / 6.366) * 0.15)); if (!crown.hair.has(skin.bone(s))) continue; skin.at(s, at, n); const [x, z] = screen(at), good = -Math.hypot(at.x - player.x, at.z - player.z) + 0.3 * n.dot(new THREE.Vector3().subVectors(lens.position, at).normalize()); if (!best || good > best.good) best = { x, z, good }; }
  assert(best, `${b}: no hair hangs`); assert(petting.down(best.x, best.z), `${b}: the press misses`); if (!w.lock) { console.log(`${b}: no lock there`); over(r, b); continue; } locks++;
  const { name } = w.lock, bone = r.home().motion.rig.bones[name] ?? springs.all.find(b => b.bone.name === name).bone, tip = new THREE.Vector3(), was = bone.getWorldPosition(new THREE.Vector3()).clone(); run(1.2); assert(w.lock, `${b}: the lock is let go by itself`);
  let miss = 0, i = 0; run(1, () => { petting.move(best.x + Math.min(50, ++i * 2), best.z); return !w.lock; }); run(0.5); if (w.lock) { const s = springs.all.find(b => b.bone.name === name), way = s.bone.children.find(c => c.isBone); miss = palmAt().distanceTo(w.lock.now) * 1000; assert(miss < 60, `${b}: the hand is ${miss.toFixed(0)} mm from the lock`); }
  i = 0; run(4, () => { petting.move(best.x + 50 + ++i * 6, best.z + i * 3); return !w.lock; }); assert(!w.lock, `${b}: a lock is held however far you go`); petting.up(); run(3); if (say) console.log('lock of', b, 'miss', miss.toFixed(0), 'back within', (bone.getWorldPosition(tip).distanceTo(was) * 1000).toFixed(0)); over(r, b);
}
assert(locks >= 2, 'hardly anybody has a lock to take');

// Again at once, the button again, walking off on the way there and in the middle, another gesture, becoming the other one.
{ let r = start('wander', 'lotus'); life.pat(); run(0.1); assert(!petting.on); over(r, 'the button again'); r = start('wander', 'lotus'); go = { x: 0, z: 1 }; run(1.5); go = { x: 0, z: 0 }; assert(!petting.on, 'walking off does not end it'); over(r, 'walked off');
  r = start('wander', 'daisy', () => life.busy); run(0.4); life.pat(); over(r, 'called off on the way'); r = start('wander', 'daisy', () => life.busy); go = { x: 0, z: 1 }; run(1.5); go = { x: 0, z: 0 }; run(1); over(r, 'gone before they came');
  r = start('wander', 'daisy'); life.gesture('stretch'); over(r, 'a stretch'); run(6); r = start('wander', 'daisy'); life.home(); assert(petting.on); life.wave(); over(r, 'a wave'); run(4); start('wander', 'daisy'); be('daisy'); run(3); assert(!petting.on && !life.busy && !petting.focus, 'became the patted one'); }
// Whoever sits stays seated when your arm reaches, and gets up for you when it doesn't. You get up from your own seat.
{ be('wander'); const s = seats.find(s => s.pose === 'sit' && s.f === 0 && !s.taken && !s.shut && !s.tv && Math.hypot(s.at[0] - 9.3, s.at[1] - 7.6) < 3), sx = Math.sin(s.facing), sz = Math.cos(s.facing);
  for (const [far, stays] of [[0.5, true], [1.3, false]]) { put(12.6, 9.2, 1.57); run(1); const r = bring('lotus', s.at[0] + sx * 0.6, s.at[1] + sz * 0.6, s.facing); Object.assign(r.rest, { seat: s, share: 0, up: false, from: { x: r.body.x, y: 0, z: r.body.z, facing: r.body.facing } }); s.taken = 'lotus'; run(3); let x = s.at[0] + sx * far, z = s.at[1] + sz * far; put(x, z, s.facing + Math.PI); life.pick('lotus'); run(0.2); if (life.near?.id !== 'lotus') { console.log('not near, seated', far, life.near?.id); continue; } life.pat(); const did = run(9, () => stroke.hand?.touch > 0.9); if (say) console.log('seated', far, did, !!r.rest.seat, stroke.hand && gap(r).toFixed(0)); assert(did, `no hand on somebody seated, ${far}`); assert.equal(!!r.rest.seat, stays, `seated at ${far}`); run(1); assert(gap(r) > -20 && gap(r) < 35, `seated: ${gap(r).toFixed(0)} mm`); over(r, 'seated'); }
}
// Anything, in any order.
put(12.6, 9.2, 1.57); const all = ['lotus', 'daisy', 'metachan']; for (let i = 0; i < 140; i++) {
  const k = Math.floor(random() * 11), x = random() * 900, y = random() * 700; go = { x: 0, z: 0 }; if (i % 12 === 0) { put(12.6, 9.2, 1.57); bring(all[i / 12 % 3], 13.5, 9.2, -1.57); life.pick(all[i / 12 % 3]); }
  if (k < 4) life.pat(); else if (k === 4) petting.down(x, y); else if (k === 5) petting.move(x, y); else if (k === 6) petting.up(); else if (k === 7) go = { x: Math.sin(i), z: Math.cos(i) }; else if (k === 8) life.hug(); else if (k === 9) life.hand(); else life.home();
  run(random() * 1.6, undefined, random() < 0.1 ? 0.1 : 1 / 30);
}
go = { x: 0, z: 0 }; petting.up(); if (life.holding) life.hand(); petting.end(); run(12); assert(!petting.on && !petting.focus && !life.busy && !camera.least && life.all.every(r => !r.body.through && !r.patted?.lock), 'something is left over');
console.log(`patting: 12 pairs, palm ${pct(gaps, 0.01).toFixed(0)} to ${pct(gaps, 0.99).toFixed(0)} mm from the hair, ${locks} locks taken and let go`);
