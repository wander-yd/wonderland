// node tests/made.mjs : new people, saved looks, codes and undo, without drawing.
// What is kept can be read again, also what this version does not know; a code is read or refused, never half; and a new person has nothing of the one they are built on that is that one's own mark.
import assert from 'node:assert/strict';
import { kept } from './setup/plain.mjs';
const { made, saved, origin, addSaved, nameFrom, next, pack, unpack, carry, LONGEST } = await import('../src/maker/made.js'), { tidy } = await import('../src/maker/look.js'), { createHistory } = await import('../src/maker/history.js');
const { BASES } = await import('../src/maker/bases.js'), { HAIR, FACES, EYES, MOUTHS } = await import('../src/maker/heads.js'), { PEOPLE, person } = await import('../src/people/all.js'), { recall, missing, note } = await import('../src/wardrobe/pieces.js'), known = { bases: Object.keys(BASES), heads: { hair: HAIR, face: FACES, eyes: EYES, mouth: MOUTHS } };

// New people. Entries this version can't use stay in the browser, unseen.
kept.set('wonderland:made', JSON.stringify({ v: 1, list: [{ id: 'new-later', name: 'Later', from: 'somebody-new', extra: 1 }, { id: 'wander', name: 'Trick', from: 'lotus' }, null] }));
made.put({ id: 'new-1', name: '  小\n雨\u202e ', from: 'daisy', hat: 'red' }); assert.deepEqual(made.list(), [{ id: 'new-1', name: '小 雨', from: 'daisy', hat: 'red' }]); assert.equal(origin('new-1'), 'daisy'); assert.equal(origin('wander'), 'wander'); assert.equal(origin('guest-7'), 'guest-7');
const stored = () => JSON.parse(kept.get('wonderland:made')).list; assert.equal(stored().length, 4); assert.equal(stored()[0].extra, 1); made.remove('new-1'); assert.equal(stored().length, 3); made.put({ id: 'new-1', name: 'Rain', from: 'daisy' });
assert.equal(nameFrom('x'.repeat(99)).length, LONGEST); assert.equal(nameFrom(null), ''); assert.equal(nameFrom('👨‍👩‍👧 小雨'), '👨‍👩‍👧 小雨'); assert.equal(nameFrom('👨‍👩‍👧'.repeat(30)), '👨‍👩‍👧'.repeat(LONGEST)); assert.equal(next(n => 'P' + n, ['P1', 'P3']), 'P4');

// Their look is measured against the one they are built on: what is the same as theirs is no change.
assert.deepEqual(tidy('new-1', { hair: 'daisy', cm: person('daisy').cm, eyes: 'daisy', dye: '#112233' }, known), { dye: '#112233' }); assert.deepEqual(tidy('new-1', { hair: 'wander', face: 'lotus', eyes: 'daisy' }, known), { hair: 'wander', face: 'lotus', eyes: 'daisy' }); assert.deepEqual(tidy('new-9', { cm: 150 }, known), {});

// Saved looks: a part that is not here is left out when it is put on, and still there afterwards.
const s = addSaved('new-1', 'Out', { hair: 'made-tomorrow', cm: 150 }, '{"top":"knit"}'); saved.put({ ...saved.get(s.id), name: 'Outside' }); assert.equal(JSON.parse(kept.get('wonderland:saved')).list[0].look.hair, 'made-tomorrow'); assert.deepEqual(tidy('new-1', saved.get(s.id).look, known), { cm: 150 }); assert.deepEqual(recall(saved.get(s.id).wears), { top: 'knit' });

// As text and back, for everybody, in every kind of clothes. Anything else is refused.
const look = { v: 1, base: 'a', hair: 'twin', eyes: 'lotus', dye: '#d98aa8', cm: 160, 'hair.long': 1.2 };
for (const { id } of PEOPLE) for (const wears of ['uniform', note({ top: 'knit', bottom: 'uniform', size: { bottom: 1.2 } }), null]) { const text = pack({ name: '小雨 🌧', from: id, look, wears }); assert.match(text, /^WL1\.[\w-]+$/); assert.deepEqual(unpack(text), { name: '小雨 🌧', from: id, look, wears }); assert.deepEqual(unpack('  ' + text.replace(/(.{40})/g, '$1\n')), unpack(text), 'a mail may break the line'); }
{ const w = JSON.stringify({ top: 'knit', bottom: 'uniform', paint: { top: '#2f3f63', 'top.print': 'print-abc', 'top.big': 2, 'bottom.print': 'stars', 'bottom.ink': '#d795a8' } }), out = JSON.parse(unpack(pack({ name: 'A', from: 'lotus', look, wears: w })).wears); assert.deepEqual(out, { top: 'knit', bottom: 'uniform', paint: { top: '#2f3f63', 'bottom.print': 'stars', 'bottom.ink': '#d795a8' } }, 'own pictures stay out of the code'); }
assert(missing('{"top":"mine-abc"}') && missing('{"top":"knit","paint":{"top.print":"print-1"}}') && missing('mine-abc') && !missing('{"top":"knit","paint":{"top.print":"stars"}}') && !missing('knit') && !missing(null) && !missing('{'));
const good = pack({ name: 'A', from: 'lotus', look, wears: 'knit' }), raw = o => 'WL1.' + Buffer.from(JSON.stringify(o)).toString('base64url'); for (const bad of ['', null, 'hello', good.slice(0, -5), good.slice(4), 'WL2' + good.slice(3), 'WL1.' + 'A'.repeat(9000), raw({ n: 'A', f: 'nobody', l: {} }), raw({ n: 'A', f: 'lotus', l: [] }), raw({ f: '__proto__', l: {} }), raw(null), raw(7), raw('x')]) assert.equal(unpack(bad), null, String(bad).slice(0, 30));
assert.deepEqual(tidy('lotus', unpack(raw({ n: 'A', f: 'lotus', l: JSON.parse('{"__proto__":{"cm":150},"hair":"toString","cm":"170","skin":"url(x)"}') })).look, known), {}); assert.equal(({}).cm, undefined); for (const w of ['constructor', '__proto__', 'toString', '{"top":"constructor"}']) assert(['null', '{}'].includes(JSON.stringify(recall(w))), w);
// On a body built on somebody else the hair, face, skin and height come along.
assert.deepEqual(tidy('wander', carry({ dye: '#112233' }, 'lotus', 'wander'), known), { hair: 'lotus', face: 'lotus', skin: person('lotus').measures.head.skin, dye: '#112233', cm: 158 }); assert.deepEqual(carry(look, 'lotus', 'lotus'), look); assert.equal(carry(look, 'lotus', 'daisy').hair, 'twin');

// Undo. One pull at a slider is one step, a click always is; what changed nothing is none.
{ let at = 0; const state = { a: { n: 0 }, b: { n: 9 } }, h = createHistory({ now: id => state[id], put: (id, v) => { state[id] = v; }, clock: () => at }), set = (n, kind = '', ms = 100) => { at += ms; h.note('a', kind); state.a = { n }; };
  assert.deepEqual(h.can('a'), { undo: false, redo: false }); assert.equal(h.undo('a'), false); for (let i = 1; i <= 20; i++) set(i, 'cm'); set(30, 'cm', 2000); set(31); set(32); assert(h.undo('a')); assert.equal(state.a.n, 31); h.undo('a'); assert.equal(state.a.n, 30); h.undo('a'); assert.equal(state.a.n, 20); h.undo('a'); assert.equal(state.a.n, 0); assert.equal(h.undo('a'), false);
  for (let i = 0; i < 4; i++) assert(h.redo('a')); assert.equal(state.a.n, 32); assert.equal(h.redo('a'), false); h.undo('a'); set(50); assert.deepEqual(h.can('a'), { undo: true, redo: false }); h.note('a'); assert(h.undo('a')); assert.equal(state.a.n, 31, 'a change that was none is passed over'); assert.equal(state.b.n, 9); for (let i = 0; i < 200; i++) set(i + 100); let n = 0; while (h.undo('a')) n++; assert.equal(n, 60); h.forget('a'); assert(!h.can('a').redo); }

// A new person has everything of the one they are built on but what is that one's own mark, and no line drawn round something that is not there.
const names = o => { const l = new Set(); o.group.traverse(m => { if (m.isSkinnedMesh) l.add(m.name); }); return l; }, lines = o => o.group.getObjectByName('ink').geometry.index.count;
for (const p of PEOPLE) {
  const mark = p.measures.mark ?? [], own = await p.make(() => 0, 1, { shape: {} }), alone = await p.make(() => 0, 1, { shape: { alone: true } }), had = names(own), has = names(alone); for (const m of mark) assert(had.has(m), `${p.id} has no part called ${m}`);
  assert.deepEqual([...had].filter(n => !has.has(n)), mark); assert(mark.length ? lines(alone) < lines(own) : lines(alone) === lines(own)); for (const o of [alone, await p.make(() => 0, 1, { shape: { alone: true, cm: 150, base: 'b' } })]) { for (const m of mark) assert(!names(o).has(m)); assert(await o.wear('knit')); for (let i = 0; i < 20; i++) o.update(1 / 60); }
}
console.log('made: new people, saved looks, codes and undo');
