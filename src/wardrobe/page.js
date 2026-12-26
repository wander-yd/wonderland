// The closet page of the menu: first who, then what. Everyone can wear everything in it, and each choice is kept.
// It also opens at the wardrobe in the dressing room upstairs.
import { OUTFITS } from './wearers.js';

const KEY = id => 'wonderland:wears:' + id, OWN = { wander: 'jacket', lotus: 'uniform', daisy: 'hoodie', metachan: 'dress', lumo: 'own' };
const picture = (who, id) => new URL(`./pictures/${who}-${id}.webp`, import.meta.url).href;
const kept = id => { try { return localStorage.getItem(KEY(id)); } catch { return null; } }, keep = (id, v) => { try { localStorage.setItem(KEY(id), v); } catch { /* storage is off */ } };

// The front of the wardrobe in the dressing room (layout.js).
export const byCloset = p => p.y > 2.9 && p.y < 3.4 && p.x > 12.6 && p.x < 13.75 && p.z > 5.4 && p.z < 7.4;

// people: [id, name, a promise of their home { wear(id), wears }, whether that home remembers the clothes itself]. who: () => the one you are.
export function addCloset({ menu, who, people }) {
  const homes = new Map(); let shown = null; const now = () => shown ?? (homes.has(who()) || people.some(p => p[0] === who()) ? who() : people[0][0]);
  for (const [id, , ready, own] of people) ready.then(async h => { homes.set(id, h); const v = own ? null : kept(id); if (v && v !== OWN[id] && OUTFITS[v]) await h.wear(v); menu.refresh(); }).catch(e => console.warn(`${id} keeps their own clothes:`, e));
  menu.add({ tab: 'closet', kind: 'pick', zh: '誰要換衣服', options: people.map(([id, zh]) => [id, zh]), get: now, set: id => { shown = id; } });
  for (const [id, zh, ready, own] of people) menu.add({
    tab: 'closet', kind: 'pictures', tall: true, zh: `${zh} 的衣服`, when: () => now() === id,
    options: [...(id === 'lumo' ? [{ id: 'own', zh: '不穿' }] : []), ...Object.entries(OUTFITS).map(([k, o]) => ({ id: k, zh: o.zh }))].map(o => ({ ...o, pic: picture(id, o.id) })),
    get: () => homes.get(id)?.wears ?? OWN[id], set: async v => { const h = await ready; await h.wear(v); if (!own) keep(id, v); },
  });
  return { open() { shown = null; menu.open(true); menu.show('closet'); } };
}
