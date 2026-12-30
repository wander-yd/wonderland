// node tests/lamps.mjs : every lamp can be reached, and the light without it is right.
import assert from 'node:assert/strict';
const { buildWorld, furnish } = await import('../src/world.js'), { upstairs } = await import('../src/room/shapes-of.js'), L = await import('../src/layout.js'), { createPlayer } = await import('../src/player.js'), { places, recall, createLamps } = await import('../src/lamps/lamps.js'), { createMix, unpackLamps } = await import('../src/lamps/mix.js');
const world = buildWorld(), player = createPlayer(world), bytes = t => Uint8Array.from(Buffer.from(t, 'base64'));

// Each switch has lamps, each switched lamp a switch, and there is somewhere to stand for each.
for (const l of L.lamps) assert(!l.s || L.switches.some(q => q.s === l.s), `nothing switches ${l.s}`);
const names = L.switches.map(q => q.s); assert.equal(new Set(names).size, names.length);
const off = new Map(); globalThis.localStorage = { getItem: k => off.get(k) ?? null, setItem: (k, v) => off.set(k, v) };
const lamps = createLamps({ parts: {}, sources: [], rooms: [], bulbs() {} });
for (const { s, points } of places()) for (const { p: [x, y, z] } of points) {
  let found = false; for (let r = 0.1; r < 1.15 && !found; r += 0.1) for (let a = 0; a < 6.28 && !found; a += 0.26) { const q = { x: x + Math.cos(a) * r, y, z: z + Math.sin(a) * r }; found = !player.blocked(q.x, q.z, y) && lamps.reach(q).some(o => o.s === s); }
  assert(found, `no place to stand at ${s} (${x}, ${z})`);
}
// The lamps of a room that changes its look, in every look.
for (const at of ['room', 'daisy', 'meta', 'game', 'bedroom']) for (const { id } of (await import(`../src/${at}/styles.js`)).styles) {
  const look = await import(`../src/${at}/${id}.js`), own = createLamps({ parts: {}, sources: [], rooms: [{ id: { room: 'lotus', daisy: 'daisy', meta: 'reserved', game: 'game', bedroom: 'bedroom' }[at], room: { look } }], bulbs() {} }), y = L.FLOOR_Y[look.floor ?? 1], w = buildWorld(), put = furnish(upstairs(look.blocks)); for (const k in put) w[k].push(...put[k]);
  const p = createPlayer(w), room = { room: 'lotus', daisy: 'daisy', meta: 'reserved', game: 'game', bedroom: 'bedroom' }[at], [px, , pz] = L.roomPlates[room]; let spots = 0; for (let r = 0; r < 1.15; r += 0.1) for (let a = 0; a < 6.28; a += 0.3) { const q = { x: px + Math.cos(a) * r, y, z: pz + Math.sin(a) * r }; if (!p.blocked(q.x, q.z, y) && own.reach(q).some(o => o.s === 'look:' + room && o.how === 'plate')) spots++; }
  assert(spots > 5, `no place to switch the lamps of ${at}/${id}`);
}
assert.deepEqual(lamps.reach({ x: 9, y: 0, z: 4.6 }), []);
// What hangs overhead has a plate, and so has every room with looks.
for (const l of L.lamps) if (l.s && (l.k === 'pendant' || l.k === 'chandelier')) assert(L.switches.find(q => q.s === l.s).plates?.length, `${l.s} hangs overhead and has no switch on the wall`);
// Nothing stands before a plate or covers it, in any look, at Christmas and every day.
{
  const { houseOf } = await import('../tools/world.mjs'), { everydayShapes } = await import('../src/festive/everyday-shapes.js'), { shapesOf } = await import('../src/room/shapes-of.js'), house = houseOf(buildWorld()), sets = { christmas: house.groups, everyday: everydayShapes(house).groups, kitchen: house.kitchen.fixed.groups, things: house.kitchen.small.groups };
  for (const at of ['room', 'daisy', 'meta', 'game', 'bedroom']) for (const { id } of (await import(`../src/${at}/styles.js`)).styles) sets[at + '/' + id] = shapesOf(await import(`../src/${at}/${id}.js`)).groups;
  for (const [name, [x, y, z, side]] of [...L.switches.flatMap(q => (q.plates ?? []).map(p => [q.s, p])), ...Object.entries(L.roomPlates)]) {
    const [dx, dz] = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] }[side], lo = [x + Math.min(0, dx * 0.3) - (dx ? 0 : 0.042), y - 0.062, z + Math.min(0, dz * 0.3) - (dz ? 0 : 0.042)], hi = [x + Math.max(0, dx * 0.3) + (dx ? 0 : 0.042), y + 0.062, z + Math.max(0, dz * 0.3) + (dz ? 0 : 0.042)], k = dx ? 0 : 2, off = dx || dz; lo[k] += off > 0 ? 0.033 : 0; hi[k] -= off < 0 ? 0.033 : 0;
    for (const [set, groups] of Object.entries(sets)) for (const [mat, g] of Object.entries(groups)) for (let i = 0; i < g.idx.length; i += 3) {
      const v = [0, 1, 2].map(c => [0, 1, 2].map(q => g.pos[g.idx[i + c] * 3 + q])); if ([0, 1, 2].some(q => Math.max(v[0][q], v[1][q], v[2][q]) <= lo[q] || Math.min(v[0][q], v[1][q], v[2][q]) >= hi[q])) continue; assert.fail(`${set}: ${mat} is in front of the switch ${name}`);
    }
  }
}
// Plates hang on a wall, clear of doors.
for (const { s, plates = [] } of [...L.switches, ...Object.entries(L.roomPlates).map(([s, q]) => ({ s, plates: [q] }))]) for (const [x, y, z, side] of plates) { const X = side === 'n' || side === 's', q = X ? z : x, c = X ? x : z; assert(world.blocks.some(b => (b.kind === 'wall' || b.kind === 'post') && b.x0 - 0.01 <= x && b.x1 + 0.01 >= x && b.z0 - 0.01 <= z && b.z1 + 0.01 >= z && b.y0 < y && b.y1 > y), `${s}: no wall behind the plate`); assert(!world.doors.some(d => d.alongX === X && Math.abs(d.fix - q) < 0.2 && c > d.p - 0.15 && c < d.q + 0.15), `${s}: the plate is in a door`); }

off.set('wonderland:lamps-off', '["kitchen","gone",3,"look:daisy"]'); assert.deepEqual([...recall()], ['kitchen', 'look:daisy']); off.set('wonderland:lamps-off', '{'); assert.equal(recall().size, 0);

// The lamps add up to the light with all of them on; switching goes there and back without a trace.
const all = bytes((await import('../src/light-data.js')).default), { default: packed } = await import('../src/lamps/house-light.js'), { dark, parts } = unpackLamps(packed), n = all.length / 4; assert.equal(dark.length, n * 3);
const sum = Float64Array.from(dark, v => v * v); for (const { index, data } of parts.values()) { const m = index.length; for (let i = 0; i < m; i++) for (let k = 0; k < 3; k++) sum[index[i] + k * n] += data[i + k * m] ** 2; }
let worst = 0, wrong = 0; for (let v = 0; v < n; v++) for (let k = 0; k < 3; k++) { const a = all[v * 4 + k]; if (a === 255) continue; const d = Math.abs(Math.sqrt(sum[v + k * n]) - a); worst = Math.max(worst, d); if (d > 4) wrong++; } assert(wrong / n < 0.002, `${wrong} of ${n} do not add up, ${worst} at most`);
const now = all.slice(), mix = createMix(all, (v, ...c) => now.set(c, v * 4)); mix.learn(packed); assert(mix.ready);
mix.switch(new Set(['kitchen', 'dining'])); assert(now.some((v, i) => v < all[i] - 20)); const lum = a => Array.from({ length: n }, (_, v) => Math.sqrt(0.3 * a[v * 4] ** 2 + 0.6 * a[v * 4 + 1] ** 2 + 0.1 * a[v * 4 + 2] ** 2)), lit = lum(all); assert(lum(now).every((v, i) => v <= lit[i] + 5), 'brighter with lamps off (paler is fine)'); const some = now.slice();
mix.switch(new Set(['kitchen', 'dining', 'living'])); const t = performance.now(); mix.switch(new Set(['kitchen', 'dining'])); const took = performance.now() - t; assert.deepEqual(now, some); mix.switch(new Set()); assert.deepEqual(now, all);
console.log(`lamps: ${names.length} switches, all in reach; the light adds up; switching the chandelier takes ${took.toFixed(0)} ms`);
