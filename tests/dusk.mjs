// node tests/dusk.mjs : a lamp that is off leaves no light of its own shape on the walls, and nowhere is it too dark to find your way.
import assert from 'node:assert/strict';
const { createMix, unpackLamps } = await import('../src/lamps/mix.js'), src = f => import('../src/' + f), bytes = t => Uint8Array.from(Buffer.from(t, 'base64'));
const lum = (a, i) => 0.3 * a[i] ** 2 + 0.6 * a[i + 1] ** 2 + 0.1 * a[i + 2] ** 2;
// How much more there is of y for each bit more of x, once what y owes to z is taken out. 0: x leaves no trace in y.
function trace(x, y, z) {
  const mean = a => a.reduce((p, q) => p + q, 0) / a.length, [a, b, c] = [x, y, z].map(l => { const m = mean(l); return l.map(v => v - m); }), dot = (p, q) => p.reduce((s, v, i) => s + v * q[i], 0);
  const xx = dot(a, a), xz = dot(a, c), zz = dot(c, c), det = xx * zz - xz * xz; return det > 1e-9 * xx * zz ? (dot(a, b) * zz - dot(c, b) * xz) / det : dot(a, b) / xx;
}

// The house, its kitchen, what is hung up and what stands there every day: each switch alone, then all of them.
// Only places that lose nearly all their light count: where other lamps go on shining, eyes have less to get used to.
// left: the light really there without those lamps. What is shown on top of it may grow with that light, but must not follow what the lamps gave.
const kitchen = [await src('kitchen/light.js'), await src('lamps/kitchen-light.js')], daily = [await src('festive/everyday-light.js'), await src('lamps/everyday-light.js')];
const parts = { house: [(await src('light-data.js')).default, (await src('lamps/house-light.js')).default], festive: [(await src('festive/light.js')).default.data, (await src('lamps/festive-light.js')).default], everyday: [daily[0].own.data, daily[1].own], ...Object.fromEntries(['fixed', 'small', 'door'].map(k => ['kitchen ' + k, [kitchen[0][k].data, kitchen[1][k]]])) };
const LEFT = 0.05; let worst = ['', 0], tried = 0;
for (const [part, [data, packed]] of Object.entries(parts)) {
  const all = bytes(data), n = all.length / 4, { dark, parts: lamps } = unpackLamps(packed), now = all.slice(), mix = createMix(all, (v, ...c) => now.set(c, v * 4)); mix.learn(packed);
  for (const off of [...[...lamps.keys()].map(s => [s]), [...lamps.keys()]]) {
    mix.switch(new Set(off)); const left = new Float32Array(n * 3); for (let v = 0; v < n; v++) for (let k = 0; k < 3; k++) left[v * 3 + k] = dark[v + k * n] ** 2;
    for (const [s, { index, data: d }] of lamps) if (!off.includes(s)) { const m = index.length; for (let i = 0; i < m; i++) for (let k = 0; k < 3; k++) left[index[i] * 3 + k] += d[i + k * m] ** 2; }
    const gave = [], stays = [], real = []; for (let v = 0; v < n; v++) { const is = 0.3 * left[v * 3] + 0.6 * left[v * 3 + 1] + 0.1 * left[v * 3 + 2], was = lum(all, v * 4); if (was < 10 * is || was < 600) continue; gave.push(was - is); real.push(is); stays.push(lum(now, v * 4) - is); assert(lum(now, v * 4) > 150, `${part}: pitch dark without ${off}`); }
    if (gave.length < 60) continue; tried++; const a = trace(gave, stays, real); if (a > worst[1]) worst = [`${part} without ${off.length > 1 ? 'any lamp' : off[0]}`, a];
  }
}
// The looks of the rooms, whose light without lamps is worked out beforehand, so what is really there isn't known.
// Whether bright spots stay bright tells it as well: 1 is the very same picture, only darker.
const alike = (x, y) => { const mean = a => a.reduce((p, q) => p + q, 0) / a.length, m = mean(x), n = mean(y); let xy = 0, xx = 0, yy = 0; x.forEach((v, i) => { const p = v - m, q = y[i] - n; xy += p * q; xx += p * p; yy += q * q; }); return xy / Math.sqrt(xx * yy); };
let same = ['', 0], looks = 0;
for (const at of ['room', 'daisy', 'meta', 'game', 'bedroom']) for (const { id } of (await src(at + '/styles.js')).styles) {
  const all = bytes((await src(`${at}/${id}-light.js`)).own.data), off = bytes((await src(`${at}/${id}-off.js`)).own.data), was = [], is = [];
  for (let i = 0; i < all.length; i += 4) { was.push(lum(all, i)); is.push(lum(off, i)); }
  looks++; const a = alike(was, is); if (a > same[1]) same = [`${at}/${id}`, a];
}
console.log(`dusk: ${tried} times lamps out, at most ${(worst[1] * 100).toFixed(1)} % of a lamp's shape stays (${worst[0]}); ${looks} looks, most alike ${same[1].toFixed(2)} (${same[0]})`);
const how = 'Look at dusk() in src/lamps/mix.js, then npm run bake.';
assert(worst[1] < LEFT, `${worst[0]}: ${(worst[1] * 100).toFixed(1)} % of the lamp's shape stays. ${how}`);
assert(same[1] < 0.75, `${same[0]}: with the lamps off it is the same light, only darker (${same[1].toFixed(2)}). ${how}`);
