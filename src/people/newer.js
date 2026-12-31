// 還在試的新樣子：同一位角色的另一個頭，在選單裏打開才會看到，原本的樣子不動。
// Looks that are still being tried: another head for somebody, on their own body. Everybody gets the usual one until they choose the new one, and may go back at any time.
// A head stands in a folder of its own without a person.js: head.json holds only the parts that take the place of the old ones, beside them their pictures.
// Once its look is accepted, the files move to the character's own folder and its line here goes.
//
//   newer.now('daisy')                      'old' or 'new'
//   newer.choose('daisy', 'new')            keeps it. Whoever calls it makes the figure again
//   newer.start('daisy')                    the new one for this visit, for ?new=daisy in the address
//   newer.hidden(look)                      whether a look from the character creator has a head of its own: then neither of the two is seen
//   await withHead('daisy', base, look)     puts the chosen head on the model base, or does nothing. Returns { blink, face } for the figure, or null
import { choice } from '../kept.js';
import { readModel } from '../model.js';

// 可以改：有新樣子的角色。zh 是選單裏的字，folder 是 src 裏放新頭的資料夾，lost 是舊的頭有哪些部分要拿掉。
export const NEWER = {
  daisy: { zh: 'Daisy 的臉和頭髮', folder: 'daisy-new', lost: ['face', 'ear', 'scalp', 'hair', 'braid', 'gold', 'silver'] },
};
export const LOOKS = [['old', '原本'], ['new', '新的']];
const kept = Object.fromEntries(Object.keys(NEWER).map(who => [who, choice('newer:' + who, LOOKS.map(([id]) => id), 'old')])), visit = new Set();
export const newer = {
  now: who => visit.has(who) ? 'new' : kept[who]?.now ?? 'old',
  choose(who, id) { visit.delete(who); kept[who].choose(id); },
  start(who) { if (NEWER[who]) visit.add(who); },
  hidden: look => Object.keys(look ?? {}).some(k => k === 'alone' || /^(hair|face|eyes|mouth|dye|skin)/.test(k)),
};
export async function withHead(who, base, look) {
  if (newer.now(who) !== 'new' || newer.hidden(look)) return null;
  const { folder, lost } = NEWER[who], head = await readModel(new URL(`../${folder}/head.json`, import.meta.url).href);
  base.parts = [...head.parts, ...base.parts.filter(p => !lost.includes(p.name))];
  return { face: folder, blink: { from: `../${folder}/face.webp`, to: `../${folder}/shut.webp` } };
}
