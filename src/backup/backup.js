// 備份：把這個瀏覽器記住的東西全部放進一個檔案，也從檔案拿回來。拿回來只會加，不會蓋掉。
// Everything this browser keeps, as one file, and back again, here or on another device. Bringing it back only ever adds.
//
//   await pack()                 { file, lost }: a Blob, and how many files could not be read any more
//   await bring(file)            { added, full, other }. Nothing is written unless the whole file is sound. full: how many found no room. other: whether some choices differ, see sides
//   sides()                      [{ id, at }] when there are choices to go back and forth between, else []        side()   the one in use
//   take(id)                     changes to those. False when there is no room, and then nothing has changed
// After bring() and take() the page must be opened anew: call hush() of kept.js first, or what is on the screen writes over what just came.
//
// The file is a zip: save.json is { v: 1, at, kept: { name: text }, stores: { 'wonderland-songs': [{ row, path, name, type }] } }, everything else lies beside it.
// What happens to each kind of thing:
//   files (models, clothes, songs, books, pictures, voices)     come in unless they are here already
//   lists (LISTS)                                                entry by entry. One that was changed on both sides comes in a second time, under a name that says so
//   single choices (looks, clothes, settings, the rooms)         come in where nothing was chosen here. Where both chose, what is here stays, and the others wait in `sides`
import { read, readData, write, everything } from '../kept.js';
import { openStore } from '../guest/store.js';
import { newId } from '../shelf.js';
import { t } from '../words.js';
import { zip, unzip, Broken } from './zip.js';

const V = 1;
// Every database of the house. tests/backup.mjs fails when one is missing here.
export const STORES = { 'wonderland-guests': 'models', 'wonderland-clothes': 'clothes', 'wonderland-prints': 'pictures', 'wonderland-voices': 'voices', 'wonderland-songs': 'songs', 'wonderland-books': 'books' };
// Lists of things with an id (src/shelf.js).
export const LISTS = ['poses', 'motions', 'made', 'saved'];
// What belongs to this screen and not to you: it is not brought to another one. 可以改：不想跟着搬家的設定，名字寫在這裏。
export const HERE = ['v1', 'quality', 'buttons', 'plan', 'hint', 'later', 'odd', 'live', 'snaps', 'sides', 'came'];
const NAME = /^[a-z][a-z0-9:-]{0,80}$/i, ID = /^[a-z]+-[a-z0-9-]{1,60}$/i;
export class NotOurs extends Error {}                     // another file, or a damaged one
export class Newer extends Error {}                       // from a newer version of the house

const text = v => JSON.stringify(v, (k, o) => o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(Object.entries(o).sort(([a], [b]) => a < b ? -1 : 1)) : o);
const openAll = name => openStore(undefined, name, name === 'wonderland-clothes');
const ending = name => /\.[a-z0-9]{1,14}$/i.exec(name ?? '')?.[0].toLowerCase() ?? '';

export async function pack({ open = openAll, store, now = new Date() } = {}) {
  if (read('sides', store) === undefined) throw new Error('this browser keeps nothing');
  const files = [], stores = {}; let lost = 0;
  for (const [name, folder] of Object.entries(STORES)) {
    const s = await open(name), rows = []; for (const row of await s.all()) {
      let f; try { f = await s.file(row.id); await f.slice(0, 1).arrayBuffer(); } catch { lost++; continue; }
      const path = `${folder}/${row.id}${ending(f.name ?? row.file ?? row.name)}`; files.push([path, f]); rows.push({ row, path, name: f.name, type: f.type });
    }
    if (rows.length) stores[name] = rows;
  }
  const kept = everything(['snaps', 'sides', 'came'], store), say = new Blob([JSON.stringify({ v: V, at: now.toISOString(), kept, stores })]); return { file: await zip([['save.json', say], ...files]), lost };
}

// Looks at the whole file before anything is written.
async function look(file) {
  let all, say; try { all = await unzip(file); const first = all.get('save.json'); if (!first || !await first.whole()) throw new Broken('no save.json'); say = JSON.parse(await (await first.file()).text()); } catch (e) { throw new NotOurs(e.message); }
  if (say?.v > V) throw new Newer('version ' + say.v); if (say?.v !== V || typeof say.kept !== 'object' || !say.kept || typeof say.stores !== 'object' || !say.stores) throw new NotOurs('another save.json');
  const kept = Object.entries(say.kept).filter(([k, v]) => NAME.test(k) && typeof v === 'string'), things = [];
  for (const [name, rows] of Object.entries(say.stores)) if (STORES[name] && Array.isArray(rows)) for (const r of rows) { const part = all.get(r?.path); if (!ID.test(r?.row?.id ?? '') || !part) throw new NotOurs('a file is missing: ' + r?.path); things.push({ ...r, store: name, part }); }
  for (const { path, part } of things) if (!await part.whole().catch(() => false)) throw new NotOurs('damaged: ' + path); return { at: Number.isFinite(Date.parse(say.at)) ? say.at : new Date().toISOString(), kept: Object.fromEntries(kept), things };
}

export async function bring(file, { open = openAll, store } = {}) {
  const save = await look(file), stores = {}, out = { added: 0, full: 0, other: false }; if (read('sides', store) === undefined) throw new Error('this browser keeps nothing');
  for (const { store: name, row, name: called, type, part } of save.things) {
    const s = stores[name] ??= await open(name), here = s.rows ??= await s.all(); if (here.some(r => r.id === row.id)) continue;
    const f = await part.file(); if (/song|book/.test(name) && (await Promise.all(here.filter(r => r.name === row.name).map(r => s.file(r.id).then(g => g.size === f.size, () => false)))).includes(true)) continue;      // the same song, added on both devices. Nothing else asks for a song or a book by its id
    if (await s.add(row, called ? new File([f], called, { type }) : new Blob([f], { type }))) { here.push(row); out.added++; } else out.full++;
  }
  for (const name of LISTS) if (save.kept[name]) { const { added, full } = join(name, save.kept[name], store); out.added += added; out.full += full; }
  const other = {}; for (const [k, v] of Object.entries(save.kept)) { if (HERE.includes(k) || LISTS.includes(k)) continue; const was = read(k, store); if (was === null) write(k, v, store) ? out.added++ : out.full++; else if (was !== v) other[k] = v; }
  if (Object.keys(other).length) wait(save.at, other, store) ? out.other = true : out.full++; return out;
}

function join(name, theirs, store) {
  let list; try { list = JSON.parse(theirs)?.list; } catch { /* broken there */ } if (!Array.isArray(list)) return { added: 0, full: 0 };
  const was = read(name, store), d = was === null ? { v: 1, list: [] } : readData(name, store); if (!Array.isArray(d?.list)) return { added: 0, full: 1 };      // what is here can't be read: leave it as it is
  const bare = ({ id, name, ...x }) => text(x), all = [...d.list], mine = new Set(all.map(x => bare(x ?? {}))); let added = 0;
  for (const x of list) {
    if (!ID.test(x?.id ?? '')) continue; if (!all.some(y => y?.id === x.id)) { all.push(x); added++; continue; }
    if (name === 'made' || mine.has(bare(x))) continue;      // a new person is told apart by id: how they look is a choice of its own
    all.push({ ...x, id: newId(x.id.split('-')[0]), ...(typeof x.name === 'string' && { name: t('{name}（備份）', { name: x.name.slice(0, 16) }) }) }); mine.add(bare(x)); added++;
  }
  if (!added) return { added, full: 0 }; return write(name, { v: 1, list: all }, store) ? { added, full: 0 } : { added: 0, full: added };
}

// ---- choices that differ. { now: 'here', list: [{ id, at, kept: { name: text or null } }] }: 'here' is what was on this device before, the others came out of files.
// Whoever changes to another side first has what they have now written down, so going back and forth loses nothing.
const kept = store => { const d = readData('sides', store); return Array.isArray(d?.list) ? d : { now: 'here', list: [{ id: 'here', kept: {} }] }; };
export const sides = store => kept(store).list.map(({ id, at }) => ({ id, at })).filter((_, i, all) => all.length > 1), side = store => kept(store).now;
// Two from files at most, and never without the one in use or 'here': the oldest can be had from its file again.
function wait(at, other, store) {
  const d = kept(store), old = d.list.findIndex(s => s.id !== 'here' && s.id !== d.now), list = d.list.filter((s, i) => d.list.length < 3 || i !== old).filter(s => s.id === d.now || text(s.kept) !== text(other)); let n = 1; while (d.list.some(s => s.id === 'file-' + n)) n++;
  return write('sides', { now: d.now, list: [...list, { id: 'file-' + n, at, kept: other }] }, store);
}
export function take(id, store) {
  const d = kept(store), to = d.list.find(s => s.id === id), from = d.list.find(s => s.id === d.now); if (!to || to === from) return !!to;
  const was = Object.fromEntries(Object.keys({ ...from.kept, ...to.kept }).map(k => [k, read(k, store)])), before = read('sides', store); from.kept = was;
  for (const s of d.list) if (s !== to) for (const k in to.kept) if (!(k in s.kept)) s.kept[k] = was[k];      // on that side it was as it is now
  if (!write('sides', d, store)) return false;
  const done = []; for (const [k, v] of Object.entries(to.kept)) { done.push(k); if (!write(k, v, store)) { for (const q of done) write(q, was[q], store); write('sides', before, store); return false; } }
  return write('sides', { ...d, now: id }, store);
}
