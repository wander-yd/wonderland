// Keeps uploaded models in this browser (IndexedDB) so they are there next time. Nothing is sent anywhere.
// The files lie apart from what is known about them, so a new height does not write a large file again.
import { gone } from '../library/gone.js';

const NAME = 'wonderland-guests', wait = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => no(r.error); });

export async function openStore(factory = globalThis.indexedDB) {
  const spare = new Map(); let db = null;                             // spare: only until the page closes, when the browser keeps nothing
  try { const r = factory.open(NAME, 1); r.onupgradeneeded = () => { r.result.createObjectStore('rows', { keyPath: 'id' }); r.result.createObjectStore('files'); }; db = await wait(r); } catch { /* storage is off */ }
  const run = (mode, f) => new Promise((ok, no) => { const t = db.transaction(['rows', 'files'], mode), r = f(t.objectStore('rows'), t.objectStore('files')); t.oncomplete = () => ok(r?.result); t.onabort = t.onerror = () => no(t.error); });
  return {
    // What is known about each model, oldest first.
    async list() { const all = db ? await run('readonly', rows => rows.getAll()).catch(() => []) : []; return all.sort((a, b) => a.added - b.added); },
    async file(id) { const f = spare.get(id) ?? (db && await run('readonly', (rows, files) => files.get(id))); if (!f) throw new Error('The file of ' + id + ' is gone'); return f; },
    // Returns whether it will still be here next time.
    async add(row, file) { if (db) try { await run('readwrite', (rows, files) => { files.put(file, row.id); return rows.put(row); }); navigator.storage?.persist?.().catch(() => {}); return true; } catch { /* no room left */ } spare.set(row.id, file); return false; },
    async change(row) { if (db && !spare.has(row.id)) await run('readwrite', rows => rows.put({ ...row })); },
    // chosen: the player deleted it, so it goes from their account too (src/library/).
    async remove(id, chosen = true) { if (chosen) gone(id); if (!spare.delete(id) && db) await run('readwrite', (rows, files) => { files.delete(id); return rows.delete(id); }); },
  };
}
