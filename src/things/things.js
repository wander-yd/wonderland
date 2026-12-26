// 屋裏可以用的東西：走近按 E 或右下角的按鈕，或直接點它。每樣東西一個檔案，清單在 all.js。
// The things in the house that can be used. Each one says once where it is, what using it is called and what happens; the key, the button in the corner and the pointer all come here.
//
//   A thing is a function of env that gives:
//     id
//     near()       what is within reach of the key right now, handed to the three below; null when nothing is
//     text(it)     what using it does now, in Chinese (src/words translates it)
//     icon         its picture on a touch screen (src/icons.js)
//     use(it)
//     spots()      what can be pointed at: [{ id, box: [x0, y0, z0, x1, y1, z1], it }], often from further away than the key reaches
//   env: { player, rest, menu, rooms, lamps, baths, fridge, tv, screen, wardrobe }
//
// A new thing: a file beside this one and a line in all.js. The first one in that list wins when several are near.
import { t } from '../words.js';
import { THINGS } from './all.js';

// button: the one in the corner. busy(): nothing is offered while a room changes.
export function createThings({ env, button, prompts, point, busy = () => false, done = () => {} }) {
  const all = THINGS.map(make => make(env)); let shown = '';
  const first = () => { for (const thing of all) { const it = thing.near(); if (it) return { thing, it }; } return null; };
  function use() { const f = first(); if (f) f.thing.use(f.it); }
  button.addEventListener('click', () => { use(); done(); });
  for (const { spots, text, use } of all) point.add(() => spots().map(({ it, ...spot }) => ({ ...spot, zh: text(it), use: () => use(it) })));
  return {
    all, use,
    again() { shown = ''; },                    // the button is filled in anew
    offer() {
      if (busy()) return; const f = first(), text = f ? t(f.thing.text(f.it)) : '';
      if (text === shown) return; shown = text; button.hidden = !text; if (text) { button.firstElementChild.textContent = text; prompts.pic(button.id, f.thing.icon); }
    },
  };
}
