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
const desk = addDesk({ ...parts, app }), [sw, second] = rows.filter(r => r.kind === 'switch'); assert.deepEqual(said.pop(), { desk: '?' }); hear({ desk: [] }); assert(!sw.get());
sw.set(true); assert.deepEqual(said.pop(), { desk: 'out', who: 'daisy' }); assert(!gone.size, 'leaves before the app has said so'); hear({ desk: ['daisy'] }); assert(sw.get() && gone.has('daisy')); assert.deepEqual(log, ['daisy']);
second.set(true); assert.deepEqual(said.pop(), { desk: 'out', who: 'lotus' }); hear({ desk: ['daisy', 'lotus'] }); assert(sw.get() && second.get() && gone.size === 2, 'two at once'); hear({ desk: ['lotus'] }); assert(!sw.get() && !gone.has('daisy') && gone.has('lotus'), 'one comes home, the other stays'); hear({ desk: [] });
hear({ desk: ['daisy'] }); sw.set(false); assert.deepEqual(said.pop(), { desk: 'home', who: 'daisy' }); hear({ desk: [] }); assert(!gone.size);
hear({ desk: ['daisy'] }); cast.who = 'daisy'; desk.changed(); assert(!gone.size); assert.deepEqual(said.pop(), { desk: 'home', who: 'daisy' }, 'you are her, and she is still on the desktop');
assert(!sw.when(), 'you could send yourself out'); hear({ desk: ['daisy'] }); assert(!gone.size && said.pop().desk === 'home', 'a house opened as her, while she is out');

// Two on the desktop: for hours neither rests inside the other.
const two = [createMind({ random }), createMind({ random })]; two[0].screen(area); two[1].screen({ ...area, at: 1300 }); let near = 0, rest = 0;
for (let t = 0; t < 6 * 3600; t += 0.1) { two.forEach((m, i) => { m.others = [two[1 - i].x]; m.act = null; m.step(0.1); }); if (two.every(m => m.doing !== 'walk')) { rest++; if (Math.abs(two[0].x - two[1].x) < 0.6 * area.scale) near++; } }
assert(near / rest < 0.05, `inside each other ${(near / rest * 100).toFixed(1)} % of the time`);
// On a phone: round the edge, out on a tap and back alone, along the edge and over to the other one. No gesture that would leave the picture.
const { createPeek } = await import('../src/desk/peek.js'), phone = { left: 0, right: 1080, floor: 2340, bottom: 2400, scale: 840 }, [pw, ph] = [840, 940], peek = createPeek({ random, base: 0.66, tall: 1.78 }), run = s => { for (let i = 0; i < s * 30; i++) { peek.step(1 / 30); if (peek.act) assert(['look', 'sway', 'nod', 'hair', 'think', 'wave'].includes(peek.act)), peek.act = null; } };
peek.screen({ ...phone, at: 5000 }); run(2); { const [x, y] = peek.corner(pw, ph); assert(x < 1080 && x > 1080 - pw * 0.6 && y > 0 && y + ph < 2400, `not at the edge: ${x} ${y}`); assert(peek.tilt > 0 && peek.wait >= 150); }
peek.click(); run(0.3); peek.click(); run(1.5); assert.equal(peek.state, 'out', 'a second tap on the way counts'); { const [x, y] = peek.corner(pw, ph); assert(y + ph > 2400 && y > 1200 && x + pw / 2 < 1080, `not at the bottom: ${x} ${y}`); assert.equal(peek.tilt, 0); }
run(20); assert.equal(peek.state, 'peek', 'does not go back alone'); { const [, was] = peek.corner(pw, ph); peek.hold(1040, 1300); peek.hold(1040, 1100); assert.equal(peek.corner(pw, ph)[1], was - 200); peek.hold(100, 1100); peek.drop(); run(1); assert(peek.tilt < 0 && peek.corner(pw, ph)[0] < 0, 'does not change over'); peek.hold(50, 1100); peek.hold(50, -4000); peek.drop(); assert(peek.corner(pw, ph)[1] > -0.1 * ph, 'pushed off the screen'); }
{ let slow = 0; for (let t = 0; t < 3600;) { const dt = peek.wait / 1000; t += dt; if (peek.wait > 100) slow += dt; peek.step(dt); peek.act = null; } assert(slow / 3600 > 0.7, `draws fast ${Math.round(100 - slow / 36)} % of the time`); }
// A skirt goes as far as the leg under it, also at the slow pace of the desktop, where a stride counts only 0.6.
const THREE = await import('three'), { createStride } = await import('../src/stride.js'), V = (...a) => new THREE.Vector3(...a);
const push = amount => {
  const bone = (at, bend = 0) => ({ position: V(...at), quaternion: new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), bend) }), bones = { hips: bone([0, 1, 0]) };
  for (const [s, x, bend] of [['L', 0.09, -0.5], ['R', -0.09, 0.4]]) Object.assign(bones, { ['upperLeg' + s]: bone([x, 0, 0], bend), ['lowerLeg' + s]: bone([0, -0.4, 0]), ['foot' + s]: bone([0, -0.4, 0]), ['toe' + s]: bone([0, -0.05, 0.1]) });
  const now = Array.from({ length: 12 }, (_, c) => [0, 1, 2, 3].map(i => V(Math.sin(c / 6 * Math.PI) * 0.15, -0.1 * i, Math.cos(c / 6 * Math.PI) * 0.1))); createStride({ bones }, now, [0.1, 0.08, 0.06, 0.05])(amount); return now[1][3].z;
};
assert(push(0) < 0.09 && push(1) > 0.12); assert.equal(push(0.6), push(1), 'the thigh comes through at a slow walk');
console.log(`desktop: six hours, ${[...did].map(([k, v]) => k + ' ' + Math.round(v / 216) + ' %').join(', ')}; ${(all / 21600).toFixed(1)} pictures a second on average`);
