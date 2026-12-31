// 還在試的新頭：同一位角色的另一個頭，身體和衣服不動。選了「新的」才會看到。
// A new head for somebody, on their own body, while it is being tried. Which of the two is shown: `versions` in their person.js and src/maker/version.js.
// The head stands in a folder of its own without a person.js: head.json holds only the parts that take the place of the old ones, beside them their pictures.
// Once its look is accepted, the files move to the character's own folder and its line here goes.
//
//   noChoice('daisy', look)                 whether a look from the character creator has a head of its own: then neither of the two is seen
//   await withHead(person, base, look)      puts the chosen head on the model base, or does nothing. Returns { blink, face } for the figure, or null
import { versionOf } from '../maker/version.js';
import { readModel } from '../model.js';

// 可以改：有新頭的角色。folder 是 src 裏放新頭的資料夾，lost 是舊的頭有哪些部分要拿掉。
export const NEWER = {
  daisy: { folder: 'daisy-new', lost: ['face', 'ear', 'scalp', 'hair', 'braid', 'gold', 'silver'] },
};
const ownHead = look => Object.keys(look ?? {}).some(k => k === 'alone' || /^(hair|face|eyes|mouth|dye|skin)/.test(k));
export const noChoice = (who, look) => !!NEWER[who] && ownHead(look);
export async function withHead(person, base, look) {
  const { folder, lost } = NEWER[person.id]; if (versionOf(person) !== 'new' || ownHead(look)) return null;
  const head = await readModel(new URL(`../${folder}/head.json`, import.meta.url).href);
  base.parts = [...head.parts, ...base.parts.filter(p => !lost.includes(p.name))];
  return { face: folder, blink: { from: `../${folder}/face.webp`, to: `../${folder}/shut.webp` } };
}
