// 備份：把這個瀏覽器記住的東西全部放進一個檔案，也從檔案拿回來。拿回來只會加，不會蓋掉。
// Everything this browser keeps, as one file, and back again, here or on another device. Bringing it back only ever adds.
//
//   await pack()                 { file, lost }: a Blob, and how many things are not in it: this browser found no room for them, or can't read them any more
//   await bring(file)            { added, full, left, other }. Nothing is written unless the whole file is sound. full: how many found no room. left: how many are here already and differ, and stayed as they are. other: whether some choices differ, see sides
//   loose()                      how many things are only on this page and are lost when it is opened anew
//   sides()                      [{ id, at }] when there are choices to go back and forth between, else []        side()   the one in use
//   take(id)                     changes to those. False when there is no room, and then nothing has changed
// After bring() and take() the page must be opened anew: call hush() of kept.js first, or what is on the screen writes over what just came.
//
// The file is a zip: save.json is { v: 1, at, kept: { name: text }, stores: { 'wonderland-songs': [{ row, path, name, type }] } }, everything else lies beside it.
// What happens to each kind of thing:
//   files (models, clothes, songs, books, pictures, voices)     come in unless they are here already
//   lists (LISTS)                                                entry by entry. One that was changed on both sides comes in a second time, under a name that says so
//   single choices (looks, clothes, settings, the rooms)         come in where nothing was chosen here. Where both chose, what is here stays, and the others wait in `sides`
import { read, readData, write, everything, missing } from '../kept.js';
import { openStore, unsaved } from '../guest/store.js';
import { newId } from '../shelf.js';
import { t } from '../words.js';
import { zip, unzip, crc, Broken } from './zip.js';

const V = 1;
// Every database of the house. tests/backup.mjs fails when one is missing here.
export const STORES = { 'wonderland-guests': 'models', 'wonderland-clothes': 'clothes', 'wonderland-prints': 'pictures', 'wonderland-voices': 'voices', 'wonderland-songs': 'songs', 'wonderland-books': 'books' };
// Lists of things with an id (src/shelf.js).
export const LISTS = ['poses', 'motions', 'made', 'saved'];
// What belongs to this screen and not to you: it is not brought to another one. 可以改：不想跟着搬家的設定，名字寫在這裏。
export const HERE = ['v1', 'quality', 'pace', 'turn', 'buttons', 'plan', 'hint', 'later', 'odd', 'live', 'snaps', 'sides', 'came'];
const NAME = /^[a-z][a-z0-9:-]{0,80}$/i, ID = /^[a-z]+-[a-z0-9-]{1,60}$/i;
export class NotOurs extends Error {}                     // another file, or a damaged one
export class Newer extends Error {}                       // from a newer version of the house

export const loose = () => unsaved.size + missing();
const text = v => JSON.stringify(v, (k, o) => o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(Object.entries(o).sort(([a], [b]) => a < b ? -1 : 1)) : o);
const openAll = name => openStore(undefined, name, name === 'wonderland-clothes');
const ending = name => /\.[a-z0-9]{1,14}$/i.exec(name ?? '')?.[0].toLowerCase() ?? '';

export async function pack({ open = openAll, store, now = new Date() } = {}) {
  if (read('sides', store) === undefined) throw new Error('this browser keeps nothing');
  const files = [], stores = {}; let lost = loose();
  for (const [name, folder] of Object.entries(STORES)) {
    const s = await open(name), rows = []; for (const row of await s.all()) {
      let f; try { f = await s.file(row.id); await f.slice(0, 1).arrayBuffer(); } catch { lost++; continue; }
      const path = `${folder}/${row.id}${ending(f.name ?? row.file ?? row.name)}`; files.push([path, f]); rows.push({ row, path, name: f.name, type: f.type });
    }
    if (rows.length) stores[name] = rows;
  }
  const kept = everything(['snaps', 'came'], store), say = new Blob([JSON.stringify({ v: V, at: now.toISOString(), kept, stores })]); return { file: await zip([['save.json', say], ...files]), lost };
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
  const save = await look(file), stores = {}, same = new Map(), out = { added: 0, full: 0, left: 0, other: false }; if (read('sides', store) === undefined) throw new Error('this browser keeps nothing');
  for (const { store: name, row, name: called, type, part } of save.things) {
    const s = stores[name] ??= await open(name), here = s.rows ??= await s.all(), was = here.find(r => r.id === row.id); if (was) { if (text(was) !== text(row)) out.left++; continue; }
    const f = await part.file(); let twin = null; if (/song|book/.test(name)) for (const r of here) if (!twin && r.name === row.name) { const g = await s.file(r.id).catch(() => null); if (g?.size === f.size && await crc(g) === part.sum) twin = r; }      // the same song, added on both devices
    if (twin) { same.set(row.id, twin.id); continue; }
    if (await s.add(row, called ? new File([f], called, { type }) : new Blob([f], { type }))) out.added++; else { out.full++; await s.remove(row.id); }
  }
  for (const name of LISTS) if (save.kept[name]) { const got = join(name, save.kept[name], store); for (const k in got) out[k] += got[k]; }
  // Whoever chose that song there has it chosen here, under the name it has here.
  const known = v => { for (const [a, b] of same) v = v.replaceAll(a, b); return v; }, mine = k => !HERE.includes(k) && !LISTS.includes(k), choices = save.kept.sides ? others(save.kept.sides) : [], other = {};
  for (const [k, v] of Object.entries(save.kept).filter(([k]) => mine(k)).map(([k, v]) => [k, known(v)])) { const was = read(k, store); if (was === null) write(k, v, store) ? out.added++ : out.full++; else if (was !== v) other[k] = v; }
  // The other sides that were waiting there wait here too.
  for (const [at, o] of [...choices.map(s => [s.at ?? save.at, Object.fromEntries(Object.entries(s.kept).filter(([k]) => mine(k)).map(([k, v]) => [k, v && known(v)]))]), [save.at, other]]) if (Object.entries(o).some(([k, v]) => read(k, store) !== v)) wait(at, o, store) ? out.other = true : out.full++;
  return out;
}
const others = theirs => { try { const d = JSON.parse(theirs); return d.list.filter(s => s.id !== d.now && s.kept && typeof s.kept === 'object').map(s => ({ at: Number.isFinite(Date.parse(s.at)) ? s.at : null, kept: Object.fromEntries(Object.entries(s.kept).filter(([k, v]) => NAME.test(k) && (v === null || typeof v === 'string'))) })); } catch { return []; } };

function join(name, theirs, store) {
  let list; try { list = JSON.parse(theirs)?.list; } catch { /* broken there */ } if (!Array.isArray(list)) return { added: 0, full: 0 };
  const was = read(name, store), d = was === null ? { v: 1, list: [] } : readData(name, store); if (!Array.isArray(d?.list)) return { added: 0, full: 1 };      // what is here can't be read: leave it as it is
  const bare = ({ id, name, ...x }) => text(x), all = [...d.list], mine = new Set(all.map(x => bare(x ?? {}))); let added = 0, left = 0;
  for (const x of list) {
    if (!ID.test(x?.id ?? '')) { left++; continue; } const was = all.find(y => y?.id === x.id); if (!was) { all.push(x); added++; continue; }
    if (text(was) === text(x)) continue; if (name === 'made' || mine.has(bare(x))) { if (name === 'made' || was.name !== x.name && bare(was) === bare(x)) left++; continue; }      // only its name differs, or it is a new person, who is told apart by id: that stays as it is here
    all.push({ ...x, id: newId(x.id.split('-')[0]), ...(typeof x.name === 'string' && { name: t('{name}（備份）', { name: x.name.slice(0, 16) }) }) }); mine.add(bare(x)); added++;
  }
  if (!added) return { left }; return write(name, { v: 1, list: all }, store) ? { added, left } : { full: added, left };
}

// ---- choices that differ. { now: 'here', list: [{ id, at, used, kept: { name: text or null } }] }: 'here' is what was on this device before, the others came out of files.
// Whoever changes to another side first has what they have now written down, so going back and forth loses nothing.
const kept = store => { const d = readData('sides', store), list = Array.isArray(d?.list) ? d.list.filter(s => s?.kept && typeof s.kept === 'object' && typeof s.id === 'string') : []; return list.some(s => s.id === 'here') && list.some(s => s.id === d.now) ? { ...d, list } : { now: 'here', list: [{ id: 'here', kept: {} }] }; };
export const sides = store => kept(store).list.map(({ id, at }) => ({ id, at })).filter((_, i, all) => all.length > 1), side = store => kept(store).now;
// Of those from files that were never in use two at most: the oldest can be had from its file again. One that was in use may have been changed since, so it stays.
function wait(at, other, store) {
  const d = kept(store), idle = d.list.filter(s => s.id !== 'here' && s.id !== d.now && !s.used), list = d.list.filter(s => idle.length < 2 || s !== idle[0]).filter(s => s.id === d.now || text(s.kept) !== text(other)); let n = 1; while (d.list.some(s => s.id === 'file-' + n)) n++;
  return write('sides', { now: d.now, list: [...list, { id: 'file-' + n, at, kept: other }] }, store);
}
export function take(id, store) {
  const d = kept(store), to = d.list.find(s => s.id === id), from = d.list.find(s => s.id === d.now); if (!to || to === from) return !!to;
  const names = Object.keys({ ...from.kept, ...to.kept }), was = Object.fromEntries(names.map(k => [k, read(k, store)])), before = read('sides', store), next = { ...was, ...to.kept }; from.kept = was; from.used = to.used = true; d.now = id;
  for (const s of d.list) if (s !== to) for (const k in to.kept) if (!(k in s.kept)) s.kept[k] = was[k];      // on that side it was as it is now
  to.kept = {};                                       // it is in use now, and written down again when it is left
  // Away with everything first: the old and the new together may not have room. When it doesn't fit, the old goes back the same way.
  const put = (sides, all) => { for (const k of names) write(k, null, store); return write('sides', sides, store) && names.every(k => write(k, all[k], store)); };
  if (put(d, next)) return true; write('sides', null, store); put(before, was); return false;
}
