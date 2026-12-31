// 選哪一種屋外：新的（小溪、瀑布、森林），或簡單的（以前那片平地，比較順）。
// Which outdoors is opened. The land, the paths and what can be walked on are made while the house opens, so another choice needs the page to be opened again.
//   const yard = createYard(quality, wish);      wish: ?outdoors= in the address, 'off' for the simple one, wins over what is kept
//   yard.now      'new' or 'plain', as it stands outside now
//   yard.choose('plain')      keeps it and opens the house again
import { read, write, choice } from '../kept.js';

export const YARDS = [['new', '小溪和森林'], ['plain', '簡單平地']];
export function createYard(quality, wish = null, { store, again = () => { const u = new URL(location.href); u.searchParams.delete('outdoors'); location.href === u.href ? location.reload() : location.replace(u); } } = {}) {
  const kept = read('outdoors', store), mine = YARDS.some(([id]) => id === kept) ? kept : null;
  // Who never chose gets the simple one in power-saving mode, for that is chosen where the house is too heavy.
  const now = wish ? wish === 'off' ? 'plain' : 'new' : mine ?? (quality.mode === 'save' ? 'plain' : 'new');
  return { now, choose(id) { if (id === now) return; write('outdoors', id, store); again(); } };
}
// How the lanterns in the snow give their light: 'plain' as it always was, 'new' worked out for every point, with shade (lanterns.js). ?lanterns=new or plain for one visit.
export const LIGHTS = [['plain', '平常'], ['new', '有影子']];
export const LANTERNS = choice('lanterns', LIGHTS.map(([id]) => id), 'plain');
