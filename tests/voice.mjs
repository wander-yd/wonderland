// node tests/voice.mjs : reading aloud, without the model: what is given to it, whose turn it is, how it is shaped, and that nothing is sent. The real one: node tools/voice.cjs
import assert from 'node:assert/strict';
import './setup/bare.mjs';
import { readFileSync, readdirSync } from 'node:fs';
const { pieces, syllables, number, createSpelling } = await import('../src/voice/words.js'), { stretch, tidy } = await import('../src/voice/shape.js'), { createVoice, threads, HIGH, FAST } = await import('../src/voice/voice.js');
const { READY } = await import('../src/voice/voices.js'), { FILES, LEARN } = await import('../src/voice/files.js'), { check } = await import('../src/voice/sample.js'), { LINES, lines } = await import('../src/voice/lines.js'), { createTokens } = await import('../src/voice/tokens.js');
const { EVERYBODY } = await import('../src/people/all.js');
const near = f => new URL('../src/voice/' + f, import.meta.url), spell = createSpelling(JSON.parse(readFileSync(near('simplified.json'), 'utf8')));

// What is typed becomes what can be said.
assert.equal(spell('廚房裡還有兩塊蛋糕 🍰！'), '厨房里还有两块蛋糕!'); assert.equal(spell('好啊'), '好啊。'); assert.equal(spell('hello there'), 'Hello there.'); assert.equal(spell('*笑* 「等一下」'), '笑等一下。'); assert.equal(spell('3.5公尺'), '三点五公尺。'); assert.equal(spell('Room 12'), 'Room 12.');
assert.deepEqual(['0', '7', '10', '12', '20', '105', '110', '2026', '10000', '12005', '007'].map(number), ['零', '七', '十', '十二', '二十', '一百零五', '一百一十', '二千零二十六', '一万', '一万二千零五', '零零七']);
assert.equal(syllables('你好'), 2); assert.equal(syllables('……！'), 0);
assert.deepEqual(pieces('晚安，明天見。'), ['晚安，明天見。']); assert.deepEqual(pieces('？！'), []); assert.deepEqual(pieces('今天外面下雪，屋子裡很暖。你要不要喝一杯熱茶？'), ['今天外面下雪，屋子裡很暖。', '你要不要喝一杯熱茶？']);
{ const long = '我們先去市場買菜，再去書店看看，'.repeat(12), all = pieces(long); assert.equal(all.join(''), long, 'nothing is lost'); assert(all.length > 3 && all.every(s => syllables(s) <= 40)); }
{ const t = createTokens({ vocab: { '▁': 1, a: 2, b: 3, ab: 4, '<0xE4>': 5, '<0xBD>': 6, '<0xA0>': 7 }, merges: ['a b'] }); assert.deepEqual(t('ab  ba你'), [1, 4, 1, 3, 2, 5, 6, 7]); }

// Longer or shorter, and as high as before.
const tone = (hz, s) => Float32Array.from({ length: 48000 * s }, (_, i) => 0.3 * Math.sin(2 * Math.PI * hz * i / 48000)), crossings = (a, from, to) => { let n = 0; for (let i = from + 1; i < to; i++) if (a[i - 1] < 0 && a[i] >= 0) n++; return n / (to - from) * 48000; };
for (const k of [HIGH[0] / FAST[1], 1, HIGH[1] / FAST[0]]) { const a = stretch(tone(200, 1), k); assert(Math.abs(a.length / 48000 - k) < 0.06, `${k}: ${a.length / 48000} s`); assert(Math.abs(crossings(a, 4800, a.length - 9600) - 200) < 6); }
{ const a = new Float32Array(48000 * 3); a.set(tone(200, 1), 48000); const b = tidy(a); assert(b.length > 48000 && b.length < 48000 * 1.3); assert.equal(tidy(new Float32Array(4800)).length, 0); }
assert(check(new Float32Array(48000 * 5)).wrong); assert(check(tone(200, 1)).wrong); assert(check(tone(200, 20)).wrong); assert(check(tone(200, 6)).wav);

// The voices that come with the house, the lines for a recording, and one exact version of every file.
assert.deepEqual(readdirSync(near('ready')).sort(), READY.map(([id]) => id + '.json').sort());
for (const [id] of READY) { const v = JSON.parse(readFileSync(near(`ready/${id}.json`), 'utf8')); assert(v.words && v.codes.length > 30 && v.codes.length < 200 && v.codes.every(c => c.length === 16 && c.every(n => Number.isInteger(n) && n >= 0 && n < 1024)), id); }
for (const { id, speaks: s } of EVERYBODY) if (s) assert(READY.some(([r]) => r === s.voice) && (s.high ?? 1) >= HIGH[0] && (s.high ?? 1) <= HIGH[1] && (s.fast ?? 1) >= FAST[0] && (s.fast ?? 1) <= FAST[1], id + ' speaks with a voice that is not there');
for (const l of ['zh', 'en']) for (let i = 0; i < 40; i++) { const s = lines(l), two = LINES[l].filter(x => s.includes(x)); assert.equal(two.length, 2, s); }
for (const [url, size] of Object.values({ ...FILES, ...LEARN })) assert(/^https:\/\/huggingface\.co\/[\w-]+\/[\w-]+\/resolve\/[0-9a-f]{40}\/[\w./]+$/.test(url) && size > 0, url);
for (const f of ['voice.js', 'reader.js', 'voices.js', 'sample.js', 'page.js', 'files.js']) { const code = readFileSync(near(f), 'utf8').replace(/^\s*\/\/.*$/gm, ''); assert(!/method:|XMLHttpRequest|sendBeacon|WebSocket|console\.\w+\([^)]*(text|words)/.test(code), f + ' may send or log what was said'); }
{ const { headers } = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8')), h = Object.fromEntries(headers[0].headers.map(h => [h.key, h.value])); assert.equal(h['Cross-Origin-Opener-Policy'], 'same-origin'); assert.equal(h['Cross-Origin-Embedder-Policy'], 'require-corp'); }
assert.deepEqual([threads(8, true), threads(4, true), threads(2, true), threads(16, true), threads(8, false)], [4, 2, 1, 4, 1]);

// Whose turn it is. A stand-in for the model says a second of tone for everything.
const kept = new Map(), store = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: k => kept.delete(k) }, asked = [], heard = [], begun = []; let made = 0, refuse = false, ended = 0;
const spawn = () => { made++; const w = { terminate() { ended++; }, postMessage(q) { asked.push(q); setTimeout(() => w.onmessage({ data: q.load ? refuse ? { error: 'no net' } : { loaded: true } : q.learn ? { id: q.id, codes: [[1]] } : { id: q.id, wav: tone(200, 1), seconds: 1 } })); } }; return w; };
const voices = { has: id => id === 'calm' || id === 'mine', get: async id => ({ words: id, codes: [] }) }, wait = async () => { do await new Promise(r => setTimeout(r, 30)); while (v.busy); };
const open = () => createVoice({ voices, store, usual: id => id === 'd' ? { voice: 'calm', high: 0.9 } : null, spawn, begins: (l, s, i) => begun.push([l.text, i]), play: async (wav, who, how) => { heard.push([who, how.high]); } });
let v = open(); assert.equal(v.state, 'off'); assert.equal(v.say({ who: 'a', text: '你好' }), false); assert.equal(made, 0, 'nothing starts by itself');
v.set('a', { voice: 'calm', high: 1.1 }); v.set('b', { voice: 'mine' }); assert(await v.start()); assert.equal(v.state, 'ready');
assert.equal(v.say({ who: 'c', text: '你好' }), false, 'nobody without a voice'); assert.equal(v.say({ who: 'a', text: '…' }), false);
assert(v.say({ who: 'a', text: '今天外面下雪，屋子裡很暖。你要不要喝一杯熱茶？' }) && v.say({ who: 'b', text: '好啊' })); await wait(); assert.deepEqual(heard, [['a', 1.1], ['a', 1.1], ['b', 1]]); assert.deepEqual(begun.map(b => b[1]), [0, 1, 0]);
assert(asked.filter(q => q.say).every(q => q.least < q.most && q.most < 12)); v.drop('mine'); assert.equal(v.of('b').voice, ''); assert.deepEqual(await v.learn(new Float32Array(4)), [[1]]);
heard.length = 0; v.say({ who: 'a', text: '一句話說到一半' }); v.hush(); await wait(); assert.equal(heard.length, 0, 'hushed before it was heard'); v.say({ who: 'a', text: '再來一句' }); await wait(); assert.equal(heard.length, 1);
assert.deepEqual([v.of('d').voice, v.of('d').high, v.of('d').fast], ['calm', 0.9, 1]); v.set('d', { voice: '' }); assert.equal(v.say({ who: 'd', text: '你好' }), false, 'silent when the player says so'); assert.equal(v.of('d').high, 0.9);
v.end(); kept.set('wonderland:voices', JSON.stringify({ ...JSON.parse(kept.get('wonderland:voices')), on: true })); v = open(); assert.equal(v.state, 'asleep', 'still on next time, but the model waits for the first line'); const n = made; v.say({ who: 'a', text: '早安' }); await wait(); assert.equal(made, n + 1); assert.equal(v.state, 'ready');
v.end(); assert.equal(v.state, 'off'); assert(ended >= 1); refuse = true; const warn = console.warn; console.warn = () => {}; assert.equal(await v.start(), false); assert.equal(v.state, 'broken'); assert.equal(v.why, 'no net'); refuse = false; assert(await v.start(), 'it can be tried again'); v.end(); console.warn = warn;
console.log(`voice: ${READY.length} voices, ${Math.round(Object.values(FILES).reduce((n, f) => n + f[1], 0) / 1e6)} MB to download`);
