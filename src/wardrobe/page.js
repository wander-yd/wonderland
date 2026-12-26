// 選單裏選衣服的部分。
// The clothes in the menu: a whole outfit at once, or piece by piece. Everyone can wear everything in it, and each choice is kept.
// It also opens at the wardrobe in the dressing room upstairs.
import { t } from '../words.js';
import { SLOTS, slotsOf, pieces, sizes, change, tidy, whole, note, recall } from './pieces.js';
import { addBrought, ready as brought } from './brought.js';

const KEY = id => 'wonderland:wears:' + id, OWN = { wander: 'jacket', lotus: 'uniform', daisy: 'hoodie', metachan: 'dress', lumo: 'own' };
const picture = (who, id) => new URL(`./pictures/${who}-${id}.webp`, import.meta.url).href, small = (slot, id) => new URL(`./pictures/pieces/${slot}-${id}.webp`, import.meta.url).href;
const NOTHING = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180"><rect width="180" height="180" fill="#e9e1d6"/><circle cx="90" cy="90" r="34" fill="none" stroke="#a79c90" stroke-width="6"/><path d="M66 114l48-48" stroke="#a79c90" stroke-width="6"/></svg>');
const kept = id => { try { return recall(localStorage.getItem(KEY(id))); } catch { return null; } }, keep = (id, v) => { try { localStorage.setItem(KEY(id), note(v)); } catch { /* storage is off */ } };

// The front of the wardrobe in the dressing room (layout.js).
export const byCloset = p => p.y > 2.9 && p.y < 3.4 && p.x > 12.6 && p.x < 13.75 && p.z > 5.4 && p.z < 7.4;

// How a value reads: moved in cm, turned in degrees, all else a share.
const PLACE = /\.(up|side|front|turn|tilt|nod)$/, signed = v => (v > 0 ? '+' : '') + v, read = (key, v) => /\.(up|side|front)$/.test(key) ? t('{cm} 公分', { cm: signed(v) }) : /\.(turn|tilt|nod)$/.test(key) ? signed(v) + '°' : Math.round(v * 100) + '%';

// people: [id, name, a promise of their home { wear(what), wears }, whether that home remembers the clothes itself]. who: () => the one you are.
// chosen: () => whose clothes to show (null: nobody's), for a page that has its own row for that. frame: see src/maker/frame.js; it pulls at a piece you wear yourself.
export function addCloset({ menu, tab = 'closet', who, chosen, people, frame }) {
  const homes = new Map(), drafts = new Map(), late = new Map(); let shown = null, part = 'top', fine = false, way = null; const known = id => people.some(p => p[0] === id), now = () => { if (chosen) return chosen(); const id = shown ?? who?.(); return known(id) ? id : people[0][0]; };
  const dressed = people.map(([id, , ready, own]) => ready.then(async h => { homes.set(id, h); await brought; const v = own ? null : id === 'lumo' ? lumoKept() : kept(id); if (v && v !== OWN[id]) await h.wear(v); menu.refresh(); }).catch(e => console.warn(`${id} keeps their own clothes:`, e)));
  const wears = id => drafts.get(id) ?? homes.get(id)?.wears ?? OWN[id], put = async (id, what) => { const [, , ready, own] = people.find(p => p[0] === id), h = await ready; await h.wear(what); if (!own) keep(id, h.wears); };
  if (!chosen) menu.add({ tab, kind: 'pick', zh: '誰要換衣服', options: people.map(([id, zh]) => [id, zh]), get: now, set: id => { shown = id; } });
  // A whole outfit, or piece by piece. Lumo only has whole sets.
  const both = () => !!now() && now() !== 'lumo', how = () => way ?? (typeof wears(now()) === 'object' ? 'pieces' : 'whole'), apart = () => both() && how() === 'pieces';
  menu.add({ tab, kind: 'pick', zh: '怎麼穿', when: both, options: [['whole', '整套'], ['pieces', '單件']], get: how, set: v => { way = v; frame?.off(); } });
  for (const [id, zh] of people) menu.add({
    tab, kind: 'pictures', tall: true, zh: `${zh} 的衣服`, when: () => now() === id && !apart(),
    options: () => [...(id === 'lumo' ? [{ id: 'own', zh: '不穿' }] : []), ...whole()].map(o => ({ ...o, pic: picture(id, o.id) })), get: () => wears(id), set: v => { drafts.delete(id); return put(id, v); },
  });
  const at = () => slotsOf(now()).some(s => s.id === part) ? part : 'top';
  menu.add({ tab, kind: 'pick', strip: true, zh: '單件自由配搭', when: apart, options: () => apart() ? slotsOf(now()).map(s => [s.id, s.zh]) : [], get: () => apart() ? at() : null, set: v => { part = v; frame?.off(); } });
  for (const { id: slot, zh } of SLOTS) menu.add({
    tab, kind: 'pictures', zh, small: true, when: () => apart() && at() === slot, options: () => [{ id: '', zh: '不穿', pic: NOTHING }, ...pieces(slot).map(p => ({ id: p.id, zh: p.zh, own: p.own, pic: p.pic ?? small(slot, p.id) }))],
    get: () => change(wears(now()))[slot] ?? '', set(v) { const id = now(), next = change(wears(id), slot, v || null); drafts.delete(id); return put(id, next); },
  });
  addBrought({ menu, tab, when: apart, now, get: wears, put, part: at, show: s => { part = s; }, homes: () => homes });

  // The size and place of the piece in this slot. While a slider or the frame is pulled, the clothes follow a few times a second.
  const choice = () => change(wears(now())), able = () => { if (!apart()) return []; const id = choice()[at()]; return id ? sizes(at(), id) : []; }, value = s => choice().size?.[s.key] ?? s.plain;
  function set(values) {
    const id = now(), c = choice(); drafts.set(id, tidy({ ...c, size: { ...c.size, ...values } })); follow(id);
  }
  function follow(id) {
    if (late.has(id)) return;
    late.set(id, setTimeout(async () => { const what = drafts.get(id); try { if (what) await put(id, what); } catch (e) { console.warn(e); } late.delete(id); if (drafts.get(id) === what) drafts.delete(id); else follow(id); menu.refresh(); }, 150));
  }
  const key = k => at() + (k === 'long' ? '' : '.' + k), one = k => able().find(s => s.key === key(k)), worn = () => homes.get(now())?.her ?? homes.get(now())?.him;
  const pull = {
    get: k => value(one(k)), set(o) { set(Object.fromEntries(Object.entries(o).map(([k, v]) => [key(k), v]))); menu.refresh(); }, limits: one,
    // Round the piece as it is drawn now, in the frame of the figure.
    box() {
      const f = worn(), list = f?.closet.meshesOf(at()) ?? []; if (!list.length) return null; const p = f.at.head.clone(), min = p.clone().setScalar(9), max = p.clone().setScalar(-9);
      for (const m of list) { const I = m.geometry.index, step = Math.max(1, Math.floor(I.count * list.length / 300)); for (let i = 0; i < I.count; i += step) { m.getVertexPosition(I.getX(i), p); min.min(p); max.max(p); } } return { matrix: f.group.matrixWorld, min, max };
    },
  };
  // A whole outfit is drawn in one; taken apart it looks the same and each piece can be pulled.
  if (frame) menu.add({ tab, kind: 'switch', zh: '用框直接拉這件衣服', when: () => now() === who?.() && able().length > 0, get: () => frame.on(pull), async set(on) { if (!on) return frame.off(); if (typeof wears(now()) === 'string') await put(now(), choice()); frame.show(pull); } });
  const kinds = new Map(); for (const { id: slot } of SLOTS) for (const p of pieces(slot)) for (const s of sizes(slot, p.id)) { const end = s.key.slice(slot.length); kinds.set(end + s.zh, [end, s.zh]); }
  const row = ([end, zh]) => { const mine = () => able().find(s => s.key === at() + end && s.zh === zh); menu.add({ tab, kind: 'slider', zh, when: () => !!mine() && (fine || !PLACE.test(end)), range: () => { const { min, max, step } = mine(); return [min, max, step]; }, get: () => value(mine()), set: v => set({ [at() + end]: v }), show: () => read(end, value(mine())) }); };
  [...kinds.values()].filter(r => !PLACE.test(r[0])).forEach(row);
  menu.add({ tab, kind: 'switch', zh: '移動和旋轉這件', when: () => able().some(s => PLACE.test(s.key)), get: () => fine, set: v => { fine = v; } });
  [...kinds.values()].filter(r => PLACE.test(r[0])).forEach(row);
  menu.add({ tab, kind: 'button', zh: '這件的大小和位置回到原本', when: () => able().some(s => value(s) !== s.plain), run: () => set(Object.fromEntries(able().map(s => [s.key, undefined]))) });
  // dressed: everyone is here, in the clothes that were chosen last time.
  return { dressed, open() { shown = null; menu.open(true); menu.show(tab); } };
}
const lumoKept = () => { try { const v = localStorage.getItem(KEY('lumo')); return v === 'own' ? null : recall(v); } catch { return null; } };
