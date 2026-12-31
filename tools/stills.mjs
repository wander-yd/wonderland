// 把真人坐著的姿勢（json）縮成 src/people/seated/recordings.js。
// Packs the ways of sitting into src/people/seated/recordings.js: still moments from recordings of real people, and the little they moved meanwhile. Where from and under which licence is in docs/assets.md.
// Only what somebody uses is packed: the names in the lists of src/<who>/measures.js (seated).
//
//   node tools/stills.mjs <library.json>
//     postures: [{ name, src, names, q: one turn a joint, from the T-pose, rest: where the joints are in the T-pose, arms: turns from joint to joint that replace the recorded arms }]
//     moves.sit: { fps, v: rows of 18 numbers: hips to the side, up and ahead in centimetres, then how far hips, spine, chest, neck and head are turned, in degrees round x, y and z }
import { readFileSync, writeFileSync } from 'node:fs';
import '../tests/setup/bare.mjs';
const { JOINTS } = await import('../src/people/sitting.js'), { PEOPLE } = await import('../src/people/all.js');

if (!process.argv[2]) { console.log('node tools/stills.mjs <library.json>'); process.exit(1); }
const { postures, moves: { sit: { fps, v } } } = JSON.parse(readFileSync(process.argv[2])), wanted = new Set(PEOPLE.flatMap(p => Object.values(p.measures.seated ?? {}).flat()).filter(n => typeof n === 'string').map(n => n.split('~')[0]));
const LIMBS = JOINTS.filter(j => /(Arm|ForeArm|Hand|Leg|Shin|Foot)$/.test(j)), short = l => l.map(n => +n.toFixed(3)), lines = [...wanted].sort().map(name => {
  const p = postures.find(p => p.name === name); if (!p) throw Error(`no posture called ${name}`);
  return `  '${name}': { from: '${p.src}', turns: ${JSON.stringify(JOINTS.map(j => short(p.q[p.names.indexOf(j)])))}, rest: { ${LIMBS.map(j => `${j}: [${short(p.rest[j])}]`).join(', ')} }${p.arms ? `, arms: ${JSON.stringify(Object.fromEntries(Object.entries(p.arms).map(([n, q]) => [n, short(q)])))}` : ''} },`;
});
const moved = Buffer.from(Int16Array.from(v.flat(), n => Math.round(n * 100)).buffer).toString('base64');
writeFileSync(new URL('../src/people/seated/recordings.js', import.meta.url), `// 真人坐著的姿勢和小動作，由 tools/stills.mjs 產生，不要手改。\n// Ways of sitting, from recordings of real people, and the little they moved. Made by tools/stills.mjs, read by src/people/seated/posture.js: don't edit.\nexport const STILLS = {\n${lines.join('\n')}\n};\nexport const MOVES = { fps: ${+fps.toFixed(3)}, wide: ${v[0].length}, data: '${moved}' };      // hundredths\n`);
console.log(`${lines.length} ways of sitting, ${v.length} moments of small movements`);
