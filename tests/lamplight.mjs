// node tests/lamplight.mjs : snow and ground outside, between the blue of the sky and the orange of the lamps, never turn purple.
import assert from 'node:assert/strict';
import './setup/bare.mjs';
const { unmixed, UNMIXED } = await import('../src/painted.js'), { createMaterial } = await import('../src/materials.js');
const SKY = [0.16, 0.24, 0.52], LAMP = [0.95, 0.5, 0.2], purple = ([r, g, b]) => (r + b) / 2 - g; let worst = -9, was = -9;
for (let i = 0; i <= 20; i++) for (let j = 0; j <= 20; j++) { const c = SKY.map((v, k) => v * i / 20 + LAMP[k] * j / 20), [r, g, b] = c, u = unmixed(c), most = Math.max(...c); if (!most) continue; assert(u[0] === r && u[2] === b && u[1] >= g, 'only the green may rise'); const even = Math.min(r, b) / Math.max(r, b); if (even > 0.75) { was = Math.max(was, purple(c) / most); worst = Math.max(worst, purple(u) / most); } }
assert(was > 0.12, 'the lights of this test make no purple'); assert(worst < 0.08 && worst < was / 2, `still purple: ${worst.toFixed(3)}`);
for (const grey of [0.1, 0.5, 1]) assert.deepEqual(unmixed([grey, grey, grey]), [grey, grey, grey], 'grey stays grey'); { const [r, g, b] = SKY, u = unmixed(SKY); assert(u[1] <= b, 'blue sky turns green'); }
assert(UNMIXED.includes('unmixed(vec3'));
for (const n of ['snow', 'litter']) assert(createMaterial(n, 1, 1).defines?.OPEN, `${n} lies outside and may turn purple`); assert(!createMaterial('timber', 1, 1).defines?.OPEN, 'indoors nothing changes');
console.log(`lamplight: purple ${was.toFixed(2)} before, ${worst.toFixed(2)} after`);
