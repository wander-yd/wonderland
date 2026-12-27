// node tests/wood.mjs : wood takes its photo when there is one, and is painted when the photo is missing, broken or never comes. Nothing else waits for it.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
const { later, paintAll } = await import('../src/painting.js'), src = new URL('../src/', import.meta.url), warn = console.warn; console.warn = () => {};

const list = /const PHOTO = \{([^}]*)\}/.exec(readFileSync(new URL('materials.js', src), 'utf8'))[1], files = [...list.matchAll(/'([^']+)'/g)].map(m => m[1]), credits = readFileSync(new URL('../docs/assets.md', src), 'utf8');
for (const f of files) { const at = new URL('wood/' + f, src); assert(existsSync(at), `${f} is listed but not there`); assert(statSync(at).size < 150e3, `${f} is too heavy to wait for`); assert(credits.includes('src/wood/' + f), `docs/assets.md doesn't say where ${f} comes from`); }

// A page with just enough in it: every picture is 2 by 1, and "slow" only comes when it is let go.
let go; const held = new Promise(r => { go = r; });
globalThis.fetch = async url => { if (url === 'lost') throw new Error('no network'); if (url === 'slow') await held; return { ok: url !== 'gone', status: 404, blob: async () => url }; };
globalThis.createImageBitmap = async url => { if (url === 'broken') throw new Error('not a picture'); return { width: 2, height: 1, close() {} }; };
globalThis.document = { createElement: () => ({ getContext: () => ({ drawImage() {}, getImageData: () => ({ data: new Uint8ClampedArray(8).fill(7) }) }) }) };
const got = {}, job = (id, photo) => later({ from: 'house', name: 'oak', w: 8, h: 8, photo, put(d, w, h) { (got[id] ??= []).push([d.length, w, h]); } });
job('plain'); job('good', 'good'); job('slow', 'slow'); for (const bad of ['gone', 'lost', 'broken']) job(bad, bad);
const done = paintAll(async () => {}); for (let i = 0; i < 200 && !got.plain; i++) await new Promise(r => setTimeout(r, 10));
assert(got.plain && !got.slow, 'the painter waited for a photo'); go(); await done; console.warn = warn;
for (const id of ['good', 'slow']) assert.deepEqual(got[id], [[8, 2, 1]], `${id}: the photo was not used once, in its own size`);
for (const id of ['plain', 'gone', 'lost', 'broken']) assert.deepEqual(got[id], [[256, 8, 8]], `${id}: not painted once`);
console.log(`${files.length} photos of wood, with the painter behind them`);
