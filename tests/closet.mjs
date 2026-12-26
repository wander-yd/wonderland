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
const { OUTFITS } = await import('../src/wardrobe/wearers.js'), ids = Object.keys(OUTFITS).filter(id => !OUTFITS[id].single), { slotsOf, pieces, sizes, change, tidy, apart, recall, note } = await import('../src/wardrobe/pieces.js'), flat = { blocks: [], surfaces: [{ x0: -50, x1: 50, z0: -50, z1: 50, y: 0 }], solids: [] };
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
  // Piece by piece: each one alone, and at both ends of everything that can be changed about it.
  const whole = where => { for (const m of meshes().filter(m => m.visible && /cloth|under$/.test(m.name))) { const { position, skinWeight, normal } = m.geometry.attributes; for (let i = 0; i < position.count; i += 5) { const sum = [0, 1, 2, 3].reduce((s, c) => s + skinWeight.getComponent(i, c), 0); m.getVertexPosition(i, p); assert(Math.abs(sum - 1) < 0.02 && Number.isFinite(p.x + p.y + p.z + normal.getX(i)), `${who} ${where}: ${m.name} is broken`); assert(p.y > (/back/.test(where) ? -0.6 : -0.08) && Math.hypot(p.x, p.z) < (/back/.test(where) ? 2.3 : 1.2), `${who} ${where}: ${m.name} at ${p.toArray().map(v => v.toFixed(2))}`); } } };
  let count = 0; for (const { id: slot } of slotsOf(who)) for (const { id } of pieces(slot)) {
    count++; assert(await her.wear({ [slot]: id })); assert.deepEqual(her.closet.wears, { [slot]: id }); step(); whole(`${slot}=${id}`); assert(her.closet.meshesOf(slot).length, `${who}: nothing in ${slot} of ${id}`); if (who !== 'lotus' && who !== 'daisy') continue;
    for (const end of ['min', 'max']) { const size = Object.fromEntries(sizes(slot, id).filter(k => k[end] !== k.plain).map(k => [k.key, k[end]])); if (!Object.keys(size).length) continue; assert(await her.wear({ [slot]: id, size })); assert.deepEqual(her.closet.wears.size, size); step(); whole(`${slot}=${id} ${end}`); }
  }
  // A skirt or trousers cut as short as they go still reach the shorts under them.
  for (const { id } of pieces('bottom')) { const size = Object.fromEntries(sizes('bottom', id).filter(k => /^bottom(\.crop)?$/.test(k.key)).map(k => [k.key, k.key === 'bottom' ? k.min : k.max])); await her.wear({ bottom: id, size }); let low = 9; for (const m of her.closet.meshesOf('bottom')) { const g = m.geometry, y = g.attributes.position; for (const i of g.index.array) low = Math.min(low, y.getY(i)); } assert(low / her.closet.scale < her.closet.body.h(1.55), `${who}: ${id} ends above the shorts`); }
  await her.wear({}); const alone = shown(); await her.wear({ top: 'knit', handL: 'gown', size: { top: 1.3 } }); await her.wear({}); assert.deepEqual(shown(), alone);
  const wishes = await Promise.all([her.wear('knit'), her.wear('coat'), her.wear('yukata')]); assert.equal(her.closet.wears, 'yukata'); assert(wishes[2]);
  await her.wear(own); assert.deepEqual(shown(), before, `${who}: not the same after changing back`);
  assert.equal(await her.wear('nothing'), false); console.log(`${who}: all ${ids.length} outfits, ${count} single pieces, at most ${Math.round(most / 1000)} thousand triangles, and back again`);
}
// A choice stays sound, whatever is asked for.
assert.deepEqual(tidy({ top: 'nothing', bottom: 'knit', hat: 'knit', size: { bottom: 99, 'bottom.turn': 3, top: 2 } }), { bottom: 'knit' });
assert.deepEqual(change({ top: 'yukata' }, 'bottom', 'uniform'), { bottom: 'uniform' }); assert.deepEqual(change({ top: 'knit', bottom: 'uniform' }, 'top', 'yukata'), { top: 'yukata' });
assert.deepEqual(change({ top: 'knit', size: { top: 1.2 } }, 'top', 'uniform'), { top: 'uniform' }); assert.equal(change('gown', 'handL', null).handR, 'gown'); assert.equal(change('gown', 'handL', null).handL, undefined);
assert.equal(recall('butterfly'), null); assert.equal(recall('{broken'), null); assert.equal(recall('knit'), 'knit'); assert.deepEqual(recall(note(apart('coat'))), apart('coat'));
// Lumo has a set for each of them.
const lumo = await buildLumo(JSON.parse(readFileSync(new URL('../src/lumo/lumo.json', import.meta.url))), 'x/'), closet = dressLumo(lumo), count = () => { let n = 0; lumo.group.traverse(o => { if (o.isMesh && o.visible) n++; }); return n; }, bare = count();
for (const id of ids) { assert(await closet.wear(id), `lumo: ${id}`); assert(count() > bare, id); assert(existsSync(new URL(`../src/wardrobe/pictures/lumo-${id}.webp`, import.meta.url))); }
await closet.wear('own'); assert.equal(count(), bare); console.log('lumo: a set for each outfit, and back again');
