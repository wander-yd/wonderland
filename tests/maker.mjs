// node tests/maker.mjs : the character creator, without drawing.
// Checks what is kept of a look, that everyone can be built with every body, head, colour and with each slider at its ends, that they are as tall as asked,
// and that the closet still fits them.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
registerHooks({ resolve: (s, c, next) => s === 'three' ? { url: new URL('../vendor/three/three.module.js', import.meta.url).href, shortCircuit: true } : next(s, c) });
const THREE = await import('three'), kept = new Map();
globalThis.fetch = async u => { assert(existsSync(new URL(u)), `there is no ${u}`); return { ok: true, json: async () => JSON.parse(readFileSync(new URL(u))), blob: async () => new Blob() }; };
globalThis.localStorage = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: k => kept.delete(k) };
globalThis.createImageBitmap = async () => ({ width: 8, height: 8 });
globalThis.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: (o, k) => o[k] ?? (k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(256).fill(200) }) : () => ({ addColorStop() {} })) }), toBlob: f => f(new Blob()) }) };
THREE.TextureLoader.prototype.loadAsync = async () => new THREE.Texture();
const { PEOPLE, CM, SHARES, HAIR_FIT, FACE_FIT, SKINS, DYES, tidy, plain, kept: read, keep } = await import('../src/maker/look.js'), { BASES } = await import('../src/maker/bases.js'), { HAIR, FACES, EYES, MOUTHS } = await import('../src/maker/heads.js'), { PAINTED } = await import('../src/maker/faces.js');
const known = { bases: Object.keys(BASES), heads: { hair: HAIR, face: FACES, eyes: EYES, mouth: MOUTHS } }, p = new THREE.Vector3();

// What is kept: only differences, inside the limits; nothing this version does not know.
assert.deepEqual(tidy('lotus', { base: 'z', hair: 'lotus', cm: 158, legs: 1, dye: 'red', skin: '#12', secret: 4, 'hair.long': 1 }, known), {});
assert.deepEqual(tidy('lotus', { cm: 900, legs: 0, skin: '#ABCDEF', 'hair.crop': 7, eyes: 'daisy' }, known), { cm: CM[1], legs: SHARES.legs.least, skin: '#abcdef', 'hair.crop': HAIR_FIT['hair.crop'].max, eyes: 'daisy' });
assert.deepEqual(tidy('nobody', { cm: 150 }, known), {}); assert(plain(tidy('wander', null, known)));
keep('daisy', { cm: 150 }); assert.deepEqual(JSON.parse(kept.get('wonderland:look:daisy')), { v: 1, cm: 150 }); assert.equal(read('daisy').cm, 150); keep('daisy', {}); assert(!kept.size); kept.set('wonderland:look:daisy', '{oh'); assert.deepEqual(read('daisy'), {});
for (const [v] of [...SKINS, ...DYES]) assert(!v || /^#[0-9a-f]{6}$/.test(v));
for (const [kind, ids] of [['base', ['own', ...known.bases]], ['hair', HAIR], ['face', FACES], ['eyes', EYES], ['mouth', MOUTHS]]) for (const id of ids) assert(existsSync(new URL(`../src/maker/pictures/${kind}-${id}.webp`, import.meta.url)), `no picture of ${kind} ${id}`);
for (const [ids, layers] of [[EYES, ['eyes', 'shut']], [MOUTHS, ['mouth']]]) for (const id of ids) { assert(PAINTED[id], `where are the ${layers[0]} of ${id}?`); for (const n of layers) assert(existsSync(new URL(`../src/maker/faces/${id}/${n}.webp`, import.meta.url)), `no ${n} for ${id}`); }

const flat = { blocks: [], surfaces: [{ x0: -50, x1: 50, z0: -50, z1: 50, y: 0 }], solids: [] }, { createWander } = await import('../src/wander/walker.js'), { createLotus } = await import('../src/lotus/lotus.js'), { createDaisy } = await import('../src/daisy-home/daisy.js'), { createMetachan } = await import('../src/metachan/metachan.js');
const WHO = { wander: l => createWander(flat, 1, l), lotus: l => createLotus(() => 0, 1, { shape: l }), daisy: l => createDaisy(() => 0, 1, l), metachan: l => createMetachan(() => 0, 1, l) }, ends = [0, 1].map(e => Object.fromEntries(Object.entries(SHARES).map(([k, s]) => [k, e ? s.most : s.least]))), hairEnds = ['min', 'max'].map(e => Object.fromEntries(Object.entries(HAIR_FIT).map(([k, r]) => [k, r[e]])));
const meshes = o => { const l = []; o.group.traverse(m => { if (m.isSkinnedMesh && m.visible) l.push(m); }); return l; };
// node tests/maker.mjs lotus : only one of them.
for (const who of process.argv[2] ? [process.argv[2]] : Object.keys(WHO)) {
  const looks = [...known.bases.map(base => ({ base })), ...HAIR.map(hair => ({ hair })), ...FACES.map(face => ({ face })), { eyes: 'a', mouth: 'daisy' }, { skin: SKINS[7][0] }, { dye: DYES[4][0] }, { dye2: DYES[6][0] }, { base: 'c', hair: 'daisy', face: 'b', skin: SKINS[4][0], dye: DYES[1][0], dye2: DYES[8][0] }, ...ends, ...['min', 'max'].map(e => Object.fromEntries(Object.entries(FACE_FIT).map(([k, r]) => [k, r[e]]))), { ...ends[0], cm: CM[1], base: 'a' }, { ...ends[1], cm: CM[0], base: 'c' }, ...hairEnds];
  const own = await WHO[who]({}), crown = o => { o.group.updateMatrixWorld(true); return o.bones.head.getWorldPosition(p).y; }, high = crown(own); let n = 0;
  const step = o => { for (let i = 0; i < 20; i++) who === 'wander' ? o.update(1 / 60, { x: 0, y: 0, z: 0, facing: 0, speed: 0, vx: 0, vz: 0 }, null, { sum: new THREE.Color(1, 1, 1), dir: new THREE.Vector3(0, 1, 0) }, new THREE.Vector3(0, 1.4, 3)) : o.update(1 / 60); };
  const whole = (o, what, k) => { for (const m of meshes(o)) for (let i = 0, I = m.geometry.index; i < I.count; i += 41) { m.getVertexPosition(I.getX(i), p); assert(Number.isFinite(p.x + p.y + p.z) && p.y > -0.12 && p.y < 2.9 * k && Math.hypot(p.x, p.z) < 1.8 * k, `${who} ${what}: ${m.name} at ${p.toArray().map(v => v.toFixed(2))}`); } };
  for (const l of looks) {
    const look = tidy(who, l, known), what = JSON.stringify(look), o = await WHO[who](look), k = (look.cm ?? PEOPLE[who].cm) / PEOPLE[who].cm; step(o); whole(o, what, Math.max(1, k)); n++;
    assert(meshes(o).length > 4, what); for (const name of Object.keys(own.bones)) if (!name.startsWith('hair') && !(look.hair && /ahoge|lock|wisp|back|bob|braid/.test(name))) assert(o.bones[name], `${who} ${what}: lost ${name}`);
    const share = crown(o) / high / k; assert(share > 0.93 && share < 1.05, `${who} ${what}: the head is at ${share.toFixed(3)} of where it should be`);
    if (look.cm || look.base === 'c') for (const id of ['uniform', 'knit', 'yukata', 'pyjamas']) { assert(await o.wear(id), `${who} ${what} in ${id}`); step(o); whole(o, `${what} in ${id}`, Math.max(1, k)); }
  }
  // Pieces from different outfits at the ends of their sizes, on another body. They stay on when the look changes.
  const { slotsOf, pieces, sizes, tidy: sound } = await import('../src/wardrobe/pieces.js'), { dressed } = await import('../src/maker/renew.js'), other = await WHO[who](tidy(who, { base: 'c', cm: 150, build: 1.2 }, known));
  for (const e of ['min', 'max']) {
    const mix = {}, size = {}; slotsOf(who).forEach(({ id }, i) => { const all = pieces(id); if (all.length) mix[id] = all[(i + (e === 'min' ? 0 : 3)) % all.length].id; }); for (const s in mix) for (const k of sizes(s, mix[s])) size[k.key] = k[e];
    const choice = sound({ ...mix, size }); assert(await other.wear(choice), who); step(other); whole(other, `pieces at ${e}`, 1); assert.deepEqual(other.closet.wears, choice);
    for (const s of Object.keys(choice)) if (s !== 'size' && !/^hand/.test(s)) assert(other.closet.meshesOf(s).length, `${who}: nothing to pull at in ${s}`);
    const next = await dressed(await WHO[who](tidy(who, { base: 'a' }, known)), () => other); assert.deepEqual(next.closet.wears, choice);
  }
  console.log(`${who}: ${n} looks`);
}
