// node tests/library.mjs : one library on two devices, with a made-up account in memory. Nothing goes over the network.
import assert from 'node:assert/strict';
import { sync, clear, decide, Moved, Newer, Closed, Other } from '../src/library/sync.js';
import { openLocal } from '../src/library/local.js';
import { gone } from '../src/library/gone.js';

const copy = v => JSON.parse(JSON.stringify(v));
function device({ room = true } = {}) {
  const kept = new Map(), rows = new Map(), blobs = new Map();
  const store = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: k => kept.delete(k), key: i => [...kept.keys()][i], get length() { return kept.size; } };
  const shop = { list: async () => [...rows.values()].map(copy), file: async id => blobs.get(id), async add(r, f) { if (!room) return false; rows.set(r.id, copy(r)); blobs.set(r.id, f); return true; }, async change(r) { rows.set(r.id, copy(r)); },
    async remove(id, chosen = true) { if (chosen) { globalThis.localStorage = store; gone(id); } rows.delete(id); blobs.delete(id); } };
  return { store, shop, rows, blobs, here: openLocal({ store, files: { 'guest-': shop } }) };
}
function account(who = 'ann') {
  const a = { who, library: null, mark: 0, files: new Map(), before: null,
    read: async () => ({ library: a.library && copy(a.library), mark: a.mark }),
    async write(l, mark) { const f = a.before; a.before = null; f?.(); if (mark !== a.mark) throw new Moved(); a.library = copy(l); a.mark++; },
    file: async id => { assert(a.files.has(id), id + ' has no file'); return a.files.get(id); }, keep: async (id, f) => { a.files.set(id, f); }, drop: async id => { a.files.delete(id); }, clear: async () => { a.library = null; a.files.clear(); a.mark++; } };
  return a;
}
const LOOK = 'wonderland:look:wander', row = { id: 'guest-a1', name: 'Fox', height: 1.6, turn: 0, added: 5 };
const both = async (a, b, there) => { await sync({ ...a, there, files: true }); return sync({ ...b, there, files: true }); };

{ // Everything in the library arrives, and nothing else does.
  const a = device(), b = device(), there = account(); a.store.setItem(LOOK, '{"v":1}'); a.store.setItem('wonderland:wears:daisy', 'knit'); a.store.setItem('wonderland:sound', '{}'); await a.shop.add(row, 'bytes');
  const r = await both(a, b, there); assert.deepEqual(r.came.sort(), ['guest-a1', 'look:wander', 'wears:daisy']); assert.equal(b.store.getItem(LOOK), '{"v":1}'); assert.equal(b.blobs.get('guest-a1'), 'bytes'); assert.deepEqual(b.rows.get('guest-a1'), row);
  assert.equal(b.store.getItem('wonderland:sound'), null); assert(!JSON.stringify(there.library).includes('sound'));
  const mark = there.mark; await both(a, b, there); assert.equal(there.mark, mark, 'writes although nothing changed');
  // A change on one side travels, without sending the file again.
  there.keep = () => assert.fail('the file was sent twice'); await b.shop.change({ ...row, height: 1.7 }); await both(b, a, there); assert.equal(a.rows.get('guest-a1').height, 1.7);
  // Back to the usual look.
  a.store.removeItem(LOOK); await both(a, b, there); assert.equal(b.store.getItem(LOOK), null);
  // Cleared by the browser: it comes back. Deleted by the player: it goes everywhere, file and all.
  b.rows.clear(); b.blobs.clear(); await both(b, a, there); assert.equal(b.blobs.get('guest-a1'), 'bytes');
  await b.shop.remove('guest-a1'); await both(b, a, there); assert.equal(a.rows.size, 0); assert.equal(there.files.size, 0); await both(a, b, there); assert.equal(b.rows.size, 0); assert.equal(b.store.getItem('wonderland:gone'), null);
}
{ // Models stay here until the player says otherwise.
  const a = device(), there = account(); await a.shop.add(row, 'bytes'); a.store.setItem(LOOK, 'x'); await sync({ ...a, there }); assert.equal(there.files.size, 0); assert.deepEqual(Object.keys(there.library.things), ['look:wander']);
  // Switched off again, a model that is already in the account can still be deleted there.
  await sync({ ...a, there, files: true }); assert.equal(there.files.size, 1); await a.shop.remove('guest-a1'); await sync({ ...a, there }); assert.equal(there.files.size, 0);
}
{ // Changed on both: this device wins, except the first time. What gave way is kept.
  const a = device(), b = device(), there = account(); a.store.setItem(LOOK, 'a'); b.store.setItem(LOOK, 'b'); const first = await both(a, b, there); assert.equal(b.store.getItem(LOOK), 'a'); assert.deepEqual(first.lost, { 'look:wander': 'b' }); assert(b.store.getItem('wonderland:library-before').includes('"b"'));
  a.store.setItem(LOOK, 'a2'); b.store.setItem(LOOK, 'b2'); const r = await both(a, b, there); assert.equal(there.library.things['look:wander'], 'b2'); assert.deepEqual(r.lost, { 'look:wander': 'a2' });
}
{ // Two devices at the same moment: neither loses its thing.
  const a = device(), there = account(); await sync({ ...a, there }); a.store.setItem(LOOK, 'a');
  there.before = () => { there.library.things['wears:lotus'] = 'coat'; there.mark++; }; await sync({ ...a, there }); assert.deepEqual(there.library.things, { 'look:wander': 'a', 'wears:lotus': 'coat' }); assert.equal(a.store.getItem('wonderland:wears:lotus'), 'coat');
}
{ // No room for a model: it stays in the account and is tried again.
  const a = device(), b = device({ room: false }), there = account(); await a.shop.add(row, 'bytes'); const r = await both(a, b, there); assert.deepEqual(r.full, ['guest-a1']); await sync({ ...b, there, files: true }); assert(there.library.things['guest-a1'] && there.files.has('guest-a1'));
}
{ // Another account, a newer house, a deleted library, and things that are none of our business.
  const a = device(), b = device(), there = account(); a.store.setItem(LOOK, 'a'); await both(a, b, there); await assert.rejects(sync({ ...a, there: account('ben') }), Other);
  there.library.things['wonderland:sound'] = there.library.things['quality'] = there.library.things['guest-../x'] = 'no'; there.mark++; await sync({ ...a, there, files: true }); assert.equal(a.store.getItem('wonderland:quality'), null); assert.equal(there.library.things.quality, 'no');
  await clear({ ...a, there }); assert.equal(there.library, null); assert.equal(a.store.getItem(LOOK), 'a'); await assert.rejects(sync({ ...b, there }), Closed); assert.equal(there.library, null); assert.equal(b.store.getItem(LOOK), 'a');
  await sync({ ...a, there }); assert.equal(there.library.things['look:wander'], 'a'); there.library.v = 2; await assert.rejects(sync({ ...a, there }), Newer);
}
{ // Poses are settled one by one: both devices add and delete some. A list that can't be read deletes nothing.
  const a = device(), b = device(), there = account(), KEY = 'wonderland:poses', put = (d, ...ids) => d.store.setItem(KEY, JSON.stringify({ v: 1, list: ids.map(id => ({ id, hip: [0, 1, 0] })) })), ids = d => JSON.parse(d.store.getItem(KEY)).list.map(p => p.id).sort().join();
  const told = new Set(); globalThis.StorageEvent = class { constructor(type, { key }) { this.key = key; } }; globalThis.dispatchEvent = e => told.add(e.key);
  put(a, 'pose-1', 'pose-2'); put(b, 'pose-3'); await both(a, b, there); await sync({ ...a, there }); assert.equal(ids(a), 'pose-1,pose-2,pose-3'); assert.equal(ids(b), ids(a));
  put(a, 'pose-2', 'pose-3', 'pose-4'); put(b, 'pose-1', 'pose-2', 'pose-3', 'pose-5'); await both(a, b, there); await sync({ ...a, there }); assert.equal(ids(a), 'pose-2,pose-3,pose-4,pose-5'); assert.equal(ids(b), ids(a));
  assert.deepEqual([...told], [KEY], 'the open page was not told'); b.store.setItem(KEY, 'broken'); await assert.rejects(sync({ ...b, there })); assert.equal(Object.keys(there.library.things).length, 4);
}
assert.deepEqual(decide({ mine: { a: 1, b: 2 }, theirs: { b: 2, a: 1 } }), { act: 'none' });
console.log('library: two devices agree on looks, clothes and models; deletions, clashes and other accounts are safe');
