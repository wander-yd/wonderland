// 發版前的全部檢查，分成幾份同時跑。
// node tools/whole.mjs [2/16] : every test and every browser check of the house, or the second of sixteen parts. .github/workflows/whole.yml runs sixteen machines this way, so the whole takes minutes.
// The parts are made by how long each check takes, so that no machine waits for another. A new tests/*.mjs or a tools/*.cjs named in CHECKS comes in by itself; one that isn't in SECONDS counts as 10 s.
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// The browser checks, each with the screens or people it can do one by one.
const CHECKS = { menu: ['desk', 'phone', 'small', 'wide'], talk: ['desk', 'phone', 'small', 'wide'], people: ['desk', 'phone'], interface: ['desk', 'phone', 'small', 'wide', 'tiny', 'deske'], observe: ['mouse', 'finger', 'side'], point: ['mouse', 'finger'], tube: ['mouse', 'small', 'finger', 'side', 'wide'], inside: ['wander', 'lotus', 'daisy', 'metachan', 'coco'], posing: [], wardrobe: [], odd: [], face: [], hint: [], sound: [], 'own-songs': [], reading: ['desk', 'phone', 'small', 'side'], backup: ['desk', 'phone'], cutting: [], knife: [], soup: [], snow: [], stroke: [], hills: [], flicker: [], smooth: [], pad: ['keys', 'pads', 'phone', 'english'] };
const TIMES = { walk: 5, life: 3, contact: 4, blanket: 4, together: 10, lying: 5, hands: ['wander', 'lotus', 'daisy', 'metachan', 'hugs', 'quick'].map(n => ['7', n]) }, NOT = ['all', 'garment', 'live'];
// Seconds on GitHub's machines; only the big ones matter. LIMIT: a check that takes longer hangs, and is stopped with what it said so far.
const SECONDS = { menu: 200, talk: 100, people: 350, interface: 160, observe: 110, point: 120, tube: 95, inside: 280, posing: 200, wardrobe: 260, face: 150, stroke: 120, hills: 90, odd: 75, snow: 95, cutting: 90, knife: 90, soup: 90, sound: 80, smooth: 75, pad: 40, 'own-songs': 45, reading: 240, backup: 70 }, NODE = { contact: 65, hands: 60, together: 30, clipping: 100, life: 80, fly: 90, switch: 80, closet: 80, maker: 76, looking: 36, sight: 30, reach: 26 }, LIMIT = 600;

const root = new URL('../', import.meta.url), [part, parts] = (process.argv[2] ?? '1/1').split('/').map(Number);
const node = readdirSync(new URL('tests/', root)).filter(f => f.endsWith('.mjs')).map(f => f.slice(0, -4)).filter(n => !NOT.includes(n));
const jobs = [...node.flatMap(n => Array.isArray(TIMES[n]) ? TIMES[n].map(args => [n, `tests/${n}.mjs`, ...args]) : TIMES[n] ? Array.from({ length: TIMES[n] }, (_, i) => [n, `tests/${n}.mjs`, String(i)]) : [[n, `tests/${n}.mjs`]]), ['walk', 'tests/walk.mjs', '0', 'everyday'],
  ...Object.entries(CHECKS).flatMap(([n, screens]) => screens.length ? screens.map(s => [n, `tools/${n}.cjs`, '/tmp/pictures', s]) : [[n, `tools/${n}.cjs`]])].map(([n, ...args]) => ({ page: args[0].startsWith('tools/'), long: (args[0].startsWith('tools/') ? SECONDS : NODE)[n] ?? 10, args })).sort((a, b) => b.long - a.long);
// A page draws without a graphics card and wants the whole machine, so pages run one after another, with one test of plain numbers beside them.
const shares = Array.from({ length: parts }, () => ({ page: 0, node: 0, jobs: [] }));
for (const j of jobs) { const k = j.page ? 'page' : 'node', s = shares.reduce((a, b) => b[k] < a[k] ? b : a); s[k] += j.long; s.jobs.push(j); }

const { jobs: queue } = shares[part - 1], all = queue.length, failed = [], start = Date.now();
const run = ({ args }) => new Promise(done => {
  const t = Date.now(), p = spawn(process.execPath, args, { cwd: fileURLToPath(root) }), stop = setTimeout(() => { said += `\nstopped after ${LIMIT} s`; p.kill('SIGKILL'); }, LIMIT * 1000); let said = ''; for (const s of [p.stdout, p.stderr]) s.on('data', d => { said += d; });
  p.on('close', code => { clearTimeout(stop); const title = args.join(' '), s = Math.round((Date.now() - t) / 1000); if (code) { failed.push(title); console.log(`\nFAILED ${s} s ${title}\n${said.trim()}\n`); } else console.log(`ok ${s} s ${title}`); done(); });
});
const line = async list => { for (const j of list) await run(j); }; await Promise.all([line(queue.filter(j => j.page)), line(queue.filter(j => !j.page))]);
console.log(failed.length ? `\n${failed.length} of ${all} failed: ${failed.join(', ')}` : `\nall ${all} passed in ${Math.round((Date.now() - start) / 1000)} s`); process.exitCode = failed.length ? 1 : 0;
