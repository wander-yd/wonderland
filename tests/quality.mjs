// node tests/quality.mjs : the modes, the memory, the frame limit and the automatic steps.
import assert from 'node:assert/strict';
import { createQuality, createAuto, createEase, ladder, preset, WINDOW, SETTLE } from '../src/quality.js';
const box = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };

const store = box(), q = createQuality({ dpr: () => 2, store }), heard = [];
q.follow(l => heard.push(l)); assert.deepEqual([q.mode, q.now.res, q.now.view], ['auto', 1.5, 'far']);
q.choose('save'); q.choose('even'); q.choose('custom'); assert.equal(q.now.res, preset('even', 2).res);
q.set('res', 0.8); q.set('people', 'high'); assert.deepEqual(heard, ['high', 'low', 'medium', 'high']);
const again = createQuality({ dpr: () => 2, store }); assert.deepEqual([again.mode, again.now], ['custom', q.now]);
store.setItem('wonderland:quality', '{"mode":"custom","custom":{"res":99,"rate":"x","view":7}}'); assert.deepEqual(createQuality({ dpr: () => 1, store }).now, { res: 1, rate: 60, view: 'middle', people: 'medium' });
assert.equal(createQuality({ dpr: () => 1, store: { getItem() { throw 1; }, setItem() { throw 1; } } }).mode, 'auto');
assert.deepEqual([1, 1.5, 3].map(d => preset('save', d).rate), [60, 60, 30], 'saving is smooth on a laptop, and spares the battery of a phone');
for (const d of [1, 1.25, 1.5, 2, 3]) { const [a, b, c] = ['save', 'even', 'high'].map(m => preset(m, d).res), l = ladder(d); assert(a < b && b <= c); assert(l.every((s, i) => !i || s.res <= l[i - 1].res)); }

for (const [hz, rate, want] of [[60, 30, 30], [144, 60, 60], [60, 60, 60], [120, 30, 30], [90, 60, 60], [120, 0, 120]]) {
  const f = createQuality({ dpr: () => 1, store: box() }); f.set('rate', rate); let n = 0; for (let i = 0; i < hz * 10; i++) n += f.due(1000 + i * 1000 / hz + (i % 3 - 1) * 0.4);
  assert(Math.abs(n / 10 - want) <= want * 0.1, `${hz} Hz limited to ${rate} gave ${n / 10}`);
}
// speed(step) is the time one frame takes there
const play = (speed, windows, a = createAuto(6)) => { for (let i = 0; i < windows * (WINDOW + SETTLE); i++) a.frame(speed(a.at, i)); return a; };
assert.equal(play(() => 1 / 60, 50).at, 0);
assert.equal(play(at => [0.05, 0.04, 0.03, 0.02, 0.016, 0.01][at], 60).at, 3);
const saver = play(() => 1 / 30, 60); assert(saver.given && saver.at === 0, 'a screen held at 30 keeps its picture');
assert.equal(play((at, i) => i < 900 ? 0.05 - at * 0.008 : 1 / 60, 200).at, 0, 'comes back up after a slow spell');
let changes = 0; { const a = createAuto(6); for (let i = 0; i < 40000; i++) changes += a.frame(a.at < 2 ? 0.03 : 1 / 60); assert.equal(a.at, 2); } assert(changes <= 4, `flips ${changes} times`);
// Softer while moving. cost(at): the time one frame takes there; a screen of 60 Hz shows a late one a whole beat later.
const beat = t => Math.ceil(t * 60 - 0.02) / 60;
const walks = (cost, rounds, e = createEase(3), move = 5, stand = 3) => { let turns = 0; const at = []; for (let r = 0; r < rounds; r++) { for (const [on, long] of [[true, move], [false, stand]]) for (let t = 0; t < long;) { const s = beat(cost(e.at, turns)); t += s; if (e.frame(s, on)) turns++; } assert.equal(e.at, 0, 'sharp again when you stand'); at.push(e.walk); } return { turns, at }; };
let i60 = 0; const jitter = (a, b) => () => i60++ % 3 ? a : b;
assert.equal(walks(() => 0.012, 40).turns, 0, 'a fast one never changes');
{ const j = jitter(0.015, 0.018), r = walks(at => at ? 0.012 : j(), 50); assert.equal(r.at[0], 1); assert(r.turns <= 50 * 2 + 12, `${r.turns} changes in 50 walks`); assert(r.at.filter(a => a === 1).length > 45, 'stays where it runs well'); }
{ const j = jitter(0.015, 0.018), r = walks(at => at === 2 ? 0.012 : j(), 1); assert(r.at[0] === 0, 'no better one step down: gives the picture back'); }
{ const j = jitter(0.015, 0.03), r = walks(j, 20); assert(r.turns <= 14, `busy with something else: ${r.turns} changes`); }
{ const e = createEase(3); walks(at => at ? 0.012 : 0.018, 1, e); assert.equal(e.walk, 1); walks(() => 0.012, 40, e); assert.equal(e.walk, 0, 'goes back to sharp walks'); }
{ const f = createQuality({ dpr: () => 1.5, store: box() }); let res = new Set(); for (let i = 0; i < 300; i++) { f.frame(f.now.res > 1.3 ? 1 / 30 : 1 / 60, false, true); res.add(f.now.res); } assert.deepEqual([...res], [1.5, 1.25]); for (let i = 0; i < 90; i++) f.frame(1 / 60, false, false); assert.equal(f.now.res, 1.5);
  f.choose('high'); for (let i = 0; i < 300; i++) f.frame(1 / 30, false, true); assert.equal(f.now.res, 1.5, 'only in the automatic mode'); }
{ const f = createQuality({ dpr: () => 1.5, store: box() }); for (let i = 0; i < 3000; i++) f.frame(0.018 + f.now.res * 0.016 - (f.now.people === 'high' ? 0 : 0.012), false, true); assert.equal(f.now.people, 'medium', 'a slow one still gets less detail'); }
console.log('quality: modes, memory, limit and automatic steps work');
