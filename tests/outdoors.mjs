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
