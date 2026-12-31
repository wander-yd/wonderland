// 發版前的全部檢查，分成幾份同時跑。
// node tools/whole.mjs [2/10] : every test and every browser check of the house, or the second of ten parts. .github/workflows/whole.yml runs ten machines this way, so the whole takes minutes.
// The parts are made by how long each check takes, so that no machine waits for another. A new tests/*.mjs or a tools/*.cjs named in CHECKS comes in by itself; one that isn't in SECONDS counts as 20 s.
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// The browser checks, each with the screens it can do one by one.
const CHECKS = { menu: ['desk', 'phone', 'small', 'wide'], talk: ['desk', 'phone', 'small', 'wide'], people: ['desk', 'phone'], posing: [], wardrobe: [], point: [], odd: [], face: [], hint: [], sound: [], snow: [], observe: [], stroke: [], hills: [], tube: [], interface: [], inside: [], flicker: [] };
const TIMES = { walk: 5, life: 3, contact: 4, blanket: 4 }, NOT = ['all', 'garment', 'live'];
// Seconds on a machine that does several at once; only the big ones matter.
const SECONDS = { menu: 100, talk: 60, people: 370, posing: 200, wardrobe: 240, observe: 180, point: 165, tube: 160, inside: 260, interface: 400, stroke: 90, hills: 85, odd: 75, contact: 130, hands: 260, clipping: 120, life: 105, fly: 110, switch: 95, closet: 95, blanket: 30 };

const root = new URL('../', import.meta.url), [part, parts] = (process.argv[2] ?? '1/1').split('/').map(Number);
const node = readdirSync(new URL('tests/', root)).filter(f => f.endsWith('.mjs')).map(f => f.slice(0, -4)).filter(n => !NOT.includes(n));
const jobs = [...node.flatMap(n => TIMES[n] ? Array.from({ length: TIMES[n] }, (_, i) => [n, `tests/${n}.mjs`, String(i)]) : [[n, `tests/${n}.mjs`]]), ['walk', 'tests/walk.mjs', '0', 'everyday'],
  ...Object.entries(CHECKS).flatMap(([n, screens]) => screens.length ? screens.map(s => [n, `tools/${n}.cjs`, '/tmp/pictures', s]) : [[n, `tools/${n}.cjs`]])].map(([n, ...args]) => ({ long: args[0].startsWith('tests/') && CHECKS[n] ? 20 : SECONDS[n] ?? 20, args })).sort((a, b) => b.long - a.long);
const shares = Array.from({ length: parts }, () => ({ long: 0, jobs: [] }));
for (const j of jobs) { const s = shares.reduce((a, b) => b.long < a.long ? b : a); s.long += j.long; s.jobs.push(j); }

const { jobs: queue } = shares[part - 1], all = queue.length, failed = [], start = Date.now();
const run = ({ args }) => new Promise(done => {
  const t = Date.now(), p = spawn(process.execPath, args, { cwd: fileURLToPath(root) }); let said = ''; for (const s of [p.stdout, p.stderr]) s.on('data', d => { said += d; });
  p.on('close', code => { const title = args.join(' '), s = Math.round((Date.now() - t) / 1000); if (code) { failed.push(title); console.log(`\nFAILED ${s} s ${title}\n${said.trim()}\n`); } else console.log(`ok ${s} s ${title}`); done(); });
});
await Promise.all([0, 1].map(async () => { while (queue.length) await run(queue.shift()); }));
console.log(failed.length ? `\n${failed.length} of ${all} failed: ${failed.join(', ')}` : `\nall ${all} passed in ${Math.round((Date.now() - start) / 1000)} s`); process.exitCode = failed.length ? 1 : 0;
