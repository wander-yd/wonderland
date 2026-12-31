// node tests/looking.mjs : who looks at whom. In the real house without drawing: they look at whoever speaks, look at you and at each other when they sit, never stare, and don't look up all together.
import assert from 'node:assert/strict';
import { THREE } from './setup/plain.mjs';
const { wholeWorld } = await import('../tools/world.mjs'), { createPlayer } = await import('../src/player.js'), { createCamera } = await import('../src/camera.js'), { createRest } = await import('../src/rest.js'), { seats } = await import('../src/layout.js');
const { createLife } = await import('../src/life/life.js'), { createHabits, HABITS } = await import('../src/life/habits.js'), { actsOf } = await import('../src/life/acts.js'), { createAttention } = await import('../src/life/attention.js'), { RESIDENTS: PEOPLE } = await import('../src/people/all.js'), { createPlace } = await import('../src/place.js'), { D, turn } = await import('../src/maths.js');
let seed = 5; const random = () => { let t = (seed = (seed + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// ---- The rules alone.
{
  const a = createAttention({ random }), none = { others: () => [], often: 0.5 }, run = (secs, now, each) => { for (let t = 0; t < secs; t += 0.05) { a.tick(0.05); each(a.step('a', 0.05, now), t); } };
  let on = 0, off = 0, longest = 0, now = 0; run(300, { ...none, on: { who: 'b' } }, w => { if (w.aside) { off++; now = 0; } else { on++; now += 0.05; longest = Math.max(longest, now); } });
  const share = on / (on + off); assert(share > 0.65 && share < 0.88, `a listener looks ${share}`); assert(longest < 5, `stares for ${longest} s`);
  on = off = 0; run(300, { ...none, on: { who: 'b', talks: true } }, w => w.aside ? off++ : on++); const tells = on / (on + off); assert(tells > 0.42 && tells < share - 0.1, `a speaker looks ${tells}`);
  let woke = 0; run(5, { ...none, shut: true }, w => woke += !!w); assert(!woke, 'a reader looks up at nothing'); a.speaks('a', 'you', 3); run(3, { ...none, shut: true }, w => woke += w?.who === 'you'); assert(woke > 20, 'a reader does not hear you');
  let slept = 0; a.speaks('a', 'you', 3); run(3, { ...none, asleep: true }, w => slept += !!w); assert(!slept, 'looks at you asleep');
  let noticed = 0; for (let i = 0; i < 12; i++) { noticed += a.notice('a', { key: 'lamp', point: { x: 0 }, by: 'you' }); run(2, none, () => {}); } assert(noticed >= 1 && noticed < 8, `the same lamp twelve times: ${noticed}`);
  const b = createAttention({ random }), order = []; b.notice('a', { key: 'cup', point: 'cup', by: 'you', secs: 1 }); for (let t = 0; t < 4; t += 0.05) { b.tick(0.05); const w = b.step('a', 0.05, none), k = w && (w.who ?? w.point); if (k && order.at(-1) !== k) order.push(k); } assert.deepEqual(order, ['cup', 'you']); assert.equal(b.seen('a').at(-1).key, 'cup');
  const c = createAttention({ random }); let met = 0; c.met = () => met++; for (let t = 0; t < 1200; t += 0.05) { c.tick(0.05); for (const [x, y] of [['a', 'b'], ['b', 'a']]) c.step(x, 0.05, { often: 1, others: () => [[y, 1]] }); } assert(met > 5, 'two side by side never meet each other\'s eyes'); assert(met < 64, `they do it ${met} times in twenty minutes`);
  console.log(`listening they look ${(share * 100).toFixed(0)}% of the time, speaking ${(tells * 100).toFixed(0)}%, at most ${longest.toFixed(1)} s at once; two side by side meet each other's eyes ${met} times in 20 minutes`);
}

// ---- In the house, with everybody round the fire and you.
const looks = await Promise.all(['room/study', 'daisy/boxbed', 'meta/halo', 'game/billiards', 'bedroom/maps'].map(f => import(`../src/${f}.js`))), world = wholeWorld(looks), lens = new THREE.PerspectiveCamera(100, 1, 0.06, 60), scene = new THREE.Scene(), tracer = { lamp: () => 0.1, cast: () => ({ t: 0 }) };
const player = createPlayer(world, undefined, 'you'), rest = createRest(world, player, createCamera(lens, world)), places = Object.fromEntries(PEOPLE.filter(p => p.place).map(p => [p.id, createPlace(world, p.place, p.id)])), homes = Object.fromEntries(await Promise.all(PEOPLE.map(async p => [p.id, await p.home({ scene, lens, tracer, world, player, place: places[p.id] })])));
homes.lotus.settle(looks[0]); homes.metachan.settle(looks[2]); homes.daisy.away(false); places.wander.free(); homes.wander.away(true);
const cast = { who: 'wander', get now() { return { here: homes[this.who], eye: 1.5 }; } }, habits = createHabits(), life = createLife({ world, player, rest, cast, people: PEOPLE.map(p => ({ id: p.id, zh: p.zh, home: () => homes[p.id], place: places[p.id] })), habits, lens, random });
const others = life.all.filter(r => r.id !== 'wander'), v = new THREE.Vector3(), w = new THREE.Vector3(), q = new THREE.Quaternion(); lens.position.set(12.5, 3, 11); lens.lookAt(9, 0.8, 6.5); lens.updateProjectionMatrix();
const run = (s, each = () => false) => { for (let t = 0; t < s; t += 1 / 30) { if (!rest.update(1 / 30, false)) player.update(1 / 30, 0, 0, false); life.update(1 / 30, { eyes: 1.5 }); for (const id in homes) if (id !== 'wander') homes[id].update(1 / 30, player, 1.5, life.watch(id)); homes.wander.play(1 / 30, { player, rest, seen: true, who: life.eyes, felt: { sum: new THREE.Color(1, 1, 1), dir: new THREE.Vector3(0, 1, 0) }, eye: lens.position }); if (each(t)) return true; } return false; };
// How far, in degrees and to the side, somebody's face is turned from the head of another.
const off = (id, to) => { const a = homes[id].motion.rig, b = homes[to].motion.rig; a.group.updateMatrixWorld(true); b.group.updateMatrixWorld(true); a.bones.head.getWorldPosition(v); b.bones.head.getWorldPosition(w).sub(v); v.set(0, 0, 1).applyQuaternion(a.bones.head.getWorldQuaternion(q)); return Math.abs(turn(Math.atan2(w.x, w.z) - Math.atan2(v.x, v.z))) / D; };
for (const id in HABITS) habits.choose(id, 'follow'); Object.assign(player, { x: 10.2, y: 0, z: 7.7 }); const sofa = seats.find(s => s.zh === '沙發' && s.at[1] === 7.7 && s.at[0] > 11); rest.sit(sofa); assert(run(90, () => others.every(r => r.rest.share === 1)), 'they do not sit down with you'); run(8);
const LONG = 240, sum = {}; for (const r of others) sum[r.id] = { you: 0, each: 0, stare: 0, long: 0 }; let together = 0; const mets = []; life.attention.met = (a, b) => mets.push([a, b]);
run(LONG, () => { let n = 0; for (const r of others) { const at = life.attention.at(r.id), s = sum[r.id]; if (at === 'you') { s.you++; n++; s.stare += 1 / 30; s.long = Math.max(s.long, s.stare); } else s.stare = 0; if (at && at !== 'you') s.each++; } if (n === others.length) together++; });
const pc = n => `${(n / LONG / 30 * 100).toFixed(0)}%`; console.log('sitting with you for four minutes:', others.map(r => `${r.id} looks at you ${pc(sum[r.id].you)}, at the others ${pc(sum[r.id].each)}, longest ${sum[r.id].long.toFixed(1)} s`).join('; '), `; eyes met ${mets.length} times; all three at you at once ${pc(together)}`);
for (const r of others) { const s = sum[r.id]; assert(s.you + s.each > LONG * 30 * 0.04, `${r.id} looks at nobody`); assert(s.you < LONG * 30 * 0.5 && s.long < 7, `${r.id} stares at you`); }
assert(mets.some(([a, b]) => a !== 'you' && b !== 'you') || others.some(r => sum[r.id].each), 'they never look at each other');
// You say something, ten times: who turns to you, and when.
const when = {}; let far = {}; for (const r of others) { when[r.id] = []; far[r.id] = []; }
for (let i = 0; i < 6; i++) { const got = {}; life.say('wander', 4); run(4, t => { for (const r of others) if (!got[r.id] && life.attention.at(r.id) === 'you' && life.attention.why(r.id) === 'speaks') { got[r.id] = true; when[r.id].push(t); } }); for (const r of others) if (life.attention.at(r.id) === 'you') far[r.id].push(off(r.id, 'wander')); run(14); }
console.log('you speak six times:', others.map(r => `${r.id} looks up ${when[r.id].length} times after ${Math.min(...when[r.id]).toFixed(1)} to ${Math.max(...when[r.id]).toFixed(1)} s, face ${far[r.id].map(a => a.toFixed(0)).join(' ')}° from you`).join('; '));
for (const r of others) { assert(when[r.id].length >= 5, `${r.id} does not look up when you speak`); assert(Math.max(...when[r.id]) < 1.6, `${r.id} is slow to look up`); assert(far[r.id].every(a => a < 45), `${r.id} does not turn far enough`); }
// Whoever reads really looks up from the book.
{
  const r = others.find(r => r.id === 'metachan'), up = () => { homes.metachan.motion.rig.group.updateMatrixWorld(true); v.set(0, 0, 1).applyQuaternion(homes.metachan.motion.rig.bones.head.getWorldQuaternion(q)); return Math.asin(v.y) / D; }; const a = actsOf(homes.metachan.motion); let low = 0, high = -90;
  a.play('read', { long: 40 }); run(2); low = up(); life.say('wander', 4); run(4, () => { if (life.attention.at(r.id) === 'you') high = Math.max(high, up()); }); console.log(`reading, the face points ${low.toFixed(0)}° up, and ${high.toFixed(0)}° when you speak`); assert(low < -8 && high > low + 8 && off('metachan', 'wander') < 60, 'the face stays in the book');
}
// Outside the picture they are only moved, not drawn: whoever looks at them still looks where they are now.
{
  lens.position.set(60, 2, 60); lens.lookAt(90, 2, 90); lens.updateMatrixWorld(); rest.stand(); for (const r of life.all) habits.choose(r.id, 'busy'); life.home(); let n = 0, worst = 0, last = 0;      // sent home, so that nobody only stands about with you
  run(250, t => {
    if (t - last > 2) { last = t; for (const r of others) for (const o of others) if (o !== r) life.attention.notice(r.id, { key: `now:${t}`, who: o.id, strength: Infinity, secs: 1.6, wait: 0 }); }
    for (const r of others) { const o = others.find(o => o.id === life.attention.at(r.id)); if (o?.abroad && !o.seen && r.eye && o.body.speed > 0.3) { n++; worst = Math.max(worst, Math.hypot(r.eye.x - o.body.x, r.eye.z - o.body.z)); } } return n > 260;
  });
  console.log(`somebody outside the picture walks about: looked at ${n} times, at most ${(worst * 100).toFixed(0)} cm off`); assert(n > 200, `only ${n}`); assert(worst < 0.4, `looks ${worst.toFixed(1)} m past somebody who is not in the picture`);
}
