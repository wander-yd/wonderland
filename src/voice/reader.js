// 念字的模型，在旁邊的執行緒裏跑，畫面不會停。
// The voice model, in a worker of its own. MOSS-TTS-Nano (code and weights Apache-2.0) in its int8 form, run by onnxruntime-web (MIT). Written after its Python code (ort_cpu_runtime.py);
// their page for the browser is not free to copy, so nothing here comes from it.
//
// How it speaks: the text goes in as rows of 17 numbers, the first a piece of text, the rest one 80 ms slice of sound in 16 numbers. One row at a time comes out, until it says it is done.
// The sample goes in twice: as the voice to use, and, with its own words before the text, as the beginning of the answer. Without the words three to five times as many syllables are wrong (2026-12-30).
//
//   in  { load, threads }                          out { loaded }, { got, of } while files come, { error }
//       { say, id, text, voice: { words, codes }, most, least }      { id, wav, seconds }: 48 kHz, one channel
//       { learn, id, wav }     two channels one after the other      { id, codes }
import * as ort from '../../vendor/onnxruntime/ort.wasm.min.mjs';
import { createTokens } from './tokens.js';
import { createSpelling } from './words.js';
import { FILES, LEARN, open } from './files.js';

const WIDE = 17, NONE = 1024, START = 6, END = 7, HEARD = 8, ANSWER = 9, HZ = 48000, SLICE = 0.08, LAYERS = 12, AT_ONCE = 8;
const int = (d, s) => new ort.Tensor('int32', Int32Array.from(d), s), row = (id, code) => { const r = new Array(WIDE).fill(NONE); r[0] = id; code?.forEach((v, i) => { if (i < 16) r[i + 1] = v; }); return r; }, last = h => { const w = h.dims.at(-1); return new ort.Tensor('float32', h.data.slice(-w), [1, w]); };
let shape, tokens, spell, first, next, choose, sound, learn;

const near = async f => (await fetch(new URL(f, import.meta.url))).json();
async function session(files, model, data) { return ort.InferenceSession.create(await files.get(model), { executionProviders: ['wasm'], graphOptimizationLevel: 'all', ...(data && { externalData: [{ path: files.path(data), data: await files.get(data) }] }) }); }

async function load(threads) {
  ort.env.wasm.numThreads = threads; ort.env.wasm.wasmPaths = new URL('../../vendor/onnxruntime/', import.meta.url).href;
  const files = await open(FILES, (got, of) => postMessage({ got, of })), chars = await near('simplified.json'); shape = await near('model.json'); spell = createSpelling(chars);
  tokens = createTokens(JSON.parse(new TextDecoder().decode(await files.get('tokenizer'))).model);
  first = await session(files, 'first', 'main.data'); next = await session(files, 'next', 'main.data'); choose = await session(files, 'choose', 'choose.data'); sound = await session(files, 'sound');
}

// The slices of one line. most: how many at the most.
async function slices(text, voice, most) {
  const said = voice.codes, rows = [...[...shape.before, START].map(i => row(i)), ...said.map(c => row(HEARD, c)), ...[END, ...shape.after, ...tokens(spell(voice.words) + spell(text)), ...shape.answer, START].map(i => row(i)), ...said.map(c => row(ANSWER, c))], n = rows.length;
  let out = await first.run({ input_ids: int(rows.flat(), [1, n, WIDE]), attention_mask: int(new Array(n).fill(1), [1, n]) }), past = n; const seen = new Int32Array(16 * NONE), frames = [];
  while (frames.length < most) {
    const pick = await choose.run({ global_hidden: last(out.global_hidden), repetition_seen_mask: new ort.Tensor('int32', seen, [1, 16, NONE]), assistant_random_u: new ort.Tensor('float32', [Math.random() * 0.99999], [1]), audio_random_u: new ort.Tensor('float32', Float32Array.from({ length: 16 }, () => Math.random() * 0.99999), [1, 16]) });
    if (!Number(pick.should_continue.data[0])) return { frames, done: true }; const code = Array.from(pick.frame_token_ids.data, Number); frames.push(code); code.forEach((v, k) => { seen[k * NONE + v] = 1; });
    const feed = { input_ids: int(row(ANSWER, code), [1, 1, WIDE]), past_valid_lengths: int([past++], [1]) }; for (let k = 0; k < LAYERS; k++) { feed['past_key_' + k] = out['present_key_' + k]; feed['past_value_' + k] = out['present_value_' + k]; } out = await next.run(feed);
  }
  return { frames, done: false };
}
async function heard(frames) {
  let kept = {}; const parts = [], size = s => s.reduce((a, b) => a * b, 1); for (const { in: k, shape: s } of shape.offsets) kept[k] = int(new Array(size(s)).fill(0), s);
  for (const four of shape.caches) for (const [k, , s, kind] of four) kept[k] = kind === 0.5 ? new ort.Tensor('float32', new Float32Array(size(s)), s) : int(new Array(size(s)).fill(kind), s);
  for (let i = 0; i < frames.length; i += AT_ONCE) {
    const some = frames.slice(i, i + AT_ONCE), r = await sound.run({ audio_codes: int(some.flat(), [1, some.length, 16]), audio_code_lengths: int([some.length], [1]), ...kept }), now = {}; parts.push(r.audio.data.slice(0, r.audio_lengths.data[0]));
    for (const o of shape.offsets) now[o.in] = r[o.out]; for (const four of shape.caches) for (const [k, to] of four) now[k] = r[to]; kept = now;
  }
  const wav = new Float32Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { wav.set(p, at); at += p.length; } return wav;
}

onmessage = ({ data: q }) => { queue = queue.then(() => answer(q)).catch(e => postMessage({ id: q.id, error: String(e?.message ?? e) })); };
let queue = Promise.resolve();
async function answer(q) {
  if (q.load) { await load(q.threads); return postMessage({ loaded: true }); }
  if (q.say) {
    // At times it stops too early, or runs on. What takes an unlikely time is said again; the last try is taken as it is.
    let best = null; const most = Math.ceil(q.most / SLICE); for (let go = 0; go < 3; go++) { const r = await slices(q.text, q.voice, most); best = r.frames; if (r.done && r.frames.length * SLICE >= q.least) break; }
    const wav = await heard(best); return postMessage({ id: q.id, wav, seconds: wav.length / HZ }, [wav.buffer]);
  }
  if (q.learn) {
    learn ??= await session(await open(LEARN, (got, of) => postMessage({ got, of })), 'learn', 'learn.data'); const n = q.wav.length / 2, r = await learn.run({ waveform: new ort.Tensor('float32', q.wav, [1, 2, n]), input_lengths: int([n], [1]) }), many = r.audio_code_lengths.data[0], w = r.audio_codes.dims[2];
    postMessage({ id: q.id, codes: Array.from({ length: many }, (_, i) => Array.from(r.audio_codes.data.slice(i * w, i * w + 16), Number)) });
  }
}
