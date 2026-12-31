// 記在這個瀏覽器裏的東西：讀和寫都經過這裏。
// What this browser remembers. Everything that is kept goes through here, so that a browser that refuses to keep things never stops the house,
// and nobody uses a name that is taken: tests/kept.mjs checks that each name belongs to one file.
//
//   read(name)          the text, null when there is none, undefined when storage is off
//   readData(name)      what was written as data, or null when it is missing or broken
//   write(name, value)  text as it is, anything else as data; null takes it away. Says whether it was kept. A full browser first lets go of SPARE.
//   hush()              from now until the page is opened anew nothing is written: what came out of a backup must not be overwritten by what is still on the screen
//   refused(test)       whether something is not kept as it is now, among the names that pass
//
// The names below are what players' browsers already hold. Never rename one: what was kept under it would be lost.
//   v1 where you were · who · quality · pace (the step of the automatic mode that suits this device) · outdoors (new: winter, autumn or plain) · grain (of stone and bark outside) · stars (usual or real) · lanterns (plain or new) · brightness · buttons · sound · sky · decor · lamps-off · painting · baths · tv · hint · language · later (news) · odd (the button for faults) · turn (which way up the screen stays) · life (habits) · live (capture) · poses · motions
//   chat (tags, who speaks) · chat-lines (what was said) · voices (whether lines are read aloud, whose voice is whose and how it sounds)
//   snow (balls and snowmen outside) · hills (heaped snow, a snow house, where the shovel stands) · lids (of the toilets) · hearth (whether the fire burns, how much wood) · cupboards (which ones of the kitchen stand open) · curtains (which ones are drawn) · little (small things in the rooms: how far each one is) · cutting (how the knife follows the hand) · carry (cups, books and fruit that stand somewhere else)
//   reading (letters and paper of the open book; the books themselves are in IndexedDB)
//   sides (choices of this device and of a backup that differ, to go back and forth) · came (what a backup brought, only until the page has said so: sessionStorage)
//   discs (the videos that were on the television, how far you saw each, which one is in)
//   pins (your own four on the first page of the menu)
//   keys (which set, and the player's own) · floor-sit (how you sit on the floor)
//   heads · plan (floor plan open or folded) · faces (who is on it) · <who>-sits · metachan-wings · wears:<who> · lotus-wears · look:<who> · version:<who> (the old or the new model, while a new one is being tried) · made (new people) · saved (looks) · quilt (whether you cover yourself in bed) · turns-over (whether those who live here turn over in bed) · snaps (small pictures of both, not worth syncing) · lotus-room, daisy-room, metachan-room, game-room, bedroom
const FRONT = 'wonderland:', place = store => store ?? globalThis.localStorage;
export const read = (name, store) => { try { return place(store).getItem(FRONT + name); } catch { return undefined; } };
export const readData = (name, store) => { try { return JSON.parse(read(name, store) ?? null); } catch { return null; } };
// What can be made again at any time.
const SPARE = ['snaps'], not = new Set(); let hushed = false;
export const hush = () => { hushed = true; };
export function write(name, value, store) {
  if (hushed && !store) return true;
  const put = () => { const s = place(store); if (value === null) s.removeItem(FRONT + name); else s.setItem(FRONT + name, typeof value === 'string' ? value : JSON.stringify(value)); not.delete(name); return true; };
  try { return put(); } catch { try { const s = place(store); for (const n of SPARE) s.removeItem(FRONT + n); return put(); } catch { not.add(name); return false; } }
}
// How many names hold something that is not kept.
export const missing = () => not.size;
export const refused = test => [...not].some(n => test.test(n));
// All that is kept, as text: { name: text }, without the names in `not`. For src/odd.js.
export function everything(not = [], store) { const out = {}; try { const s = place(store); for (let i = 0; i < s.length; i++) { const k = s.key(i); if (k?.startsWith(FRONT) && !not.includes(k.slice(FRONT.length))) out[k.slice(FRONT.length)] = s.getItem(k); } } catch {} return out; }
// One of a list of choices, remembered. usual: what it is until something is chosen. old: a name it was kept under before.
export function choice(name, ids, usual, store, old) {
  const known = v => ids.includes(v), was = [read(name, store), old && read(old, store)].find(known); let now = was ?? usual;
  return { get now() { return now; }, choose(id) { now = id; write(name, id, store); } };
}
