// node tests/iced.mjs : on dry ground nobody wades, however low it lies; and where the picture shows ice or snow at the banks of the water, a foot treads on snow: no wading, no splash, and it stands on the ice. In the open water it wades, and without ice everywhere.
import './setup/plain.mjs';
import assert from 'node:assert/strict';
globalThis.location ??= { search: '' };
const THREE = await import('three'), { createWater } = await import('../src/outdoors/brook.js'), { createLand } = await import('../src/outdoors/land.js');
const v = () => ({ value: new THREE.Vector3() }), land = createLand(), water = createWater({ land, scene: { fog: new THREE.Fog(0, 1, 2) }, air: { low: v(), mid: v(), high: v(), glow: v(), way: v() } });
const count = {}; water.dress('winter');
for (let x = -5; x < 60; x += 0.15) for (let z = -45; z < 45; z += 0.15) { const w = land.water(x, z); if (!w || water.bears(x, z)) continue; const c = count[w.what] ??= { ice: 0, open: 0 }, lid = water.lid(x, z); c[lid ? 'ice' : 'open']++; assert.equal(water.flow(x, z) === null, lid); if (w.what === 'brook' || w.what === 'out') { if (w.share < 0.12 && land.speed && w.what === 'out') assert(lid, `open water right at the bank, ${x.toFixed(1)}, ${z.toFixed(1)}`); if (w.share > 0.75) assert(!lid, `ice in the middle, ${x.toFixed(1)}, ${z.toFixed(1)}`); } }
assert(count.brook.ice > 0.2 * count.brook.open && count.brook.open > count.brook.ice * 0.5, JSON.stringify(count));
// Dry ground is never water to a foot, also where it lies lower than the ground round the house.
const { shape, wades, GROUND_Y } = await import('../src/land.js'); shape.wet = (x, z) => { const w = water.lid(x, z) ? null : land.water(x, z); return w ? GROUND_Y + w.level : null; }; let low = 0;
for (const [name, line] of Object.entries(land.ways)) for (const [x, z] of line) { const y = GROUND_Y + land.y(x, z); if (land.water(x, z)) continue; if (y < -0.02) low++; assert(!wades(x, y, z), `${name}: wading on dry ground at ${x.toFixed(1)}, ${z.toFixed(1)}`); }
assert(low > 20, 'no low ground to try'); { const m = land.brook[40]; assert(wades(m[0], GROUND_Y + land.y(m[0], m[1]), m[1]) || water.lid(m[0], m[1]), 'nobody wades in the brook'); }
const share = low / Object.values(land.ways).flat().length;

// Whoever steps on the ice stands on it, not on the bed below, and climbs out of the water on it wherever they are, also from the deep pool.
const { treads } = await import('../src/outdoors/outdoors.js'), { createGround } = await import('../src/outdoors/ground.js'), { createPlayer } = await import('../src/player.js'), { BOUNDS, POOL } = await import('../src/outdoors/map.js'), { outdoors } = await import('../src/layout.js');
const ground = createGround({ land, trees: [], sharp: 1 }); treads({ ground, water, land }); outdoors.bounds.splice(0, 4, ...BOUNDS); const world = { surfaces: [], solids: [], ramps: [], blocks: [], people: [] }; let climbs = 0, stood = 0;
for (let x = -5; x < 60; x += 0.3) for (let z = -45; z < 45; z += 0.3) { const w = land.water(x, z); if (!w || !water.lid(x, z)) continue; const y = GROUND_Y + w.level, d = y - (GROUND_Y + shape.up(x, z)); assert(d > -0.03 || ground.firm(x, z) > y - 0.03, `ice ${-d} m too high`); assert(!wades(x, GROUND_Y + shape.up(x, z), z)); if (d < 0.02) stood++; }
assert(stood > 200, 'nobody stands on the ice');
for (const [name, x0, z0, dirs] of [['pool', POOL[0], POOL[1] + 0.5, 12], ...[20, 45, 70, 95].map(i => ['brook', land.brook[i][0], land.brook[i][1], 12])]) for (let k = 0; k < dirs; k++) {
  const a = k * 2 * Math.PI / dirs, p = createPlayer(world, { x: x0, z: z0, y: GROUND_Y + shape.up(x0, z0), facing: a }); let quick = 0; for (let i = 0; i < 30 * 6 && land.water(p.x, p.z) && !water.lid(p.x, p.z); i++) p.update(1 / 30, Math.sin(a) * 0.6, Math.cos(a) * 0.6, false);
  if (!water.lid(p.x, p.z)) continue; for (let i = 0; i < 30; i++) { const { y } = p; p.update(1 / 30, Math.sin(a) * 0.6, Math.cos(a) * 0.6, false); quick = Math.max(quick, p.y - y); if (land.water(p.x, p.z) === null) break; }
  climbs++; const firm = GROUND_Y + shape.up(p.x, p.z); assert(p.y > firm - 0.02, `${name}: ${(firm - p.y).toFixed(2)} m inside the ice at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`); assert(quick < 0.3, `${name}: up by ${quick.toFixed(2)} m at once`);
}
assert(climbs > 12, `only ${climbs} ways out of the water tried`);

water.dress('autumn'); for (let x = -5; x < 60; x++) for (let z = -45; z < 45; z++) assert(!water.lid(x, z) || shape.lid(x, z), 'ice in autumn');
console.log(`iced: of the brook ${Math.round(100 * count.brook.ice / (count.brook.ice + count.brook.open))} % is snow on ice; ${Math.round(100 * share)} % of the paths lie lower than the house and are dry`);
