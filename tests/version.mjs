// 新舊模型的開關：沒選過就是舊的，新模型的骨架和表情要和舊的對得上。
// node tests/version.mjs : the switch between two models of somebody (src/maker/version.js). The first is the standard, and the one being tried can do what the first can.
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { versionOf, chooseVersion } from '../src/maker/version.js';
import person from '../src/wander/person.js';

const kept = new Map(), store = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: k => kept.delete(k) };
assert.equal(versionOf(person, store), person.versions[0][0]); chooseVersion(person, 'new', store); assert.equal(versionOf(person, store), 'new');
kept.set('wonderland:version:wander', 'gone'); assert.equal(versionOf(person, store), person.versions[0][0], 'a model that is gone gives the standard one');
chooseVersion(person, person.versions[0][0], store); assert.equal(kept.size, 0); assert.equal(versionOf({ id: 'x' }, store), null);

const at = f => new URL('../src/' + f, import.meta.url), load = f => JSON.parse(readFileSync(at(f))), [first, tried] = ['wander/wander.json', 'wander-new/wander.json'].map(load);
assert.deepEqual(tried.bones.map(b => b.name), first.bones.map(b => b.name)); for (const p of tried.parts) if (p.map) assert(existsSync(at('wander-new/' + p.map)), p.map);
const art = await import('../src/wander-new/face.js'), old = await import('../src/face/wander.js'); for (const k of Object.keys(old)) assert(k in art, k); assert(existsSync(at(art.SKIN)));
console.log('the switch between two models works');
