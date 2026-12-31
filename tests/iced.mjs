// node tests/iced.mjs : on dry ground nobody wades, however low it lies; and where the picture shows ice or snow at the banks of the water, a foot treads on snow: no wading, no splash. In the open water it wades, and without ice everywhere.
import './setup/plain.mjs';
import assert from 'node:assert/strict';
globalThis.location ??= { search: '' };
const THREE = await import('three'), { createWater } = await import('../src/outdoors/brook.js'), { createLand } = await import('../src/outdoors/land.js');
const v = () => ({ value: new THREE.Vector3() }), land = createLand(), water = createWater({ land, scene: { fog: new THREE.Fog(0, 1, 2) }, air: { low: v(), mid: v(), high: v(), glow: v(), way: v() } });
// water.lid does the sum of the shader once more: whoever changes one of them has to change the other, and then this line.
const drawn = water.mesh.material.fragmentShader.replace(/\s+/g, ' '); for (const part of ['sin(at.x * 1.7 + 1.2 * sin(at.z * 1.1)) + sin(at.z * 2.1 + 1.4 * sin(at.x * 0.9 + 2.0)) + 0.45 * sin(at.x * 5.1 + at.z * 3.7)', 'f.w + 0.055 * bay + 0.05 * (texture2D(ripple, at.xz * 0.11).z - 0.5) + 0.12 * g.x']) assert(drawn.includes(part), 'the ice is drawn by another sum than iced() in src/outdoors/brook.js');
const count = {}; water.dress('winter');
for (let x = -5; x < 60; x += 0.15) for (let z = -45; z < 45; z += 0.15) { const w = land.water(x, z); if (!w || water.bears(x, z)) continue; const c = count[w.what] ??= { ice: 0, open: 0 }, lid = water.lid(x, z); c[lid ? 'ice' : 'open']++; assert.equal(water.flow(x, z) === null, lid); if (w.what === 'brook' || w.what === 'out') { if (w.share < 0.12 && land.speed && w.what === 'out') assert(lid, `open water right at the bank, ${x.toFixed(1)}, ${z.toFixed(1)}`); if (w.share > 0.75) assert(!lid, `ice in the middle, ${x.toFixed(1)}, ${z.toFixed(1)}`); } }
assert(count.brook.ice > 0.2 * count.brook.open && count.brook.open > count.brook.ice * 0.5, JSON.stringify(count));
// Dry ground is never water to a foot, also where it lies lower than the ground round the house.
const { shape, wades, GROUND_Y } = await import('../src/land.js'); shape.wet = (x, z) => { const w = water.lid(x, z) ? null : land.water(x, z); return w ? GROUND_Y + w.level : null; }; let low = 0;
for (const [name, line] of Object.entries(land.ways)) for (const [x, z] of line) { const y = GROUND_Y + land.y(x, z); if (land.water(x, z)) continue; if (y < -0.02) low++; assert(!wades(x, y, z), `${name}: wading on dry ground at ${x.toFixed(1)}, ${z.toFixed(1)}`); }
assert(low > 20, 'no low ground to try'); { const m = land.brook[40]; assert(wades(m[0], GROUND_Y + land.y(m[0], m[1]), m[1]) || water.lid(m[0], m[1]), 'nobody wades in the brook'); }
const share = low / Object.values(land.ways).flat().length;
water.dress('autumn'); for (let x = -5; x < 60; x++) for (let z = -45; z < 45; z++) assert(!water.lid(x, z), 'ice in autumn');
console.log(`iced: of the brook ${Math.round(100 * count.brook.ice / (count.brook.ice + count.brook.open))} % is snow on ice; ${Math.round(100 * share)} % of the paths lie lower than the house and are dry`);
