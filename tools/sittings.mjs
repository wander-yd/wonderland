// 把坐下和起身的動作（json）縮成 src/people/sittings.js。
// Packs the ways of sitting down and getting up into src/people/sittings.js. They come from recordings of real people; where from and under which licence is in docs/assets.md. Who uses which is in src/<who>/measures.js (sits).
//
//   node tools/sittings.mjs <folder> <name> ...      reads <folder>/<name>.json
//
// Kept of each clip: 15 pictures a second of the turns of all joints (three numbers of 16 bits each), the places of hips and ankles in tenths of a millimetre, how far each foot has gone and how high it is lifted (1 is 10000).
import { readFileSync, writeFileSync } from 'node:fs';
import '../tests/setup/bare.mjs';
const { JOINTS, RATE } = await import('../src/people/sitting.js');

const [folder, ...names] = process.argv.slice(2); if (!names.length) { console.log('node tools/sittings.mjs <folder> <name> ...'); process.exit(1); }
const round = (v, n = 4) => +v.toFixed(n), lines = [];
for (const name of names) {
  const c = JSON.parse(readFileSync(`${folder}/${name}.json`)), last = c.q.length - 1, n = Math.round(last / c.fps * RATE), out = [];
  for (let i = 0; i <= n; i++) {
    const at = i / n * last, a = Math.min(last - 1, Math.floor(at)), u = at - a, mix = (p, q) => p + (q - p) * u, put = (p, q) => p.forEach((v, x) => out.push(Math.round(mix(v, q[x]) * 10000)));
    for (const j of JOINTS) { const k = c.names.indexOf(j), p = c.q[a][k], r = c.q[a + 1][k], s = p.reduce((t, v, x) => t + v * r[x], 0) < 0 ? -1 : 1, q = p.map((v, x) => mix(v, r[x] * s)), l = Math.hypot(...q) * (q[3] < 0 ? -1 : 1); for (let x = 0; x < 3; x++) out.push(Math.round(q[x] / l * 32767)); }
    put(c.root[a], c.root[a + 1]); for (const k of [0, 1]) put(c.feet[a][k], c.feet[a + 1][k]); put(c.way[a], c.way[a + 1]); put(c.up[a], c.up[a + 1]);
  }
  const over = out.find(v => Math.abs(v) > 32767); if (over) throw Error(`${name}: ${over} is too large`);
  const rest = JOINTS.map(j => `[${c.rest[j].map((v, x) => round(x === 1 ? v - c.floor : v))}]`);
  lines.push(`  '${name}': { turn: ${c.turn}, seconds: ${round(last / c.fps, 3)}, still: [${c.still}], rest: [${rest}], data: '${Buffer.from(Int16Array.from(out).buffer).toString('base64')}' },`);
}
writeFileSync(new URL('../src/people/sittings.js', import.meta.url), `// 坐下和起身的動作，由 tools/sittings.mjs 產生，不要手改。\n// Ways of sitting down and getting up, from recordings of real people. Made by tools/sittings.mjs, read by src/people/sitting.js: don't edit.\nexport default {\n${lines.join('\n')}\n};\n`);
