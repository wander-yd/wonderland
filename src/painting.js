// 排隊畫花紋：先給模糊的，再換成清楚的。
// The house opens with rough pictures, 16 points wide. The fine ones are painted here: two workers do it beside the page, or, where a browser has no such workers, the page itself does.
import { fill as house } from './paint.js';
import { fill as kitchen } from './kitchen/paint.js';
import { fill as brush } from './brush.js';

const waiting = [], by = { house, kitchen, brush };
// job: { from, name, w, h, put(bytes) }
export const later = job => waiting.push(job);
// Paints the next one here and now, and says how many are left.
export const paintNext = () => { const j = waiting.shift(); j?.put(by[j.from](j.name, j.w, j.h)); return waiting.length; };

// Paints everything that is waiting. breathe: what to await between two pictures, when the page has to do it itself.
export async function paintAll(breathe, hands = 2) {
  const jobs = waiting.splice(0).sort((a, b) => b.w * b.h - a.w * a.h), left = new Set(jobs.keys()); let next = 0;
  const one = () => new Promise((done, lost) => {
    // A worker from another address may only be started through a small page-made script, so that way is taken always.
    const link = URL.createObjectURL(new Blob([`import ${JSON.stringify(new URL('./painter.js', import.meta.url).href)};postMessage({})`], { type: 'text/javascript' })), w = new Worker(link, { type: 'module' });
    const end = f => v => { w.terminate(); URL.revokeObjectURL(link); f(v); }, timer = setTimeout(() => started || end(lost)(new Error('no answer')), 6000); let started = false;
    const give = () => { if (next >= jobs.length) return end(done)(); const i = next++, { from, name, w: wide, h } = jobs[i]; w.postMessage({ i, from, name, w: wide, h }); };
    w.onerror = end(lost);
    w.onmessage = ({ data: { i, data } }) => { if (!started) { started = true; clearTimeout(timer); } else { jobs[i].put(data); left.delete(i); } give(); };
  });
  try { await Promise.all(Array.from({ length: hands }, one)); } catch (e) { console.warn('The page paints by itself:', e.message ?? e); }
  for (const i of left) { const j = jobs[i]; j.put(by[j.from](j.name, j.w, j.h)); await breathe(); }
}

// For the frame loop: starts on whatever has been added since, and says whether any painting is going on.
let busy = false;
export function keepPainting(breathe) { if (waiting.length && !busy) { busy = true; paintAll(breathe, 1).finally(() => { busy = false; }); } return busy; }
