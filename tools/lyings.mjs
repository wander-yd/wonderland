// 把躺著的姿勢（json）縮成 src/people/lying/recordings.js。
// Packs the ways of lying into src/people/lying/recordings.js: stills from recordings of real people. Where from and under which licence is in docs/assets.md. Who uses which is in src/<who>/measures.js (lies).
//
//   node tools/lyings.mjs <folder> <name> ...      reads <folder>/lie-<name>.json: names, q (one turn a joint, from the T-pose; head end at -z), rest (where the joints are in the T-pose)
import { readFileSync, writeFileSync } from 'node:fs';
import '../tests/setup/bare.mjs';
const { JOINTS } = await import('../src/people/sitting.js');

const [folder, ...names] = process.argv.slice(2); if (!names.length) { console.log('node tools/lyings.mjs <folder> <name> ...'); process.exit(1); }
const LIMBS = JOINTS.filter(j => /(Arm|ForeArm|Hand|Leg|Shin|Foot)$/.test(j)), lines = names.map(name => {
  const c = JSON.parse(readFileSync(`${folder}/lie-${name}.json`)), q = JOINTS.map(j => c.q[0][c.names.indexOf(j)].map(v => +v.toFixed(3))), rest = LIMBS.map(j => `${j}: [${c.rest[j].map(v => +v.toFixed(3))}]`);
  return `  ${name}: { from: '${c.from_}', turns: ${JSON.stringify(q)}, rest: { ${rest.join(', ')} } },`;
});
writeFileSync(new URL('../src/people/lying/recordings.js', import.meta.url), `// 真人躺著的姿勢，由 tools/lyings.mjs 產生，不要手改。\n// Ways of lying, from recordings of real people. Made by tools/lyings.mjs, read by src/people/lying/poses.js: don't edit.\nexport default {\n${lines.join('\n')}\n};\n`);
console.log(`${names.length} ways of lying`);
