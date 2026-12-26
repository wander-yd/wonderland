// The clothes in the menu: a whole outfit at once, or piece by piece. Everyone can wear everything in it, and each choice is kept.
// It also opens at the wardrobe in the dressing room upstairs.
import { SLOTS, slotsOf, pieces, change, whole, note, recall } from './pieces.js';
import { addBrought, ready as brought } from './brought.js';

const KEY = id => 'wonderland:wears:' + id, OWN = { wander: 'jacket', lotus: 'uniform', daisy: 'hoodie', metachan: 'dress', lumo: 'own' };
const picture = (who, id) => new URL(`./pictures/${who}-${id}.webp`, import.meta.url).href, small = (slot, id) => new URL(`./pictures/pieces/${slot}-${id}.webp`, import.meta.url).href;
const NOTHING = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180"><rect width="180" height="180" fill="#e9e1d6"/><circle cx="90" cy="90" r="34" fill="none" stroke="#a79c90" stroke-width="6"/><path d="M66 114l48-48" stroke="#a79c90" stroke-width="6"/></svg>');
const kept = id => { try { return recall(localStorage.getItem(KEY(id))); } catch { return null; } }, keep = (id, v) => { try { localStorage.setItem(KEY(id), note(v)); } catch { /* storage is off */ } };

// The front of the wardrobe in the dressing room (layout.js).
export const byCloset = p => p.y > 2.9 && p.y < 3.4 && p.x > 12.6 && p.x < 13.75 && p.z > 5.4 && p.z < 7.4;

// people: [id, name, a promise of their home { wear(what), wears }, whether that home remembers the clothes itself]. who: () => the one you are.
// chosen: () => whose clothes to show, for a page that has its own row for that.
export function addCloset({ menu, tab = 'closet', who, chosen, people }) {
  const homes = new Map(); let shown = null, part = 'top'; const known = id => people.some(p => p[0] === id), now = () => { const id = chosen?.() ?? shown ?? who?.(); return known(id) ? id : people[0][0]; };
  for (const [id, , ready, own] of people) ready.then(async h => { homes.set(id, h); await brought; const v = own ? null : id === 'lumo' ? lumoKept() : kept(id); if (v && v !== OWN[id]) await h.wear(v); menu.refresh(); }).catch(e => console.warn(`${id} keeps their own clothes:`, e));
  const wears = id => homes.get(id)?.wears ?? OWN[id], put = async (id, what) => { const [, , ready, own] = people.find(p => p[0] === id), h = await ready; await h.wear(what); if (!own) keep(id, h.wears); };
  if (!chosen) menu.add({ tab, kind: 'pick', zh: '誰要換衣服', options: people.map(([id, zh]) => [id, zh]), get: now, set: id => { shown = id; } });
  for (const [id, zh] of people) menu.add({
    tab, kind: 'pictures', tall: true, zh: `${zh} 的衣服`, when: () => now() === id,
    options: () => [...(id === 'lumo' ? [{ id: 'own', zh: '不穿' }] : []), ...whole()].map(o => ({ ...o, pic: picture(id, o.id) })), get: () => wears(id), set: v => put(id, v),
  });
  // Piece by piece, for whoever is shown. Lumo only has whole sets.
  const apart = () => now() !== 'lumo', at = () => slotsOf(now()).some(s => s.id === part) ? part : 'top';
  menu.add({ tab, kind: 'pick', zh: '單件自由配搭', when: apart, options: () => slotsOf(now()).map(s => [s.id, s.zh]), get: () => at(), set: v => { part = v; } });
  for (const { id: slot, zh } of SLOTS) menu.add({
    tab, kind: 'pictures', small: true, zh, when: () => apart() && at() === slot, options: () => [{ id: '', zh: '不穿', pic: NOTHING }, ...pieces(slot).map(p => ({ id: p.id, zh: p.zh, own: p.own, pic: p.pic ?? small(slot, p.id) }))],
    get: () => change(wears(now()))[slot] ?? '', set: v => put(now(), change(wears(now()), slot, v || null)),
  });
  addBrought({ menu, tab, when: apart, now, get: wears, put, part: at, show: s => { part = s; }, homes: () => homes });
  return { open() { shown = null; menu.open(true); menu.show(tab); } };
}
const lumoKept = () => { try { const v = localStorage.getItem(KEY('lumo')); return v === 'own' ? null : recall(v); } catch { return null; } };
