// node tests/little.mjs : the small things of the rooms (src/things/little.js): what every look says can be done in it is really done, by a hand that really gets there.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PEOPLE, places } from '../tools/contact.mjs';
const THREE = await import('three'), { propKit, settle } = await import('../src/room/kit.js'), { createThings } = await import('../src/things/things.js'), { createPlayer } = await import('../src/player.js'), { roomAt } = await import('../src/world.js'), { groundOf } = await import('../src/people/ground.js'), { actsOf } = await import('../src/life/acts.js');
const { SMALL } = await import('../src/small-sounds.js'), { RECORDED } = await import('../src/hearing/recorded.js'), icons = readFileSync(new URL('../src/icons.js', import.meta.url), 'utf8'), { default: EN } = await import('../src/words/en.js'), dt = 1 / 30;
const any = () => new Proxy(function () {}, { get: (_, k) => k === Symbol.toPrimitive ? () => 0 : k === 'data' ? new Uint8ClampedArray(4 << 20) : k === 'width' ? 10 : any(), apply: any, set: () => true });
const all = [], ids = new Set();
for await (const place of places()) {
  if (!place.room) continue; const look = await import(`../src/${place.label}.js`); if (!look.props) continue; const Y = place.room === 'game' ? 0 : 3;
  globalThis.document = { createElement: () => ({ style: {}, append() {}, getContext: any }), body: { append() {} } }; const kit = propKit(THREE, Y); look.props(THREE, kit); delete globalThis.document; if (!kit.uses.length) continue; const drawn = settle(THREE, kit.G, look.lamps, look.fill, Y); all.push({ ...place, Y, uses: kit.uses, drawn });
}
const where = g => { const o = []; g.traverse(m => { m.updateMatrix(); o.push(...m.matrix.elements, +m.visible); }); return o; }, off = (a, b) => a.reduce((m, v, i) => Math.max(m, Math.abs(v - b[i])), 0);
// By itself: every step has its words, the hand never jumps, and after the last step all is as at first.
for (const { label, uses, drawn } of all) for (const q of uses) {
  assert(!ids.has(q.id), `${q.id} twice`); ids.add(q.id); assert(icons.includes(`\n  ${q.icon}: '`), `${q.id}: no icon`); for (let n = 0; n < q.steps; n++) assert(EN[q.zh(n)], `${q.id}: no English for ${q.zh(n)}`); 
  for (const name of [...Array.from({ length: q.steps }, (_, n) => q.sound?.(n + 1)), ...Array.from({ length: q.steps }, (_, n) => (typeof q.later === 'function' ? q.later(n + 1) : q.later) ?? []).flat().map(l => l[1])]) assert(!name || SMALL[name] || RECORDED[name], `${q.id}: no sound ${name}`);
  q.run(q.long, q.steps > 1 ? 0 : 1); drawn.move?.(0); const first = where(drawn.group);
  for (let n = 1; n <= q.steps; n++) { let was = null; q.run(0, n); if (n > 1 || q.steps === 1) { const now = where(drawn.group); q.run(q.long, n - 1); assert(off(now, where(drawn.group)) < 0.02, `${label}, ${q.id}: something jumps at the start of step ${n}`); }
    for (let t = 0; t <= q.long; t += dt) { q.run(t, n); const h = q.hand?.(t, t ? n : n - 1); if (h) { assert(h.every(Number.isFinite), q.id); if (was && t <= (typeof q.stay === 'function' ? q.stay(n) : q.stay)) assert(Math.hypot(...h.map((v, i) => v - was[i])) < 3 * dt, `${q.id}: the hand jumps at ${t.toFixed(2)} of step ${n}`); was = h; } } q.run(q.long, n); } q.load?.();
  drawn.move?.(0); assert(off(first, where(drawn.group)) < 1e-3, `${label}, ${q.id}: not as at first after the last step`);
}
// By everybody, from the places round it where one can stand.
const lines = []; let most = 0;
for (const { world, uses, room: here, Y } of all) for (const P of PEOPLE) {
  const her = await P.make(groundOf(world), 1, { outfit: P.outfit, world }), body = createPlayer(world), acts = actsOf(her.motion), rest = { seat: null, share: 0, up: false }, who = { id: P.id, you: false, body, rest, acts: () => acts }, v = new THREE.Vector3(), room = { uses };
  const things = createThings({ env: { menu: {}, rooms: { list: [{ id: here, room }] }, lamps: { on: () => true, reach: () => [] }, taps: { list: [] }, toilets: { list: [] }, baths: { list: [] }, hearth: { inReach: () => false }, music: {}, fridge: { box: [0, 0, 0, 0, 0, 0], inReach: () => false }, cupboards: { list: [] }, curtains: { list: [] }, stove: { list: [] }, tv: {}, screens: () => null, wardrobe: {}, closet: { step() {} }, snow: {} }, you: who, key: { add() {} }, point: { add() {} } }), little = things.all.find(t => t.id === 'little');
  const through = q => { const [x, , z] = q.at, y = Y; for (let i = 0; i < 24; i++) { Object.assign(body, { x: x + 0.9 * Math.sin(i), y, z: z + 0.9 * Math.cos(i) }); assert(roomAt(body.x, y + 0.5, body.z).id === here || !little.near(who).length && !little.spots(who).length, `${q.id} is used through the wall`); } };
  if (here === 'game') { uses.forEach(through); continue; }                    // what is done there takes the whole body: tests/arcade.mjs
  for (const q of uses) {
    const spots = []; for (let i = 0; i < 12; i++) for (let r = 0.3; r < 0.93; r += 0.05) { const x = q.at[0] + Math.sin(i * Math.PI / 6) * r, z = q.at[2] + Math.cos(i * Math.PI / 6) * r; const y = body.floorAt(x, z, Y); if (Math.abs(y - Y) < 0.15 && r < (q.near ?? 9) && roomAt(x, y + 0.5, z).id === here && !body.blocked(x, z, y)) { spots.push([x, z, y]); break; } }
    assert(spots.length, `${q.id}: nowhere to stand`); const far = [];
    for (const [x, z, y] of spots) {
      Object.assign(body, { x, y, z, facing: Math.atan2(q.at[0] - x, q.at[2] - z), vx: 0, vz: 0, speed: 0 }); her.place(x, y, z, body.facing); const step = () => { things.step(dt); body.moves.ease(dt); her.update(dt, null, { player: body }); }; for (let i = 0; i < 10; i++) step();
      assert(little.near(who).some(o => o.it === q), `${q.id} is not offered`); things.use(little, q, who); let at = null, sum = 0, k = 0; for (let t = 0; t < 1.5 + Math.min(q.long, 5) && !(at && !things.touch.busy); t += dt) { step(); if (q.t < q.long && things.touch.busy) { her.motion.rig.group.updateMatrixWorld(true); const d = Math.min(...['L', 'R'].map(s => her.motion.rig.bones['hand' + s].getWorldPosition(v).distanceTo(new THREE.Vector3(...q.spot)))); at ??= d; sum += d; k++; } }
      far.push([at ?? 9, sum / Math.max(1, k)]); for (let i = 0; i < 60; i++) things.step(1); for (let i = 0; i < 30; i++) step();
    }
    through(q);
    far.sort((a, b) => a[0] - b[0]); lines.push(`${q.id}, ${P.id}: ${far.map(f => f.map(d => Math.round(d * 100)).join('/')).join(' ')}`); most = Math.max(most, far[0][0]); assert(far.every(([, d]) => d < 0.38) && far.filter(([d]) => d < 0.45).length >= far.length * 0.7, `the hand falls short: ${lines.at(-1)}`);
  }
}
if (process.argv.includes('--all')) console.log(lines.join('\n'));
console.log(`little: ${ids.size} small things in ${all.length} looks, used by ${PEOPLE.length} people from all round; from the best place the wrist is at most ${Math.round(most * 100)} cm away at the touch`);
process.exit(0);
