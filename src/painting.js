// 排隊畫花紋：先給模糊的，再換成清楚的。
// The house opens with rough pictures, 16 points wide. The fine ones are painted here: two workers do it beside the page, or, where a browser has no such workers, the page itself does.
import { fill as house } from './paint.js';
import { fill as kitchen } from './kitchen/paint.js';
import { fill as brush } from './brush.js';

const waiting = [], by = { house, kitchen, brush };
// Opens a photo and gives its points as bytes: { data, w, h }.
async function photo(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) }); if (!res.ok) throw new Error(`${url} ${res.status}`); const im = await createImageBitmap(await res.blob(), { colorSpaceConversion: 'none' }), { width: w, height: h } = im;
  const g = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); im.close(); return { data: g.getImageData(0, 0, w, h).data, w, h };
}
const hang = j => photo(j.photo).then(({ data, w, h }) => { j.put(data, w, h); return true; }, e => { console.warn('No photo, painted instead:', e.message ?? e); return false; });
// job: { from, name, w, h, put(bytes, w, h), photo }. photo: the address of a picture to take instead; without it the painter does the work.
export const later = job => waiting.push(job);
// Paints the next one here and now, and says how many are left.
export const paintNext = () => { const j = waiting.shift(); j?.put(by[j.from](j.name, j.w, j.h), j.w, j.h); if (j?.photo) hang(j); return waiting.length; };

// Paints everything that is waiting, while the photos load, and then what had no photo after all. breathe: what to await between two pictures, when the page has to do it itself.
export async function paintAll(breathe, hands = 2) {
  const all = waiting.splice(0), hung = Promise.all(all.map(j => !j.photo || hang(j)));
  await paint(all.filter(j => !j.photo), breathe, hands); const there = await hung; await paint(all.filter((_, i) => !there[i]), breathe, hands);
}
async function paint(list, breathe, hands) {
  if (!list.length) return;
  const jobs = [...list].sort((a, b) => b.w * b.h - a.w * a.h), left = new Set(jobs.keys()); let next = 0;
  const one = () => new Promise((done, lost) => {
    // A worker from another address may only be started through a small page-made script, so that way is taken always.
    const link = URL.createObjectURL(new Blob([`import ${JSON.stringify(new URL('./painter.js', import.meta.url).href)};postMessage({})`], { type: 'text/javascript' })), w = new Worker(link, { type: 'module' });
    const end = f => v => { w.terminate(); URL.revokeObjectURL(link); f(v); }, timer = setTimeout(() => started || end(lost)(new Error('no answer')), 6000); let started = false;
    const give = () => { if (next >= jobs.length) return end(done)(); const i = next++, { from, name, w: wide, h } = jobs[i]; w.postMessage({ i, from, name, w: wide, h }); };
    w.onerror = end(lost);
    w.onmessage = ({ data: { i, data } }) => { if (!started) { started = true; clearTimeout(timer); } else { jobs[i].put(data, jobs[i].w, jobs[i].h); left.delete(i); } give(); };
  });
  try { await Promise.all(Array.from({ length: hands }, one)); } catch (e) { console.warn('The page paints by itself:', e.message ?? e); }
  for (const i of left) { const j = jobs[i]; j.put(by[j.from](j.name, j.w, j.h), j.w, j.h); await breathe(); }
}

// For the frame loop: starts on whatever has been added since, and says whether any painting is going on.
let busy = false;
export function keepPainting(breathe) { if (waiting.length && !busy) { busy = true; paintAll(breathe, 1).finally(() => { busy = false; }); } return busy; }
