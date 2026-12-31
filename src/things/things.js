// 屋裏可以用的東西：面向它按 F 或右下角的按鈕，或直接點它。每樣東西一個檔案，清單在 all.js。
// The things in the house that can be used. Each one says once where it is, what using it is called and what happens; the key, the button in the corner and the pointer all come here.
//
//   A thing is a function of env that gives:
//     id
//     near(who)      what of it is within reach of their hands right now: [{ it, at: [x, y, z] }], empty when nothing is. at: where it is, to tell what somebody faces; work: see src/use.js
//     text(it)       what using it does now, in Chinese (src/words translates it)
//     icon           its picture on a touch screen (src/icons.js)
//     use(it, who, k)    k: at which of the points, when a hand touches several
//     reset()        puts it back the way it was at first (選單 > 房子 > 佈置 > 全部放回原位)
//     step(dt)       once a picture, for what goes on by itself
//     hand(it, who)  where a hand touches it: [x, y, z], or several such points for one after the other; nothing when it needs no hand. The hand goes there first and use() comes at the touch (touch.js)
//     stay           how many seconds the hand stays on it (or a function of it, as deep, grip and icon may be): for what it takes along, like a door. hand() then gives a list that is kept up to date
//     deep           from how many arms below the shoulder on they crouch for it, 1.95 unless it says so
//     grip           how far the fingers close on it, 0 to 1, for something small that the hand takes along
//     palm(it)       where the palm looks, 'up', 'down', 'in' or 'mouth'; nothing leaves the hand as it reaches
//     round(it)      what the fingers really close round on the way: see touch.js
//     walk(it)           from how far one goes to it first, when that is more than an arm and a step
//     two(it), side(it), stand(it)    what the other hand does, which one is the first, and where one stands: see touch.js
//     act(it)        the gesture for it when it isn't just reaching: 'blow'. holds(it, k): what is in the hand on the way to point k: 'log'
//     sound(it, k)   what is heard at the touch: a name in src/small-sounds.js
//     spots(who)     what can be pointed at: [{ id, box: [x0, y0, z0, x1, y1, z1], it, lit }] (lit: another box to light up), often from further away than the hands reach
//   who: { id, you, body: { x, y, z, facing, vy }, rest: { seat, share, up }, acts() }. acts: their gestures (src/life/acts.js), or nothing for who has no arms. you is true for the player only; the residents of src/life have the same shape, so a thing never asks for the player.
//   env: { menu, rooms, lamps, baths, taps, toilets, hearth, music, fridge, cupboards, curtains, stove, tv, screens, wardrobe, closet, snow, night }
//
// A new thing: a file beside this one and a line in all.js.
import { THINGS } from './all.js';
import { createTouch } from './touch.js';

// you: the player, as a who. key: src/use.js. busy(): nothing is offered while a room changes.
// heard(name, at): a small sound at a place.
export function createThings({ env, you, key, point, busy = () => false, heard = () => {} }) {
  const all = THINGS.map(make => make(env)), touch = createTouch();
  const of = (v, it) => typeof v === 'function' ? v(it) : v;
  const use = (thing, it, who) => { const to = thing.hand?.(it, who), points = !to?.length ? [] : typeof to[0] === 'number' ? [to] : to; touch.go(who, points, k => { const name = thing.sound?.(it, k); if (name) heard(name, points[k] ?? [who.body.x, who.body.y + 1, who.body.z]); thing.use(it, who, k); }, { act: thing.act?.(it), holds: k => thing.holds?.(it, k), stay: of(thing.stay, it), deep: of(thing.deep, it), grip: of(thing.grip, it), palm: () => thing.palm?.(it), round: () => thing.round?.(it), two: () => thing.two?.(it), side: thing.side?.(it) ?? null, stand: () => thing.stand?.(it), walk: thing.walk?.(it) }); };
  const near = who => all.flatMap(thing => thing.near(who).map(({ it, at, work }) => ({ work, id: thing.id + ':' + (it?.id ?? it), at, zh: thing.text(it), icon: it?.icon ?? of(thing.icon, it), hold: !!it?.hold, use: () => use(thing, it, who) })));
  key.add(() => busy() ? [] : near(you));
  for (const thing of all) point.add(() => thing.spots(you).map(({ it, ...spot }) => ({ ...spot, zh: thing.text(it), use: () => use(thing, it, you) })));
  // From a page of the menu: the thing itself, if it is within reach now. Says whether it was.
  const start = (id, more) => { const thing = all.find(q => q.id === id), [o] = busy() ? [] : thing.near(you); if (o) use(thing, { ...o.it, ...more }, you); return !!o; };
  return { all, near, use, start, touch, step(dt) { touch.step(dt); for (const thing of all) thing.step?.(dt, heard); }, reset() { for (const thing of all) thing.reset?.(); } };
}
