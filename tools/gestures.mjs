// 把一個人的手勢動作（json）縮成 src/<誰>/gestures.js。
// Packs the gestures of one person into src/<who>/gestures.js. They come from recordings of real people; where from and under which licence is in docs/assets.md.
//
//   node tools/gestures.mjs <who> <folder>      reads <folder>/<gesture>-<who>.json
//
// Kept of each clip: 15 pictures a second of the turns of hips, back, head and arms (three numbers of 16 bits a joint) and of the hips' way, in ten-thousandths of a leg.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import '../tests/setup/bare.mjs';
const { JOINTS, RATE } = await import('../src/people/gesture.js');

const [who, folder] = process.argv.slice(2), GESTURES = ['wave', 'talk', 'stretch', 'think'];
if (!who || !folder) { console.log('node tools/gestures.mjs <who> <folder>'); process.exit(1); }
const round = (v, n = 4) => +v.toFixed(n), lines = [];
for (const g of GESTURES) {
  const file = `${folder}/${g}-${who}.json`; if (!existsSync(file)) continue;
  const c = JSON.parse(readFileSync(file)), step = c.fps / RATE, last = c.q.length - 1, far = (p, q) => Math.hypot(...c.rest[p].map((e, x) => e - c.rest[q][x])), leg = far('LeftLeg', 'LeftShin') + far('LeftShin', 'LeftFoot'), n = Math.round(last / step), out = new Int16Array((n + 1) * (JOINTS.length * 3 + 3)); let k = 0;
  for (let i = 0; i <= n; i++) {
    const at = i / n * last, a = Math.min(last - 1, Math.floor(at)), u = at - a;
    for (const j of JOINTS) { const p = c.q[a][c.names.indexOf(j)], r = c.q[a + 1][c.names.indexOf(j)], s = p.reduce((t, v, x) => t + v * r[x], 0) < 0 ? -1 : 1, q = p.map((v, x) => v * (1 - u) + r[x] * u * s), l = Math.hypot(...q) * (q[3] < 0 ? -1 : 1); for (let x = 0; x < 3; x++) out[k++] = Math.round(q[x] / l * 32767); }
    for (let x = 0; x < 3; x++) out[k++] = Math.round(((c.root[a][x] * (1 - u) + c.root[a + 1][x] * u) - (x === 1 ? c.rest.Hips[1] - c.floor : 0)) / leg * 10000);
  }
  const way = (p, q) => { const v = c.rest[q].map((e, x) => e - c.rest[p][x]), l = Math.hypot(...v); return v.map(e => round(e / l)); }, arms = Object.fromEntries([['L', 'Left'], ['R', 'Right']].map(([s, S]) => [s, [way(S + 'Arm', S + 'ForeArm'), way(S + 'ForeArm', S + 'Hand')]]));
  const more = { ...g === 'talk' && { talks: true }, seconds: round(last / c.fps, 3), hands: c.hands, arms, ...c.still && { still: c.still }, ...c.ease && { ease: c.ease }, ...c.aim && { aim: c.aim } };
  lines.push(`  ${g}: { ${Object.entries(more).map(([a, b]) => `${a}: ${JSON.stringify(b, (k, v) => typeof v === 'number' ? round(v) : v).replace(/"(\w+)":/g, ' $1: ').replace(/"/g, "'")}`).join(', ')}, data: '${Buffer.from(out.buffer).toString('base64')}' },`);
}
writeFileSync(new URL(`../src/${who}/gestures.js`, import.meta.url), `// 這位的手勢動作，由 tools/gestures.mjs 產生，不要手改。\n// Gestures of this person, from recordings of real people. Made by tools/gestures.mjs, read by src/people/gesture.js: don't edit.\nexport default {\n${lines.join('\n')}\n};\n`);
