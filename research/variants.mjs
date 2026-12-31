// Trial, not for main: copies of the house with one thing changed each, to see what it is worth. node variants.mjs <from> <name>…  makes ../../<name>
import fs from 'fs'; import { execSync } from 'child_process'; import path from 'path';
const [from, ...names] = process.argv.slice(2);
const edit = (dir, file, pairs) => { const f = path.join(dir, file); let s = fs.readFileSync(f, 'utf8'); for (const [a, b] of pairs) { if (!s.includes(a)) throw new Error(`${file}: not found: ${a.slice(0, 60)}`); s = s.replace(a, () => b); } fs.writeFileSync(f, s); };
const WAYS = {
  // The numbers of the bones as fractions: does the card's translator then still make the points' half of a program twice?
  floats: d => edit(d, 'src/ready.js', [['export function drawAll(renderer, scene, lens) {', "export function drawAll(renderer, scene, lens) {\n  scene.traverse(o => { const a = o.geometry?.attributes.skinIndex; if (a && !(a.array instanceof Float32Array)) o.geometry.setAttribute('skinIndex', new THREE.BufferAttribute(Float32Array.from(a.array), 4)); });"]]),
};
for (const n of names) { const to = path.resolve('../..', n); fs.rmSync(to, { recursive: true, force: true }); fs.cpSync(from, to, { recursive: true }); for (const w of n.split('-')) if (WAYS[w]) WAYS[w](to); console.log('made', n); }
