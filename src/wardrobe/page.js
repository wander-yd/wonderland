// 選單裏選衣服的部分。
// The clothes in the menu: a whole outfit at once, or piece by piece. Everyone can wear everything in it, and each choice is kept.
// It also opens at the wardrobe in the dressing room upstairs.
import { t } from '../words.js';
import { SLOTS, slotsOf, pieces, sizes, change, tidy, whole, note, recall } from './pieces.js';
import { addPaint } from './paint-page.js';
import { ready as prints } from './own-prints.js';
import { addBrought, ready as brought } from './brought.js';
import { read as stored, write } from '../kept.js';
import { EVERYBODY, pictureOf } from '../people/all.js';
import { origin } from '../maker/made.js';

const OUTFIT = Object.fromEntries(EVERYBODY.map(p => [p.id, p.outfit])), own = id => OUTFIT[origin(id)];
const small = (slot, id) => new URL(`./pictures/pieces/${slot}-${id}.webp`, import.meta.url).href;
const NOTHING = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180"><rect width="180" height="180" fill="#e9e1d6"/><circle cx="90" cy="90" r="34" fill="none" stroke="#a79c90" stroke-width="6"/><path d="M66 114l48-48" stroke="#a79c90" stroke-width="6"/></svg>');
// The clothes somebody was left with, for a new person too. null takes them out of the browser.
export const kept = id => recall(stored('wears:' + id)), keep = (id, v) => write('wears:' + id, v && note(v));
// What somebody was last dressed in, once the clothes that players brought are there; null for their own. For a figure outside the house (src/desk).
export const wornBy = async id => { await brought; await prints; const v = kept(id); return v && v !== own(id) ? v : null; };

// The front of the wardrobe in the dressing room (layout.js).

// How a value reads: moved in cm, turned in degrees, all else a share.
const PLACE = /\.(up|side|front|turn|tilt|nod)$/, signed = v => (v > 0 ? '+' : '') + v, read = (key, v) => /\.(up|side|front)$/.test(key) ? t('{cm} 公分', { cm: signed(v) }) : /\.(turn|tilt|nod)$/.test(key) ? signed(v) + '°' : Math.round(v * 100) + '%';

// people: [id, name, a promise of their home { wear(what), wears }, whether that home remembers the clothes itself]. who: () => the one you are.
// changing(id, kind): called before clothes change, so that it can be undone; one pull at a slider is one kind. done(id): they are on.
// chosen: () => whose clothes to show (null: nobody's), for a page that has its own row for that. frame: see src/maker/frame.js; it pulls at a piece you wear yourself.
export function addCloset({ menu, who, chosen, people, frame, changing = () => {}, done = () => {} }) {
  const homes = new Map(), drafts = new Map(), late = new Map(); let shown = null, part = 'top', fine = false; const known = id => people.some(p => p[0] === id), now = () => { if (chosen) return chosen(); const id = shown ?? who?.(); return known(id) ? id : people[0][0]; };
  const join = ([id, , ready, self]) => ready.then(async h => { homes.set(id, h); await brought; await prints; const v = self ? null : id === 'lumo' ? lumoKept() : kept(id); if (v && v !== own(id)) await h.wear(v); menu.refresh(); }).catch(e => console.warn(`${id} keeps their own clothes:`, e)), dressed = people.map(join);
  // wanted: what they are putting on right now. The last wish counts.
  const wanted = new Map(), wears = id => drafts.get(id) ?? wanted.get(id) ?? homes.get(id)?.wears ?? own(id);
  async function dress(id, what) {
    const [, , ready, self] = people.find(p => p[0] === id); wanted.set(id, what);
    try {
      const h = await ready; await h.wear(what);
      // The figure may have been made anew meanwhile, in what the old one still wore: then it puts them on as well.
      const is = note(recall(note(what)) ?? what); for (let i = 0; i < 4 && wanted.get(id) === what && note(h.wears) !== is; i++) await h.wear(what); if (!self) keep(id, h.wears);
    } finally { if (wanted.get(id) === what) wanted.delete(id); done(id); }
  }
  const put = (id, what) => { if (note(what) !== note(wears(id))) changing(id, ''); drafts.delete(id); return dress(id, what); };
  if (!chosen) menu.add({ is: 'suits', kind: 'list', zh: '誰要換衣服', options: () => people.map(([id, zh]) => [id, zh]), get: now, set: id => { shown = id; } });
  // A page for a whole outfit, and one for each piece by itself. Lumo only has whole sets.
  const both = () => !!now() && now() !== 'lumo', apart = () => both();
  for (const [id] of people) menu.add({
    is: 'suits', kind: 'pictures', tall: true, zh: '整套', bare: true, when: () => now() === id,
    options: () => [...(id === 'lumo' ? [{ id: 'own', zh: '不穿' }] : []), ...whole()].map(o => ({ ...o, pic: pictureOf(id, o.id) })), get: () => wears(id), set: v => put(id, v),
  });
  // A new person: the pictures of the one they are built on.
  const guest = () => { const id = now(); return id && origin(id) !== id ? id : null; };
  menu.add({ is: 'suits', kind: 'pictures', tall: true, zh: '整套', bare: true, when: () => !!guest(), options: () => guest() ? whole().map(o => ({ ...o, pic: pictureOf(origin(guest()), o.id) })) : [], get: () => guest() && wears(guest()), set: v => put(now(), v) });
  const at = () => slotsOf(origin(now())).some(s => s.id === part) ? part : 'top';
  menu.add({ is: 'slot', kind: 'list', zh: '部位', when: apart, options: () => apart() ? slotsOf(origin(now())).map(s => [s.id, s.zh]) : [], get: () => apart() ? at() : null, set: v => { part = v; frame?.off(); } });
  for (const { id: slot, zh } of SLOTS) menu.add({
    is: 'pieces', kind: 'pictures', zh, bare: true, small: true, when: () => apart() && at() === slot, options: () => [{ id: '', zh: '不穿', pic: NOTHING }, ...pieces(slot).map(p => ({ id: p.id, zh: p.zh, own: p.own, pic: p.pic ?? small(slot, p.id) }))],
    get: () => change(wears(now()))[slot] ?? '', set(v) { const id = now(), next = change(wears(id), slot, v || null); return put(id, next); },
  });
  addBrought({ menu, when: apart, now, get: wears, put, part: at, show: s => { part = s; }, homes: () => homes });

  // The size and place of the piece in this slot. While a slider or the frame is pulled, the clothes follow a few times a second.
  const choice = () => change(wears(now())), able = () => { if (!apart()) return []; const id = choice()[at()]; return id ? sizes(at(), id) : []; }, value = s => choice().size?.[s.key] ?? s.plain;
  function set(values) {
    const id = now(), c = choice(); changing(id, Object.keys(values)[0].split('.')[0]); drafts.set(id, tidy({ ...c, size: { ...c.size, ...values } })); follow(id);
  }
  function follow(id) {
    if (late.has(id)) return;
    late.set(id, setTimeout(async () => { const what = drafts.get(id); try { if (what) await dress(id, what); } catch (e) { console.warn(e); } late.delete(id); if (drafts.get(id) === what) drafts.delete(id); else follow(id); menu.refresh(); }, 150));
  }
  const key = k => at() + (k === 'long' ? '' : '.' + k), one = k => able().find(s => s.key === key(k)), worn = () => homes.get(now())?.her;
  const pull = {
    get: k => value(one(k)), set(o) { set(Object.fromEntries(Object.entries(o).map(([k, v]) => [key(k), v]))); menu.refresh(); }, limits: one,
    // Round the piece as it is drawn now, in the frame of the figure.
    box() {
      const f = worn(), list = f?.closet.meshesOf(at()) ?? []; if (!list.length) return null; const p = f.at.head.clone(), min = p.clone().setScalar(9), max = p.clone().setScalar(-9);
      for (const m of list) { const I = m.geometry.index, step = Math.max(1, Math.floor(I.count * list.length / 300)); for (let i = 0; i < I.count; i += step) { m.getVertexPosition(I.getX(i), p); min.min(p); max.max(p); } } return { matrix: f.group.matrixWorld, min, max };
    },
  };
  // A whole outfit is drawn in one; taken apart it looks the same and each piece can be pulled.
  if (frame) menu.add({ is: 'pull-piece', kind: 'switch', zh: '用框直接拉這件衣服', when: () => now() === who?.() && able().length > 0, get: () => frame.on(pull), async set(on) { if (!on) return frame.off(); if (typeof wears(now()) === 'string') await put(now(), choice()); frame.show(pull); } });
  const kinds = new Map(); for (const { id: slot } of SLOTS) for (const p of pieces(slot)) for (const s of sizes(slot, p.id)) { const end = s.key.slice(slot.length); kinds.set(end + s.zh, [end, s.zh]); }
  const row = ([end, zh]) => { const mine = () => able().find(s => s.key === at() + end && s.zh === zh); menu.add({ is: PLACE.test(end) ? 'piece-place' : 'piece-size', kind: 'slider', zh, when: () => !!mine() && (fine || !PLACE.test(end)), range: () => { const { min, max, step } = mine(); return [min, max, step]; }, get: () => value(mine()), set: v => set({ [at() + end]: v }), show: () => read(end, value(mine())) }); };
  [...kinds.values()].filter(r => !PLACE.test(r[0])).forEach(row);
  menu.add({ is: 'piece-move', kind: 'switch', zh: '移動和旋轉這件', when: () => able().some(s => PLACE.test(s.key)), get: () => fine, set: v => { fine = v; } });
  [...kinds.values()].filter(r => PLACE.test(r[0])).forEach(row);
  menu.add({ is: 'piece-reset', kind: 'button', zh: '這件的大小和位置回到原本', when: () => able().some(s => value(s) !== s.plain), run: () => set(Object.fromEntries(able().map(s => [s.key, undefined]))) });
  addPaint({ menu, now, apart, choice, show: s => { part = s; frame?.off(); }, at, closet: () => homes.get(now())?.her?.closet, homes: () => homes, put, paint(values) { const id = now(), c = choice(), [k, more] = Object.keys(values); changing(id, !more && /\.(big|turn)$/.test(k) ? k : ''); drafts.set(id, tidy({ ...c, paint: { ...c.paint, ...values } })); follow(id); } });
  // dressed: everyone is here, in the clothes that were chosen last time.
  return { dressed, wears, put, get busy() { return wanted.size + drafts.size > 0; }, join, leave(id) { homes.delete(id); drafts.delete(id); }, dress(id, what) { drafts.delete(id); return dress(id, what); }, open() { menu.show('clothes'); menu.open(true); } };
}
const lumoKept = () => { const v = stored('wears:lumo'); return v === 'own' ? null : recall(v); };
