// node tests/desk.mjs : the character on the desktop, without a window. Hours of their own life, and what the mouse does with them.
import assert from 'node:assert/strict';
import './setup/bare.mjs';
const { createMind, WAIT, PACE } = await import('../src/desk/mind.js'), { ACTS } = await import('../src/life/acts.js'), { POSES } = await import('../src/pose/presets.js'), { readFileSync } = await import('node:fs');

let luck = 7; const random = () => (luck = luck * 16807 % 2147483647) / 2147483647, area = { left: 0, right: 1920, floor: 1032, scale: 188 };
const mind = createMind({ random }), did = new Map(); mind.screen(area); assert.equal(mind.y, area.floor); let slow = 0, all = 0;
for (let t = 0; t < 6 * 3600;) {
  const dt = mind.wait / 1000, was = mind.x; t += dt; all++; if (mind.wait > WAIT.moving) slow += dt; mind.step(dt); did.set(mind.doing, (did.get(mind.doing) ?? 0) + dt);
  assert(mind.x >= 0.4 * area.scale && mind.x <= area.right - 0.4 * area.scale && mind.y === area.floor, `leaves the screen: ${mind.x} ${mind.y}`);
  assert(Math.abs(mind.x - was) <= PACE * area.scale * dt + 1e-6, 'jumps'); assert(mind.speed === 0 || Math.sign(mind.speed) === Math.sign(mind.facing), 'walks backwards');
  if (mind.act) { assert(ACTS[mind.act], mind.act + ' is no gesture'); mind.act = null; }
}
for (const what of ['stand', 'walk', 'sit', 'doze']) assert(did.get(what) > 60, `never: ${what}`);
assert(slow / (6 * 3600) > 0.8, 'draws too much while nothing happens');

mind.click(); assert.equal(mind.act, 'wave'); assert.equal(mind.doing, 'stand'); mind.act = null;
const [x, y] = [mind.x, mind.y]; mind.hold(x + 10, y - 200); assert.deepEqual([mind.x, mind.y], [x, y], 'jumps when it is picked up'); mind.hold(x + 10, y - 600); assert.equal(mind.y, y - 400); mind.click(); assert.equal(mind.act, null);
mind.step(5); assert.equal(mind.y, y - 400, 'does not stay in the hand'); mind.drop(); for (let i = 0; i < 100; i++) mind.step(0.03); assert.equal(mind.y, area.floor); assert(!mind.air);
// Another screen, to the left and lower, and a taskbar that moves.
mind.hold(-300, 500); mind.screen({ left: -1280, right: 0, floor: 700, scale: 125 }); mind.drop(); for (let i = 0; i < 100; i++) mind.step(0.03); assert.equal(mind.y, 700); assert(mind.x < 0 && mind.x > -1280); mind.screen({ left: -1280, right: 0, floor: 660, scale: 125 }); assert.equal(mind.y, 660);

const { SITS } = { SITS: Object.fromEntries([...readFileSync(new URL('../src/desk/pet.js', import.meta.url), 'utf8').match(/SITS = \{([^}]+)\}/)[1].matchAll(/(\w+): '(\w+)'/g)].map(m => [m[1], m[2]])) };
for (const p of Object.values(SITS)) assert(POSES.some(q => q.id === p && q.in === 'floor'), 'no such pose: ' + p);

// Somebody without a house around them is dry: nothing tells them otherwise there. (three.js makes a new Vector4 with a 1 at its end, which was a head full of snow.)
const { createSoaked } = await import('../src/finish/soaked.js'); assert.deepEqual(createSoaked(1.6, 0).soaked.value.toArray(), [0, 0, 0, 0], 'wet or snowed on from the start');

// The switch in the menu: only in the app, and nobody is in two places.
const { addDesk } = await import('../src/desk/send.js'), rows = [], said = [], log = []; let hear;
const app = { postMessage: m => said.push(m), addEventListener: (_, f) => { hear = data => f({ data }); } }, cast = { who: 'wander' }, gone = new Set();
const parts = { menu: { add: r => rows.push(r), refresh() {} }, crew: { outside: id => gone.has(id), away(id, on) { on ? gone.add(id) : gone.delete(id); } }, cast, life: { take: id => log.push(id) } };
assert.equal(addDesk({ ...parts, app: null }), null); assert.equal(rows.length, 0);
const desk = addDesk({ ...parts, app }), sw = rows.find(r => r.kind === 'switch'); assert.deepEqual(said.pop(), { desk: '?' }); hear({ desk: null }); assert(!sw.get());
sw.set(true); assert.deepEqual(said.pop(), { desk: 'out', who: 'daisy' }); assert(!gone.size, 'leaves before the app has said so'); hear({ desk: 'daisy' }); assert(sw.get() && gone.has('daisy')); assert.deepEqual(log, ['daisy']);
sw.set(false); assert.equal(said.pop().desk, 'home'); hear({ desk: null }); assert(!gone.size);
hear({ desk: 'daisy' }); cast.who = 'daisy'; desk.changed(); assert(!gone.size); assert.equal(said.pop().desk, 'home', 'you are her, and she is still on the desktop');
assert(!sw.when(), 'you could send yourself out'); hear({ desk: 'daisy' }); assert(!gone.size && said.pop().desk === 'home', 'a house opened as her, while she is out');
console.log(`desktop: six hours, ${[...did].map(([k, v]) => k + ' ' + Math.round(v / 216) + ' %').join(', ')}; ${(all / 21600).toFixed(1)} pictures a second on average`);
