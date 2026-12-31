// 排隊畫花紋：先給模糊的，再換成清楚的。
// The house opens with rough pictures, 16 points wide. The fine ones are painted here: two workers do it beside the page, or, where a browser has no such workers, the page itself does.
import { fill as house } from './paint.js';
import { fill as kitchen } from './kitchen/paint.js';
import { fill as brush } from './brush.js';

const waiting = [], by = { house, kitchen, brush }, self = j => j.put(by[j.from](j.name, j.w, j.h), j.w, j.h); let team = null;
// Opens a photo and gives its points as bytes: { data, w, h }.
async function photo(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) }); if (!res.ok) throw new Error(`${url} ${res.status}`); const im = await createImageBitmap(await res.blob(), { colorSpaceConversion: 'none' }), { width: w, height: h } = im;
  const g = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); im.close(); return { data: g.getImageData(0, 0, w, h).data, w, h };
}
const hang = j => photo(j.photo).then(({ data, w, h }) => { j.put(data, w, h); return true; }, e => { console.warn('No photo, painted instead:', e.message ?? e); return false; });
// job: { from, name, w, h, put(bytes, w, h), photo }. photo: the address of a picture to take instead; without it the painter does the work.
export const later = job => { waiting.push(job); team?.take(); };
// Paints the next one here and now, and says how many are left.
export const paintNext = () => { const j = waiting.shift(); if (j) self(j); if (j?.photo) hang(j); return waiting.length; };

// While the house is being built: two workers are there from the beginning and get every picture the moment it is asked for, all in one go. So the page, which is busy, needn't hand them the next one, and they are finished when the house is.
export function paintBeside(hands = 2) { try { team ??= createTeam(hands); } catch (e) { console.warn('The page paints by itself:', e.message ?? e); } }
function createTeam(hands) {
  const jobs = [], left = new Set(), hung = []; let begun = 0, broken = null, tell = () => {};
  // A worker from another address may only be started through a small page-made script, so that way is taken always.
  const link = URL.createObjectURL(new Blob([`import ${JSON.stringify(new URL('./painter.js', import.meta.url).href)};postMessage({})`], { type: 'text/javascript' }));
  const crew = Array.from({ length: hands }, () => { const w = new Worker(link, { type: 'module' }); w.much = 0; w.onerror = e => { broken ??= e; tell(); };
    w.onmessage = ({ data: { i, data } }) => { if (data) { const j = jobs[i]; if (left.delete(i)) j.put(data, j.w, j.h); } else begun++; tell(); }; return w; });
  const give = j => { const i = jobs.push(j) - 1, w = crew.reduce((a, b) => b.much < a.much ? b : a); left.add(i); w.much += j.w * j.h; w.postMessage({ i, from: j.from, name: j.name, w: j.w, h: j.h }); };
  const t = { take() { for (const j of waiting.splice(0)) if (j.photo) hung.push(hang(j).then(there => { if (!there) give(j); })); else give(j); },
    // Everything that was asked for so far. Whatever a worker doesn't bring, the page paints.
    async done(breathe) {
      t.take(); while (hung.length) await hung.pop(); const by = performance.now() + 6000;
      while (left.size && !broken && (begun === hands || performance.now() < by)) await new Promise(k => { tell = k; if (begun < hands) setTimeout(k, 250); });
      if (left.size) { console.warn('The page paints by itself:', broken?.message ?? 'no answer'); for (const i of left) { self(jobs[i]); await breathe(); } left.clear(); }
      for (const w of crew) w.terminate(); URL.revokeObjectURL(link);
    } };
  t.take(); return t;
}

// Paints everything that is waiting, while the photos load, and then what had no photo after all. breathe: what to await between two pictures, when the page has to do it itself.
export async function paintAll(breathe, hands = 2) {
  if (team) { const t = team; await t.done(breathe); team = null; }
  const all = waiting.splice(0), hung = Promise.all(all.map(j => !j.photo || hang(j)));
  await paint(all.filter(j => !j.photo), breathe, hands); const there = await hung; await paint(all.filter((_, i) => !there[i]), breathe, hands);
}
async function paint(list, breathe, hands) {
  if (!list.length) return;
  const jobs = [...list].sort((a, b) => b.w * b.h - a.w * a.h), left = new Set(jobs.keys()); let next = 0;
  const one = () => new Promise((done, lost) => {
    const link = URL.createObjectURL(new Blob([`import ${JSON.stringify(new URL('./painter.js', import.meta.url).href)};postMessage({})`], { type: 'text/javascript' })), w = new Worker(link, { type: 'module' });
    const end = f => v => { w.terminate(); URL.revokeObjectURL(link); f(v); }, timer = setTimeout(() => started || end(lost)(new Error('no answer')), 6000); let started = false;
    const give = () => { if (next >= jobs.length) return end(done)(); const i = next++, { from, name, w: wide, h } = jobs[i]; w.postMessage({ i, from, name, w: wide, h }); };
    w.onerror = end(lost);
    w.onmessage = ({ data: { i, data } }) => { if (!started) { started = true; clearTimeout(timer); } else { jobs[i].put(data, jobs[i].w, jobs[i].h); left.delete(i); } give(); };
  });
  try { await Promise.all(Array.from({ length: hands }, one)); } catch (e) { console.warn('The page paints by itself:', e.message ?? e); }
  for (const i of left) { self(jobs[i]); await breathe(); }
}

// For the frame loop: starts on whatever has been added since, and says whether any painting is going on.
let busy = false;
export function keepPainting(breathe) { if (waiting.length && !busy) { busy = true; paintAll(breathe, 1).finally(() => { busy = false; }); } return busy; }
