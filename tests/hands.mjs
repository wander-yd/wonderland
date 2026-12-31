// node tests/hands.mjs : hand in hand, without drawing. Every pair walks about, through a door, up the stairs and down, turns round, crouches, jumps and sits down,
// and the two palms stay together. Lumo flies along by his paw, is carried, and finds his way down again when he is let go upstairs.
import assert from 'node:assert/strict';
import { THREE } from './setup/plain.mjs';
const { wholeWorld } = await import('../tools/world.mjs'), { upstairs } = await import('../src/room/shapes-of.js'), { createPlayer } = await import('../src/player.js'), { createCamera } = await import('../src/camera.js'), { createRest } = await import('../src/rest.js'), { seats, FLOOR_Y } = await import('../src/layout.js');
const { createLife, SPOTS } = await import('../src/life/life.js'), { createHabits, HABITS, MODES } = await import('../src/life/habits.js'), { ACTS, actsOf } = await import('../src/life/acts.js');
const { RESIDENTS: PEOPLE } = await import('../src/people/all.js'), { createPlace } = await import('../src/place.js');
let seed = +(process.argv[2] ?? 7); const random = () => { let t = (seed = (seed + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
 Math.random = random;      // Lumo's own chance too

const which = 0, names = [['study', 'water', 'snow'], ['boxbed', 'den', 'window'], ['halo', 'orbit', 'maple'], ['billiards', 'lounge', 'arcade']].map(l => l[which]), looks = await Promise.all([import(`../src/room/${names[0]}.js`), import(`../src/daisy/${names[1]}.js`), import(`../src/meta/${names[2]}.js`), import(`../src/game/${names[3]}.js`)]), tv = looks[3].TV; let on = 'game'; seats.push(...upstairs(looks[3].seats));
const { createFlight } = await import('../src/lumo/fly.js');
const world = wholeWorld(looks);
const lens = new THREE.PerspectiveCamera(62, 1, 0.06, 150), scene = new THREE.Scene(), tracer = { lamp: () => 0.1, cast: () => ({ t: 0 }) }, player = createPlayer(world, undefined, 'you'), camera = createCamera(lens, world), rest = createRest(world, player, camera), common = { scene, lens, tracer, world };
const places = Object.fromEntries(PEOPLE.filter(p => p.place).map(p => [p.id, createPlace(world, p.place, p.id)])), { wander: wandersPlace, daisy: daisysPlace } = places, homes = Object.fromEntries(await Promise.all(PEOPLE.map(async p => [p.id, await p.home({ ...common, player, place: places[p.id] })])));
homes.lotus.settle(looks[0]); homes.metachan.settle(looks[2]); homes.wander.away(false); homes.daisy.away(false);
const cast = { who: 'wander', get now() { return { here: homes[this.who] ?? lumo, eye: 1.5 }; } }, habits = createHabits(), far = new THREE.PerspectiveCamera(20, 1, 0.1, 5); far.position.set(300, 50, 300); far.lookAt(400, 90, 400);
globalThis.matchMedia = () => ({ matches: false }); const lumo = await (await import('../src/lumo/visit.js')).createVisit(scene, lens, tracer, world, []);
const life = createLife({ lumo: () => cast.who === 'lumo' ? null : lumo, world, player, rest, cast, people: PEOPLE.map(p => ({ id: p.id, zh: p.zh, home: () => homes[p.id], place: places[p.id] })), habits, lens: null, random, screen: () => tv && on !== 'off' ? { mode: on, at: tv.at } : null });
const by = id => life.all.find(r => r.id === id), others = () => life.all.filter(r => r.id !== cast.who); wandersPlace.free(); homes.wander.away(true);
let go = { x: 0, z: 0 }, time = 0; const inSolid = b => world.solids.some(s => b.x + 0.2 > s.x0 && b.x - 0.2 < s.x1 && b.z + 0.2 > s.z0 && b.z - 0.2 < s.z1 && s.y1 > b.y + 0.36 && s.y0 < b.y + 1.6);
function tick(dt = 1 / 30, draw = false) {
  time += dt; const seated = rest.update(dt, Math.hypot(go.x, go.z) > 0.2); if (!seated) player.update(dt, go.x, go.z, go.run, life.pace(go.run)); if (cast.who !== 'lumo') lumo.update(dt, player, camera, seated); life.update(dt, { eyes: 1.5 });
  for (const id in homes) if (cast.who !== id) homes[id].update(dt, player, 1.5, life.watch(id));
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
  if (h.kind === 'hand') { const mine = cast.who === 'lumo' ? s => paw(s, a) : s => palm(cast.who, s, a); for (const s of 'LR') for (const o of 'LR') list.push(mine(s).distanceTo(palm(h.id, o, b))); } else if (h.kind === 'paw') for (const [s, o] of [['L', 'R'], ['R', 'L']]) list.push(palm(cast.who, s, a).distanceTo(paw(o, b))); else return;
  const g = Math.min(...list); assert(Number.isFinite(g)); gaps.push(g);
}
// Walks along these spots: [x, z] or [x, z, run].
function along(spots, most = 25) {
  for (const [x, z, fast, y = player.y] of spots) for (const p of life.nav.way(player, { x, y, z }, { near: 0.1 })) { let t = 0; for (;;) { const d = Math.hypot(p.x - player.x, p.z - player.z); if (d < 0.12) break; go = { x: (p.x - player.x) / d, z: (p.z - player.z) / d, run: !!fast }; tick(); assert((t += 1 / 30) < most, `stuck on the way to ${p.x}, ${p.z} at ${player.x.toFixed(2)}, ${player.z.toFixed(2)}`); } }
  go = { x: 0, z: 0 };
}
function report(what) { const s = gaps.sort((p, q) => p - q), at = k => s[Math.floor((s.length - 1) * k)] * 100; const line = `${what}: held ${(held / time0 * 100).toFixed(0)}% of the time, palms ${at(0.5).toFixed(1)} cm apart, ${at(0.95).toFixed(1)} at most 95% of the time, worst ${at(1).toFixed(1)}`; console.log(line); const out = { share: held / time0, mid: at(0.5), high: at(0.95) }; gaps = []; held = time0 = 0; return out; }
const UP = [[11.4, 5.2], [7.6, 1.7, false, 3]], DOWN = [[11.4, 5.2, false, 0]];
for (const id in HABITS) habits.choose(id, 'calm');
const E = Math.PI / 2, people = ['wander', 'lotus', 'daisy', 'metachan'];
const become = id => { if (cast.who === id) return; const was = cast.who; cast.who = id; player.flight = id === 'lumo' ? createFlight(player, world) : null; homes[id]?.away(true); if (id === 'lumo') lumo.away(true); homes[was]?.away(false); if (was === 'lumo') lumo.away(false); run(0.5); };

const meet = id => { life.home(); for (const r of others()) r.next = 60; run(40, () => { life.home(); return others().every(r => !r.abroad); }); const d = homes[id].door, f = life.nav.free(d.x + Math.sin(d.facing) * 0.9, d.y, d.z + Math.cos(d.facing) * 0.9) ? 0.9 : 0.6; put(d.x + Math.sin(d.facing) * f, d.y, d.z + Math.cos(d.facing) * f, d.facing + Math.PI); run(1); assert(life.near?.id === id, `${id} is not near but ${life.near?.id}`); life.hand(); assert(run(14, () => life.holding?.on), `${id} does not take your hand: ${JSON.stringify(life.holding)} ${by(id).state}`); };
// node tests/hands.mjs 7 lotus : only the walks that Lotus leads; hugs: only hugs and jumps; pets: only Lumo; quick: all but the walks, hugs and jumps.
const mode = process.argv[3], quick = mode === 'quick', pets = mode === 'pets', leads = people.includes(mode), hugs = mode === 'hugs';
if (!mode || leads) for (const me of people) for (const id of people) {
  if (me === id || leads && me !== mode) continue; become(me); meet(id); put(10.2, 0, 10.4, 0); run(16, () => life.holding?.on && Math.hypot(by(id).body.x - player.x, by(id).body.z - player.z) < 1); gaps = []; held = time0 = 0;
  along([[14.5, 9.9], [10.4, 10.6]]); run(1.5); const flat = report(`${me} and ${id}, about the house`); along(UP); run(2); along(DOWN); const steep = report(`${' '.repeat(me.length + id.length + 5)}  up the stairs and down`);
  assert(flat.share > 0.8 && flat.high < 6 && steep.share > 0.5 && steep.high < 13, 'the hands do not stay together'); life.hand(); assert(!life.holding); run(1);
}

// ---- What else happens hand in hand. The numbers are centimetres.
become('wander');
if (!mode || quick) for (const id of people.slice(1)) {
  meet(id); put(14.3, 0, 9.6, 0.6); run(12, () => life.holding?.on); run(2); gaps = []; held = time0 = 0; const say = what => report(`wander and ${id}, ${what}`);
  player.moves.take('crouch'); run(3); const low = say('crouching'); player.moves.take('stand'); run(2); gaps = []; held = time0 = 0;
  along([[13, 9.6], [14.6, 9.6], [13, 9.6], [14.6, 9.6]]); run(2.5); const about = say('turning round');
const pair = seats.filter(s => s.f === 0 && s.pose === 'sit' && !s.taken && !s.pad && seats.some(o => o !== s && o.f === 0 && o.pose === 'sit' && !o.taken && !o.pad && Math.hypot(o.at[0] - s.at[0], o.at[1] - s.at[1]) < 1.1)); let sitting = null;
  for (const s of pair) { const f = life.nav.free(s.at[0] + Math.sin(s.facing) * 0.75, 0, s.at[1] + Math.cos(s.facing) * 0.75); if (f) { sitting = s; break; } } put(sitting.at[0] + Math.sin(sitting.facing) * 0.75, 0, sitting.at[1] + Math.cos(sitting.facing) * 0.75, sitting.facing); run(20, () => life.holding?.on); run(1); assert(rest.sit(sitting), 'no seat'); run(25, () => by(id).rest.seat && by(id).rest.share === 1); run(2); gaps = []; held = time0 = 0; run(4); assert(rest.seat && by(id).rest.seat && life.holding?.on, `${id} does not sit down next to you: ${by(id).state}`); const sat = say('sitting');
  rest.stand(); assert(run(15, () => !by(id).rest.seat && life.holding?.on), `${id} does not take your hand again after sitting`); player.jump?.(); run(2); assert(life.holding?.on);
  assert(low.high < 7 && about.mid < 6 && sat.high < 7, 'the hands do not stay together'); life.gesture('wave'); run(1); assert(life.holding?.on, 'a wave with the free hand lets go'); run(4); life.hug(); assert(!life.holding, 'a hug needs both arms'); run(12, () => !life.busy); run(2);
}

// ---- A hug: whoever stands in front of you, beside you or behind you comes straight over and doesn't walk round you first.
if (!mode || hugs) for (const id of ['lotus', 'metachan']) {
  if (life.holding) life.hand(); meet(id); put(10.2, 0, 10.4, 0); const r = by(id); run(20, () => !life.busy && Math.hypot(r.body.x - player.x, r.body.z - player.z) < 2); let most = 0, long = 0, n = 0;
  for (const [x, z] of [[10.2, 10.4]]) for (let k = 0; k < 8; k++) for (const face of [0, E, Math.PI]) {
    const way = k * Math.PI / 4, X = x + Math.sin(way) * 1.25, Z = z + Math.cos(way) * 1.25; if (!life.nav.free(X, 0, Z)) continue; run(12, () => !life.busy && actsOf(homes[id].motion)?.name !== 'hug'); run(0.5);
    put(x, 0, z, way + face); Object.assign(r.body, { x: X, y: 0, z: Z, vx: 0, vz: 0 }); if (r.rest.seat) r.rest.leave(); r.abroad = true; r.run?.return(); r.run = (function* () { for (;;) yield; })(); r.go.x = r.go.z = 0; r.state = 'idle'; for (const o of others()) if (o !== r) o.next = 60; life.pick(id); tick(); tick(); if (life.near?.id !== id) continue;
    let [px, pz] = [X, Z], walked = 0; const straight = Math.max(0, Math.hypot(X - player.x, Z - player.z) - 0.8), since = time; life.hug(); assert(run(9, () => { walked += Math.hypot(r.body.x - px, r.body.z - pz); [px, pz] = [r.body.x, r.body.z]; return actsOf(homes[id].motion)?.name === 'hug'; }), `${id} never gets to the hug`); n++; most = Math.max(most, walked - straight); long = Math.max(long, time - since);
  }
  console.log(`${id} comes to a hug from ${n} sides: at most ${most.toFixed(2)} m further than straight, ${long.toFixed(1)} s`); assert(n > 12 && most < 1, `${id} takes a detour to a hug`); r.run?.return(); r.run = null; run(3);
}

// ---- Hand in hand you jump onto a sofa, a bench or a table and down again: whoever goes with you ends up beside you, hand in hand, and not left standing on it.
if (!mode || hugs) for (const id of ['lotus']) {
  let n = 0; for (const b of world.solids.filter(b => b.y0 < 0.5 && b.y1 > 0.36 && b.y1 < 1.05 && b.x0 > 5.3 && b.x1 < 17.8 && b.z0 > 0.3 && b.z1 < 11.8 && !b.hollow && /^(sofa|stool|table)$/.test(b.k))) {
    const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, from = [0, 1, 2, 3].map(i => i * E).map(w => [cx + Math.sin(w) * ((b.x1 - b.x0) / 2 + 0.5), cz + Math.cos(w) * ((b.z1 - b.z0) / 2 + 0.5), w + Math.PI]).find(([x, z]) => life.nav.free(x, 0, z)); if (!from) continue;
    if (!life.holding) { meet(id); run(16, () => life.holding?.on); } put(from[0], 0, from[1], from[2]); assert(run(12, () => life.holding?.on), `${id} is left standing at ${by(id).body.x.toFixed(1)}, ${by(id).body.y.toFixed(2)}, ${by(id).body.z.toFixed(1)}`); const s = Math.sin(from[2]), c = Math.cos(from[2]);
    player.moves.held = true; player.moves.jump(); go = { x: s, z: c }; run(0.9, () => player.y > 0.3 && !player.moves.air); go = { x: 0, z: 0 }; player.moves.held = false; run(0.6); if (player.y < 0.3) continue; run(2);
    go = { x: -s, z: -c }; run(1.2); go = { x: 0, z: 0 }; n++; assert(run(8, () => life.holding?.on), `${id} stays behind on ${b.k ?? b.kind} at ${cx.toFixed(1)}, ${cz.toFixed(1)}`);
  }
  console.log(`${id} came along onto ${n} things and down again`); assert(n > 3); if (life.holding) life.hand(); run(2);
}

if (leads || hugs) process.exit(0);

// ---- Lumo: by his paw, in your arms, let go upstairs, and as yourself.
const fetch0 = kind => { for (const r of others()) r.next = 60; run(40, () => { life.home(); return others().every(r => !r.abroad); }); const { me } = lumo.mind; let last = -9, tries = 0; assert(run(120, () => { if (life.near?.id === 'lumo') return true; if (time - last < 1) return false; last = time; if (!(++tries % 8)) lumo.mind.start('hover'); for (let i = 0; i < 8; i++) { const k = i + tries; const x = me.x + Math.sin(k * E / 2) * 0.9, z = me.z + Math.cos(k * E / 2) * 0.9; if (me.y < 2 && life.nav.free(x, 0, z)) { put(x, 0, z, k * E / 2 + Math.PI); break; } } return false; }), 'Lumo is never near: ' + JSON.stringify([me.x, me.y, me.z, me.doing, player.x, player.z, time])); life[kind](); assert.equal(life.holding?.kind, kind === 'carry' ? 'carry' : 'paw'); assert(run(10, () => life.holding?.on), 'Lumo does not come to your hand'); put(10.4, 0, 10.4); run(8, () => life.holding?.on && Math.hypot(me.x - player.x, me.z - player.z) < 0.7); run(1); gaps = []; held = time0 = 0; };
const chestFar = () => { const c = new THREE.Vector3(), g = new THREE.Vector3(); homes[cast.who].motion.rig.bones.chest.getWorldPosition(c); lumo.group.updateMatrixWorld(true); return c.distanceTo(lumo.group.getWorldPosition(g)); };
// In your arms: close to you and not in you, both palms on him, at every step and in a chair, and no jump when you let go.
const palmsOn = () => { const { rig, act, size, guard } = homes[cast.who].motion, by = act.link?.by, { hide } = lumo, v = new THREE.Vector3(); rig.group.updateMatrixWorld(true); lumo.group.updateMatrixWorld(true); hide.move(); const palms = ['L', 'R'].map(s => hide.out(rig.bones['hand' + s].localToWorld(v.set(0, -0.062 * size, 0)))); const deep = Math.max(...guard.tubes.filter(t => t.name === 'chest').flatMap(t => [...t.wide]).filter((w, i) => i % 16 === 0)); return { by, palms, chest: Math.min(...[-0.2, -0.12, -0.04].map(y => hide.out(rig.bones.chest.localToWorld(v.set(0, y, deep))))) }; };
const SOFA = (await import('../src/game/lounge.js')).seats.find(s => s.pose === 'lounge' && !s.flat && !s.floor), KNEE = 0;
function inArms(me) {
  const worst = { palm: 0, deep: 1, near: -1, into: 1 }, look = () => { const { by, palms, chest } = palmsOn(); assert(by && life.holding?.on, `${me} lets go of Lumo on the way`); for (const p of palms) { worst.palm = Math.max(worst.palm, p); worst.deep = Math.min(worst.deep, p); } worst.near = Math.max(worst.near, chest); worst.into = Math.min(worst.into, chest); };
  run(2); run(2, () => { look(); }); for (const [x, z] of [[14.5, 9.9], [10.4, 10.6]]) for (const p of life.nav.way(player, { x, y: 0, z }, { near: 0.1 })) for (let i = 0; i < 400 && Math.hypot(p.x - player.x, p.z - player.z) > 0.12; i++) { const d = Math.hypot(p.x - player.x, p.z - player.z); go = { x: (p.x - player.x) / d, z: (p.z - player.z) / d, run: false }; tick(); look(); } go = { x: 0, z: 0 };
  // Half lying on the floor sofa: he lies on the lap, not in a raised knee, and below the face.
  const from = { x: player.x, y: player.y, z: player.z }; for (const mirror of [false, true]) { put(1.9, 0, 1.77, Math.PI / 2); rest.sit({ ...SOFA, mirror }); run(4); const { rig, state } = homes[me].motion, v = new THREE.Vector3(); let knee = 1, face = 1; run(3, () => { rig.group.updateMatrixWorld(true); lumo.group.updateMatrixWorld(true); lumo.hide.move(); knee = Math.min(knee, ...['L', 'R'].map(s => lumo.hide.out(rig.bones['lowerLeg' + s].getWorldPosition(v)))); face = Math.min(face, rig.bones.head.getWorldPosition(v).y - lumo.group.position.y); });
    assert(state.back > 0.99 && life.holding?.on, `${me} does not half lie with Lumo`); console.log(`${me} half lying with Lumo: knees ${(knee * 100).toFixed(1)} cm from him, the face ${(face * 100).toFixed(0)} cm above him`); assert(knee > KNEE && face > 0.2, `Lumo lies in a knee or before the face of ${me}`); rest.leave(); } put(from.x, from.y, from.z);
  run(1); const last = lumo.group.position.clone(), turned = lumo.group.quaternion.clone(); let jump = 0, spin = 0; life.carry(); run(1.2, () => { jump = Math.max(jump, last.distanceTo(lumo.group.position)); spin = Math.max(spin, turned.angleTo(lumo.group.quaternion)); last.copy(lumo.group.position); turned.copy(lumo.group.quaternion); });
  console.log(`${me} with Lumo in both arms: palms ${(worst.deep * 100).toFixed(1)} to ${(worst.palm * 100).toFixed(1)} cm off him, he lies ${(worst.into * 100).toFixed(1)} to ${(worst.near * 100).toFixed(1)} cm from the chest, let go: ${(jump * 100).toFixed(1)} cm and ${(spin * 180 / Math.PI).toFixed(0)} degrees a picture at most`);
  assert(worst.palm < 0.03 && worst.deep > -0.02, `${me}'s hands are not on Lumo`); assert(worst.near < 0.03 && worst.into > -0.035, `Lumo does not lie against ${me}`); assert(jump < 0.08 && spin < 0.2, `Lumo jumps out of ${me}'s arms`);
}
for (const me of people) {
  become(me); fetch0('carry'); inArms(me); run(3); fetch0('hand'); along([[14.5, 9.9], [10.4, 10.6]]); const flat = report(`${me} and Lumo's paw, about the house`); along(UP); const steep = report(`${' '.repeat(me.length + 16)}up the stairs`); assert(flat.share > 0.8 && flat.high < 10 && steep.share > 0.6 && steep.mid < 5 && steep.high < 19, 'the paw slips out');
  life.carry(); assert(run(8, () => life.holding?.on), 'Lumo is not picked up upstairs'); run(1); along(DOWN); assert(life.holding?.on && chestFar() < 0.6, 'Lumo is left behind on the stairs'); along(UP); life.carry(); assert(!life.holding);
  assert(run(60, () => !lumo.mind.led), 'Lumo does not find the way down again'); assert(lumo.mind.air.free(lumo.mind.me.x, lumo.mind.me.y, lumo.mind.me.z)); console.log(`${me} carried Lumo down and up, and let him fly home`); run(2);
}
// Left behind anywhere, without anybody having shown him the way: upstairs, in a bathroom, on the stairs, out in the snow. He always comes home.
{ const { mind } = lumo, { me } = mind, back = []; for (const at of [[2.79, 4.6, 7.73], [14.61, 4.4, 8.54], [6.01, 0.9, 1.46], [11.4, 1.9, 2.4], [9, 1.2, 16], [24, 1.6, 14]]) {
  mind.led = null; Object.assign(me, { x: at[0], y: at[1], z: at[2], vx: 0, vy: 0, vz: 0, down: 0 }); mind.start('hover'); const t = time;
  assert(run(90, () => !mind.led && (me.down > 0 || mind.air.free(me.x, me.y, me.z))), `Lumo stays at ${at}, now ${[me.x, me.y, me.z].map(v => v.toFixed(1))}`); back.push(Math.round(time - t)); }
  console.log(`Lumo left behind in ${back.length} places: home after ${back.join(', ')} s`); run(2); }
become('lumo'); meet('daisy'); put(14.3, 0, 9.6, 0.6); run(12, () => life.holding?.on); run(2); gaps = []; held = time0 = 0; along([[10.4, 10.6]]); const you = report('you as Lumo, with Daisy'); assert(you.share > 0.7 && you.high < 9); life.hand(); assert(!life.holding);
