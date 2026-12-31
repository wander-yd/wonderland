// node tests/newer.mjs : heads that are still being tried (src/people/newer.js).
// The usual look stays until somebody chooses the new one; the new one takes the place of the head and touches nothing else; a face from the character creator goes before it.
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { kept } from './setup/plain.mjs';
const { NEWER, noChoice, withHead } = await import('../src/people/newer.js'), { person } = await import('../src/people/all.js'), { MUCH } = await import('../src/face/parts.js'), { versionOf, chooseVersion, tryVersion } = await import('../src/maker/version.js'), SRC = new URL('../src/', import.meta.url), json = f => JSON.parse(readFileSync(new URL(f, SRC)));

for (const [who, { folder, lost }] of Object.entries(NEWER)) {
  // The approval of a look (tools/approve.mjs) looks at folders with a person.js. This one has none, so it must never be what people get without choosing it.
  assert(!existsSync(new URL(`${folder}/person.js`, SRC))); assert.equal(versionOf(person(who)), 'old', `${who}: the new look is not the standard`);
  const own = person(who).measures.head.files[0] + '.json', base = json(own), head = json(`${folder}/head.json`), names = base.bones.map(b => b.name), before = JSON.stringify(base); assert.equal(await withHead(person(who), base, null), null); assert.equal(JSON.stringify(base), before);
  for (const p of head.parts) {
    assert(lost.includes(p.name), `${folder}: ${p.name} is not in "lost"`); assert(!p.map || existsSync(new URL(p.map, new URL(own, SRC))), `${folder}: no picture ${p.map}`);
    const n = Buffer.from(p.pos, 'base64').length / 6, I = Buffer.from(p.idx, 'base64'), idx = new Uint16Array(I.buffer.slice(I.byteOffset, I.byteOffset + I.length)), J = Buffer.from(p.joint, 'base64'); assert(n < 65536 && idx.length % 3 === 0 && idx.every(i => i < n), `${folder}: ${p.name}, points`); assert(J.every(j => j < names.length), `${folder}: ${p.name}, bones`);
  }
  const big = d => d.parts.filter(p => lost.includes(p.name)).reduce((s, p) => s + Buffer.from(p.idx, 'base64').length / 6, 0); assert(big(head) <= big(base) * 1.1, `${folder}: ${big(head)} triangles instead of ${big(base)}`);
  assert(MUCH[folder] && existsSync(new URL(`finish/${folder}.json`, SRC)), `${folder}: it needs a moving face and its soft shade`);

  chooseVersion(person(who), 'new'); assert.equal(kept.get(`wonderland:version:${who}`), 'new'); const got = await withHead(person(who), base, { legs: 1.1 }); assert.equal(got.face, folder);
  assert.deepEqual(base.parts.filter(p => !lost.includes(p.name)).map(p => JSON.stringify(p)), JSON.parse(before).parts.filter(p => !lost.includes(p.name)).map(p => JSON.stringify(p)), 'the body changed'); assert.equal(base.parts.filter(p => p.name === 'face').length, 1);
  for (const look of [{ hair: 'lotus' }, { 'face.wide': 1.1 }, { skin: '#ffffff' }, { alone: true }]) { assert.equal(await withHead(person(who), json(own), look), null, JSON.stringify(look)); assert(noChoice(who, look)); } assert(!noChoice(who, { legs: 1.1 }));
  // The figure stands and moves with it, and with the old one again.
  const { group } = await person(who).make(() => 0, 1, {}), points = o => { let n = 0; o.traverse(m => { if (m.isSkinnedMesh && m.name === 'hair') n = m.geometry.attributes.position.count; }); return n; }, now = points(group);
  assert.equal(now, Buffer.from(head.parts.find(p => p.name === 'hair').pos, 'base64').length / 6); chooseVersion(person(who), 'old'); assert.notEqual(points((await person(who).make(() => 0, 1, {})).group), now);
  tryVersion(who); assert.equal(versionOf(person(who)), 'new'); assert(!kept.get(`wonderland:version:${who}`), 'a look for one visit is not kept'); chooseVersion(person(who), 'old'); assert.equal(versionOf(person(who)), 'old');
}
tryVersion('nobody'); assert.equal(versionOf(person('lotus')), null); assert(!noChoice('wander', { hair: 'lotus' })); console.log(`${Object.keys(NEWER).length} head on trial, the old one is the standard`);
