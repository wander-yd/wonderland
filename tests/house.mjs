// node tests/house.mjs : decorations that come and go, soft shadows, and no light coming up through a floor.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve: (s, c, next) => s === 'three' ? { url: new URL('../vendor/three/three.module.js', import.meta.url).href, shortCircuit: true } : next(s, c) });
const { buildWorld } = await import('../src/world.js'), { buildHouse, snowTop, snowY } = await import('../src/house.js'), { houseShadows, drawShadows } = await import('../src/shadows.js'), { NO_LIGHT } = await import('../tools/bake.mjs');

// The choice is kept, and what is hung up is not part of the house itself.
const kept = new Map(); globalThis.localStorage = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) };
const { chosen, choose, styles } = await import('../src/festive/styles.js');
assert.equal(chosen(), 'christmas'); choose('plain'); assert.equal(chosen(), 'plain'); kept.set('wonderland:decor', 'gone'); assert.equal(chosen(), 'christmas'); assert.equal(styles[0].id, 'plain');
const world = buildWorld(), house = buildHouse(world); assert(house.festive.groups.leaf && house.strings.length > 100); assert(!house.festive.occluders.length, 'decorations must not change the light of the house');

// No shadow comes out on the other side of a wall, and all lie just above the floor or the snow.
const list = houseShadows(world.blocks); assert(list.length > 60);
for (const { cut: [x0, z0, x1, z1], y } of list) for (const b of world.blocks) if (b.kind === 'wall' && b.y0 < y + 0.1 && b.y1 > y + 0.2) assert(!(b.x0 > x0 + 1e-6 && b.x1 < x1 - 1e-6) && !(b.z0 > z0 + 1e-6 && b.z1 < z1 - 1e-6) || b.x0 >= x1 || b.x1 <= x0 || b.z0 >= z1 || b.z1 <= z0, `a shadow goes through a wall at ${[x0, z0, x1, z1]}`);
const p = drawShadows(list, world.trees).geometry.attributes.position; for (let i = 0; i < p.count; i++) assert([p.getX(i), p.getY(i), p.getZ(i)].every(Number.isFinite) && p.getY(i) < 3.05);
assert(Math.abs(snowTop(9.6, 16.2) - snowY(9.6, 16.2)) < 0.05);

// Upstairs, a wall is not brighter at the floor than a little higher up, unless a lamp stands there.
const light = Buffer.from((await import('../src/light-data.js')).default, 'base64'); let at = 0, seen = 0;
for (const [name, g] of Object.entries(house.groups)) {
  if (NO_LIGHT.has(name)) continue; const n = g.pos.length / 3;
  if (name === 'plaster') { const low = new Map(), high = new Map(); for (let i = 0; i < n; i++) { const [x, y, z] = g.pos.slice(i * 3, i * 3 + 3), k = [x, z, g.nor[i * 3], g.nor[i * 3 + 2]].map(v => v.toFixed(2)).join(); if (Math.abs(y - 3) < 0.001) low.set(k, light[(at + i) * 4]); else if (y > 3.15 && y < 3.4) high.set(k, light[(at + i) * 4]); }
    for (const [k, v] of low) if (high.has(k)) { seen++; assert(v < high.get(k) + 45, `light leaks through the floor at ${k}: ${v} under ${high.get(k)}`); } }
  at += n;
}
assert(seen > 200); console.log(`house: ${list.length} shadows indoors, ${seen} places along the walls without a leak`);
