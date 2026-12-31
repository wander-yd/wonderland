// 你加進來的書：存在這個瀏覽器裏，記住每本看到哪裏，不會傳出去。
// The player's own books. The files stay in this browser (IndexedDB, src/guest/store.js) and are never sent anywhere.
//
//   const books = createBooks()
//   books.ready                      once the books of earlier visits are known
//   books.list()                     [{ id, title, author, share, href, progression, lastRead }], the one read or added last comes first
//   await books.add(files, at)       { rows, wrong: [[name, why]], kept }. at(name): this one is being opened. A file that is here already comes back as it is
//   await books.fresh()              looks again what is there: another tab may have added or removed a book
//   await books.open(row)            the open book, as openEpub gives it
//   books.note(row)                  keeps where somebody stopped: href, the chapter file, and progression, the share of it, as in the Reading App's own progress file
//   await books.remove(row)          gives a function that brings it back
import { openStore } from '../guest/store.js';
import { openEpub, BookError } from './epub.js';

const TRIAL = 'trial';
// The book that lies there from the start: old texts without copyright, in trial.json. The same shape as a real one.
async function trial() {
  const all = await (await fetch(new URL('./trial.json', import.meta.url))).json(), make = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });
  return { close() {}, toc: all.map(({ title }, i) => ({ label: title, href: String(i), id: '', deep: 0 })), chapters: all.map(({ title, by, lang, text }, i) => ({ href: String(i), size: text.join('').length, async content() { const e = document.createElement('div'); e.lang = lang; e.append(make('h2', title), make('h5', by), ...text.map(p => make('p', p))); return e; } })) };
}

export function createBooks({ open = () => openStore(undefined, 'wonderland-books'), look = openEpub, first = trial } = {}) {
  let store = null, rows = [], last = 0; const loose = new Set(), when = r => r.lastRead ? Date.parse(r.lastRead) : r.added;      // loose: only until the page closes
  const ready = (async () => { store = await open(); rows = await store.list(); if (!rows.some(r => r.id === TRIAL)) rows.unshift({ id: TRIAL, added: 0 }); })();
  return {
    ready, list: () => [...rows].sort((a, b) => when(b) - when(a)), own: row => row.id !== TRIAL,
    async fresh() {
      await ready; const there = new Map((await store.list()).map(r => [r.id, r])); rows = rows.filter(r => r.id === TRIAL || loose.has(r) || there.has(r.id));
      for (const [id, r] of there) { const mine = rows.find(q => q.id === id); if (!mine) rows.push(r); else if ((r.lastRead ?? '') > (mine.lastRead ?? '')) Object.assign(mine, r); }
    },
    async add(files, at = () => {}) {
      await ready; const news = [], wrong = []; let kept = true;
      for (const file of files) {
        at(file.name); const same = rows.find(r => r.name === file.name && r.bytes === file.size); if (same) { news.push(same); continue; }
        let b; try { b = await look(file); b.close(); } catch (e) { if (!(e instanceof BookError)) console.warn(e); wrong.push([file.name, e instanceof BookError ? e.message : null]); continue; }
        const row = { id: 'book-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), name: file.name, bytes: file.size, title: b.title, author: b.author, added: last = Math.max(Date.now(), last + 1) };
        const safe = await store.add(row, file); if (!safe) { loose.add(row); kept = false; } rows.push(row); news.push(row);
      }
      return { rows: news, wrong, kept };
    },
    async open(row) { await ready; return row.id === TRIAL ? first() : look(await store.file(row.id)); },
    note(row) { store?.change(row).catch(e => console.warn('Where you stopped was not kept:', e)); },
    async remove(row) {
      await ready; const file = await store.file(row.id).catch(() => null), at = rows.indexOf(row); if (at < 0) return null; rows.splice(at, 1); await store.remove(row.id);
      return file && (async () => { if (rows.includes(row)) return; rows.splice(Math.min(at, rows.length), 0, row); if (!await store.add(row, file)) loose.add(row); });
    },
  };
}
