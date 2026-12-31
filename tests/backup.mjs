// node tests/backup.mjs : everything the browser keeps goes into one file and comes back whole, and nothing that is here is ever written over.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deflateRawSync } from 'node:zlib';
import { zip, unzip } from '../src/backup/zip.js';
import { STORES, LISTS, HERE, pack, bring, sides, side, take, NotOurs, Newer } from '../src/backup/backup.js';
import { unsaved } from '../src/guest/store.js';
import { write, hush } from '../src/kept.js';

// No database and no list of the house is left out.
const src = new URL('../src/', import.meta.url); for (const f of readdirSync(src, { recursive: true }).filter(f => f.endsWith('.js') && !/backup/.test(f))) {
  const code = readFileSync(new URL(f.replaceAll('\\', '/'), src), 'utf8').replace(/^\s*\/\/.*$/gm, ''); for (const [, n] of code.matchAll(/openStore\([^)]*?'([\w-]+)'/g)) assert(STORES[n], `${f} keeps files in ${n}: add it to STORES in src/backup/backup.js`); for (const [, n] of code.matchAll(/\bshelf\('([\w-]+)'/g)) assert(LISTS.includes(n), `${f} keeps the list ${n}: add it to LISTS in src/backup/backup.js`);
}

// A device: what localStorage and the databases are in a browser, with room for so much.
function device(room = 1e9, most = 1e9) {
  const kept = new Map(), dbs = {}; const store = { get length() { return kept.size; }, key: i => [...kept.keys()][i] ?? null, getItem: k => kept.get(k) ?? null, removeItem: k => kept.delete(k), setItem(k, v) { if ([...kept].reduce((n, [q, w]) => n + (q === k ? 0 : w.length), v.length) > room) throw new Error('full'); kept.set(k, String(v)); } };
  const open = async name => { const d = dbs[name] ??= new Map(); return { all: async () => [...d.values()].map(x => structuredClone(x.row)), file: async id => { if (!d.get(id)?.file) throw new Error('gone'); return d.get(id).file; }, add: async (row, file) => { if (Object.values(dbs).reduce((n, q) => n + [...q.values()].reduce((m, x) => m + x.file.size, 0), file.size) > most) return false; d.set(row.id, { row, file }); return true; }, remove: async id => { d.delete(id); } }; };
  return { kept, dbs, store, open, own: { store, open }, put: (o) => { for (const [k, v] of Object.entries(o)) assert(write(k, v, store)); }, get: k => kept.get('wonderland:' + k) ?? null, list: n => JSON.parse(kept.get('wonderland:' + n)).list, now: () => Object.fromEntries([...kept].sort()) };
}
const L = (...list) => ({ v: 1, list }), song = Uint8Array.from({ length: 300000 }, (_, i) => i * 7 % 251), a = device();
a.put({ 'look:lotus': '{"v":1,"dye":"#123456"}', 'wears:lotus': 'coat', who: 'new-1', sky: { time: 'night' }, quality: { mode: 'high' }, v1: { x: 1 }, snaps: { big: 1 }, 'chat-lines': [{ n: 1, text: '你好' }], poses: L({ id: 'pose-1', hip: [0, 0, 0], q: {} }), motions: L({ id: 'motion-1', name: '揮手', keys: [1] }), made: L({ id: 'new-1', name: '小雨', from: 'daisy' }) });
await (await a.open('wonderland-songs')).add({ id: 'song-1', name: '雪', level: 0.5, added: 1 }, new File([song], '雪 1.mp3', { type: 'audio/mpeg' })); await (await a.open('wonderland-voices')).add({ id: 'own-1', name: 'x', added: 2 }, new Blob(['{"words":"a"}']));
const before = JSON.stringify(a.now()), { file, lost } = await pack(a.own); assert.equal(lost, 0); assert.equal(JSON.stringify(a.now()), before, 'saving changes nothing');

// Any program can open it.
{ const dir = mkdtempSync(join(tmpdir(), 'backup-')); try { writeFileSync(join(dir, 'a.zip'), new Uint8Array(await file.arrayBuffer())); const say = JSON.parse(execFileSync('python3', ['-I', '-c', 'import zipfile,sys,json;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print(json.dumps([z.namelist(),len(z.read("songs/song-1.mp3"))]))', join(dir, 'a.zip')], { encoding: 'utf8' })); assert.deepEqual(say, [['save.json', 'voices/own-1', 'songs/song-1.mp3'], 300000]); } finally { rmSync(dir, { recursive: true }); } }

// On an empty device all of it is there, but for what belongs to the other screen. A second time brings nothing.
{ const b = device(), got = await bring(file, b.own); assert.deepEqual([got.full, got.other], [0, false]); for (const [k, v] of a.kept) { const n = k.slice(11); assert.equal(b.get(n), HERE.includes(n) ? null : v, n); }
  const { row, file: f } = b.dbs['wonderland-songs'].get('song-1'); assert.deepEqual(row, { id: 'song-1', name: '雪', level: 0.5, added: 1 }); assert.equal(f.name, '雪 1.mp3'); assert.equal(f.type, 'audio/mpeg'); assert.deepEqual(new Uint8Array(await f.arrayBuffer()), song); assert(!(b.dbs['wonderland-voices'].get('own-1').file instanceof File));
  const now = b.now(); assert.deepEqual(await bring(file, b.own), { added: 0, full: 0, left: 0, other: false }); assert.deepEqual(b.now(), now); assert.deepEqual(sides(b.store), []); }

// On a device in use nothing is written over. What differs waits, and one can go there and back without losing what was changed in between.
{ const b = device(); b.put({ 'look:lotus': 'mine', sky: { time: 'day' }, brightness: '80', poses: L({ id: 'pose-9', hip: [1] }), motions: L({ id: 'motion-1', name: '揮手', keys: [2] }), made: L({ id: 'new-1', name: '小雪', from: 'daisy' }) }); await (await b.open('wonderland-songs')).add({ id: 'song-7', name: '雪', added: 5 }, new Blob([song]));
  const was = b.now(), got = await bring(file, b.own); assert(got.other); for (const [k, v] of Object.entries(was)) if (!/poses|motions/.test(k)) assert.equal(b.kept.get(k), v, k + ' was written over'); assert.equal(b.get('wears:lotus'), 'coat');
  assert.deepEqual(b.list('poses').map(p => p.id), ['pose-9', 'pose-1']); const m = b.list('motions'); assert.deepEqual(m[0], { id: 'motion-1', name: '揮手', keys: [2] }); assert.deepEqual([m.length, m[1].keys, m[1].name], [2, [1], '揮手（備份）']); assert.notEqual(m[1].id, 'motion-1'); assert.equal(b.dbs['wonderland-songs'].size, 1, 'the same song twice');
  const again = b.now(), more = await bring(file, b.own); assert.equal(more.added, 0, 'a second time adds copies'); assert.deepEqual(b.list('motions'), m); assert.equal(sides(b.store).length, 2); assert.deepEqual({ ...b.now(), 'wonderland:sides': 0 }, { ...again, 'wonderland:sides': 0 });
  const there = sides(b.store).at(-1).id; assert.equal(side(b.store), 'here'); assert(take(there, b.store)); assert.equal(side(b.store), there); assert.equal(b.get('look:lotus'), a.get('look:lotus')); assert.equal(b.get('sky'), a.get('sky')); assert.equal(b.get('brightness'), '80');
  b.put({ 'look:lotus': 'changed there' }); assert(take('here', b.store)); assert.equal(b.get('look:lotus'), 'mine'); assert(take(there, b.store)); assert.equal(b.get('look:lotus'), 'changed there'); assert(take('here', b.store));
  // Another file with other choices: each side keeps its own.
  const c = device(); c.put({ sky: { time: 'dusk' }, brightness: '50' }); assert(take(there, b.store)); await bring((await pack(c.own)).file, b.own); const third = sides(b.store).at(-1).id; assert.notEqual(third, there); assert(take(third, b.store)); assert.equal(b.get('brightness'), '50'); assert.equal(b.get('look:lotus'), 'changed there');
  assert(take('here', b.store)); assert.deepEqual([b.get('brightness'), b.get('sky'), b.get('look:lotus')], ['80', '{"time":"day"}', 'mine']); for (const v of ['60', '70', '90']) { c.put({ brightness: v }); await bring((await pack(c.own)).file, b.own); assert(sides(b.store).length <= 5); assert.equal(sides(b.store)[0].id, 'here'); }
  assert(take(there, b.store)); assert.equal(b.get('look:lotus'), 'changed there', 'a side that was in use is never dropped'); }

// No room: nothing here is lost, and it says how much stayed out.
{ const b = device(1e9, 1000), got = await bring(file, b.own); assert.equal(got.full, 1); assert.equal(b.dbs['wonderland-songs'].size, 0); assert.equal(b.get('wears:lotus'), 'coat'); }
{ const b = device(); b.put({ 'look:lotus': 'mine', sky: 'x' }); await bring(file, b.own); const was = b.now(), there = sides(b.store).at(-1).id, small = { ...b.store, setItem(k, v) { if (k === 'wonderland:sky' && v !== 'x') throw 1; b.store.setItem(k, v); } }; assert.equal(take(there, small), false); assert.deepEqual(b.now(), was, 'half changed'); }

// Whatever the size of the storage: either all of it changes, or nothing does.
{ const f = device(); f.put({ aa: 'f', bb: 'F'.repeat(900), cc: 'G'.repeat(900) }); const theirs = (await pack(f.own)).file; let no = 0, yes = 0;
  for (let room = 2500; room < 4500; room += 20) { const b = device(room); b.put({ aa: '"'.repeat(1000), bb: 'b', cc: 'c' }); if (!(await bring(theirs, b.own)).other) continue; const was = b.now(); if (take(sides(b.store).at(-1).id, b.store)) { yes++; assert.equal(b.get('cc'), 'G'.repeat(900)); const there = b.now(); if (take('here', b.store)) assert.equal(b.get('aa'), '"'.repeat(1000)); else assert.deepEqual(b.now(), there); } else { no++; assert.deepEqual(b.now(), was, 'lost something at ' + room); } } assert(no && yes, `${no} ${yes}`); }
// A backup made on one side holds the other one too.
{ const b = device(); b.put({ 'look:lotus': 'mine' }); await bring(file, b.own); assert(take(sides(b.store).at(-1).id, b.store)); const c = device(), got = await bring((await pack(b.own)).file, c.own); assert(got.other); assert.equal(c.get('look:lotus'), a.get('look:lotus')); assert(take(sides(c.store).at(-1).id, c.store)); assert.equal(c.get('look:lotus'), 'mine'); }
// Two songs that only look the same both come in, one that is here already keeps its id and stays chosen, and what differs is counted.
{ const d = device(), S = 'wonderland-songs', s = await d.open(S), other = song.map(v => v ^ 1); await s.add({ id: 'song-a', name: '01', added: 1 }, new Blob([song])); await s.add({ id: 'song-b', name: '01', added: 2 }, new Blob([other])); d.put({ sound: { song: 'song-b' }, made: L({ id: 'new-1', name: '甲' }) }); const f = (await pack(d.own)).file, b = device(); assert.equal((await bring(f, b.own)).full, 0); assert.equal(b.dbs[S].size, 2);
  const c = device(); c.put({ made: L({ id: 'new-1', name: '乙' }) }); await (await c.open(S)).add({ id: 'song-z', name: '01', added: 9 }, new Blob([other])); const got = await bring(f, c.own); assert.equal(got.left, 1); assert.equal(c.list('made')[0].name, '乙'); assert.equal(c.dbs[S].size, 2); assert.equal(c.get('sound'), '{"song":"song-z"}'); }
// What found no room in the browser is not in the file, and that is said.
{ unsaved.add('song-9'); assert.equal((await pack(device().own)).lost, 1); unsaved.clear(); }

// Another file, a cut one, a changed one, one of a newer house: nothing is written.
const all = new Uint8Array(await file.arrayBuffer()), turned = all.slice(); turned[turned.length >> 1] ^= 1; const none = async (f, kind) => { const b = device(); await assert.rejects(bring(f, b.own), kind); assert.equal(b.kept.size, 0); assert(!Object.values(b.dbs).some(d => d.size)); };
await none(new Blob(['hello']), NotOurs); await none(new Blob([]), NotOurs); await none(new Blob([all.subarray(0, all.length - 50)]), NotOurs); await none(new Blob([turned]), NotOurs); await none(await zip([['save.json', new Blob(['{"v":2}'])]]), Newer); await none(await zip([['a.txt', new Blob(['x'])]]), NotOurs); await none(await zip([['save.json', new Blob(['{"v":1,"kept":{},"stores":{"wonderland-songs":[{"row":{"id":"song-1"},"path":"x"}]}}'])]]), NotOurs);
{ const b = device(); await bring(await zip([['save.json', new Blob([JSON.stringify({ v: 1, kept: { '../x y': 'a', who: 5, sky: 'b' }, stores: { other: [] } })])]]), b.own); assert.deepEqual([...b.kept.keys()], ['wonderland:sky'], 'only names and texts of the house'); }
// A list here that can't be read is left alone, and a file that is gone is counted.
{ const b = device(); b.put({ motions: '{broken' }); assert.equal((await bring(file, b.own)).full, 1); assert.equal(b.get('motions'), '{broken'); a.dbs['wonderland-songs'].get('song-1').file = null; const { file: f, lost } = await pack(a.own); assert.equal(lost, 1); assert((await bring(f, device().own)).added > 0); }
// A browser that keeps nothing makes no empty backup.
await assert.rejects(pack({ ...a.own, store: { getItem() { throw 1; } } }));
// Packed anew by another program, smaller: still read.
{ const text = Buffer.from('雪'.repeat(500)), small = deflateRawSync(text), z = Buffer.from(await (await zip([['a', new Blob([text])]])).arrayBuffer()), crc = z.readUInt32LE(14), h = Buffer.alloc(30), c = Buffer.alloc(46), e = Buffer.alloc(22); h.writeUInt32LE(0x04034b50); h.writeUInt16LE(1, 26); c.writeUInt32LE(0x02014b50); c.writeUInt16LE(8, 10); c.writeUInt32LE(crc, 16); c.writeUInt32LE(small.length, 20); c.writeUInt32LE(text.length, 24); c.writeUInt16LE(1, 28); e.writeUInt32LE(0x06054b50); e.writeUInt16LE(1, 10); e.writeUInt32LE(47, 12); e.writeUInt32LE(31 + small.length, 16);
  const q = (await unzip(new Blob([h, 'a', small, c, 'a', e]))).get('a'); assert(await q.whole()); assert.equal((await q.file()).size, text.length); }
// Between bringing it back and opening the page anew nothing on the screen writes over it.
{ const box = new Map(); globalThis.localStorage = { getItem: k => box.get(k) ?? null, setItem: (k, v) => box.set(k, v), removeItem: k => box.delete(k) }; write('sky', 'a'); hush(); write('sky', 'b'); write('sky', null); assert.equal(box.get('wonderland:sky'), 'a'); }
console.log('backup: one file, whole again elsewhere, nothing written over');
