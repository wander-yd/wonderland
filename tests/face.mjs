// node tests/face.mjs : how a face moves, without drawing it.
import assert from 'node:assert/strict';
import './setup/bare.mjs';
const { createMoves, REST, FEELINGS, HEADS, HOW, MOUTHS, blinkAt } = await import('../src/face/face.js');
let seed = 5; const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296, dt = 1 / 60, run = (m, s, o = {}, see = () => {}) => { let v; for (let t = 0; t < s; t += dt) see(v = m.update(dt, o)); return v; };

for (const set of [...Object.values(FEELINGS), ...Object.values(MOUTHS)]) for (const k in set) assert(k in REST, `${k} is no part of the face`);
// Blinks: about as often as people do, all the way shut, both eyes together, with steps in between.
{ const m = createMoves(random); let n = 0, was = 0, most = 0, half = 0; run(m, 120, { calm: true }, s => { assert.equal(s.shutL, s.shutR); if (s.shutL > 0.5 && was <= 0.5) n++; if (s.shutL > 0.2 && s.shutL < 0.8) half++; was = s.shutL; most = Math.max(most, s.shutL); assert(s.open < 0.001); }); assert(n > 20 && n < 60, `${n} blinks in two minutes`); assert(most > 0.95 && half > n); }
assert.equal(blinkAt(0.08), 1); assert.equal(blinkAt(1), 0);
// Every expression arrives, and leaves nothing behind.
for (const [name, set] of Object.entries(FEELINGS)) { const m = createMoves(random); m.feel = name; const kept = run(m, 3, { calm: true }); for (const k in set) assert(Math.abs(m.now[k] - set[k]) < 0.02, `${name}: ${k}`); assert(kept.over > 0.95, `${name} does not show through the hair`); m.feel = null; assert.equal(run(m, 3, { calm: true }).over, 0, `${name} stays in the hair`); for (const k in REST) assert(Math.abs(m.now[k] - REST[k]) < 0.02, `${name} leaves ${k}`); }
// Talking opens and closes the mouth, and it stays shut afterwards.
{ const m = createMoves(random); let open = 0, shut = 0; run(m, 20, { talk: true }, s => { if (s.open > 0.25) open++; if (s.open < 0.06) shut++; }); assert(open > 200 && shut > 60, `${open} ${shut}`); assert(run(m, 1).open < 0.01); }
// One eye alone, from outside; asleep wins; looking stays within the eye.
{ const m = createMoves(random); m.drive = { shutL: 1, shutR: 0, open: 0.5 }; const s = run(m, 1); assert(s.shutL > 0.98 && s.shutR < 0.02 && Math.abs(s.open - 0.5) < 0.01); m.drive = null; assert(run(m, 1, { shut: true }).shutR > 0.98); assert(run(m, 1, { look: [9, -9] }).lookX <= 1); }
// Every part has a pace, every expression a head, and the head comes back.
assert.deepEqual(Object.keys(HOW).sort(), Object.keys(REST).sort()); assert.deepEqual(Object.keys(HEADS).sort(), Object.keys(FEELINGS).sort());
for (const [name, to] of Object.entries(HEADS)) { const m = createMoves(random); m.feel = name; run(m, 2); to.forEach((v, i) => assert(Math.abs(m.head[i] - v) < 0.1, `${name}: head`)); m.feel = null; run(m, 2); assert.deepEqual(m.head, [0, 0, 0]); m.feel = name; run(m, 1, { calm: true }); assert(m.head.every(v => Math.abs(v) < 0.1), 'the head moves although little movement was asked for'); }
// The brows lead, the mouth follows, the cheeks come last; nothing goes far past its place, and changing one's mind halfway leaves nothing behind.
{ const m = createMoves(random), half = {}; m.feel = 'laugh'; run(m, 2, {}, () => { half.t = (half.t ?? 0) + dt; for (const k of ['browL', 'browR', 'lift', 'blush']) if (!half[k] && m.now[k] > FEELINGS.laugh[k] / 2) half[k] = half.t; for (const k of ['browL', 'lift', 'open']) assert(m.now[k] < FEELINGS.laugh[k] * 1.25, `${k} swings too far`); }); assert(half.browL <= half.browR && half.browR < half.lift && half.lift < half.blush, JSON.stringify(half)); }
{ const m = createMoves(random); for (const name of Object.keys(FEELINGS)) { m.feel = name; run(m, 0.07); } m.feel = null; run(m, 4, { calm: true }); for (const k in REST) assert(Math.abs(m.now[k] - REST[k]) < 0.02, `${k} is left over`); }
// Blinking, glancing about and talking alone never show through the hair; very long pictures break nothing.
{ const m = createMoves(random); run(m, 60, {}, s => assert(s.over < 0.05)); run(m, 30, { talk: true }, s => assert(s.over < 0.05, 'talking')); m.feel = 'surprise'; for (let i = 0; i < 40; i++) { const s = m.update(i % 3 ? 0.4 : 0); for (const k in s) assert(Number.isFinite(s[k]) && Math.abs(s[k]) < 4, `${k} ${s[k]}`); } }
console.log('face: blinks, expressions, talking and one eye alone are fine');
