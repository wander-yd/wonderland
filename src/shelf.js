// 一份存在瀏覽器裏的清單：姿勢、動作、新人物和存下的造型都用它。
// A list that this browser remembers, entry by entry: { v: 1, list: [{ id, ... }] }. For poses, motions, new people and saved looks.
//
//   const s = shelf('poses', made)     made(entry) => the entry made sound, or null when this version can't use it
//   s.list(), s.get(id), s.put({ id, ... }), s.remove(id), s.follow(f)      put and remove say whether it was kept; f runs after every change
//
// Another tab, or the sync between devices, may write the same list. So every change starts from what is stored now and touches one entry only.
// Entries that made() can't use stay stored, unseen: a newer version of the house may have made them.
import { read, write } from './kept.js';

export const newId = kind => `${kind}-${(globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36)).slice(0, 13)}`;
export function shelf(name, made) {
  let kept = [], list = []; const followers = new Set(), waiting = new Map();      // waiting: changes that could not be stored yet, id -> entry, or null when it was removed
  const apply = (all, id, x) => { const i = all.findIndex(y => y?.id === id); return i < 0 ? x ? [...all, x] : all : x ? all.with(i, x) : all.toSpliced(i, 1); };
  function load() {
    try { const text = read(name), d = text === null ? { list: [] } : JSON.parse(text); if (Array.isArray(d?.list)) kept = d.list; } catch { /* storage is off, or holds something else */ }
    for (const [id, x] of waiting) kept = apply(kept, id, x); list = kept.map(made).filter(Boolean);
  }
  const tell = () => { for (const f of followers) f(); };
  // Whether it could be stored. It works for this visit either way.
  function change(id, x) {
    waiting.set(id, x); load(); const ok = write(name, { v: 1, list: kept }); if (ok) waiting.clear();
    tell(); return ok;
  }
  globalThis.addEventListener?.('storage', e => { if (e.key === null || e.key === 'wonderland:' + name) { load(); tell(); } }); load();
  return { list: () => list, get: id => list.find(x => x.id === id), follow(f) { followers.add(f); return () => followers.delete(f); }, put: x => change(x.id, x), remove: id => change(id, null) };
}
