// node tests/above.mjs : the plan in the corner shows the house as it is (src/above.js). Every piece of furniture of the layout and of every look of a room stands out from the floor on it, where its box is,
// and a thing that is put into the house shows up by itself. The plan is made from the drawn shapes, so nothing has to be kept in step by hand; this finds out if some kind of shape gets lost on the way.
import assert from 'node:assert/strict';
const { wholeWorld } = await import('../tools/world.mjs'), { painting, CUT } = await import('../src/above.js'), { AREA, FINE } = await import('../src/map.js'), { FLOOR_Y, rooms, stairs } = await import('../src/layout.js');
const NAMES = { room: ['study', 'water', 'snow'], daisy: ['boxbed', 'den', 'window'], meta: ['halo', 'orbit', 'maple'], game: ['billiards', 'lounge', 'arcade', 'tabletop', 'esports'], bedroom: ['maps', 'cabin'] }, K = FINE / 2, OPEN = /^(glow|glass|snow|contact)$/;
const run = work => { let r, parts = 0; do { r = work.next(); parts++; } while (!r.done); return { ...r.value, parts }; }, piecesOf = world => world.drawn.flatMap(({ groups }) => Object.entries(groups).filter(([m]) => !OPEN.test(m)).map(([, g]) => ({ pos: g.pos, col: g.col, idx: g.idx, tone: [1, 1, 1], at: null })));
const at = (pic, x, z) => { const p = (Math.floor((z - AREA[1]) * K) * pic.w + Math.floor((x - AREA[0]) * K)) * 4; return [...pic.data.subarray(p, p + 4)]; }, differ = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
let things = 0; const lost = new Set(), seen = new Set();
for (let i = 0; i < 5; i++) {
  const world = wholeWorld(await Promise.all(Object.entries(NAMES).map(([dir, l]) => import(`../src/${dir}/${l[i % l.length]}.js`)))), pieces = piecesOf(world), pics = FLOOR_Y.map((_, f) => run(painting(pieces, f, AREA, K)));
  for (const b of world.blocks) {
    if (b.kind !== 'item' || b.line?.prop || b.k === 'lotus') continue; const f = b.y0 > FLOOR_Y[1] - 0.1 ? 1 : 0; if (b.y0 > FLOOR_Y[f] + 1 || b.y1 > FLOOR_Y[f] + CUT) continue;
    const name = `${b.k ?? 'thing'} ${[b.x0, b.x1, b.z0, b.z1].map(v => v.toFixed(2))} on floor ${f}`; if (seen.has(name)) continue; seen.add(name); things++;
    // Some of it, or its edge, looks different from what is just beside it.
    let most = 0; const pic = pics[f], mx = (b.x0 + b.x1) / 2, mz = (b.z0 + b.z1) / 2; for (let x = b.x0 - 0.1; x < b.x1 + 0.1; x += 1 / K) for (let z = b.z0 - 0.1; z < b.z1 + 0.1; z += 1 / K) most = Math.max(most, differ(at(pic, x, z), at(pic, mx, mz))); if (most < 25) lost.add(name);
  }
  // Every room has a floor, and its stairs have steps.
  if (!i) for (const r of rooms) if (!r.open) { const [x, z, w, d] = r.r; let bare = 0, all = 0; for (let u = 0.3; u < w - 0.2; u += 0.2) for (let v = 0.3; v < d - 0.2; v += 0.2) { all++; if (!at(pics[r.f], x + u, z + v)[3]) bare++; } assert(bare < all * 0.03, `${r.id} has holes on the plan: ${bare} of ${all}`); }
  if (!i) {
    const box = { pos: [2, 0.5, 9, 2.5, 0.5, 9, 2, 0.5, 9.5], col: null, idx: null, tone: [1, 0, 0], at: null }, more = run(painting([...pieces, box], 0, AREA, K)); assert(differ(at(pics[0], 2.1, 9.1), at(more, 2.1, 9.1)) > 60, 'a new thing does not show'); assert(more.parts > 20, 'the work is not cut into parts');
    const moved = run(painting([{ ...box, at: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 3, 0, 0, 1] }], 0, AREA, K)); assert(at(moved, 5.1, 9.1)[3] && !at(moved, 2.1, 9.1)[3], 'a thing that stands somewhere else is drawn at the wrong place');
  }
}
assert.deepEqual([...lost], [], 'not to be seen on the plan'); console.log(`above: ${things} pieces of furniture, in every look of the rooms, are on the plan, and every room has a floor`);
