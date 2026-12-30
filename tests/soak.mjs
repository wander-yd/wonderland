// node tests/soak.mjs : people get wet in the tub and snowed on outside, snow melts indoors, and everybody gets dry again, sooner by the fire (src/people/soak.js, src/weathered.js).
import assert from 'node:assert/strict';
import './setup/bare.mjs';
import { MAKE, person } from '../tools/clipping.mjs';
const { DRY, FIRE, GATHER, MELT } = await import('../src/people/soak.js'), { createWeathered } = await import('../src/weathered.js'), { basinOf } = await import('../src/bath/tub.js'), { furniture, fire, FLOOR_Y } = await import('../src/layout.js');
const { TIMES, WEATHERS, mixed } = await import('../src/sky/times.js'), { roomAt } = await import('../src/world.js'), { soak: paint } = await import('../src/finish/soaked.js');

const tubs = furniture.filter(f => f.k === 'tub').map(f => ({ f, y: FLOOR_Y[f.f], level: 1, up: 0.45 })), sky = { shown: mixed(TIMES.day, WEATHERS.storm) }, hearth = { level: 1 }, house = createWeathered({ list: tubs }, sky, hearth);
// Where they are: only a tub with water wets, only the open sky snows, only near the fire is warm, and not on the floor above it.
const c = basinOf(tubs[0].f), inTub = { x: (c.x0 + c.x1) / 2, y: tubs[0].y, z: (c.z0 + c.z1) / 2 }, out = { x: 9, y: 0, z: 16 }, by = { x: fire.at[0], y: 0, z: fire.at[2] - 1 }; assert.match(roomAt(out.x, out.y, out.z).id, /forest|petyard/);
assert.equal(house.look(inTub).water, tubs[0].y + 0.45); tubs[0].level = 0; assert.equal(house.look(inTub).water, null); tubs[0].level = 1; assert.equal(house.look({ ...inTub, y: 0 }).water, null, 'wet a floor below the tub');
assert.equal(house.look(out).snow, 1); assert(house.look(by).warm > 0.8 && !house.look(by).snow); hearth.level = 0; assert.equal(house.look(by).warm, 0, 'warm beside a fire that is out'); hearth.level = 1; assert.equal(house.look({ ...by, y: 3 }).warm, 0); sky.shown = mixed(TIMES.day, WEATHERS.clear); assert.equal(house.look(out).snow, 0); assert(house.look(out).cold);

for (const who in MAKE) {
  const { her } = await person(who), s = her.soak, go = (sec, where, fps = 20) => { for (let i = 0; i < sec * fps; i++) s.update(1 / fps, where); }, inside = {}, storm = { snow: 1, cold: true }; assert(s, `${who} never gets wet`);
  her.place(0, 0, 0, 0); her.update(1 / 60); her.group.updateMatrixWorld(true); const { at } = her;
  // Standing in it wets the legs up to the water and no further, and the deepest they went stays wet.
  go(5, { water: 0.3 }); assert.equal(s.wet, 1); assert(Math.abs(s.line - 0.3) < 0.12, `${who}: wet up to ${s.line.toFixed(2)} in 0.30 m of water`); assert(s.heavy === 0, `${who}: wet feet make the hair heavy`);
  go(5, { water: at.neck.y }); assert(s.line > at.chest.y && s.line < at.head.y); const high = s.line; go(2, { water: 0.3 }); assert.equal(s.line, high);
  go(DRY * 0.5, inside); assert(s.wet > 0.4 && s.wet < 0.6); go(DRY * 0.6, inside); assert.equal(s.wet, 0, `${who} stays wet`);
  go(3, { water: at.chest.y }); go(DRY / FIRE + 2, { warm: 1 }); assert.equal(s.wet, 0, `${who} does not dry sooner by the fire`);
  // Snow gathers, stays while it is cold, melts indoors and leaves them damp from above, and then that dries too.
  go(GATHER / 2, storm); assert(Math.abs(s.snow - 0.5) < 0.02); go(GATHER, storm); assert.equal(s.snow, 1); go(60, { cold: true }); assert.equal(s.snow, 1); go(MELT + 1, inside); assert.equal(s.snow, 0); assert(s.top > 0.5 && s.heavy > 0.5); go(DRY * 1.1, inside); assert.deepEqual(her.finish.soaked.value.toArray().filter((_, i) => i !== 1), [0, 0, 0]);
  // The same at any frame rate.
  go(10, storm, 144); const fast = s.snow; go(200, inside); go(10, storm, 24); assert(Math.abs(s.snow - fast) < 0.01);
}
// Everything a person is made of but metal gets wet, and no snow stays on skin.
for (const made of ['hair', 'locks', 'wool', 'cotton', 'silk', 'leather', 'plain']) assert.match(paint(made), /lies\)/); for (const made of ['skin', 'face']) { assert.match(paint(made), /wet/); assert.doesNotMatch(paint(made), /lies/); } assert.equal(paint('metal'), '');
console.log(`soak: wet in the tub, white outside, dry again after ${DRY} s, ${DRY / FIRE} s by the fire`);
