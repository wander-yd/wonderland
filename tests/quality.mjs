// node tests/quality.mjs : the modes, the memory, the frame limit and the automatic steps.
import assert from 'node:assert/strict';
import { createQuality, createAuto, ladder, preset, WINDOW, SETTLE } from '../src/quality.js';
const box = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };

const store = box(), q = createQuality({ dpr: () => 2, store }), heard = [];
q.follow(l => heard.push(l)); assert.deepEqual([q.mode, q.now.res, q.now.view], ['auto', 1.5, 'far']);
q.choose('save'); q.choose('even'); q.choose('custom'); assert.equal(q.now.res, preset('even', 2).res);
q.set('res', 0.8); q.set('people', 'high'); assert.deepEqual(heard, ['high', 'low', 'medium', 'high']);
const again = createQuality({ dpr: () => 2, store }); assert.deepEqual([again.mode, again.now], ['custom', q.now]);
store.setItem('wonderland:quality', '{"mode":"custom","custom":{"res":99,"rate":"x","view":7}}'); assert.deepEqual(createQuality({ dpr: () => 1, store }).now, { res: 1, rate: 60, view: 'middle', people: 'medium' });
assert.equal(createQuality({ dpr: () => 1, store: { getItem() { throw 1; }, setItem() { throw 1; } } }).mode, 'auto');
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
console.log('quality: modes, memory, limit and automatic steps work');
