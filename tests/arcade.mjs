// node tests/arcade.mjs : the game room's machines, balls and darts, by everybody: both hands are where they work, all the way, and the balls of the pool table behave.
import assert from 'node:assert/strict';
import { PEOPLE, places } from '../tools/contact.mjs';
import { shoot, rackOf, pocketsOf } from '../src/game/pool.js';
const THREE = await import('three'), { propKit, settle } = await import('../src/room/kit.js'), { createThings } = await import('../src/things/things.js'), { createPlayer } = await import('../src/player.js'), { groundOf } = await import('../src/people/ground.js'), { actsOf } = await import('../src/life/acts.js');

// The balls: from wherever one stands, nothing leaves the table, nothing lies in anything else, and everything comes to rest.
const field = [1.98, 1.43, 3.12, 3.67]; let list = rackOf(field), fell = 0;
for (let i = 0; i < 60; i++) {
  const a = i * 2.4 + 3.1, shot = shoot(field, list, [Math.sin(a), Math.cos(a)]); assert(shot.seconds < 11.1); assert(shot.frames.some(f => !f[0] || Math.hypot(f[0][0] - list[0][0], f[0][1] - list[0][1]) > 0.02), 'the white ball did not move');
  for (const f of shot.frames) for (const p of f) assert(!p || p[0] > field[0] - 0.05 && p[0] < field[2] + 0.05 && p[1] > field[1] - 0.05 && p[1] < field[3] + 0.05, 'a ball has left the table');
  const rest = shot.after.filter(Boolean); for (const [k, p] of rest.entries()) for (const q of rest.slice(k + 1)) assert(Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.055, 'two balls in one place');
  fell += list.filter(Boolean).length - rest.length; list = shot.after.map(p => p && [...p]); list[0] ??= rackOf(field)[0]; if (rest.length < 4) list = rackOf(field);
}
assert(fell > 5, 'hardly anything ever falls in'); assert.equal(pocketsOf(field).length, 6);
{ const r = shoot(field, rackOf(field), [0, -1]), spread = r.after.filter(Boolean).slice(1), mid = [0, 1].map(k => spread.reduce((s, p) => s + p[k], 0) / spread.length); assert(spread.reduce((s, p) => s + Math.hypot(p[0] - mid[0], p[1] - mid[1]), 0) / spread.length > 0.2, 'the break does not scatter them'); }

const any = () => new Proxy(function () {}, { get: (_, k) => k === Symbol.toPrimitive ? () => 0 : k === 'data' ? new Uint8ClampedArray(4 << 20) : k === 'width' ? 10 : any(), apply: any, set: () => true }), dt = 1 / 60, lines = [], v = new THREE.Vector3();
// From where people play: [x, z], the thing, and how often it was used before.
const FROM = { billiards: [['pool', 2.75, 4.15, 0], ['pool', 1.5, 3.1, 0], ['pool', 3.6, 3.0, 0], ['rack', 2.55, 0.8, 0]], tabletop: [['darts', 1.1, 1.75, 0], ['darts', 1.0, 1.4, 2], ['darts', 1.1, 1.8, 3]], arcade: [['cabinet-1', 4.02, 1.16, 0], ['cabinet-3', 4.02, 2.48, 0], ['pinball-0', 0.6, 1.76, 0], ['pinball-1', 1.24, 1.8, 0], ['claw', 1.5, 4.5, 0], ['claw', 1.5, 4.5, 1], ['claw', 1.5, 4.4, 2], ['claw', 1.0, 3.7, 3], ['claw', 1.45, 4.2, 3]] };
const only = process.argv.slice(2).find(a => a[0] !== '-');
for await (const { room, label, world } of places()) {
  const from = room === 'game' && FROM[label.split('/')[1]]; if (!from) continue; const look = await import(`../src/${label}.js`);
  globalThis.document = { createElement: () => ({ style: {}, append() {}, getContext: any }), body: { append() {} } }; const kit = propKit(THREE, 0); look.props(THREE, kit); const drawn = settle(THREE, kit.G, look.lamps, look.fill, 0); delete globalThis.document;
  for (const P of PEOPLE) {
    if (only && P.id !== only) continue; const her = await P.make(groundOf(world), 1, { outfit: P.outfit, world }), body = Object.assign(createPlayer(world), { wx: 0, wz: 0 }), acts = actsOf(her.motion), who = { id: P.id, you: false, body, rest: { seat: null, share: 0, up: false }, acts: () => acts }, bones = her.motion.rig.bones;
    const things = createThings({ env: { menu: {}, rooms: { list: [{ id: 'game', room: { uses: kit.uses } }] }, lamps: { on: () => true, reach: () => [] }, taps: { list: [] }, toilets: { list: [] }, baths: { list: [] }, hearth: { inReach: () => false }, music: {}, fridge: { box: [0, 0, 0, 0, 0, 0], inReach: () => false }, cupboards: { list: [] }, curtains: { list: [] }, stove: { list: [] }, tv: {}, screen: () => null, wardrobe: {}, closet: { step() {} }, snow: {} }, you: who, key: { add() {} }, point: { add() {} } }), little = things.all.find(t => t.id === 'little');
    let T = 0; const step = () => { T += dt; things.step(dt); body.moves.ease(dt); her.update(dt, null, { player: body }); drawn.move(T); };
    for (let [id, x, z, before] of from) {
      little.reset(); const q = kit.uses.find(q => q.id === id), [cx, , cz] = q.at; for (let i = 0; i < 40 && body.blocked(x, z, 0); i++) { const d = Math.hypot(x - cx, z - cz); x += (x - cx) / d * 0.02; z += (z - cz) / d * 0.02; } little.near(who); const put = () => { Object.assign(body, { x, y: 0, z, facing: Math.atan2(q.at[0] - x, q.at[2] - z), vx: 0, vz: 0, speed: 0 }); acts.drop(); her.place(x, 0, z, body.facing); for (let i = 0; i < 24; i++) step(); }; put(); assert(!body.blocked(x, z, 0), `${id}: one can't stand there`);
      for (let i = 0; i < before; i++) { little.use(q, who); for (let i = 0; i < 400; i++) things.step(1 / 30); } little.near(who);
      assert(little.near(who).some(o => o.it === q), `${id} is not offered from ${x}, ${z} after ${before}`); things.use(little, q, who); const off = { R: [], L: [] }; const up = bones.hips.getWorldPosition(v).y; let sunk = 0;
      for (let t = 0; t < 18 && (t < 1 || things.touch.busy); t += dt) { step(); if (id === 'darts') sunk = Math.max(sunk, 1 - bones.hips.getWorldPosition(v).y / up); if (!things.touch.busy || !(q.t < q.long)) continue; her.motion.rig.group.updateMatrixWorld(true); const g = q.t, two = little.two(q); if (g > 0.6) off.R.push(bones.handR.getWorldPosition(v).distanceTo(new THREE.Vector3(...q.spot))); if (two && little.two({ ...q }) !== undefined) { off.since ??= g; if (g > off.since + 0.7) off.L.push(bones.handL.getWorldPosition(v).distanceTo(new THREE.Vector3(...two.at))); } else off.since = undefined; }
      assert(sunk < 0.15, `${P.id} sinks into a lunge on the way to the darts: ${Math.round(sunk * 100)} %`); const mean = a => a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0, top = a => Math.max(0, ...a), line = `${id} ${before}, ${P.id}: right ${[mean(off.R), top(off.R)].map(v => Math.round(v * 100)).join('/')} left ${[mean(off.L), top(off.L)].map(v => Math.round(v * 100)).join('/')} cm`; lines.push(line); assert(mean(off.R) < 0.21 && mean(off.L) < 0.21 && off.R.length, `a hand is not where it works: ${line}`); for (let i = 0; i < 500; i++) things.step(1 / 30);
    }
  }
}
if (process.argv.length > 2) console.log(lines.join('\n'));
