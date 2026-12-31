// node tests/carry.mjs : what can be taken along (src/carry): everybody's hand gets there, it stays in the hand, it is put down on something flat, and nothing is ever lost.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PEOPLE } from '../tools/contact.mjs';
import { wholeWorld } from '../tools/world.mjs';
const THREE = await import('three'), { createCarry, BOOKS, KINDS } = await import('../src/carry/carry.js'), { createTops } = await import('../src/carry/tops.js'), { default: make } = await import('../src/things/carry.js'), { createTouch } = await import('../src/things/touch.js'), { createPlayer } = await import('../src/player.js'), { groundOf } = await import('../src/people/ground.js'), { seats } = await import('../src/layout.js'), { actsOf } = await import('../src/life/acts.js'), { fingersOf } = await import('../src/live/fingers.js');
const { SMALL } = await import('../src/small-sounds.js'), { RECORDED } = await import('../src/hearing/recorded.js'), { FAR } = await import('../src/live/grip.js'), icons = readFileSync(new URL('../src/icons.js', import.meta.url), 'utf8'), { default: EN } = await import('../src/words/en.js'), dt = 1 / 30;
const world = wholeWorld(), house = world.house, shelf = () => { const kept = new Map(); return { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: k => kept.delete(k), get length() { return kept.size; }, key: i => [...kept.keys()][i] }; };
let you = null, sets = () => [...world.drawn, house.kitchen.small]; const shown = new Map(), moving = { get: id => ({ show: on => shown.set(id, on) }) };
const open = store => createCarry({ scene: null, moving, sets: [house.kitchen.small], tops: createTops({ drawn: () => sets(), seats }), lit: () => new THREE.Color(1, 1, 1), me: () => you ?? {}, store });
const middle = mesh => new THREE.Vector3().setFromMatrixPosition(mesh.matrix), away = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

for (const [k, { zh, icon, sound, shape }] of Object.entries(KINDS)) { for (const t of zh) assert(EN[t], `${k}: no English for ${t}`); assert(icons.includes(`\n  ${icon}: '`), `${k}: no icon`); assert(SMALL[sound] || RECORDED[sound], `${k}: no sound ${sound}`); assert(FAR[shape], `${k}: no shape for the fingers`); } assert(EN['放回原位']);
// At first: everything stands on something, and a book on a table lies flat on it with nothing under or through it.
{ const c = open(shelf()), tops = createTops({ drawn: sets }); assert.equal(new Set(c.list.map(i => i.id)).size, c.list.length, 'two things of the same name'); for (const k in KINDS) assert(c.list.some(i => i.kind === k), `no ${k}`); for (const i of c.list.filter(i => BOOKS[i.id])) for (const s of [-1, 1]) assert(tops.holds(i.home[0] + s * 0.05, i.home[1], i.home[2] + s * 0.05), `${i.id} does not lie on anything`); }

// By everybody: a mug, a fruit and a book are taken from all round, carried through the room and put down again somewhere else.
const FROM = { cream: 1, fruit6: 1, tale: 1, letters: 1 }, lines = [], drops = []; let worst = [0, 0, 0];
for (const P of PEOPLE) {
  const her = await P.make(groundOf(world), 1, { outfit: P.outfit, world }), body = createPlayer(world), acts = actsOf(her.motion), carry = open(shelf()), thing = make({ carry }), touch = createTouch(); you = { motion: her.motion, acts, free: true };
  const who = { id: 'you', you: true, body, rest: { seat: null, share: 0, up: false }, acts: () => acts }, step = () => { carry.step(dt, touch.of('you')); touch.step(dt); body.moves.ease(dt); her.update(dt, null, { player: body }); carry.after(dt); }, steps = n => { for (let i = 0; i < n; i++) step(); };
  const wrist = s => new THREE.Vector3().setFromMatrixPosition(her.motion.rig.bones['hand' + s].matrixWorld).toArray(), press = it => { let at = null; const o = { grip: thing.grip, stay: thing.stay, deep: thing.deep, palm: () => thing.palm(it), side: thing.side(it), round: () => thing.round(it) }; touch.go(who, [thing.hand(it)], () => { if (it.put) drops.push(away(middle(it.held.mesh).toArray(), [it.put.at[0], it.put.at[1] + it.held.lies() / 2, it.put.at[2]])); thing.use(it); her.motion.rig.group.updateWorldMatrix(true, true); at = wrist('R'); }, o); const to = [...thing.hand(it)]; for (let t = 0; t < 3 && touch.of('you'); t += dt) step(); assert(at, 'nothing happens at the touch'); return away(at, to); };
  for (const id in FROM) {
    const it = carry.list.find(i => i.id === id), [X, Y, Z] = it.home; assert(it, id); let tried = 0, put = 0; const far = [], base = Y > 3 ? 3 : 0;
    for (let i = 0; i < 12; i++) for (const r of [0.5, 0.7, 0.85]) {
      const x = X + Math.sin(i * Math.PI / 6) * r, z = Z + Math.cos(i * Math.PI / 6) * r, y = body.floorAt(x, z, base); if (Math.abs(y - base) > 0.05 || body.blocked(x, z, y)) continue;
      Object.assign(body, { x, y, z, facing: Math.atan2(X - x, Z - z), vx: 0, vz: 0, speed: 0 }); her.place(x, y, z, body.facing); steps(8); const offer = thing.near(who).find(o => o.it === it); assert(offer, `${id} is not offered`); tried++;
      far.push(press(it)); assert.equal(carry.held, it, `${id} is not in the hand`); steps(20);
      // In the hand: near the palm, the fingers know it, and it goes with whoever walks.
      const m = middle(it.mesh).toArray(), h = away(m, wrist('R')) / her.motion.size; worst[1] = Math.max(worst[1], h); assert(h < 0.24, `${P.id} holds ${id} ${Math.round(h * 100)} cm from the wrist`); assert(acts.link?.R?.holds, `${id}: the arm lets go`);
      body.facing += 2.4; steps(20); assert(away(middle(it.mesh).toArray(), wrist('R')) / her.motion.size < 0.24, `${id} stays behind`); assert(carry.within(body).length === 0, 'two things at once');
      // Down again: turned back to it, half a step aside.
      body.facing = Math.atan2(X - x, Z - z) + (i % 2 ? 0.5 : -0.5); steps(10); const [place] = thing.near(who); if (!place) { carry.drop(); steps(10); assert.deepEqual(it.at, it.home, 'dropped, but not back in its place'); continue; }
      const to = [...place.it.put.at], d = press(place.it); assert.equal(carry.held, null, `${id} stays in the hand`); worst[2] = Math.max(worst[2], d); steps(12); assert.deepEqual(it.at.slice(0, 3), to.slice(0, 3)); put++; const lies = middle(it.mesh); assert(place.it.put.home || Math.abs(lies.y - to[1] - it.lies() / 2) < 1e-6, `${id} hangs in the air`);
      carry.reset(); steps(3);
    }
    far.sort((a, b) => a - b); assert(tried, `${id}: nowhere to stand`); assert(put >= tried * 0.5, `${id}: could be put down only ${put} times of ${tried}`); assert(far[Math.floor(far.length * 0.7)] < 0.3, `${P.id}: the hand falls short of ${id}: ${far.map(f => f.toFixed(2)).join(' ')}`); worst[0] = Math.max(worst[0], far[0]); lines.push(`${P.id}, ${id}: ${tried} places, put down ${put}, wrist ${far.map(f => Math.round(f * 100)).join(' ')}`);
  }
  // Hands that are needed for something else: back where it came from.
  const it = carry.list.find(i => i.id === 'cream'); carry.take(it); steps(5); you.free = false; steps(3); assert.equal(carry.held, null); assert.deepEqual(it.at, it.home); assert(!acts.link, 'the arm stays up'); you.free = true;
}
// Kept: the next visit finds it there. What is not where it should be, or no longer stands on anything, is back in its first place.
{ const store = shelf(), c = open(store), it = c.list.find(i => i.id === 'cream'), tops = createTops({ drawn: sets }), at = tops.find({ x: 9.7, y: 0, z: 7.4, facing: -Math.PI / 2 }, { long: 0.1, wide: 0.1, high: 0.09 }); assert(at, 'no room for a mug on the living room table'); c.take(it); c.put({ at, home: false }); c.after(1); assert.equal(shown.get(it.piece), false, 'the mug is there twice');
  const again = open(store), same = again.list.find(i => i.id === 'cream'); again.step(dt); assert(away(same.at, at) < 0.002, 'not where it was left'); assert(again.list.every(i => i === same || i.at.every((v, k) => v === i.home[k])));
  again.take(same); const third = open(store); assert(away(third.list.find(i => i.id === 'cream').at, at) < 0.002, 'lost when the page closes with it in the hand'); again.drop();
  const all = sets; sets = () => [...world.drawn.slice(1), house.kitchen.small]; again.step(dt); assert.deepEqual(same.at, same.home, 'it hangs where the table was'); sets = all; }
// Beside a table with its chairs or stools: on the table, never on a seat.
{ const tops = createTops({ drawn: sets, seats }), body = createPlayer(world); let n = 0, high = 0; for (const s of seats) for (let i = 0; i < 8; i++) { if (s.pose !== 'sit') continue; const x = s.at[0] + Math.sin(i * Math.PI / 4) * 0.55, z = s.at[1] + Math.cos(i * Math.PI / 4) * 0.55, y = s.f * 3; if (body.blocked(x, z, y)) continue; const at = tops.find({ x, y, z, facing: Math.atan2(s.at[0] - x, s.at[1] - z) }, { long: 0.1, wide: 0.1, high: 0.09 }); if (!at) continue; n++; high += at[1] - y > 0.6; assert(!seats.some(o => Math.abs(at[1] - o.f * 3 - o.h) < 0.1 && Math.hypot(at[0] - o.at[0], at[2] - o.at[1]) < 0.2), `a mug on a seat at ${s.at}`); } assert(n > 10 && high > 5, `${n} places beside seats, ${high} of them on tables`); }
// Fruit: from the top, and not back on top of nothing.
{ const c = open(shelf()), body = { x: 0, y: 0, z: 0, facing: 0 }, fruit = c.list.filter(i => i.kind === 'fruit'), top = fruit.reduce((a, b) => a.at[1] > b.at[1] ? a : b); Object.assign(body, { x: top.at[0] + 0.5, z: top.at[2], facing: -Math.PI / 2 }); const free = c.within(body).filter(i => i.kind === 'fruit'); assert(free.includes(top)); assert(free.length < fruit.length, 'fruit under another one can be taken');
  const parked = [top.at[0], top.at[1], top.at[2] + 5, 0]; c.take(top); c.put({ at: parked, home: false }); const low = fruit.find(i => i !== top && c.within(body).includes(i)); assert(low, 'nothing more to take'); c.reset(); assert.deepEqual(top.at, top.home); }
drops.sort((a, b) => a - b); const usual = drops[Math.floor(drops.length * 0.7)]; assert(usual < 0.1, `things are let go too early, ${Math.round(usual * 100)} cm from their place`);
if (process.argv.includes('--all')) console.log(drops.map(d => Math.round(d * 100)).join(' '));
if (process.argv.includes('--all')) console.log(lines.join('\n'));
console.log(`carry: ${lines.length} times taken and put down by ${PEOPLE.length} people; at best the wrist is ${Math.round(worst[0] * 100)} cm from it, in the hand at most ${Math.round(worst[1] * 100)} cm, putting it down at most ${Math.round(worst[2] * 100)} cm`);
process.exit(0);
