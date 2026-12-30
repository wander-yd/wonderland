// node tests/bumps.mjs : whatever is drawn in the house and in every look is in somebody's way or gets stepped on (src/bumps.js), and goes away with its look.
import assert from 'node:assert/strict';
import '../tools/clipping.mjs';                                             // first: it makes the models load in Node
const { wholeWorld, wear, takeOff } = await import('../tools/world.mjs'), { bumps } = await import('../src/bumps.js'), { shapesOf } = await import('../src/room/shapes-of.js'), { createPlayer } = await import('../src/player.js');
const world = wholeWorld(), lists = ['blocks', 'solids', 'camBlocks', 'surfaces', 'flats'], sizes = () => lists.map(k => world[k].length).join(), left = (shapes, name) => { const b = bumps(shapes, world), all = [...b.solids, ...b.surfaces]; assert.equal(all.length, 0, `${name}: ${all.length} drawn things have no shape to bump into, such as ${JSON.stringify(all[0])}`); };
left(world.house, 'the house'); left(world.house.kitchen.fixed, 'the kitchen');

// Every look, put on and taken off again.
let looks = 0, most = 0; const bare = sizes();
for (const at of ['game', 'room', 'daisy', 'meta', 'bedroom']) for (const { id } of (await import(`../src/${at}/styles.js`)).styles) {
  const look = await import(`../src/${at}/${id}.js`), t = performance.now(), put = wear(world, look); most = Math.max(most, performance.now() - t); left(shapesOf(look), `${at}/${id}`); looks++;
  takeOff(world, put); assert.equal(sizes(), bare, `${at}/${id} leaves something behind`);
}

// Somebody who walks at them stops, wherever they come from. [what, where it is, how high the floor is]
for (const [what, [x, y, z], ways] of [['the mantel', [7.45, 0, 7.7], [[-1, 0]]], ['the floor lamp by the sofa', [11.1, 0, 5.75], [[1, 0], [-1, 0], [0, 1]]], ['the floor lamp upstairs', [12.7, 3, 4.6], [[1, 0], [0, 1], [0, -1]]]]) for (const [dx, dz] of ways) {
  const p = createPlayer(world); Object.assign(p, { x: x - dx * 0.95, y, z: z - dz * 0.95 }); if (p.blocked(p.x, p.z, p.y)) continue; let near = 9; for (let i = 0; i < 120; i++) { p.update(1 / 60, dx, dz, false); near = Math.min(near, Math.max(Math.abs(p.x - x), Math.abs(p.z - z))); } assert(near > 0.25, `one walks into ${what}: ${near.toFixed(2)} m from its middle`);
}
// Along a wall with frames and curtains nobody gets caught.
{ const p = createPlayer(world); Object.assign(p, { x: 12.6, y: 3, z: 11.6 }); if (!p.blocked(p.x, p.z, p.y)) { for (let i = 0; i < 30; i++) p.update(1 / 60, 1, 0.4, false); assert(p.x > 12.9, 'caught on a curtain'); } }
// No walls of air: along every side of a thing that you can walk up to, something is drawn within 12 cm, somewhere between your ankles and your head. What a look builds in props() isn't seen here and says so (prop: true).
{
  const { LIGHT } = await import('../src/lumo/tight.js'), S = 0.05, O = [-6.5, -5], N = [620, 500], NAMES = { room: ['study', 'water', 'snow'], daisy: ['boxbed', 'den', 'window'], meta: ['halo', 'orbit', 'maple'], game: ['billiards', 'lounge', 'arcade', 'tabletop', 'esports'], bedroom: ['maps', 'cabin'] }, cell = (x, z) => Math.floor((x - O[0]) / S) * N[1] + Math.floor((z - O[1]) / S), air = new Set(), seen = new Set();
  for (let i = 0; i < 5; i++) for (const feet of [0, 3]) {
    const world = wholeWorld(await Promise.all(Object.entries(NAMES).map(([at, l]) => import(`../src/${at}/${l[i % l.length]}.js`)))), drawn = new Uint8Array(N[0] * N[1]), tall = b => b.y1 > feet + 0.31 && b.y0 < feet + 1.7;
    for (const { groups } of world.drawn) for (const m in groups) { if (LIGHT.test(m)) continue; const { pos, idx } = groups[m]; for (let t = 0; t < idx.length; t += 3) {
      const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3]; if (Math.max(pos[a + 1], pos[b + 1], pos[c + 1]) < feet + 0.12 || Math.min(pos[a + 1], pos[b + 1], pos[c + 1]) > feet + 1.7) continue; const u = [0, 1, 2].map(i => pos[b + i] - pos[a + i]), v = [0, 1, 2].map(i => pos[c + i] - pos[a + i]), n = Math.ceil(Math.max(Math.hypot(...u), Math.hypot(...v), Math.hypot(u[0] - v[0], u[1] - v[1], u[2] - v[2])) / (S * 0.8)) || 1;
      for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const y = pos[a + 1] + (u[1] * i + v[1] * j) / n; if (y > feet + 0.12 && y < feet + 1.7) drawn[cell(pos[a] + (u[0] * i + v[0] * j) / n, pos[a + 2] + (u[2] * i + v[2] * j) / n)] = 1; } } }
    const blocked = (x, z, not) => world.solids.some(q => q !== not && tall(q) && x > q.x0 - 0.02 && x < q.x1 + 0.02 && z > q.z0 - 0.02 && z < q.z1 + 0.02);
    for (const b of world.solids) {
      if (!/^(item|part|post|rail|banister|stone)$/.test(b.kind) || !tall(b) || b.line?.prop || b.k === 'lotus') continue; const name = `${b.kind} ${b.k ?? ''} ${[b.x0, b.x1, b.y0, b.y1, b.z0, b.z1].map(v => v.toFixed(2))}`; if (seen.has(name)) continue; seen.add(name); let bare = 0;
      for (const [ax, o, side] of [['x', 'z', 0], ['x', 'z', 1], ['z', 'x', 0], ['z', 'x', 1]]) for (let v = b[o + 0] + S / 2; v < b[o + 1]; v += S) { const at = d => { const w = b[ax + side] + (side ? -d : d); return ax === 'x' ? [w, v] : [v, w]; }; if (blocked(...at(-0.08), b)) continue; let d = -S; while (d < b[ax + 1] - b[ax + 0] && !drawn[cell(...at(d))]) d += S / 2; if (d > 0.12) bare += S; }
      if (bare > 0.2) air.add(`${name}: ${bare.toFixed(2)} m of its sides are bare`);
    }
  }
  assert.deepEqual([...air], [], 'walls of air'); console.log(`walls of air: none round ${seen.size} things`);
}
console.log(`bumps: the house and ${looks} looks have a shape for everything drawn, the slowest look takes ${most.toFixed(0)} ms`);
