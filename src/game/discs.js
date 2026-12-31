// 影音休息室的片架：放過的 YouTube 影片，每部一片，看到哪裏也記著。
// The shelf of the lounge: one disc for every YouTube video that was put on, in the order they came. Only links, titles and the place you got to, in this browser.
//   discs.all            { id, list, from, title } each; list: a playlist of YouTube's, as one disc
//   discs.now            the one in the player, or null; it is there again at the next visit
//   discs.put(link)      into the player; onto the shelf too if it is not there yet. link: from readLink()
//   discs.line(link)     onto the end of the shelf, to come after the others
//   discs.next           what comes after the one in the player, or null; discs.going: whether it is put in by itself (off until you ask for it)
import { readData, write } from '../kept.js';

export const MOST = 40;       // 可以改：片架最多放幾片；滿了就拿走最舊的
// What was kept, or what a link says, as a disc; null when it makes no sense.
export function discOf(k) {
  const id = /^[\w-]{11}$/.test(k?.id ?? '') ? k.id : null, list = /^[\w-]{2,}$/.test(k?.list ?? '') ? k.list : null;
  return id || list ? { id, list, from: Math.max(0, Math.floor(+k.from || 0)), title: String(k.title ?? '').slice(0, 200) } : null;
}
export function createDiscs(store) {
  const kept = readData('discs', store) ?? {}, all = (Array.isArray(kept.all) ? kept.all : []).map(discOf).filter(Boolean).slice(-MOST); let now = all[kept.at] ?? null, going = kept.going === true;
  const same = link => all.find(d => link.list ? d.list === link.list : !d.list && d.id === link.id);
  const keep = () => write('discs', { all, at: all.indexOf(now), going }, store);
  const add = link => { const d = same(link); if (d) return d; const fresh = discOf(link); all.push(fresh); while (all.length > MOST) all.splice(all[0] === now ? 1 : 0, 1); return fresh; };
  return {
    all, keep, get now() { return now; }, get going() { return going; }, set going(v) { going = !!v; keep(); },
    get next() { return now ? all[all.indexOf(now) + 1] ?? null : null; },
    put(link) { now = add(link); if (link.from) now.from = link.from; if (link.list && link.id) now.id = link.id; keep(); return now; },
    line(link) { const d = add(link); if (d !== now) { all.splice(all.indexOf(d), 1); all.push(d); } keep(); return d; },
    out() { now = null; keep(); },
    drop(d) { const i = all.indexOf(d); if (i >= 0) all.splice(i, 1); if (d === now) now = null; keep(); },
  };
}
