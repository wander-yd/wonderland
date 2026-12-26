// node tests/everyday.mjs : the shared rooms every day (src/festive/everyday.js): nothing left of Christmas, the rooms with looks of their own untouched, the light up to date, and back again without a trace.
import assert from 'node:assert/strict';
import './setup/bare.mjs';
const any = () => new Proxy(function () {}, { get: (_, k) => k === Symbol.toPrimitive ? () => 0 : k === 'data' ? new Uint8ClampedArray(4 << 20) : k === 'width' ? 10 : any(), apply: any, set: () => true });
const thing = () => ({ style: {}, getContext: any, addEventListener() {}, setAttribute() {} }); globalThis.document = { createElement: thing, createElementNS: thing }; globalThis.ImageData ??= class {};
const kept = new Map(); globalThis.localStorage = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) };
const THREE = await import('three'), { buildWorld } = await import('../src/world.js'), { buildHouse } = await import('../src/house.js'), { everydayShapes, everydayStops } = await import('../src/festive/everyday-shapes.js'), { everydayColours, shared } = await import('../src/festive/everyday.js'), { everydayStamp, NO_LIGHT } = await import('../tools/bake.mjs');
const L = await import('../src/layout.js'), { unpackLamps } = await import('../src/lamps/mix.js'), light = await import('../src/festive/everyday-light.js'), lamps = await import('../src/lamps/everyday-light.js'), base = await import('../src/light-data.js');
const world = buildWorld(), house = buildHouse(world), shapes = everydayShapes(house), bytes = t => new Uint8Array(Buffer.from(t, 'base64')), points = g => g.pos.length / 3;

// Tartan and the zigzag rug belong to Christmas: every corner of them in the shared rooms is taken away, and none comes with the new furniture.
const away = (mat, i) => house.swaps.some(s => s.parts.some(p => p.mat === mat && i >= p.points[0] && i < p.points[1]));
for (const mat of ['plaid', 'rug']) { const g = house.groups[mat]; for (let i = 0; i < points(g); i++) if (shared(...g.pos.slice(i * 3, i * 3 + 3))) assert(away(mat, i), `${mat} is left at ${g.pos.slice(i * 3, i * 3 + 3)}`); assert(!shapes.groups[mat], `the everyday furniture has ${mat}`); }
// The rooms with looks of their own keep every colour, and the shared floor is darker everywhere.
let same = 0, dark = 0; const colours = everydayColours(house.groups);
for (const [mat, list] of colours) { const g = house.groups[mat]; for (let i = 0; i < points(g); i++) { const [x, y, z] = [0, 1, 2].map(k => g.pos[i * 3 + k] + g.nor[i * 3 + k] * 0.05), was = g.col.slice(i * 3, i * 3 + 3), now = list.slice(i * 3, i * 3 + 3);
  if (!shared(x, y, z)) { same++; assert(now.every((v, k) => Math.abs(v - was[k]) < 1e-6), `${mat} changes at ${[x, y, z]}, which is not a shared room`); } else if (mat === 'floor' && y > 0) { dark++; assert(now[0] < was[0] * 0.75, `the floor stays light at ${[x, y, z]}`); } } }
assert(same > 5000 && dark > 3000);

// Whoever sits, sits as high as before: the seats of the sofas and at the windows are not moved.
for (const s of L.seats) { const hit = house.swaps.find(({ line: { f, r: [x, z, w, d], k } }) => (k === 'sofa' || k === 'windowseat') && f === s.f && s.at[0] > x && s.at[0] < x + w && s.at[1] > z && s.at[1] < z + d); if (hit) assert(hit.now.length === 1 && hit.now[0].r.every((v, i) => v === hit.line.r[i]) && hit.now[0].h === hit.line.h, `${s.zh}: the seat is somewhere else`); }

// The light belongs to these shapes, and that of the lamps to the same points.
const n = Object.entries(shapes.groups).reduce((n, [m, g]) => n + (NO_LIGHT.has(m) ? 0 : points(g)), 0), index = new Uint32Array(bytes(light.rest.index).buffer), old = 'the everyday light is out of date: run "npm run bake"';
assert.equal(light.stamp, everydayStamp(house, shapes), old); assert.equal(light.own.count, n, old); assert.equal(unpackLamps(lamps.own).dark.length, n * 3, old); assert.equal(unpackLamps(lamps.rest).dark.length, index.length * 3, old); assert(index.every((v, i) => v < base.count && (!i || v > index[i - 1])));
for (const [part, all, its] of [['own', bytes(light.own.data), lamps.own], ['rest', bytes(light.rest.data), lamps.rest]]) { const { dark, parts } = unpackLamps(its), n = all.length / 4, sum = Float64Array.from(dark, v => v * v); for (const { index, data } of parts.values()) index.forEach((v, i) => { for (let k = 0; k < 3; k++) sum[v + k * n] += data[i + k * index.length] ** 2; });
  let worst = 0; for (let v = 0; v < n; v++) for (let k = 0; k < 3; k++) if (all[v * 4 + k] < 255) worst = Math.max(worst, Math.abs(Math.sqrt(sum[v + k * n]) - all[v * 4 + k])); assert(worst < 8, `${part}: the lamps do not add up, ${worst} of 255 apart`); }

// There and back, with lamps off on the way: the house is as it was, down to the last byte.
const { drawHouse } = await import('../src/draw.js'), { createTracer } = await import('../src/light.js'), { hangFestive } = await import('../src/festive/hang.js'), { default: packed } = await import('../src/lamps/house-light.js'), { default: festiveLamps } = await import('../src/lamps/festive-light.js');
const stops = everydayStops(house, shapes).length, scene = new THREE.Scene(), drawn = drawHouse(house, 1), tracer = createTracer(house.occluders), festive = hangFestive({ scene, world, house, drawn, kitchen: { meshes: {} }, tracer, sharp: 1, wish: 'christmas' }); await festive.open();
const state = () => ({ meshes: drawn.group.children.map(m => [m.name, m.visible, m.geometry.index.count, [...m.geometry.attributes.color.array].reduce((a, v) => a + v, 0), Buffer.from(m.geometry.attributes.light?.array ?? []).toString('base64')]), blocks: new Set(world.blocks), solids: new Set(world.solids), surfaces: new Set(world.surfaces), cam: new Set(world.camBlocks), furniture: new Set(L.furniture), stops: house.occluders.length });
const first = state(); await festive.set('plain'); const daily = state(), more = house.swaps.filter(s => s.gone === true).reduce((v, s) => v + s.now.length - 1, 0); assert.equal(kept.get('wonderland:decor'), 'plain');
assert(!festive.group.visible && daily.blocks.size === first.blocks.size + more && more === 3 && house.occluders.length === stops); assert(daily.meshes.some((m, i) => m[4] !== first.meshes[i][4])); for (const s of house.swaps) if (s.gone === true) assert(!daily.furniture.has(s.line) && s.now.every(f => daily.furniture.has(f)));
await festive.set('christmas'); assert.deepEqual(state(), first); assert(festive.group.visible);
drawn.mix.learn(packed); await festive.lamps.learn(festiveLamps); const off = new Set(['living', 'books']); for (const p of [drawn.mix, festive.lamps]) p.switch(off); const gloom = state();
await festive.set('plain'); const dim = state(); await festive.set('christmas'); assert.deepEqual(state(), gloom); await festive.set('plain'); assert.deepEqual(state(), dim);
for (const p of [drawn.mix, festive.lamps]) p.switch(new Set()); assert.deepEqual(state().meshes, daily.meshes); await festive.set('christmas'); assert.deepEqual(state(), first);

// Whoever stands where a bookcase will be, steps aside.
const { createPlayer, stepAside } = await import('../src/player.js'), you = createPlayer(world); Object.assign(you, { x: 4.2, y: 0, z: 11.4 }); assert(!you.blocked(4.2, 11.4, 0)); await festive.set('plain'); assert(you.blocked(4.2, 11.4, 0)); stepAside(you); assert(!you.blocked(you.x, you.z, 0) && Math.hypot(you.x - 4.2, you.z - 11.4) < 0.7);
console.log(`everyday: ${n} points of its own, ${index.length} of the house lit anew, ${same} points in other rooms unchanged; there and back without a trace`); process.exit(0);
