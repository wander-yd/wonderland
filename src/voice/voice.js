// 念出對話：誰用哪個聲音、多高多快，一句一句排隊念。
// Reads the lines of the conversation aloud, one after the other, from the mouth of whoever says them. Off until somebody switches it on. Everything happens in this browser.
//
//   voice.on, voice.start()          whether lines are read; start() downloads the model when it is not here yet
//   voice.of(id) => { voice, high, fast, bright }       voice.set(id, { … })        voice: '' reads nothing for them
//   voice.say({ who, text })         puts a line in the queue          voice.try(id)     reads a line again as a trial
//   voice.state                      'off' | 'asleep' | 'coming' | 'ready' | 'broken'; voice.got: 0 to 1 while it comes
//   voice.learn(wav)                 the numbers of a sample: two channels of 48 kHz, one after the other
import { readData, write } from '../kept.js';
import { clamp } from '../maths.js';
import { FILES, LEARN, kept, forget, total } from './files.js';
import { pieces, syllables } from './words.js';
import { stretch, tidy } from './shape.js';

// 可以改：HIGH 是高低的範圍，FAST 是快慢的範圍，BRIGHT 是亮度（分貝）。REST 是多久沒說話就讓模型休息，把記憶體還給電腦（毫秒）。
export const HIGH = [0.8, 1.3], FAST = [0.75, 1.4], BRIGHT = [-9, 9], USUAL = { voice: '', high: 1, fast: 1, bright: 0 };
const REST = 180000, WAITING = 6;
export const SIZE = total(FILES), MORE = total(LEARN);
// Half of what the processor has, so that the house keeps running. More than one needs a page that is cut off from other sites (the headers in vercel.json).
export const threads = (cores = globalThis.navigator?.hardwareConcurrency ?? 2, alone = globalThis.crossOriginIsolated) => alone ? clamp(Math.floor(cores / 2), 1, 4) : 1;

// voices: voices.js. play(samples, who, { high, bright }): is heard; resolves when it is over. begins(line, seconds): when a line starts to be heard. told(): something changed that the menu shows. usual(id): how they sound until the player chooses (person.js).
export function createVoice({ voices, play, begins = () => {}, told = () => {}, usual = () => null, store, spawn = () => new Worker(new URL('./reader.js', import.meta.url), { type: 'module' }) }) {
  const kept0 = readData('voices', store), set = { on: false, who: {}, ...kept0 }; let worker = null, waking = null, state = set.on ? 'asleep' : 'off', got = 0, why = '', next = 1, run = 0, timer = 0, jobs = 0;
  const waits = new Map(), queue = [], keep = () => write('voices', set, store), be = s => { state = s; told(); };
  const stop = () => { clearTimeout(timer); worker?.terminate(); worker = waking = null; for (const w of waits.values()) w.no(new Error('stopped')); waits.clear(); };
  const rest = () => { clearTimeout(timer); if (worker) timer = setTimeout(() => { if (!jobs && !queue.length) { stop(); if (state === 'ready') be('asleep'); } }, REST); };
  function wake() {
    return waking ??= new Promise((ok, no) => {
      got = 0; be('coming'); const w = worker = spawn(); const fail = e => { if (worker !== w) return no(e); why = String(e?.message ?? e); stop(); be('broken'); no(e); };
      w.onerror = e => { e.preventDefault?.(); fail(new Error(e.message || 'The voice model did not start')); };
      w.onmessage = ({ data }) => {
        if (data.of) { got = data.got / data.of; return told(); } if (data.loaded) { be('ready'); return ok(); } const one = waits.get(data.id);
        if (!one) { if (data.error) fail(new Error(data.error)); return; } waits.delete(data.id); data.error ? one.no(new Error(data.error)) : one.ok(data);
      };
      w.postMessage({ load: true, threads: threads() });
    });
  }
  async function ask(what, give) { await wake(); const id = next++; clearTimeout(timer); jobs++; try { return await new Promise((ok, no) => { waits.set(id, { ok, no }); worker.postMessage({ ...what, id }, give); }); } finally { jobs--; rest(); } }

  // What one piece of a line sounds like, with the pitch and speed of whoever says it.
  async function make(text, how) {
    const n = syllables(text), r = await ask({ say: true, text, voice: await voices.get(how.voice), most: 0.4 * n + 1.4, least: 0.13 * n + 0.25 }); return stretch(tidy(r.wav), how.high / how.fast);
  }
  let busy = false;
  async function work() {
    if (busy) return; busy = true;
    while (queue.length) {
      const line = queue.shift(), how = line.how ?? voice.of(line.who), mine = run; if (!how.voice || !voices.has(how.voice)) continue;
      try {
        // The next piece is made while the one before it is heard.
        const parts = pieces(line.text); let coming = parts.length ? make(parts[0], how) : null;
        for (let i = 0; coming; i++) {
          const wav = await coming; if (mine !== run) { coming = null; break; } coming = i + 1 < parts.length ? make(parts[i + 1], how) : null; coming?.catch(() => {});
          begins(line, wav.length / 48000 / how.high, i); await play(wav, line.who, how);
        }
      } catch (e) { if (mine === run) console.warn('A line was not read aloud.', e); if (state === 'broken') queue.length = 0; }
    }
    busy = false; told();
  }
  const voice = {
    get on() { return set.on; }, get state() { return state; }, get got() { return got; }, get why() { return why; }, get busy() { return busy; },
    of: id => ({ ...USUAL, ...usual(id), ...set.who[id] }),
    set(id, some) { set.who[id] = { ...voice.of(id), ...some }; keep(); told(); },
    // Everybody who had a voice that is gone is silent again.
    drop(gone) { for (const w of Object.values(set.who)) if (w.voice === gone) w.voice = ''; keep(); told(); },
    here: () => kept(FILES), hears: () => kept(LEARN),
    async start() { set.on = true; keep(); try { await wake(); rest(); return true; } catch { return false; } },
    end() { set.on = false; keep(); voice.hush(); stop(); be('off'); },
    hush() { run++; queue.length = 0; },
    say(line) { if (!set.on || !syllables(line.text) || !voice.of(line.who).voice) return false; queue.push(line); while (queue.length > WAITING) queue.shift(); work(); return true; },
    try(who, text, how = voice.of(who)) { if (!set.on) return; voice.hush(); queue.push({ who, text, how, trial: true }); work(); },
    learn: async wav => (await ask({ learn: true, wav }, [wav.buffer])).codes,
    async forget() { voice.end(); await forget(); told(); },
  };
  return voice;
}
