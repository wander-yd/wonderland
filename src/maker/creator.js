// 把捏角色的各部分接起來：外形、衣服、復原、造型、新人物和小照片。
// Joins the parts of the character creator, which know nothing of each other: how you look (page.js), what you wear (src/wardrobe/page.js),
// undo (history.js), saved looks (saves.js), new people (newcomers.js) and their small pictures (snap.js).
import { addMaker } from './page.js';
import { addCloset } from '../wardrobe/page.js';
import { createHistory, addHistory } from './history.js';
import { createSnaps } from './snap.js';
import { addSaves } from './saves.js';
import { addNewcomers } from './newcomers.js';
import { made } from './made.js';
import { icon } from '../icons.js';
import { refused } from '../kept.js';
import { say } from '../words.js';

// people: [id, name, a promise of their home, whether it remembers their clothes itself]; new people join this list. env: what a home needs (src/people/home.js). redraw(): draws the house.
export function createCreator({ menu, cast, people, stage, frame, env, renderer, quality, redraw, quick }) {
  let saves = null; const timers = new Map(), snaps = createSnaps({ renderer, scene: env.scene, redraw }), wearing = () => maker.wearing();
  // Once nothing changes any more: a picture for the card of a new person, and for a saved look that has none.
  const settled = (id, wait = 500) => { clearTimeout(timers.get(id)); timers.set(id, setTimeout(() => { timers.delete(id); if (cast.who !== id) return; if (maker.busy || wardrobe.busy) return settled(id); const ok = (!made.get(id) || snaps.take(id, maker.home(id))) & saves.pictured(id); menu.refresh(); if (!ok) settled(id, 2000); }, wait)); };
  const history = createHistory({ now: id => ({ look: maker.look(id), wears: wardrobe.wears(id) }), put: (id, { look, wears }) => { frame.off(); saves.put(id, look, wears); } }), step = (id, kind) => history.note(id, kind);
  const maker = addMaker({ menu, cast, people, stage, frame, note: step, done: settled });
  const wardrobe = addCloset({ menu, who: () => cast.who, chosen: wearing, people, frame, changing: step, done: settled });
  saves = addSaves({ menu, maker, wardrobe, snaps, step, settled });
  menu.add({ place: 'status', on: (page, part) => ['look', 'wear'].includes(part) || page === 'people', kind: 'text', when: () => refused(/^(look:|wears:|lotus-wears$|made$|saved$)/), get: () => '瀏覽器存不下，關掉網頁後就會不見。' });
  addHistory({ menu, history, who: wearing, icon, say });
  const newcomers = addNewcomers({ menu, cast, env, quality, maker, wardrobe, snaps, people, quick, forget: id => history.forget(id), welcome(id) { settled(id); menu.show('body'); } });
  return { maker, wardrobe, history, saves, newcomers, snaps };
}
