// The outfits taken apart. A figure can wear a whole outfit, or one piece in each slot: wear({ top: 'knit', bottom: 'uniform', shoes: 'coat' }).
// Where a slot stays empty, the plain clothes of under.js show.
import { OUTFITS } from './outfits.js';

export const SLOTS = [['head', '頭飾'], ['neck', '頸飾'], ['outer', '外套'], ['top', '上衣'], ['bottom', '下身'], ['legs', '襪子'], ['shoes', '鞋子'], ['hands', '手套'], ['back', '翅膀']].map(([id, zh]) => ({ id, zh }));
// Read it again whenever it is shown: imported clothes come and go.
export const pieces = slot => Object.entries(OUTFITS).filter(([, o]) => o.slots?.[slot]).map(([id, o]) => ({ id, zh: o.slots[slot], slot, ...(o.also?.[slot] && { also: o.also[slot] }) }));
// A choice made sound: only what exists, and nothing in a slot that another piece fills as well.
export function tidy(choice) {
  const out = {}; for (const { id: s } of SLOTS) { const id = choice?.[s]; if (id && OUTFITS[id]?.slots?.[s]) out[s] = id; }
  for (const s in out) for (const t of OUTFITS[out[s]].also?.[s] ?? []) delete out[t]; return out;
}
// What a whole outfit is made of, as a choice of pieces.
export const apart = id => tidy(Object.fromEntries(Object.keys(OUTFITS[id]?.slots ?? {}).map(s => [s, id])));
// The choice after putting one more piece on (or taking it off: id null). A one-piece takes the place of what it covers, and gives way to it.
export function change(choice, slot, id) {
  const out = { ...tidy(typeof choice === 'string' ? apart(choice) : choice) }; delete out[slot]; if (!id) return out;
  for (const s in out) if (OUTFITS[out[s]].also?.[s]?.includes(slot)) delete out[s]; out[slot] = id; return tidy(out);
}
