// The player's library on this device, in the shape sync.js works with.
// Looks and clothes choices lie in localStorage, models and clothes with their files in IndexedDB (src/guest/store.js).
import { GONE } from './gone.js';

const BASE = 'wonderland:library', LOST = 'wonderland:library-before', PERSON = '[a-z][a-z0-9-]{0,40}';
// Only these are ever read or written, so an account can't reach the other settings of this device.
const KEYS = [new RegExp(`^look:${PERSON}$`), new RegExp(`^wears:${PERSON}$`), /^lotus-wears$/];

// files: { 'guest-': store, 'mine-': store }, by how the ids begin
export function openLocal({ store = globalThis.localStorage, files = {} } = {}) {
  const read = (k, or) => { try { return JSON.parse(store.getItem(k)) ?? or; } catch { return or; } };
  const isKey = id => KEYS.some(k => k.test(id)), shop = id => /^[a-z]+-[a-z0-9-]{1,60}$/.test(id) ? files[id.slice(0, id.indexOf('-') + 1)] : undefined;
  return {
    knows: id => isKey(id) || !!shop(id), hasFile: id => !isKey(id) && !!shop(id),
    async things() {
      const all = {};
      for (let i = 0; i < store.length; i++) { const k = store.key(i); if (k.startsWith('wonderland:') && isKey(k.slice(11))) all[k.slice(11)] = store.getItem(k); }
      for (const s of new Set(Object.values(files))) for (const { id, ...row } of await s.list()) if (shop(id) === s) all[id] = row;
      return all;
    },
    file: id => shop(id).file(id),
    // Returns whether it will still be here next time.
    async put(id, data, file) {
      if (isKey(id)) { if (typeof data !== 'string') return false; try { store.setItem('wonderland:' + id, data); return true; } catch { return false; } }
      if (file) { if (await shop(id).add({ ...data, id }, file)) return true; await shop(id).remove(id, false); return false; }
      await shop(id).change({ ...data, id }); return true;
    },
    async drop(id) { if (isKey(id)) store.removeItem('wonderland:' + id); else await shop(id).remove(id, false); },
    base: () => read(BASE, null), gone: () => read(GONE, []),
    // Both sides are the same now. A choice that gave way is kept once, in case it was the one the player wanted.
    agree(base, said, lost) {
      store.setItem(BASE, JSON.stringify(base)); const more = read(GONE, []).filter(id => !said.has(id)); if (more.length) store.setItem(GONE, JSON.stringify(more)); else store.removeItem(GONE);
      if (Object.keys(lost).length) store.setItem(LOST, JSON.stringify(lost));
    },
    forget() { for (const k of [BASE, GONE, LOST]) store.removeItem(k); },
  };
}
