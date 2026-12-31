// 把上傳的模型和衣服存在這個瀏覽器裏，不會傳出去。
// Keeps uploaded models and clothes in this browser (IndexedDB) so they are there next time. Nothing is sent anywhere.
// The files lie apart from what is known about them, so a new height does not write a large file again.
const wait = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => no(r.error); });

const idb = () => { try { return globalThis.indexedDB; } catch { return null; } };      // where storage is refused, even asking for it may throw
// name: one database for models, one for clothes. made: also a place for what is worked out from the files, which can always be made again.
// What found no room and is gone when the page closes, in whichever database.
export const unsaved = new Set();
export async function openStore(factory = idb(), name = 'wonderland-guests', made = false) {
  const spare = new Map(); let db = null;                             // spare: only until the page closes, when the browser keeps nothing
  try { const r = factory.open(name, 1); r.onupgradeneeded = () => { r.result.createObjectStore('rows', { keyPath: 'id' }); r.result.createObjectStore('files'); if (made) r.result.createObjectStore('made'); }; db = await wait(r); } catch { /* storage is off */ }
  const run = (mode, f) => new Promise((ok, no) => { const t = db.transaction(['rows', 'files'], mode), r = f(t.objectStore('rows'), t.objectStore('files')); t.oncomplete = () => ok(r?.result); t.onabort = t.onerror = () => no(t.error); });
  const notes = new Map(), note = (mode, f) => new Promise((ok, no) => { const t = db.transaction('made', mode), r = f(t.objectStore('made')); t.oncomplete = () => ok(r.result); t.onabort = t.onerror = () => no(t.error); });
  return {
    ...(made && {
      async made(id) { return notes.get(id) ?? (db ? await note('readonly', m => m.get(id)).catch(() => undefined) : undefined); },
      async make(id, what) { notes.set(id, what); if (db && !spare.has(id)) await note('readwrite', m => m.put(what, id)).catch(() => {}); },
      async forget(id) { notes.delete(id); if (db) await note('readwrite', m => m.delete(id)).catch(() => {}); },
    }),
    // What is known about each model, oldest first.
    async list() { const all = db ? await run('readonly', rows => rows.getAll()).catch(() => []) : []; return all.sort((a, b) => a.added - b.added); },
    // The same, but it says so when the browser can't tell: for a backup, where nothing must be missing unseen.
    async all() { if (!db) throw new Error('nothing can be kept here: ' + name); return run('readonly', rows => rows.getAll()); },
    async file(id) { const f = spare.get(id) ?? (db && await run('readonly', (rows, files) => files.get(id))); if (!f) throw new Error('The file of ' + id + ' is gone'); return f; },
    // Returns whether it will still be here next time.
    async add(row, file) { if (db) try { await run('readwrite', (rows, files) => { files.put(file, row.id); return rows.put(row); }); navigator.storage?.persist?.().catch(() => {}); return true; } catch { /* no room left */ } spare.set(row.id, file); unsaved.add(row.id); return false; },
    async change(row) { if (db && !spare.has(row.id)) await run('readwrite', rows => { const was = rows.get(row.id); was.onsuccess = () => { if (was.result) rows.put({ ...row }); }; }); },      // taken away in another tab, it stays away
    async remove(id) { unsaved.delete(id); if (!spare.delete(id) && db) await run('readwrite', (rows, files) => { files.delete(id); return rows.delete(id); }); },
  };
}
