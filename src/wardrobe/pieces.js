// 把一套衣服拆成單件，讓你混搭。
// The outfits taken apart. A figure can wear a whole outfit, or one piece in each slot: wear({ top: 'knit', bottom: 'uniform', shoes: 'coat' }).
// Where a slot stays empty, the plain clothes of under.js show.
import { OUTFITS } from './outfits.js';
import { BODIES } from './bodies.js';
import { sizesOf, held } from './resize.js';
import { tidyPaint } from './dye.js';

export const SLOTS = [['head', '頭飾'], ['neck', '頸飾'], ['outer', '外套'], ['top', '上衣'], ['bottom', '下身'], ['legs', '襪子'], ['legL', '左腿飾'], ['legR', '右腿飾'], ['shoes', '鞋子'], ['handL', '左手套'], ['handR', '右手套'], ['back', '翅膀']].map(([id, zh]) => ({ id, zh }));
// The slots somebody can fill: who has wings already gets no second pair.
export const slotsOf = who => SLOTS.filter(s => s.id !== 'back' || !BODIES[who]?.winged);
// Gloves and what is worn on the legs are chosen for each side.
// Read it again whenever it is shown: imported clothes come and go.
export const pieces = slot => Object.entries(OUTFITS).filter(([, o]) => o.slots?.[slot]).map(([id, o]) => ({ id, zh: o.slots[slot], slot, ...(o.own && { own: true, pic: o.pictures?.[slot] }), ...(o.also?.[slot] && { also: o.also[slot] }) }));
// What can be changed about a piece: [{ key, zh, min, max, step, plain }]. The values go into the choice: { bottom: 'uniform', size: { bottom: 1.2 } }. See resize.js.
export const sizes = (slot, id) => sizesOf(OUTFITS[id], slot);
// A choice made sound: only what exists, and nothing in a slot that another piece fills as well.
export function tidy(choice) {
  const out = {}; for (const { id: s } of SLOTS) { const id = choice?.[s]; if (id && OUTFITS[id]?.slots?.[s]) out[s] = id; }
  for (const s in out) for (const t of OUTFITS[out[s]]?.also?.[s] ?? []) delete out[t];
  const size = {}; for (const s of Object.keys(out)) { const all = sizes(s, out[s]); for (const { key } of all) { const v = held(all, key, choice.size?.[key]); if (v !== undefined) size[key] = v; } } const paint = tidyPaint(choice?.paint, Object.keys(out)); if (Object.keys(size).length) out.size = size; if (Object.keys(paint).length) out.paint = paint; return out;
}
// Clothes as they are kept between visits: the name of a whole outfit, or a choice of pieces as JSON. null: nothing that is in the closet.
export const note = what => typeof what === 'string' ? what : JSON.stringify(what);
export function recall(text) { if (!text) return null; if (text[0] !== '{') return Object.hasOwn(OUTFITS, text) && !OUTFITS[text].single ? text : null; try { return tidy(JSON.parse(text)); } catch { return null; } }
// Whether clothes or pictures that a player brought in are not in this browser (any more), so that recall() leaves them out.
export function missing(text) {
  if (!text) return false; if (text[0] !== '{') return /^mine-/.test(text) && !recall(text); const w = recall(text) ?? {};
  try { const { paint = {}, ...all } = JSON.parse(text); return Object.keys(all).some(k => /^mine-/.test(all[k]) && w[k] !== all[k]) || Object.keys(paint).some(k => /^print-/.test(paint[k]) && w.paint?.[k] !== paint[k]); } catch { return false; }
}
// The outfits that can be worn whole.
export const whole = () => Object.entries(OUTFITS).filter(([, o]) => !o.single).map(([id, o]) => ({ id, zh: o.zh }));
// What a whole outfit is made of, as a choice of pieces.
export const apart = id => tidy(Object.fromEntries(Object.keys(OUTFITS[id]?.slots ?? {}).map(s => [s, id])));
// The choice after putting one more piece on (or taking it off: id null). A one-piece takes the place of what it covers, and gives way to it.
export function change(choice, slot, id) {
  const out = { ...tidy(typeof choice === 'string' ? apart(choice) : choice) }; const { size, paint } = out; delete out.size; delete out.paint; if (id !== out[slot]) for (const own of [size, paint]) for (const key in own) if (key.split('.')[0] === slot) delete own[key]; delete out[slot]; if (!id) return tidy({ ...out, size, paint });
  for (const s in out) if (OUTFITS[out[s]].also?.[s]?.includes(slot)) delete out[s]; out[slot] = id; return tidy({ ...out, size, paint });
}
