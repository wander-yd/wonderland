// node tests/notice.mjs : do they notice you coming in? The rules alone, then in the real house without drawing: everybody who can looks up, at most one gets up, comes to you, and goes back to what they were at.
import assert from 'node:assert/strict';
import { THREE } from './setup/plain.mjs';
const { wholeWorld } = await import('../tools/world.mjs'), { createPlayer } = await import('../src/player.js'), { createCamera } = await import('../src/camera.js'), { createRest } = await import('../src/rest.js'), { seats, FLOOR_Y } = await import('../src/layout.js');
const { createLife } = await import('../src/life/life.js'), { createHabits } = await import('../src/life/habits.js'), { actsOf } = await import('../src/life/acts.js'), { createNotice, KINDS, SIZES, CALM } = await import('../src/life/notice.js'), { createLaid } = await import('../src/life/laid.js'), { RESIDENTS: PEOPLE } = await import('../src/people/all.js'), { createPlace } = await import('../src/place.js'), { turn } = await import('../src/maths.js');
let seed = 11; const random = () => { let t = (seed = (seed + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const COMES = 'you come in';

// ---- The rules alone.
{
  let up = 0, most = 0; const count = { free: [0, 0, 0, 0], read: [0, 0, 0, 0] }, soon = [], N = 1500;
  for (let i = 0; i < N; i++) {
    up = 0; const n = createNotice({ random, look: () => true, goes: () => { up++; return true; }, sign: () => {} }); for (const [id, act] of [['a', null], ['b', 'read'], ['c', null], ['d', 'think']]) { const size = n.tell(COMES, { id, act }); if (id === 'a') count.free[size]++; if (id === 'b') count.read[size]++; }
    for (let t = 0; t < 6; t += 0.05) n.tick(0.05); most = Math.max(most, up); soon.push(n.tell(COMES, { id: 'a', gone: KINDS[COMES].fresh - 1 }));
    assert(n.tell(COMES, { id: 'c', can: false }) < 3, 'gets up although they can\'t'); for (let t = 0; t < 6; t += 0.05) n.tick(0.05); n.tell(COMES, { id: 'd' }); for (let t = 0; t < 6; t += 0.05) n.tick(0.05); assert.equal(up, most ? Math.min(up, 1) : 0, 'a second one gets up right after the first');
  }
  const share = (k, size) => count[k].slice(size).reduce((a, b) => a + b) / N; assert.equal(most, 1, `${most} get up at once`); assert(soon.every(s => s === 1), 'more than a look, although you have only just been there');
  assert(share('free', 1) === 1 && share('read', 1) > 0.75 && share('read', 1) < 0.95, `a reader notices at once ${share('read', 1)}`); assert(share('free', 3) > 0.7 && share('read', 3) > 0.2 && share('read', 3) < share('free', 3) - 0.2, `gets up: free ${share('free', 3)}, reading ${share('read', 3)}`); assert.equal(SIZES.length, 3);
  console.log(`somebody free would get up ${(share('free', 3) * 100).toFixed(0)}% of the time, a reader ${(share('read', 3) * 100).toFixed(0)}% and looks up at once ${(share('read', 1) * 100).toFixed(0)}%; never two at once`);
}

// ---- The house.
const looks = await Promise.all(['room/study', 'daisy/den', 'meta/halo', 'game/billiards', 'bedroom/maps'].map(f => import(`../src/${f}.js`))), world = wholeWorld(looks), lens = new THREE.PerspectiveCamera(80, 16 / 9, 0.06, 60), scene = new THREE.Scene(), tracer = { lamp: () => 0.1, cast: () => ({ t: 0 }) };
const player = createPlayer(world, undefined, 'you'), rest = createRest(world, player, createCamera(lens, world)), places = Object.fromEntries(PEOPLE.filter(p => p.place).map(p => [p.id, createPlace(world, p.place, p.id)])), homes = Object.fromEntries(await Promise.all(PEOPLE.map(async p => [p.id, await p.home({ scene, lens, tracer, world, player, place: places[p.id] })])));
homes.lotus.settle(looks[0]); homes.metachan.settle(looks[2]); homes.daisy.away(false); places.wander.free(); homes.wander.away(true);
const cast = { who: 'wander', get now() { return { here: homes[this.who], eye: 1.5, bodiless: this.only }; } }, habits = createHabits(), life = createLife({ world, player, rest, cast, people: PEOPLE.map(p => ({ id: p.id, zh: p.zh, home: () => homes[p.id], place: places[p.id] })), habits, lens, random });
const by = id => life.all.find(r => r.id === id), D = by('daisy'), L = by('lotus'), act = r => actsOf(homes[r.id].motion), where = r => r.abroad ? r.body : homes[r.id].motion.rig.group.position, far = r => Math.hypot(where(r).x - player.x, where(r).z - player.z), sofa = seats.find(s => s.zh === '沙發' && s.at[0] > 11 && s.at[1] === 7.7);
lens.position.set(11.4, 2.5, 10.9); lens.lookAt(8.6, 0.7, 6.9); lens.updateProjectionMatrix();
let path = []; const go = { x: 0, z: 0 }, things = () => scene.children.length;
// Nothing jumps from one picture to the next: hands beside the hips (metres a second), head and body as they turn (degrees a second), the book, in the hand or where it lies.
const MOST = { hand: 4, head: 420, body: 300, book: 2.5 }, last = {}, quickest = {}, middle = o => new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
function steady(r, dt) {
  const { group, bones } = homes[r.id].motion.rig; if (r.abroad && !r.seen) { delete last[r.id]; return; } group.updateMatrixWorld(true); const at = b => new THREE.Vector3().setFromMatrixPosition(b.matrixWorld), hips = at(bones.hips), beside = b => at(b).sub(hips).applyAxisAngle(new THREE.Vector3(0, 1, 0), -group.rotation.y);
  const lies = scene.children[none], held = inHand(r), now = { L: beside(bones.handL), R: beside(bones.handR), head: bones.head.getWorldQuaternion(new THREE.Quaternion()), yaw: group.rotation.y, book: r === D && (lies || held) ? middle(lies ?? held) : null }, was = last[r.id]; last[r.id] = now; if (!was) return;
  const v = { hand: Math.max(now.L.distanceTo(was.L), now.R.distanceTo(was.R)) / dt, head: now.head.angleTo(was.head) / dt * 57.3, body: Math.abs(turn(now.yaw - was.yaw)) / dt * 57.3, book: now.book && was.book ? now.book.distanceTo(was.book) / dt : 0 };
  for (const k in v) { quickest[k] = Math.max(quickest[k] ?? 0, v[k]); assert(v[k] < MOST[k], `${r.id}: ${k} jumps, ${v[k].toFixed(1)} a second, ${r.state}, ${act(r).name}`); }
}
// You walk along the path, everybody lives on, and each() may end it. Counts how long anybody looks at you without a break.
let longest = 0, watched = false; const stares = {};
function run(secs, each = () => false, dt = 1 / 30) {
  for (let t = 0; t < secs; t += dt) {
    if (path.length) { const [x, z] = path[0], dx = x - player.x, dz = z - player.z, d = Math.hypot(dx, dz); if (d < 0.15) path.shift(); go.x = path.length ? dx / d : 0; go.z = path.length ? dz / d : 0; } else go.x = go.z = 0;
    if (!rest.update(dt, Math.hypot(go.x, go.z) > 0.2, go)) player.update(dt, go.x, go.z, false); life.update(dt, { eyes: 1.5 }); for (const id in homes) if (id !== cast.who) homes[id].update(dt, player, 1.5, life.watch(id));
    for (const r of life.all) { stares[r.id] = life.attention.at(r.id) === 'you' && r.state !== 'talk' ? (stares[r.id] ?? 0) + dt : 0; longest = Math.max(longest, stares[r.id]); } assert(life.all.filter(r => r.side).length < 2, 'two are up for you at once'); for (const r of life.all) assert(r.abroad || !r.go.x && !r.go.z, `${r.id} walks, but has not got up`); if (watched) for (const r of [D, L]) steady(r, dt); if (each(t)) return true;
  } return false;
}
const way = (x, z) => { path = (life.nav.way(player, { x, y: player.y, z }, { near: 0.1 }) ?? []).map(p => [p.x, p.z]); assert(path.length, 'no way there'); }, put = (x, z, facing = Math.PI, y = 0) => { if (rest.seat) rest.leave(); path = []; Object.assign(player, { x, y, z, facing, vx: 0, vz: 0, vy: 0 }); };
// Daisy at home and Lotus on the other sofa, each busy with something ('' for nothing much), or Lotus upstairs, out of the way (null). You are out in the hall, and they have not seen you for long.
const keeps = (r, name, secs = 300) => (function* () { const a = act(r); if (name) { a.play(name, { long: secs }); r.state = 'idle'; if (name === 'read') r.look = null; } else r.state = 'free'; for (let t = secs; t > 0; t -= r.dt) yield; r.look = undefined; })();
function set(daisy, lotus = null, gone = 1e9) {
  put(15, 3); for (const r of [D, L]) habits.choose(r.id, 'calm'); life.home(); life.notice.tick(CALM + 1); run(2, undefined, 0.1); assert(run(60, () => !D.abroad && homes.daisy.share === 1 && !D.side && !L.side, 0.1), `Daisy is not home: ${D.state}`); for (const r of [D, L]) { habits.choose(r.id, 'own'); r.run?.return(); r.run = null; act(r).stop(); }
  if (L.abroad) life.take('lotus'); if (lotus !== null) { homes.lotus.roam(true); Object.assign(L.body, { x: 10.3, y: 0, z: 7.7, facing: sofa.facing }); L.abroad = true; Object.assign(L.rest, { seat: sofa, share: 1, up: false, from: { x: 10.3, y: 0, z: 7.7, facing: sofa.facing } }); sofa.taken = 'lotus'; }
  D.run = keeps(D, daisy); L.run = keeps(L, lotus); run(2); put(6.2, 11.3); for (const r of life.all) r.since = gone;
}
const inHand = r => homes[r.id].motion.rig.group.children.find(o => o.isGroup && o.visible && o.children.length && !o.isBone && !o.isSkinnedMesh);
const came = r => r.abroad && r.side && far(r) < 2.1 && r.body.speed < 0.1 && typeof r.face === 'function';      // stands with you and turns to you; whoever is only about to set off stands too
// From behind you, where the game's camera is: whoever has come to you is not hidden by your own back.
const shown = what => { const at = { x: player.x - Math.sin(player.facing) * 3.35, z: player.z - Math.cos(player.facing) * 3.35 }, to = p => Math.atan2(p.x - at.x, p.z - at.z), aside = Math.abs(turn(to(D.body) - to(player))) * 57.3; assert(aside > 8 && aside < 40, `${what}: Daisy stands ${aside.toFixed(0)}° beside you in the picture`); return aside; };
// So that it doesn't hang on chance who gets up: this one cares very much, the others hardly.
let sure = null; { const { tell } = life.notice; life.notice.tell = (k, o) => { let n = tell(k, sure ? { ...o, cares: o.id === sure ? 4 : 0.4 } : o); while (sure === o.id && !n) n = tell(k, { ...o, cares: 4 }); return n; }; }
for (const r of life.all) habits.choose(r.id, 'calm'); run(1); for (const id of ['daisy', 'lotus']) habits.choose(id, 'own'); const none = things();

// Everywhere one can sit side by side there is a place for a book beside them: on the seat, near enough for the hand, and not where somebody else sits.
{
  const laid = createLaid({ world, seats }); let n = 0;
  for (const s of seats.filter(s => s.pose === 'sit' && /沙發|窗邊/.test(s.zh))) { const y = FLOOR_Y[s.f], p = laid.beside({ x: s.at[0], y, z: s.at[1], facing: s.facing, h: s.h }), under = p && world.blocks.find(b => p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1 && Math.abs(b.y1 - p.y) < 0.13); if (s.zh === '書房的沙發' && !p) continue; assert(p && under, `nowhere to lay a book beside ${s.zh} ${s.at}`); assert(Math.hypot(p.x - s.at[0], p.z - s.at[1]) < 0.45 && seats.every(q => q === s || q.f !== s.f || Math.hypot(q.at[0] - p.x, q.at[1] - p.z) > 0.3), `the book lies badly beside ${s.zh} ${s.at}`); n++; }
  assert(n > 8, `only ${n} seats`);
}

// Eight times you walk in, and what happens hangs on chance: how soon they look, and whether somebody gets up.
{
  const when = []; let ups = 0, missed = 0; longest = 0;
  for (let i = 0; i < 8; i++) { set(['read', 'drink', '', 'think'][i % 4], ['drink', '', 'read', 'read'][i % 4]); way(8.05, 8.1); const first = {}, saw = {}; let up = false; run(16, t => { for (const r of [D, L]) { if (saw[r.id] === undefined && r.since === 0) saw[r.id] = t; if (first[r.id] === undefined && life.attention.at(r.id) === 'you') first[r.id] = t; } up ||= !!(D.side || L.side); if (t > 11 && !path.length && player.z < 9) way(6.2, 11.3); }); for (const r of [D, L]) if (first[r.id] === undefined) missed++; else when.push(first[r.id]); ups += up; }
  when.sort((a, b) => a - b); console.log(`you walk in eight times to two of them: ${when.length} of 16 look up, the half within ${when[when.length >> 1].toFixed(1)} s of setting off, somebody gets up ${ups} times, longest look ${longest.toFixed(1)} s`); assert(missed <= 1, `${missed} never look up`); assert(when[Math.floor(when.length * 0.85)] < 5.5, 'they look up late'); assert(ups >= 3, `somebody gets up only ${ups} times`); assert(longest < 6.5, `stares for ${longest.toFixed(1)} s`);
  set('', '', 60); way(8.05, 8.1); let up = false; run(14, () => { up ||= !!(D.side || L.side); }); assert(!up, 'gets up although you have only just been there');
}

// The whole of it: the book is laid beside her, she comes, stands with you, looks after you, and reads on where she was.
sure = 'daisy';
{
  set('read', 'drink'); watched = true; way(8.05, 8.1); assert(run(14, () => D.abroad), 'Daisy does not get up'); assert.equal(things(), none + 1, 'the book does not lie on the sofa'); assert.notEqual(act(D).name, 'read');
  assert(run(12, () => came(D)), `does not come: ${far(D).toFixed(2)} m`); run(1); shown('walking in'); const to = Math.abs(turn(Math.atan2(player.x - D.body.x, player.z - D.body.z) - D.body.facing)); assert(far(D) > 1 && to < 0.4, `stands ${far(D).toFixed(2)} m away and turned ${to.toFixed(2)} from you`); run(3); assert(D.abroad && came(D), 'is gone again at once');
  // You set off: she looks after you at once, not only when you are out of reach.
  run(9, () => life.attention.at('daisy') !== 'you'); way(6.2, 11.3); let soon = null; run(0.5, t => { soon = t; return life.attention.at('daisy') === 'you'; }); assert(life.attention.at('daisy') === 'you', 'does not look when you set off');
  assert(run(30, () => !D.abroad && act(D).name === 'read'), `does not go on reading: ${D.state}`); run(1.5); assert.equal(things(), none, 'a book is left lying'); assert(!D.left?.book || D.side, 'has not taken it up'); assert(run(60, () => !D.side)); assert.equal(D.left, null); assert(act(D).name === 'read' && inHand(D), 'reads without a book'); watched = false;
  console.log(`Daisy lays the book down, comes, stands with you, looks up ${soon.toFixed(1)} s after you set off, and reads on when you have gone; quickest: hand ${quickest.hand.toFixed(1)} m/s beside the hips, book ${quickest.book.toFixed(1)} m/s, head ${quickest.head.toFixed(0)}°/s, body ${quickest.body.toFixed(0)}°/s`);
}
// Wherever you stop and whichever way you look, she stands where you see her: not hidden by your own back, and not behind you, before the camera.
for (const [x, z, facing] of [[8.1, 9.2, 2.6], [9.9, 8.6, 2.4], [8.1, 8.6, 0.3], [7.7, 10.3, 2.2]]) { set('', 'drink'); put(x, z, facing); assert(run(20, () => came(D)), `you at ${x}, ${z}: does not come, ${D.state}`); run(0.5); shown(`you at ${x}, ${z}`); }
// You walk on through the room: she gives up and goes back. You sit down: she sits near you.
{
  set('think', 'drink'); way(8.05, 8.1); assert(run(14, () => D.abroad)); way(7.6, 3.6); assert(run(40, () => !D.side && !D.abroad), 'runs after you for ever'); put(15, 3);
  set('read', null); way(8.05, 8.1); assert(run(16, () => came(D))); const s = seats.find(s => s.at[0] === 11.02 && s.at[1] === 8.45); way(10.25, 8.45); run(5, () => !path.length); rest.sit(s); assert(run(14, () => D.rest.seat && D.rest.share === 1), 'does not sit down with you'); assert(far(D) < 2.6, `sits ${far(D).toFixed(1)} m away`); run(6); assert(D.rest.seat, 'gets up at once'); rest.stand(); run(2); way(6.2, 11.3); assert(run(40, () => !D.abroad && act(D).name === 'read')); run(1.5); assert.equal(things(), none);
}
// You sit down near somebody who is on their own seat: they stay where they are. You move on and sit down further off: they get up first and then come along.
{
  set('', null); player.x = 10.2; player.z = 7.7; rest.sit(sofa); let up = 0; run(14, () => { up += D.abroad; }); assert(!up, 'gets up although you sit beside her'); assert(D.since < 1, 'does not know that you are there');
  rest.stand(); run(3); const s = seats.find(s => s.at[0] === 9.53 && s.at[1] === 9.26); put(s.at[0], s.at[1] - 0.7, 0); rest.sit(s); run(20); put(15, 3); assert(run(60, () => !D.side && !D.abroad), `stays away: ${D.state}`);
}
// Whatever comes between: nothing stays behind, and nobody forgets their book for good. (That you become them meanwhile is in switch.mjs.)
{
  const at = (secs, what) => { set('read', 'drink'); way(8.05, 8.1); assert(run(14, () => D.side)); run(secs); what(); path = []; run(1); };
  at(4, () => { assert(run(8, () => life.near?.id === 'daisy')); life.hug(); }); assert(run(40, () => !life.busy && !D.abroad && act(D).name === 'read'), `after a hug: ${D.state}, ${act(D).name}`); run(1.5); assert.equal(things(), none);
  // Sent home while she lays the book down, gets up, or is on her way: she sits down again and reads on.
  for (const secs of [0.5, 2, 3, 6]) { at(secs, () => life.home()); assert(run(40, () => !D.abroad && !D.side && homes.daisy.share === 1 && act(D).name === 'read'), `sent home after ${secs} s: ${D.state}, ${act(D).name}`); run(4); assert.equal(things(), none, 'a book is left when everybody is sent home'); assert(inHand(D), 'reads without a book'); }
  at(3, () => life.changed()); put(15, 3); run(60); assert.equal(things(), none);
}
// Who doesn't: asleep, told to stay calm, on the television, from behind when you creep, and when you only look on.
{
  const still = (what, secs = 12) => { let up = 0, seen = 0; run(secs, () => { up += !!D.side; seen += life.attention.at('daisy') === 'you'; }); assert(!up, `${what}: gets up`); return seen; };
  set('read', null); D.run.return(); D.run = (function* () { act(D).play('doze', { long: Infinity }); D.state = 'idle'; for (;;) yield; })(); way(8.05, 8.1); assert.equal(still('asleep'), 0, 'looks at you asleep'); act(D).stop();
  set('read', null); habits.choose('daisy', 'calm'); way(8.05, 8.1); assert(still('calm') > 0, 'does not even look'); set('read', null); cast.only = true; way(8.05, 8.1); assert.equal(still('only looking on'), 0, 'looks at you although you only look on'); cast.only = false;
  for (const stance of ['crouch', 'stand']) { set('read', null); put(9.5, 3.4, 0); player.moves.reset?.(); if (stance === 'crouch') { player.moves.take('crouch'); run(0.6); D.since = 1e9; } path = [[9.5, 4.6]]; let heard = false; run(6, () => heard ||= D.since === 0); assert.equal(heard, stance === 'stand', `from behind, ${stance}`); player.moves.reset?.(); }
}
console.log('nothing is left lying about, whatever comes between; nobody asleep, calm or left alone gets up');
