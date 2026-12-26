// 屋裏可以用的東西：面向它按 F 或右下角的按鈕，或直接點它。每樣東西一個檔案，清單在 all.js。
// The things in the house that can be used. Each one says once where it is, what using it is called and what happens; the key, the button in the corner and the pointer all come here.
//
//   A thing is a function of env that gives:
//     id
//     near(who)      what of it is within reach of their hands right now: [{ it, at: [x, y, z] }], empty when nothing is. at: where it is, to tell what somebody faces
//     text(it)       what using it does now, in Chinese (src/words translates it)
//     icon           its picture on a touch screen (src/icons.js)
//     use(it, who)
//     spots(who)     what can be pointed at: [{ id, box: [x0, y0, z0, x1, y1, z1], it }], often from further away than the hands reach
//   who: { id, you, body: { x, y, z, facing, vy }, rest: { seat, share, up } }. you is true for the player only; the residents of src/life have the same shape, so a thing never asks for the player.
//   env: { menu, rooms, lamps, baths, fridge, tv, screen, wardrobe }
//
// A new thing: a file beside this one and a line in all.js.
import { THINGS } from './all.js';

// you: the player, as a who. key: src/use.js. busy(): nothing is offered while a room changes.
export function createThings({ env, you, key, point, busy = () => false }) {
  const all = THINGS.map(make => make(env));
  const near = who => all.flatMap(thing => thing.near(who).map(({ it, at }) => ({ id: thing.id + ':' + (it?.id ?? it), at, zh: thing.text(it), icon: thing.icon, use: () => thing.use(it, who) })));
  key.add(() => busy() ? [] : near(you));
  for (const { spots, text, use } of all) point.add(() => spots(you).map(({ it, ...spot }) => ({ ...spot, zh: text(it), use: () => use(it, you) })));
  return { all, near };
}
