// node tests/sky.mjs : the time of day, the weather, and the daylight that was worked out for them.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { existsSync } from 'node:fs';
registerHooks({ resolve: (s, c, next) => s === 'three' ? { url: new URL('../vendor/three/three.module.js', import.meta.url).href, shortCircuit: true } : next(s, c) });
const { TIMES, WEATHERS, USUAL, atHour, mixed, between } = await import('../src/sky/times.js'), { SUNS, FULL, pack, unpack } = await import('../src/sky/sun.js');
const near = (a, b, e = 1e-9) => [a].flat().every((v, i) => Math.abs(v - [b].flat()[i]) < e), numbers = o => Object.entries(o).filter(([, v]) => typeof v !== 'string');

// Dusk with a little snow is the house as it always was: nothing is added.
const usual = mixed(TIMES[USUAL.time], WEATHERS[USUAL.weather]); for (const [k, v] of numbers(TIMES.dusk)) assert(near(usual[k], v), k);
// Every time and weather gives numbers for the same things, and one can turn into any other.
const keys = Object.keys(usual).sort().join(); for (const t of Object.values(TIMES)) for (const w of Object.values(WEATHERS)) { const m = mixed(t, w); assert.equal(Object.keys(m).sort().join(), keys); for (const [k, v] of numbers(between(m, usual, 0.4))) assert([v].flat().every(x => Number.isFinite(x)), k); assert(m.far > m.near + 4 && m.flakes >= 0 && m.flakes <= 1); }
// The clock: right at the hours, and never a jump.
for (const [h, t] of [[0, 'night'], [8, 'morning'], [12, 'day'], [17, 'dusk'], [22, 'night']]) assert(near(atHour(h).light, TIMES[t].light), `${h} o'clock`);
for (let m = 1; m < 1440; m++) { const a = atHour((m - 1) / 60), b = atHour(m / 60); for (const k of ['light', 'morning', 'noon', 'low', 'out']) assert(a[k].every((v, i) => Math.abs(v - b[k][i]) < 0.06), `${k} jumps at ${m / 60}`); }
// What is kept, and what is not understood.
const { recall, feel } = await import('../src/sky/sky.js'), store = v => ({ getItem: () => v });
assert.deepEqual(recall(store('{"time":"night","weather":"fog"}')), { time: 'night', weather: 'fog' }); assert.deepEqual(recall(store('{"time":"clock"}')), { time: 'clock', weather: 'snow' }); for (const v of [null, '{', '{"time":"toString","weather":4}']) assert.deepEqual(recall(store(v)), USUAL);

// Packing loses little.
const some = Array.from({ length: 200 }, (_, i) => i / 100), back = unpack({ sky: pack(some), morning: pack(some), noon: pack(some) }); some.forEach((v, i) => { for (let k = 0; k < 3; k++) assert(Math.abs((back[i * 4 + k] / 255) ** 2 * FULL - v) < 0.04); });

// The files fit the house as it is now, and the light in them is where it should be.
const { jobs, stampOf } = await import('../tools/day.mjs'), { NO_LIGHT } = await import('../tools/bake.mjs'), { buildWorld } = await import('../src/world.js'), { buildHouse } = await import('../src/house.js'), { createTracer } = await import('../src/light.js');
const house = buildHouse(buildWorld()), all = await jobs(house); let points = 0;
for (const [name, job] of Object.entries(all)) {
  assert(existsSync(new URL(`../src/sky/light/${name}.js`, import.meta.url)), `no daylight for ${name}: run "npm run bake"`); const file = await import(`../src/sky/light/${name}.js`); assert.equal(file.stamp, stampOf(job), `the daylight of ${name} is out of date: run "npm run bake"`);
  for (const [part, groups] of Object.entries(job[0])) { const n = Object.entries(groups).reduce((n, [m, g]) => n + (NO_LIGHT.has(m) ? 0 : g.pos.length / 3), 0); for (const k of ['sky', 'morning', 'noon']) assert.equal(file[part][k].length, n, name); points += n; }
}
const day = unpack((await import('../src/sky/light/house.js')).house), mean = {}; let v = 0;
for (const [mat, g] of Object.entries(house.groups)) { if (NO_LIGHT.has(mat)) continue; for (let i = 0; i < g.pos.length; i += 3, v++) { const [x, y, z] = g.pos.slice(i, i + 3), at = mat === 'snow' ? 'snow' : x > 1 && x < 17 && z > 1 && z < 11 && y > 0.5 && y < 2.5 ? 'inside' : null; if (at) { const m = mean[at] ??= [0, 0]; m[0] += (day[v * 4] / 255) ** 2 * FULL; m[1]++; } } }
const [out, inn] = ['snow', 'inside'].map(k => mean[k][0] / mean[k][1]); assert(out > 0.7 && inn < out / 3 && inn > 0.01, `outside ${out}, inside ${inn}`);
// Someone outside at dusk feels nothing new, whatever the walls.
const sum = { r: 0.2, g: 0.3, b: 0.4 }; feel(createTracer(house.occluders), [9, 1, 20], sum); assert.deepEqual(sum, { r: 0.2, g: 0.3, b: 0.4 });
for (const d of Object.values(SUNS)) assert(near(Math.hypot(...d), 1) && d[1] > 0.2);
console.log(`sky: ${Object.keys(TIMES).length} times and the clock, ${Object.keys(WEATHERS).length} kinds of weather, daylight for ${points} points; ${out.toFixed(2)} outside, ${inn.toFixed(2)} indoors`);
