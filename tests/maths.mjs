// node tests/maths.mjs : the small sums, and that nobody writes their own again.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { D, clamp, mix, glide, smooth, smoothstep, turn } from '../src/maths.js';

assert.equal(clamp(2), 1); assert.equal(clamp(-3, -1, 5), -1); assert.equal(mix(2, 4, 0.5), 3); assert.equal(glide(0.5), 0.5); assert.equal(smooth(9, 2, 4), 1); assert.equal(smooth(3, 2, 4), 0.5); assert.equal(smooth(1, 4, 2), 1); assert.equal(smoothstep(2, 4, 3), 0.5);
assert(Math.abs(turn(350 * D) + 10 * D) < 1e-12 && Math.abs(turn(-190 * D) - 170 * D) < 1e-12);
const src = new URL('../src/', import.meta.url), own = [];
for (const f of readdirSync(src, { recursive: true }).map(f => f.replaceAll('\\', '/')).filter(f => f.endsWith('.js') && f !== 'maths.js' && !/-(light|off)\.js$/.test(f))) if (/^(export )?const [^\n]*\b(clamp|turn|wrap) = (\(v, a[^)]*\)|a) => Math\.(min|atan2)\(/m.test(readFileSync(new URL(f, src), 'utf8'))) own.push(f);
assert.deepEqual(own, [], 'take these from src/maths.js'); console.log('maths: one of each');
