// node tests/harsh.mjs : no small sound that is worked out is too loud or too sharp. The recorded ones are measured the same way by tools/sound.cjs.
import assert from 'node:assert/strict';
import { SMALL } from '../src/small-sounds.js';
import { hear } from '../tools/ear.mjs';
import { MOST } from '../tools/ear.js';

const harsh = q => q.loud > MOST.loud || q.sharp > MOST.sharp, said = q => `${q.loud.toFixed(1)} times a step (${MOST.loud} at most), ${q.sharp.toFixed(1)} acum (${MOST.sharp} at most)`;
// The ear itself: louder is louder, higher is sharper, and what the owner called harsh in v1.6.0 is caught.
const noise = (level, top, k = 1) => { let v = 0; return hear('noise', { level, top, long: 0.5, make: () => (t, n) => (v += (n() - v) * k) }); };
assert(noise(0.2, 2000).loud > noise(0.05, 2000).loud * 2); assert(noise(0.1, 6000).sharp > noise(0.1, 1000).sharp * 1.3); assert(harsh(noise(0.4, 20000, 0.3)), 'a plain burst of noise passes');
const all = Object.entries(SMALL).map(([name, made]) => [name, made, hear(name)]), bad = all.filter(([, , q]) => harsh(q));
assert.deepEqual(bad.map(([name, , q]) => `${name}: ${said(q)}`), [], 'harsh sounds. node tools/ear.mjs says which level fits; a lower top makes one less sharp');
for (const [name, { top, of }, q] of all) { assert(q.loud > 0.4, `${name} can hardly be heard`); assert(top === undefined || top >= 300, name); assert([undefined, 'water', 'flame', 'ball'].includes(of), `${name}: no slider ${of}`); }
console.log(`harsh: ${all.length} sounds, the loudest ${Math.max(...all.map(q => q[2].loud)).toFixed(1)} times a step, the sharpest ${Math.max(...all.map(q => q[2].sharp)).toFixed(1)} acum`);
