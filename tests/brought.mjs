// node tests/brought.mjs : clothes that players bring, without drawing. Opens a garment made for somebody else, finds out what each part is, and fits it to everyone.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
registerHooks({ resolve: (s, c, next) => s === 'three' ? { url: new URL('../vendor/three/three.module.js', import.meta.url).href, shortCircuit: true } : next(s, c) });
const THREE = await import('three'); globalThis.self ??= globalThis; const web = globalThis.fetch; globalThis.fetch = async u => String(u).startsWith('file:') ? { ok: true, json: async () => JSON.parse(readFileSync(new URL(u))) } : web(u); THREE.TextureLoader.prototype.loadAsync = async () => new THREE.Texture();
const { garment, NAMES } = await import('./garment.mjs'), { openClothes, unpack, bundle } = await import('../src/wardrobe/open.js'), { sort, bring, remove, ready, mine } = await import('../src/wardrobe/brought.js'), { sizes, apart, change, recall, note } = await import('../src/wardrobe/pieces.js'), { OUTFITS } = await import('../src/wardrobe/outfits.js'), { zipSync, gzipSync, strToU8 } = await import('../vendor/three/addons/libs/fflate.module.js');
const file = (b, name = 'Red_Dress.glb') => new File([b], name), refused = (b, name, why) => assert.rejects(openClothes(file(b, name)), e => { assert(e.says && why.test(e.says[0]), e.stack); return true; });

// Opened: upright, in metres, facing us, without the body that came along.
const s = await openClothes(file(garment())), all = s.parts.flatMap(p => p.idx.map(i => p.pos[i])), max = a => Math.max(...all.map(p => p[a])), min = a => Math.min(...all.map(p => p[a]));
assert.deepEqual(s.parts.map(p => p.name), ['garment_1 cloth', 'garment_2 cloth', 'garment_3 cloth']); assert(Math.abs(min(1)) < 0.06 && max(1) > 1.2 && max(1) < 1.5, `from ${min(1)} to ${max(1)}`); assert(max(2) > 0.14 && Math.abs(max(0) + min(0)) < 0.02, 'faces the wrong way');
const sorted = sort(s); assert.deepEqual([...new Set(sorted.parts.map(p => p.slot))].sort(), ['bottom', 'shoes', 'top']); assert(sorted.shape.top.arm && !sorted.shape.bottom.legs, JSON.stringify(sorted.shape)); assert(sorted.shape.bottom.hem > 0.9 && sorted.shape.bottom.hem < 1.5);
console.log('brought: opened, upright and sorted into', JSON.stringify(sorted.shape));

// What can't be used is refused with a reason.
await refused(garment({ skeleton: false }), 'a.glb', /沒有骨架/); await refused(garment({ names: NAMES.map((_, i) => 'thing' + i) }), 'a.glb', /認不出/); await refused(strToU8('nonsense'), 'a.txt', /沒有/); await refused(strToU8('nonsense'), 'a.fbx', /打不開/); await refused(zipSync({ 'a.txt': strToU8('x') }), 'a.zip', /沒有/);
// A zip, files chosen together, and a Unity package with the name of the picture in a material.
const glb = garment(), zip = zipSync({ 'in/x.glb': glb, 'in/pose_anim.glb': glb, 'read me.txt': strToU8('x') }); assert.equal((await openClothes(file(zip, 'x.zip'))).parts.length, 3); const both = await bundle([file(glb, 'x.glb'), file(strToU8('p'), 'x.png')]); assert.equal(both.name, 'x.zip'); assert.deepEqual([...(await unpack(both.name, new Uint8Array(await both.arrayBuffer()))).files.keys()], ['x.glb', 'x.png']);
const tar = Object.entries({ ['a'.repeat(32)]: ['Assets/Dress/Dress.glb', glb], ['b'.repeat(32)]: ['Assets/Dress/dress_tex.png', strToU8('png')], ['c'.repeat(32)]: ['Assets/Dress/Cloth.mat', strToU8(`    - _MainTex:\n        m_Texture: {fileID: 2800000, guid: ${'b'.repeat(32)}, type: 3}`)] }).flatMap(([id, [path, asset]]) => [['asset', asset], ['pathname', strToU8(path)]].flatMap(([n, b]) => { const h = new Uint8Array(512); h.set(strToU8(`${id}/${n}`)); h.set(strToU8(b.length.toString(8).padStart(11, '0')), 124); return [h, b, new Uint8Array((512 - b.length % 512) % 512)]; }));
const unity = gzipSync(new Uint8Array(Buffer.concat([...tar, new Uint8Array(1024)]))), inside = await unpack('d.unitypackage', unity); assert.equal(inside.looks.get('cloth'), 'Assets/Dress/dress_tex.png'); assert.equal((await openClothes(file(unity, 'd.unitypackage'))).parts.length, 3); console.log('brought: zip, several files and Unity packages open; what has no human skeleton is refused');

// Worn by everyone, at every size, and gone again.
await ready; const warn = console.warn; console.warn = () => {}; const { id, name } = await bring([file(garment())]); console.warn = warn; assert(mine(id)); assert.equal(name, 'Red Dress'); assert.match(id, /^mine-[a-z0-9]+$/); assert.equal(recall(id), null);
const { PEOPLE } = await import('../src/people/all.js'), WHO = Object.fromEntries(PEOPLE.map(p => [p.id, () => p.make(() => 0, 1)])), v = new THREE.Vector3();
for (const who in WHO) {
  const her = await WHO[who](), choice = apart(id), B = her.closet.body; assert(await her.wear(choice)); assert.deepEqual(her.closet.wears, choice);
  const box = slot => { const b = new THREE.Box3(); for (const m of her.closet.meshesOf(slot)) { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).divideScalar(her.closet.scale); assert(Number.isFinite(v.x + v.y + v.z + m.geometry.attributes.normal.getX(i))); b.expandByPoint(v); } } return b; };
  const top = box('top'), skirt = box('bottom'), shoes = box('shoes'), hand = B.J('handL'); assert(top.max.x < hand[0] + 0.1 && top.min.y < B.waist && top.max.y < B.neck + 0.06, `${who}: the arms did not come down: ${JSON.stringify(top)}`); assert(B.un(skirt.min.y) > 0.8 && B.un(skirt.min.y) < 1.6, `${who}: hem at ${B.un(skirt.min.y)}`); assert(Math.abs(shoes.min.y) < 0.03 && shoes.max.z > B.J('footL')[2] + 0.08, `${who}: shoes ${JSON.stringify(shoes)}`);
  for (const end of ['min', 'max']) for (const slot in choice) { const size = Object.fromEntries(sizes(slot, id).filter(k => k[end] !== k.plain).map(k => [k.key, k[end]])); assert(await her.wear({ ...choice, size })); box(slot); }
  await her.wear(change(her.closet.wears, 'top', 'knit')); assert.equal(her.closet.wears.top, 'knit'); assert.equal(her.closet.wears.bottom, id); await her.wear({}); her.closet.drop(id);
}
const saved = note(apart(id)); await remove(id); assert(!OUTFITS[id]); assert.deepEqual(recall(saved), {}); console.log('brought: fits', Object.keys(WHO).join(', '), 'and can be thrown out');
