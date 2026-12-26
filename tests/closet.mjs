// node tests/closet.mjs : everyone in every outfit of the closet, without drawing.
// Checks that each piece is whole and hangs on bones the wearer has, that it stays near the body when they sit, that nothing reaches through the floor,
// that the last wish wins, and that taking everything off gives back exactly what was there.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
registerHooks({ resolve: (s, c, next) => s === 'three' ? { url: new URL('../vendor/three/three.module.js', import.meta.url).href, shortCircuit: true } : next(s, c) });
const THREE = await import('three');
globalThis.fetch = async u => ({ ok: true, json: async () => JSON.parse(readFileSync(new URL(u))) });
THREE.TextureLoader.prototype.loadAsync = async () => new THREE.Texture();
const { OUTFITS } = await import('../src/wardrobe/wearers.js'), ids = Object.keys(OUTFITS), flat = { blocks: [], surfaces: [{ x0: -50, x1: 50, z0: -50, z1: 50, y: 0 }], solids: [] };
const { createWander } = await import('../src/wander/walker.js'), { createLotus } = await import('../src/lotus/lotus.js'), { createDaisy } = await import('../src/daisy-home/daisy.js'), { createMetachan } = await import('../src/metachan/metachan.js'), { buildLumo } = await import('../src/lumo/lumo.js'), { dressLumo } = await import('../src/wardrobe/lumo.js');

const WHO = { wander: () => createWander(flat, 1), lotus: () => createLotus(() => 0, 1), daisy: () => createDaisy(() => 0, 1), metachan: () => createMetachan(() => 0, 1) }, p = new THREE.Vector3();
for (const who in WHO) {
  const her = await WHO[who](), own = her.closet.wears, meshes = () => { const l = []; her.group.traverse(o => { if (o.isSkinnedMesh) l.push(o); }); return l; }, shown = () => meshes().filter(m => m.visible).map(m => [m.name, m.geometry.index.count, m.geometry.index.array.reduce((s, v, i) => (s + v * (i % 97 + 1)) % 1e9, 0)]), before = shown(); let most = 0;
  const step = () => who === 'wander' ? her.update(1 / 60, { x: 0, y: 0, z: 0, facing: 0, speed: 0, vx: 0, vz: 0 }, null, { sum: new THREE.Color(1, 1, 1), dir: new THREE.Vector3(0, 1, 0) }, new THREE.Vector3(0, 1.4, 3)) : her.update(1 / 60);
  for (const id of ids) {
    assert(await her.wear(id), `${who}: ${id}`); assert.equal(her.closet.wears, id); assert(existsSync(new URL(`../src/wardrobe/pictures/${who}-${id}.webp`, import.meta.url)), `no picture of ${who} in ${id}`);
    for (let i = 0; i < 30; i++) step(); const tall = her.at.head.y, worn = meshes().filter(m => m.visible && (id === own || m.name === 'cloth')); assert(worn.length, id); let tris = 0;
    for (const m of worn) {
      const { position, skinIndex, skinWeight } = m.geometry.attributes, n = m.skeleton.bones.length; tris += m.geometry.index.count / 3;
      for (let i = 0; i < position.count; i += 7) {
        const sum = [0, 1, 2, 3].reduce((s, c) => s + skinWeight.getComponent(i, c), 0); assert(Math.abs(sum - 1) < 0.02, `${who} ${id}: a corner of ${m.name} hangs on ${sum}`); for (let c = 0; c < 4; c++) assert(skinIndex.getComponent(i, c) < n);
        m.getVertexPosition(i, p); assert(Number.isFinite(p.x + p.y + p.z), `${who} ${id}: ${m.name} is broken`); if (id !== own) assert(p.y > -0.06 && p.y < tall + 0.75 && Math.hypot(p.x, p.z) < 1.1, `${who} ${id}: ${m.name} at ${p.toArray().map(v => v.toFixed(2))}`);
      }
    }
    most = Math.max(most, tris); for (const l of ['low', 'medium', 'high']) her.detail(l);
  }
  const wishes = await Promise.all([her.wear('knit'), her.wear('coat'), her.wear('yukata')]); assert.equal(her.closet.wears, 'yukata'); assert(wishes[2]);
  await her.wear(own); assert.deepEqual(shown(), before, `${who}: not the same after changing back`);
  assert.equal(await her.wear('nothing'), false); console.log(`${who}: all ${ids.length} outfits, at most ${Math.round(most / 1000)} thousand triangles, and back again`);
}
// Lumo has a set for each of them.
const lumo = await buildLumo(JSON.parse(readFileSync(new URL('../src/lumo/lumo.json', import.meta.url))), 'x/'), closet = dressLumo(lumo), count = () => { let n = 0; lumo.group.traverse(o => { if (o.isMesh && o.visible) n++; }); return n; }, bare = count();
for (const id of ids) { assert(await closet.wear(id), `lumo: ${id}`); assert(count() > bare, id); assert(existsSync(new URL(`../src/wardrobe/pictures/lumo-${id}.webp`, import.meta.url))); }
await closet.wear('own'); assert.equal(count(), bare); console.log('lumo: a set for each outfit, and back again');
