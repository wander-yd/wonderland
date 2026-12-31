// node tests/reading.mjs : your own books: kept in the browser, never twice, with their place, back again when removed by mistake; and the books on the low table open them.
import assert from 'node:assert/strict';
import './setup/bare.mjs';
const { createBooks } = await import('../src/reading/books.js'), { BookError } = await import('../src/reading/epub.js'), { default: makeBook } = await import('../src/things/book.js');

const rows = [], files = new Map(), kept = [], store = { list: async () => [...rows], file: async id => files.get(id), add: async (row, f) => { rows.push(row); files.set(row.id, f); return true; }, change: async row => { kept.push(row.progression); }, remove: async id => { rows.splice(rows.findIndex(r => r.id === id), 1); files.delete(id); } };
const look = async f => { if (/bad/.test(f.name)) throw new BookError('這個檔案不是 EPUB'); if (/odd/.test(f.name)) throw new TypeError('x'); return { title: f.name[0], author: 'A', close() {} }; }, make = () => createBooks({ open: async () => store, look, first: async () => 'trial' }), warn = console.warn; console.warn = () => {};
const books = make(); await books.ready; const [old] = books.list(); assert.equal(books.list().length, 1); assert(!books.own(old)); assert.equal(await books.open(old), 'trial');
const a = new File(['a'], 'a.epub'), got = await books.add([a, new File(['x'], 'bad.epub'), new File(['x'], 'odd.epub'), new File(['bb'], 'b.epub'), a]); console.warn = warn;
assert.equal(got.rows.length, 3); assert.equal(got.rows[0], got.rows[2], 'the same file comes in twice'); assert.deepEqual(got.wrong.map(([n, why]) => [n, !!why]), [['bad.epub', true], ['odd.epub', false]]); assert.equal(got.kept, true); assert.equal(rows.length, 2, 'a file that is no book was kept');
const [one] = got.rows; Object.assign(one, { href: 'c.xhtml', progression: 0.4 }); books.note(one); assert.deepEqual(kept, [0.4]); assert.deepEqual((await (async () => { const b = make(); await b.ready; return b.list(); })()).map(r => r.title), ['b', 'a', undefined]);
const back = await books.remove(one); assert.equal(await books.remove(one), null, 'removed twice'); assert.equal(books.list().length, 2); assert.equal(files.size, 1); await back(); await back(); assert.deepEqual(books.list().map(r => r.title), ['b', 'a', undefined]); assert.equal(files.get(one.id), a);

// The books on the table: near them with F, from a seat with a click only, and nobody but you opens your shelf.
let opened = 0; const thing = makeBook({ reading: { open() { opened++; } } }), body = { x: 9.9, y: 0, z: 7.4 }, rest = { seat: null };
assert.equal(thing.near({ body, rest }).length, 1); assert.equal(thing.near({ body: { ...body, y: 3 }, rest }).length, 0); assert.equal(thing.near({ body: { ...body, x: 12 }, rest }).length, 0); assert.equal(thing.near({ body, rest: { seat: {} } }).length, 0, 'F means getting up there');
assert.equal(thing.spots({ body, rest: { seat: {} } }).length, 1); assert.equal(thing.hand('book', { rest: { seat: {} } }), null); thing.use('book', { you: true }); thing.use('book', {}); assert.equal(opened, 1);
const on = { you: true, rest, body: { ...body } }; assert(thing.hand('book', on)); on.body.wx = 2; thing.use('book', on); assert.equal(opened, 1, 'it opens in the face of somebody who walks off'); assert.equal(thing.hand('book', on), null); thing.use('book', on); assert.equal(opened, 2, 'in passing it opens at once');
// Another tab: what it removed goes here too, what it added comes in.
rows.splice(rows.findIndex(r => r.id === one.id), 1); rows.push({ id: 'z', title: 'z', added: 1 }); await books.fresh(); assert.deepEqual(books.list().map(r => r.title), ['b', 'z', undefined]);
console.log('reading: books kept, opened and brought back; the table offers them');
