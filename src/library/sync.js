// Keeps a player's library the same here and in their account, wherever that account lies.
//
//   await sync({ here, there, files: true })       here: local.js; there: a shelf (below)
//
// A library is a list of things. Each has an id, a little plain data, and for models and clothes a file that never changes:
//   { v: 1, things: { 'look:wander': {…}, 'guest-abc': {…} }, gone: { 'guest-xyz': 1 } }
// Nobody has to report changes: what is here is compared with what was last the same on both sides (`base`).
//
// A shelf has:   who                      whose account it is, a text that stays the same
//                read()                   { library, mark }, library null if there is none
//                write(library, mark)     throws Moved if the library is no longer the one that was read
//                file(id), keep(id, file), drop(id), clear()
export const VERSION = 1;
export class Moved extends Error {}                                    // someone else wrote in between
export class Newer extends Error {}                                    // written by a newer house: leave it alone
export class Closed extends Error {}                                   // the player deleted it from another device
export class Other extends Error {}                                    // what is here was last synced with another account

const same = (a, b) => text(a) === text(b);
const text = v => v === undefined ? undefined : JSON.stringify(v, (k, o) => o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(Object.entries(o).sort(([a], [b]) => a < b ? -1 : 1)) : o);

// What to do with one thing. mine, base, theirs: its data, or undefined. gone: it was deleted in the account. said: the player deleted it here.
// put and get copy it, forget deletes it in the account, drop deletes it here, none leaves both. lost: the side whose change gives way.
export function decide({ mine, base, theirs, gone = false, said = false, hasFile = false }) {
  if (mine === undefined) {
    if (said) return { act: theirs === undefined ? 'none' : 'forget' };
    if (theirs === undefined) return { act: 'none' };
    // A file that is missing without anyone having deleted it was cleared by the browser: bring it back.
    return { act: hasFile || base === undefined || !same(theirs, base) ? 'get' : 'forget' };
  }
  if (theirs === undefined) return { act: gone && base !== undefined && same(mine, base) ? 'drop' : 'put' };
  if (same(mine, theirs)) return { act: 'none' };
  if (base === undefined) return { act: 'get', lost: 'here' };         // new on this device: the account is the library
  if (same(mine, base)) return { act: 'get' };
  return same(theirs, base) ? { act: 'put' } : { act: 'put', lost: 'there' };
}

// files: whether models and clothes go along; the player decides that. Returns what came in, what did not fit, and what gave way.
export async function sync({ here, there, files = false, tries = 3 }) {
  const known = here.base(); if (known && known.who !== there.who) throw new Other('Synced with another account before');
  for (let left = tries; ; left--) try { return await once({ here, there, files, base: known?.things ?? {}, first: !known }); } catch (e) { if (!(e instanceof Moved) || left <= 1) throw e; }
}

async function once({ here, there, files, base, first }) {
  const { library, mark } = await there.read();
  if (library && !(library.v <= VERSION)) throw new Newer('Saved by a newer version of the house');
  if (!library && !first) throw new Closed('The library is gone from the account');
  const old = { things: library?.things ?? {}, gone: library?.gone ?? {} }, next = { v: VERSION, things: { ...old.things }, gone: { ...old.gone } };
  const mine = await here.things(), said = new Set(here.gone()), agreed = { ...base }, done = { came: [], left: [], full: [], lost: {} }, after = [];

  for (const id of new Set([...Object.keys(mine), ...Object.keys(old.things), ...Object.keys(base), ...said])) {
    const hasFile = here.hasFile(id); if (!here.knows(id)) continue;   // from a newer house, or not ours: stays as it is
    if (hasFile && !files && !(said.has(id) && old.things[id])) continue;
    const { act, lost } = decide({ mine: mine[id], base: base[id], theirs: old.things[id], gone: id in old.gone, said: said.has(id), hasFile });
    if (lost) done.lost[id] = lost === 'here' ? mine[id] : old.things[id];
    if (act === 'put') {
      if (hasFile && !(id in old.things)) await there.keep(id, await here.file(id));       // the file first, so that nobody finds a thing without one
      next.things[id] = agreed[id] = mine[id]; delete next.gone[id];
    } else if (act === 'get') {
      const data = old.things[id], file = hasFile && mine[id] === undefined ? await there.file(id) : null;
      if (await here.put(id, data, file)) { agreed[id] = data; done.came.push(id); } else done.full.push(id);
    } else if (act === 'forget') { delete next.things[id]; delete agreed[id]; next.gone[id] = 1; if (hasFile) after.push(id); }
    else if (act === 'drop') { await here.drop(id); delete agreed[id]; done.left.push(id); }
    else if (mine[id] !== undefined) agreed[id] = mine[id]; else delete agreed[id];
  }
  if (!library || !same(next.things, old.things) || !same(next.gone, old.gone)) await there.write(next, mark);
  here.agree({ who: there.who, things: agreed }, said, done.lost);
  for (const id of after) await there.drop(id).catch(e => console.warn('A deleted file is still in the account:', id, e));
  return done;
}

// Deletes everything in the account. What is on this device stays, and other devices stop syncing (Closed).
export async function clear({ here, there }) { await there.clear(); here.forget(); }
