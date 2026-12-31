// node tests/hear.mjs : the brook and the waterfall are louder the nearer you are, fade little by little, and are never cut off after a few steps.
import './setup/plain.mjs';
import assert from 'node:assert/strict';
globalThis.location ??= { search: '' };
const { createHear } = await import('../src/outdoors/hear.js'), { createLand, near, along } = await import('../src/outdoors/land.js'), { LEVELS } = await import('../src/outdoors/map.js'), { FOOT } = await import('../src/outdoors/brook.js'), { GROUND_Y } = await import('../src/land.js');
const land = createLand(), hear = createHear({ line: land.brook, quick: s => land.speed(LEVELS, s), height: s => GROUND_Y + along(LEVELS, s), fall: [FOOT[0], 1.2, FOOT[1]] }), dB = v => 20 * Math.log10(v);

// Straight towards the waterfall: every metre louder.
let last = 0; for (let d = 40; d >= 0; d--) { const v = hear(FOOT[0] - d * 0.7, FOOT[1] - d * 0.7).fall.much; assert(v > last, `the waterfall is not louder at ${d} m`); last = v; }
// Along every path: no step of a metre changes the water by more than 6 dB, and nearer to the brook means louder.
const all = []; for (const [name, line] of Object.entries(land.ways)) { let was = null, at = -9; for (const [x, z, s] of line) { if (s - at < 1) continue; const { brook, fall } = hear(x, z), now = dB(brook.much); if (was !== null) assert(Math.abs(now - was) < 6 * (s - at), `${name}: the brook jumps from ${was.toFixed(0)} to ${now.toFixed(0)} dB at ${x.toFixed(1)}, ${z.toFixed(1)}`); was = now; at = s; all.push([near(land.brook, x, z, 90).d, now]); assert(brook.much <= 1 && fall.much <= 1); } }
const mean = (a, b) => { const l = all.filter(([d]) => d >= a && d < b); return l.reduce((t, [, v]) => t + v, 0) / l.length; }, steps = [[0, 2], [3, 5], [7, 10], [14, 18], [24, 30]].map(r => mean(...r));
for (let i = 1; i < steps.length; i++) assert(steps[i] < steps[i - 1] - 2, `not softer further away: ${steps.map(v => v.toFixed(0))}`); assert(steps.at(-1) > steps[0] - 40, 'cut off');
console.log(`hear: the brook from the bank to 27 m away: ${steps.map(v => v.toFixed(0)).join(', ')} dB`);
