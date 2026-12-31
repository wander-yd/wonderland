// node tests/outdoors.mjs : the new outdoors (src/outdoors/) is walked by program. Every path both ways: nobody gets stuck or is lifted suddenly; nobody runs up the cliff; nobody is caught anywhere.
// Run it after every change to map.js, land.js or rocks.js. It also prints how steep each path is and how long it goes through water: that is where steps, a bridge or stones to step on are wanted.
import './setup/plain.mjs';
import assert from 'node:assert/strict';
globalThis.location ??= { search: '' };
const { buildWorld } = await import('../src/world.js'), { createPlayer, BODY } = await import('../src/player.js'), { outdoors } = await import('../src/layout.js'), { shape, GROUND_Y } = await import('../src/land.js'), THREE = await import('three');
const { prepare, land: laid, stones } = await import('../src/outdoors/outdoors.js'), { createGround } = await import('../src/outdoors/ground.js'), { createRocks } = await import('../src/outdoors/rocks.js'), { createCrossings } = await import('../src/outdoors/crossings.js'), { BOUNDS, LEVEL } = await import('../src/outdoors/map.js');

const world = buildWorld(); prepare(world); const land = laid(), ground = createGround({ land, trees: [...world.trees, ...world.leafy], sharp: 1 }); shape.up = (x, z) => ground.firm(x, z) - GROUND_Y;
const scene = { fog: new THREE.Fog(0, 1, 2) }, ways = createCrossings({ land, ground, scene }), rocks = createRocks({ land, scene, clear: ways.near }); stones(world, rocks.list, ground); ways.put(world); outdoors.bounds.splice(0, 4, ...BOUNDS);
const stand = (x, z) => createPlayer(world, { x, z, y: ground.firm(x, z), facing: 0 }), DT = 1 / 30, STROLL = 0.61, at = p => `${p.x.toFixed(1)}, ${p.z.toFixed(1)}`;      // 0.61 of the stick is 1.4 m a second

// The house, the pet yard, the places for snow houses and for the snowman stay level.
for (const [x, z, w, d] of LEVEL) for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) { const y = land.y(x + w * i / 8, z + d * j / 8); assert(Math.abs(y) < 0.05, `the ground is ${y.toFixed(2)} m off at ${x + w * i / 8}, ${z + d * j / 8}`); }

// A trunk to sit on is a floor of its own, but the plan of the house still has two: seven more once cost a laptop 4 ms in every picture.
{ const { createAbove } = await import('../src/above.js'), { FLOOR_Y } = await import('../src/layout.js'), box = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial()), g = new THREE.Group(); g.add(box); assert(FLOOR_Y.length > 2, 'no trunk to sit on'); assert.equal(createAbove(() => [g], [0, 0, 4, 4], 4).step(1e9).length, 2, 'the plan of the house has more than two floors'); }

// Every tree stands on a trunk without a gap: once three of the four kinds hung in the air. And plants out of sight are not drawn, but come back.
{ const { grow } = await import('../src/outdoors/trees.js'), { createSparse } = await import('../src/detail.js');
  for (const k of [0, 1, 2, 3]) { for (const shape of ["wood", "plainWood"]) { const p = grow(k)[shape].attributes.position, spans = []; for (let i = 0; i < p.count; i += 3) { const y = [0, 1, 2].map(c => p.getY(i + c)); spans.push([Math.min(...y), Math.max(...y)]); } let up = 0; assert(spans.some(q => q[0] < 0), `tree ${k} does not reach the ground`); for (const [a, b] of spans.sort((q, r) => q[0] - r[0])) { if (a > up + 0.002) break; up = Math.max(up, b); } assert(up > 0.5, `tree ${k} has a gap at ${up.toFixed(2)} of its height`); } }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array([0, 0, -5, 0, 0, 0, 5, 0]), 4)); g.setAttribute('own', new THREE.InstancedBufferAttribute(new Float32Array([1, 0, 0, -99, 2, 0, 0, -99]), 4)); const lens = new THREE.PerspectiveCamera(50, 1, 0.1, 50), some = createSparse(g, ['at', 'own'], 1);
  lens.updateMatrixWorld(); some.update(lens); assert.deepEqual([g.instanceCount, g.attributes.own.getX(0)], [1, 1]); some.set('own', 1, 3, 7); lens.rotation.y = Math.PI; lens.updateMatrixWorld(); some.update(lens); assert.deepEqual([g.instanceCount, g.attributes.own.getX(0), g.attributes.own.getW(0)], [1, 2, 7]); }

// Every side of the rocks, the snow on them and the icicles looks outwards. The cliff was once built inside out: snow on the ledges was seen only from below, and the sun lit the wrong sides.
for (const mesh of rocks.group.children) {
  const { position: p, normal: n } = mesh.geometry.attributes, at = i => new THREE.Vector3().fromBufferAttribute(p, i); let wrong = 0, all = 0;
  for (let i = 0; i < p.count; i += 3) { const [a, b, c] = [at(i), at(i + 1), at(i + 2)], face = b.sub(a).cross(c.sub(a)), out = new THREE.Vector3(); if (face.length() < 1e-5) continue; for (let k = 0; k < 3; k++) out.add(new THREE.Vector3().fromBufferAttribute(n, i + k)); all++; if (face.dot(out) < 0) wrong++; }
  if (mesh.name !== 'outdoor-icicles') assert(wrong < all * 0.01, `${mesh.name}: ${wrong} of ${all} sides look inwards`);      // icicles are drawn from both sides
}

// The ground has no seams: every edge inside the net belongs to two triangles. Where fine squares met wide ones the fine corners lay on an edge without corners: a line in the colours, and dots of sky.
{ const sides = new Map(), { X0, Z0, NX, NZ, CELL } = ground.net, X1 = X0 + NX * CELL, Z1 = Z0 + NZ * CELL; let open = 0, first = '';
  for (const { name, geometry: { index, attributes: { position: p } } } of ground.group.children) { if (name !== 'outdoor-ground') continue; const key = i => `${p.getX(i).toFixed(3)} ${p.getZ(i).toFixed(3)} ${p.getY(i).toFixed(4)}`; for (let i = 0; i < index.count; i += 3) for (let k = 0; k < 3; k++) { const q = [key(index.getX(i + k)), key(index.getX(i + (k + 1) % 3))].sort().join(' | '); sides.set(q, (sides.get(q) ?? 0) + 1); } }
  for (const [q, n] of sides) if (n !== 2) { const [x, z, , , a, b] = q.split(' ').map(Number), out = (u, v, lo, hi) => Math.abs(u - v) < 1e-3 && (Math.abs(u - lo) < 0.01 || Math.abs(u - hi) < 0.01); if (!out(x, a, X0, X1) && !out(z, b, Z0, Z1)) { open++; first ||= q; } }
  assert.equal(open, 0, `${open} edges of the ground lie open, one at ${first}`); }

const faults = [], through = {};
for (const [name, line] of Object.entries(land.ways)) {
  let steep = 0, where = ''; for (let i = 5; i < line.length; i++) { const a = line[i - 5], b = line[i], g = Math.abs(land.y(a[0], a[1]) - land.y(b[0], b[1])) / (b[2] - a[2]); if (g > steep) { steep = g; where = `${b[0].toFixed(1)}, ${b[1].toFixed(1)}`; } }
  let time = 0, wet = 0;
  for (const back of [false, true]) {
    const way = back ? [...line].reverse() : line, p = stand(way[0][0], way[0][1]); let i = 1, still = 0;
    while (i < way.length) {
      const dx = way[i][0] - p.x, dz = way[i][1] - p.z, d = Math.hypot(dx, dz); if (d < 0.35) { i++; continue; }
      const { x, y, z } = p; p.update(DT, dx / d * STROLL, dz / d * STROLL, false); time += DT; if (land.water(p.x, p.z) && p.y < GROUND_Y + land.water(p.x, p.z).level) wet += DT;
      if (Math.abs(p.y - y) > 0.2) faults.push(`${name}: a step of ${(p.y - y).toFixed(2)} m at ${at(p)}`);
      if (Math.hypot(p.x - x, p.z - z) > 0.01) still = 0; else if (++still > 20) { faults.push(`${name}${back ? ' backwards' : ''}: stuck at ${at(p)}`); Object.assign(p, { x: way[i][0], z: way[i][1], y: ground.firm(way[i][0], way[i][1]) + 0.02, vx: 0, vz: 0 }); still = 0; i++; }
    }
  }
  through[name] = wet; console.log(`${name.padEnd(7)} ${line.long.toFixed(0).padStart(4)} m, ${(time / 2).toFixed(0).padStart(3)} s, ${(wet / 2).toFixed(1)} s through water, steepest over 2 m ${(steep * 100).toFixed(0)} % at ${where}`);
}
// The rock wall stops whoever runs or jumps at it. West of x 26 it is only a steep slope: jumping gets you up there, as it would outside.
for (let x = 26; x <= 40; x += 1) for (const jump of [false, true]) { const p = stand(x, -20.2); for (let i = 0; i < 180; i++) { if (jump && i % 25 === 5) p.moves.jump(); p.update(DT, 0, -1, true); } if (p.y - GROUND_Y > 2) faults.push(`up the cliff ${jump ? 'by jumping' : 'running'} from x ${x} to ${at(p)}`); }
// From everywhere one gets away again.
let s = 5, tried = 0; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296, [x0, z0, x1, z1] = BOUNDS;
while (tried < 1500) {
  const x = x0 + 1 + rnd() * (x1 - x0 - 2), z = z0 + 1 + rnd() * (z1 - z0 - 2), y = ground.firm(x, z); if (x > -1 && x < 19 && z > -1 && z < 13 || stand(x, z).blocked(x, z, y)) continue; tried++; let ways = 0;
  for (let k = 0; k < 8 && !ways; k++) { const p = stand(x, z); for (let i = 0; i < 12; i++) p.update(DT, Math.sin(k * Math.PI / 4), Math.cos(k * Math.PI / 4), false); if (Math.hypot(p.x - x, p.z - z) > 0.3) ways++; } if (!ways) faults.push(`caught at ${x.toFixed(1)}, ${z.toFixed(1)}`);
}
for (const [name, w] of Object.entries(through)) if (w) faults.push(`${name}: ${w.toFixed(1)} s through water`);
assert.deepEqual(faults, []); console.log(`outdoors: every path can be walked both ways, ${tried} places tried, a step may be ${BODY.step} m`);

// Which outdoors is opened: the address first, then what was chosen, then plain ground in power-saving mode only.
{ const { createYard } = await import('../src/outdoors/choice.js'), m = new Map(), store = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }; let again = 0;
  const yard = (mode, wish = null) => createYard({ mode }, wish, { store, again: () => again++ });
  assert.equal(yard('auto').now, 'new'); assert.equal(yard('save').now, 'plain'); assert.equal(yard('auto', 'off').now, 'plain'); assert.equal(yard('save', 'autumn').now, 'autumn'); assert.equal(yard('auto').season, 'winter');
// Whoever lies down outside lies on what is drawn there: without it in world.drawn they would sink into the ground (src/people/under.js).
{ const { createUnder } = await import('../src/people/under.js'), { seats } = await import('../src/layout.js'), beds = seats.filter(s => s.sky), under = createUnder(world); assert.equal(beds.length, 1); for (const s of beds) { let b = null; for (let i = 0; i < 500 && !(b = under.bed(s)); i++); assert(b && Math.abs(b.flat - s.h) < 0.04, `the bed outside is ${b?.flat} high, its seat ${s.h}`); assert(b.pillow, 'no pillow under the head'); } }
  yard('auto').choose('new'); assert.equal(again, 0); yard('auto').choose('plain'); assert.equal(again, 1); assert.equal(yard('high').now, 'plain'); yard('high').choose('new'); assert.equal(yard('save').now, 'new'); yard('save').choose('autumn'); assert.equal(yard('auto').season, 'autumn'); }
