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
// Hardly a screen shows exactly 60 or 120. A limit must not drop a picture every few seconds because of that.
for (const hz of [59.94, 60.05, 60.3, 60.6, 119.9, 120.5]) for (const rate of [30, 60]) {
  const f = createQuality({ dpr: () => 1, store: box() }), gaps = []; f.set('rate', rate); let was = 0; for (let i = 0; i < hz * 60; i++) { const now = 1000 + i * 1000 / hz + (i % 3 - 1) * 0.2; if (f.due(now)) { if (was) gaps.push(now - was); was = now; } }
  const usual = 1000 / hz * Math.round(hz / rate), odd = gaps.slice(5).filter(g => Math.abs(g - usual) > 3).length; assert.equal(odd, 0, `${hz} Hz limited to ${rate}: ${odd} uneven pictures a minute`);
}
// The automatic mode on a phone is even on every screen, also where 60 doesn't go into its beats.
for (const [hz, want] of [[60, 60], [90, 90], [120, 60], [144, 72]]) { const f = createQuality({ dpr: () => 2, store: box(), touch: () => true }), gaps = []; let was = 0; for (let i = 0; i < hz * 20; i++) { const now = 1000 + i * 1000 / hz + (i % 3 - 1) * 0.2; if (f.due(now)) { if (was) gaps.push(now - was); was = now; } } assert.equal(gaps.slice(5).filter(g => Math.abs(g - 1000 / want) > 3).length, 0, `${hz} Hz: uneven`); }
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
// What suits this device is remembered, or a slow one goes through all the late pictures again at every opening.
{ const store = box(), slow = f => { for (let i = 0; i < 4000; i++) f.frame(f.now.res * 0.027, false); return f; }, open = (more = {}) => createQuality({ dpr: () => 2.75, store, today: () => 100, ...more });
  const res = slow(open()).now.res; assert(res < 0.9); assert.equal(open().now.res, res, 'begins where it ran well'); assert.equal(open({ today: () => 200 }).now.res, 1.5, 'forgets after a while'); assert.equal(open({ dpr: () => 1.5 }).now.res, 1.5, 'another screen begins afresh');
  const f = open(); let changes = 0; f.watch(() => changes++); changes = 0; slow(f); assert.equal(changes, 0, 'the same day it does not try what was too slow'); f.choose('auto'); assert.equal(f.now.res, 1.5, 'chosen again, it begins afresh'); }
// A phone that is held at 30 by its low power mode gets its picture back, also when it began further down, and that isn't taken for what suits it.
{ const a = play(() => 1 / 30, 60, createAuto(6, { at: 3 })); assert(a.given && a.at === 3 && !a.sure); const b = play(at => [0.05, 0.045, 0.04, 0.035, 0.03, 0.026][at], 60); assert(b.at === 5 && b.sure, 'slow everywhere, but better at the end'); }
// A walk is softer only while it lasts; the canvas is made again for what stays (src/main.js).
{ const f = createQuality({ dpr: () => 1.5, store: box() }); for (let i = 0; i < 40; i++) f.frame(f.now.res > 1.3 ? 1 / 30 : 1 / 60, false, true); assert.deepEqual([f.now.res, f.lasting], [1.25, 1.5]); f.choose('even'); assert.equal(f.lasting, f.now.res); }
// In play the people change when their programs are there; the resolution doesn't wait for them.
{ const f = createQuality({ dpr: () => 2, store: box() }), heard = [], asked = []; f.follow(l => heard.push(l)); f.ahead = (l, wanted) => new Promise(k => asked.push({ l, wanted, k })); const settle = () => new Promise(k => setTimeout(k));
  f.choose('save'); assert.equal(f.now.res, 1); await settle(); assert.deepEqual(heard, ['high'], 'not before'); asked[0].k(); await settle(); assert.deepEqual(heard, ['high', 'low']);
  f.choose('even'); f.choose('save'); assert.equal(asked[1].wanted(), false, 'off again'); asked[1].k(); await settle(); assert.deepEqual(heard, ['high', 'low']); }
{ const f = createQuality({ dpr: () => 2.75, store: box(), touch: () => true }); assert.equal(f.now.rate, 60, 'a phone in the automatic mode'); f.choose('high'); assert.equal(f.now.rate, 0); }
console.log('quality: modes, memory, limit and automatic steps work');
