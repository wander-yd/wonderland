// 跑全部測試，好幾個同時跑。
// node tests/all.mjs [part of a name ..] : every test in this folder, several at once, the slow ones first. npm test does this.
// A new test only has to be a file here. It prints what a test said when it fails, and the times at the end with --times.
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { availableParallelism, freemem } from 'node:os';
import { fileURLToPath } from 'node:url';

// Tests that do more than one job, told by a number or by words, and those that take long. The walk goes through the house once more with the furniture of every day.
const JOBS = { hands: ['wander', 'lotus', 'daisy', 'metachan', 'hugs', 'quick'].map(n => ['7', n]), walk: 5, life: 3, contact: 4, blanket: 4, together: 10, lying: 5 }, LONG = ['contact', 'blanket', 'lying', 'onebed', 'maker', 'moves', 'clipping', 'palms', 'hands', 'switch', 'closet', 'reach', 'life', 'fly', 'layers', 'sight', 'cast', 'walk'], NOT = ['all', 'garment'];
const only = process.argv.slice(2).filter(a => !a.startsWith('--')), times = process.argv.includes('--times'), rank = n => { const i = LONG.indexOf(n); return i < 0 ? 99 : i; };
const names = readdirSync(new URL('.', import.meta.url)).filter(f => f.endsWith('.mjs')).map(f => f.slice(0, -4)).filter(n => !NOT.includes(n) && (!only.length || only.some(o => n.includes(o)))).sort((a, b) => rank(a) - rank(b));
const queue = names.flatMap(n => JOBS[n] ? (Array.isArray(JOBS[n]) ? JOBS[n].map(args => [n, ...args]) : Array.from({ length: JOBS[n] }, (_, i) => [n, String(i)])) : [[n]]).concat(names.includes('walk') ? [['walk', '0', 'everyday']] : []), all = queue.length, failed = [], took = [], start = Date.now();
const run = ([name, ...args]) => new Promise(done => {
  const t = Date.now(), p = spawn(process.execPath, [fileURLToPath(new URL(name + '.mjs', import.meta.url)), ...args]); let said = ''; for (const s of [p.stdout, p.stderr]) s.on('data', d => { said += d; });
  p.on('close', code => { const title = [name, ...args].join(' '); took.push([Date.now() - t, title]); if (code) { failed.push(title); console.log(`\nFAILED ${title}\n${said.trim()}\n`); } else console.log(`ok ${title}${said.trim() ? ': ' + said.trim().split('\n').at(-1).slice(0, 150) : ''}`); done(); });
});
const worker = async () => { while (queue.length) await run(queue.shift()); };
await Promise.all(Array.from({ length: Math.max(1, Math.min(availableParallelism(), Math.floor(freemem() / 7e8))) }, worker));
if (times) for (const [ms, n] of took.sort((a, b) => b[0] - a[0]).slice(0, 15)) console.log(`${(ms / 1000).toFixed(1)} s  ${n}`);
console.log(failed.length ? `\n${failed.length} of ${all} failed: ${failed.join(', ')}` : `\nall ${all} passed in ${Math.round((Date.now() - start) / 1000)} s`); process.exitCode = failed.length ? 1 : 0;
