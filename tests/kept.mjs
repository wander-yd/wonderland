// node tests/kept.mjs : what the browser remembers.
// Everything goes through src/kept.js, each name belongs to one file, and what older versions kept is still read.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const kept = new Map(), box = globalThis.localStorage = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: k => kept.delete(k) };
const { read, readData, write, refused, choice } = await import('../src/kept.js');
assert(write('who', 'lotus') && write('sound', { on: true }) && write('brightness', 80)); assert.deepEqual([...kept], [['wonderland:who', 'lotus'], ['wonderland:sound', '{"on":true}'], ['wonderland:brightness', '80']]);
assert.equal(read('who'), 'lotus'); assert.deepEqual(readData('sound'), { on: true }); assert.equal(read('gone'), null); assert.equal(readData('who'), null); write('who', null); assert(!kept.has('wonderland:who'));
const no = { getItem() { throw 1; }, setItem() { throw 1; } }; assert.equal(read('who', no), undefined); assert.equal(readData('who', no), null); assert.equal(write('who', 'daisy', no), false); assert(refused(/^who$/) && !refused(/^sky$/)); write('who', null); assert(!refused(/who/));
{ const all = new Map([['wonderland:snaps', 'x'.repeat(90)]]), full = { getItem: k => all.get(k) ?? null, removeItem: k => all.delete(k), setItem(k, v) { if ([...all].reduce((n, [q, w]) => n + (q === k ? 0 : w.length), v.length) > 100) throw 1; all.set(k, v); } }; assert(write('saved', 'y'.repeat(50), full), 'the small pictures make room'); assert(!all.has('wonderland:snaps')); assert(!write('chat', 'z'.repeat(80), full)); assert.equal(read('saved', full).length, 50); }
Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('refused'); } }); assert.equal(read('who'), undefined); assert.equal(write('who', 'x'), false); Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: box });

// Who is on the floor plan and whether the plan is folded were once kept under one name, and wiped each other out.
kept.set('wonderland:plan', 'nobody'); const plan = choice('faces', ['names', 'faces', 'nobody'], 'faces', undefined, 'plan'); assert.equal(plan.now, 'nobody');
plan.choose('names'); assert.equal(kept.get('wonderland:plan'), 'nobody'); assert.equal(choice('faces', ['names', 'faces', 'nobody'], 'faces', undefined, 'plan').now, 'names');
kept.clear(); kept.set('wonderland:plan', 'folded'); assert.equal(choice('faces', ['names', 'faces', 'nobody'], 'faces', undefined, 'plan').now, 'faces');

// One name, one file. And no other door to the storage.
const src = new URL('../src/', import.meta.url), owner = new Map(), READ = { who: 'main.js', poses: ['pose/page.js', 'pose/before/page.js', 'pose/more.js'] };      // READ: also looked at there, never written
for (const f of readdirSync(src, { recursive: true }).map(f => f.replaceAll('\\', '/')).filter(f => f.endsWith('.js') && f !== 'kept.js' && f !== 'shelf.js' && !/-(light|off)\.js$/.test(f))) {
  const code = readFileSync(new URL(f, src), 'utf8').replace(/^\s*\/\/.*$/gm, ''); assert(!/localStorage/.test(code), `${f} keeps things by itself: use src/kept.js`);
  if (!/from '[./]*\/(kept|looks|shelf)\.js'/.test(code)) continue;
  for (const [, how, name] of code.matchAll(/\b(read|stored|readData|write|choice|createLooks|shelf)\('([\w:-]+)'/g)) { if ([READ[name]].flat().includes(f)) { assert.notEqual(how, 'write'); continue; } assert(!owner.has(name) || owner.get(name) === f, `${name} is kept by ${owner.get(name)} and ${f}`); owner.set(name, f); }
}
const listed = readFileSync(new URL('kept.js', src), 'utf8'); for (const n of owner.keys()) if (!n.endsWith(':') && n !== 'wears:lumo') assert(new RegExp(`[ ,]${n}\\b`).test(listed), `add ${n} to the list in src/kept.js`);
assert(owner.size > 20); console.log(`kept: ${owner.size} names, one owner each`);
