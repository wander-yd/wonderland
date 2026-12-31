// 選哪一種屋外：有小溪、瀑布和森林的冬天或初秋，或簡單的平地（比較順）。
// Which outdoors is opened. The land, the paths and what can be walked on are made while the house opens, so another choice needs the page to be opened again.
//   const yard = createYard(quality, wish);      wish: ?outdoors= in the address, 'off' for the simple one, wins over what is kept
//   yard.now      'new' (winter), 'autumn' or 'plain', as it stands outside now
//   yard.season   'winter' or 'autumn'
//   yard.choose('plain')      keeps it and opens the house again
import { read, write, choice } from '../kept.js';

export const YARDS = [['new', '冬天'], ['autumn', '初秋'], ['plain', '簡單平地']];
export function createYard(quality, wish = null, { store, again = () => { const u = new URL(location.href); u.searchParams.delete('outdoors'); location.href === u.href ? location.reload() : location.replace(u); } } = {}) {
  const kept = read('outdoors', store), mine = YARDS.some(([id]) => id === kept) ? kept : null;
  // Who never chose gets the simple one in power-saving mode, for that is chosen where the house is too heavy.
  const now = wish ? { off: 'plain', autumn: 'autumn' }[wish] ?? 'new' : mine ?? (quality.mode === 'save' ? 'plain' : 'new');
  return { now, again, season: now === 'autumn' ? 'autumn' : 'winter', choose(id) { if (id === now) return; write('outdoors', id, store); again(); } };
}
// How the lanterns in the snow give their light: 'plain' as it always was, 'new' worked out for every point, with shade (lanterns.js). ?lanterns=new or plain for one visit.
// Their sums go into the programs of people and plants only in a house that was opened with them, so everybody else has the programs of before. Not on phones and tablets: there they are not tried yet.
export const LANTERNS = choice('lanterns', ['plain', 'new'], 'plain'), finger = () => !!globalThis.matchMedia?.('(pointer: coarse)').matches;
const wish = new URLSearchParams(globalThis.location?.search ?? '').get('lanterns');
export const lanterns = wish ? wish === 'new' : LANTERNS.now === 'new' && !finger();
