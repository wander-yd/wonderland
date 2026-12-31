// node tools/ear.mjs [name] : how loud and how sharp each sound is that src/small-sounds.js works out, against a step on the wooden floor, and which level would make it 1.6 times a step. The recorded ones are measured by tools/sound.cjs, in a browser.
import { SMALL, render } from '../src/small-sounds.js';
import { listen, soften, fit, MOST } from './ear.js';
// The same chance numbers every time, so that a sound measures the same twice.
const dice = () => { let s = 7; return () => (s = s * 16807 % 2147483647) / 2147483647; };
export function hear(name, made = SMALL[name]) { const { level, top = 20000 } = made, a = soften(render(name, 48000, dice(), made), 48000, top); for (let i = 0; i < a.length; i++) a[i] *= level * 0.96; return listen(a, 48000); }
if (process.argv[1]?.endsWith('ear.mjs')) for (const name of process.argv[2] ? [process.argv[2]] : Object.keys(SMALL)) { const { loud, sharp } = hear(name), bad = [loud > MOST.loud && 'TOO LOUD', sharp > MOST.sharp && 'TOO SHARP: lower top'].filter(Boolean).join(', '); console.log(`${name.padEnd(9)} ${loud.toFixed(1)} times a step, ${sharp.toFixed(1)} acum. level for 1.6 times: ${(SMALL[name].level * fit(loud, 1.6)).toFixed(3)} ${bad}`); }
