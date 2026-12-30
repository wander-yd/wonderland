// node tests/tight.mjs : no walls of air for Lumo while you are him (src/lumo/tight.js). Whatever stops him is drawn there, whatever is drawn in a thing still stops him, in every look,
// and he fits where one sees that he fits: under a table, past the chain of a lamp, and upstairs over the lamps of the floor below.
import assert from 'node:assert/strict';
import '../tools/clipping.mjs';                                             // first: it makes the models load in Node
const { wholeWorld } = await import('../tools/world.mjs'), { createTight, LIGHT, DRAWN } = await import('../src/lumo/tight.js'), { createFlight, hanging, TALL } = await import('../src/lumo/fly.js'), { createPlayer } = await import('../src/player.js'), { furniture, lamps, FLOOR_Y } = await import('../src/layout.js');

// Every place where something is drawn, in cells of 5 cm, counted by itself and not with the code it checks.
const S = 0.05, O = [-6.5, -0.3, -5], N = [620, 190, 500], at = (x, y, z) => { const i = Math.floor((x - O[0]) / S), j = Math.floor((y - O[1]) / S), k = Math.floor((z - O[2]) / S); return i < 0 || j < 0 || k < 0 || i >= N[0] || j >= N[1] || k >= N[2] ? -1 : (i * N[1] + j) * N[2] + k; };
function cellsOf(world) {
  const cells = new Uint8Array(N[0] * N[1] * N[2]);
  for (const { groups } of world.drawn) for (const m in groups) { if (LIGHT.test(m)) continue; const { pos, idx } = groups[m];
    for (let t = 0; t < idx.length; t += 3) { const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3], u = [0, 1, 2].map(i => pos[b + i] - pos[a + i]), v = [0, 1, 2].map(i => pos[c + i] - pos[a + i]), n = Math.ceil(Math.max(Math.hypot(...u), Math.hypot(...v), Math.hypot(u[0] - v[0], u[1] - v[1], u[2] - v[2])) / (S * 0.8)) || 1;
      for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const q = at(pos[a] + (u[0] * i + v[0] * j) / n, pos[a + 1] + (u[1] * i + v[1] * j) / n, pos[a + 2] + (u[2] * i + v[2] * j) / n); if (q >= 0) cells[q] = 1; } } }
  return cells;
}
const each = (b, wide, f, by = S) => { for (let x = b.x0 - wide; x < b.x1 + wide + 1e-6; x += by) for (let z = b.z0 - wide; z < b.z1 + wide + 1e-6; z += by) f(x, z); };

const NAMES = { room: ['study', 'water', 'snow'], daisy: ['boxbed', 'den', 'window'], meta: ['halo', 'orbit', 'maple'], game: ['billiards', 'lounge', 'arcade', 'tabletop', 'esports'], bedroom: ['maps', 'cabin'] }; let pieces = 0, boxes = 0, kept = 0;
for (let i = 0; i < 5; i++) {
  const looks = await Promise.all(Object.entries(NAMES).map(([at, list]) => import(`../src/${at}/${list[i % list.length]}.js`))), world = wholeWorld(looks), cells = cellsOf(world), tight = createTight(world), air = [], through = [];
  for (const b of [...world.solids, ...hanging].filter(b => DRAWN.test(b.kind))) {
    const own = tight(b); boxes++; if (own.length === 1 && own[0] === b) { kept++; continue; } pieces += own.length; const say = q => `${b.kind} ${b.k ?? ''} ${[q.x0, q.x1, q.y0, q.y1, q.z0, q.z1].map(v => v.toFixed(2))}`;
    for (const q of own) { let seen = false; each({ x0: (q.x0 + q.x1) / 2, x1: (q.x0 + q.x1) / 2, z0: (q.z0 + q.z1) / 2, z1: (q.z0 + q.z1) / 2 }, S, (x, z) => { for (let y = q.y0 - S; y <= q.y1 + S && !seen; y += S) seen = cells[at(x, y, z)] === 1; }); if (!seen) air.push(say(q)); }
    // From the first 10 cm over the floor.
    const near = new Set(); for (const q of own) each(q, S, (x, z) => { for (let y = q.y0 - S; y <= q.y1 + S + 1e-6; y += S * 0.6) near.add(at(x, y, z)); }, S * 0.6);
    each({ x0: b.x0 + S, x1: b.x1 - S, z0: b.z0 + S, z1: b.z1 - S }, 0, (x, z) => { for (let y = b.y0 + 0.1; y < b.y1 - S; y += S) { const q = at(x, y, z); if (cells[q] && !near.has(q)) { through.push(say(b) + ` at ${[x, y, z].map(v => v.toFixed(2))}`); break; } } });
  }
  assert.deepEqual(air.slice(0, 5), [], 'stops him and is not drawn'); assert.deepEqual(through.slice(0, 5), [], 'is drawn and does not stop him');
}
assert(kept < boxes * 0.1, `${kept} of ${boxes} things are still plain boxes`);

// He swims under the dining table and out on the other side, and stops at its legs and its top.
const world = wholeWorld(), fly = (x, y, z, lift) => { const p = createPlayer(world); Object.assign(p, { x, y, z }); p.flight = createFlight(p, world); assert(p.flight.start(y + lift), `no room at ${x}, ${y + lift}, ${z}`); return p; }, go = (p, s, x, z, rise = 0) => { for (let i = 0; i < s * 60; i++) { p.flight.rise = rise; p.update(1 / 60, x, z, false); } return p.flight; };
{ const t = world.solids.find(b => b.k === 'table' && b.x1 - b.x0 > 3), p = fly((t.x0 + t.x1) / 2, 0, (t.z0 + t.z1) / 2, 0.15), f = go(p, 2, 0, 0, 1); assert(f.alt + TALL > 0.55 && f.alt + TALL < t.y1, `under the table he rises to ${f.alt.toFixed(2)}`); }
// Beside the chain of the big lamp, where a post of air used to be, but not through its ring.
{ const l = hanging.find(b => b.x1 - b.x0 > 1), x = l.x0 + 0.1, z = l.z0 + 0.1, p = createPlayer(world); Object.assign(p, { x, y: 0, z }); p.flight = createFlight(p, world); assert(p.flight.start(l.y0 + 1.4), 'no way past the chain of the big lamp'); const at = lamps.find(l => l.k === 'chandelier'), q = createPlayer(world); Object.assign(q, { x: at.at[0], y: 0, z: at.at[2] }); q.flight = createFlight(q, world); assert(!q.flight.start(FLOOR_Y[at.f] + at.at[1] - 0.1), 'he goes through the big lamp'); }
// Upstairs nothing of a lamp from downstairs is in his way.
for (const l of hanging) if (l.y0 < 3 && l.y1 > 3 && l.y1 < 9) assert.fail('a lamp goes through the floor');
// The furniture of Christmas is no wall of air when that of every day stands there.
{
  const world = wholeWorld(), { swaps, groups } = world.house, its = world.drawn.find(d => d.groups === groups), sofas = world.solids.filter(b => b.kind === 'item' && swaps.some(s => s.gone === true && s.line === b.line)); assert(sofas.length > 3);
  const count = () => { const tight = createTight(world); return sofas.filter(b => tight(b)[0] !== b).length; }; assert.equal(count(), sofas.length); its.gone = swaps.flatMap(s => s.parts); const left = count(); assert(left < sofas.length / 3, `${left} of ${sofas.length} are still there`);
}
console.log(`tight: ${boxes} things in 5 sets of looks, cut into ${pieces} pieces: each of them is seen, and nothing seen was lost; he fits under the table and past the chain`);
