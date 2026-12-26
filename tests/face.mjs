// node tests/face.mjs : how a face moves, without drawing it.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve: (s, c, next) => s === 'three' ? { url: new URL('../vendor/three/three.module.js', import.meta.url).href, shortCircuit: true } : next(s, c) });
const { createMoves, REST, FEELINGS, MOUTHS, blinkAt } = await import('../src/face/face.js');
let seed = 5; const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296, dt = 1 / 60, run = (m, s, o = {}, see = () => {}) => { let v; for (let t = 0; t < s; t += dt) see(v = m.update(dt, o)); return v; };

for (const set of [...Object.values(FEELINGS), ...Object.values(MOUTHS)]) for (const k in set) assert(k in REST, `${k} is no part of the face`);
// Blinks: about as often as people do, all the way shut, both eyes together, with steps in between.
{ const m = createMoves(random); let n = 0, was = 0, most = 0, half = 0; run(m, 120, { calm: true }, s => { assert.equal(s.shutL, s.shutR); if (s.shutL > 0.5 && was <= 0.5) n++; if (s.shutL > 0.2 && s.shutL < 0.8) half++; was = s.shutL; most = Math.max(most, s.shutL); assert(s.open < 0.001); }); assert(n > 20 && n < 60, `${n} blinks in two minutes`); assert(most > 0.95 && half > n); }
assert.equal(blinkAt(0.08), 1); assert.equal(blinkAt(1), 0);
// Every expression arrives, and leaves nothing behind.
for (const [name, set] of Object.entries(FEELINGS)) { const m = createMoves(random); m.feel = name; run(m, 1.5, { calm: true }); for (const k in set) assert(Math.abs(m.now[k] - set[k]) < 0.02, `${name}: ${k}`); m.feel = null; run(m, 2, { calm: true }); for (const k in REST) assert(Math.abs(m.now[k] - REST[k]) < 0.02, `${name} leaves ${k}`); }
// Talking opens and closes the mouth, and it stays shut afterwards.
{ const m = createMoves(random); let open = 0, shut = 0; run(m, 20, { talk: true }, s => { if (s.open > 0.25) open++; if (s.open < 0.06) shut++; }); assert(open > 200 && shut > 60, `${open} ${shut}`); assert(run(m, 1).open < 0.01); }
// One eye alone, from outside; asleep wins; looking stays within the eye.
{ const m = createMoves(random); m.drive = { shutL: 1, shutR: 0, open: 0.5 }; const s = run(m, 1); assert(s.shutL > 0.98 && s.shutR < 0.02 && Math.abs(s.open - 0.5) < 0.01); m.drive = null; assert(run(m, 1, { shut: true }).shutR > 0.98); assert(run(m, 1, { look: [9, -9] }).lookX <= 1); }
console.log('face: blinks, expressions, talking and one eye alone are fine');
