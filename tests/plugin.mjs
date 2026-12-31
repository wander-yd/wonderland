// node tests/plugin.mjs : characters plug in, and need no house.
// The people, their bodies, clothes, looks and faces are used by more than the house, so nothing they import may lead into it.
// Only the home of a person.js and what they need may know rooms, seats and the player. And who lives here is written in one place.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EVERYBODY, PEOPLE } from '../src/people/all.js';

const SRC = fileURLToPath(new URL('../src/', import.meta.url)), rel = f => path.relative(SRC, f).replaceAll(path.sep, '/');
const code = f => readFileSync(f, 'utf8').replace(/^\s*\/\/.*$/gm, '').replace(/^ {2}home: .*$/gm, ''), imports = f => [...code(f).matchAll(/(?:from\s*|import\s*\(\s*|import\s+)'(\.[^']+)'/g)].map(m => path.resolve(path.dirname(f), m[1]));
function reach(from) { const way = new Map([[from, null]]), list = [from]; for (const f of list) for (const g of imports(f)) if (!way.has(g)) { assert(existsSync(g), `${rel(f)} imports ${rel(g)}, which is not there`); way.set(g, f); list.push(g); } return way; }
const trail = (way, f) => { const out = []; for (; f; f = way.get(f)) out.unshift(rel(f)); return out.join(' -> '); };

// 1. Everybody says what the others need to know.
for (const p of EVERYBODY) {
  for (const k of ['id', 'zh', 'eye', 'outfit', 'face', 'habits', 'measures', ...(p.visits ? [] : ['home'])]) assert(p[k] !== undefined, `${p.id} has no ${k} in person.js`);
  assert(existsSync(`${SRC}wardrobe/pictures/${p.id}-${p.outfit}.webp`), `${p.id} has no picture in their own clothes`);
}
for (const p of PEOPLE) { assert(typeof p.make === 'function' && p.cm > 0 && (p.place || p.room || p.visits), p.id + ' cannot be made or has no place'); for (const k of ['body', 'stands', 'keep', 'reach', 'finish', 'head', 'hair']) assert(p.measures[k], `${p.id} has no ${k} in measures.js`); }

// 2. A figure without a house. The house: its rooms, its walls, the player, the seats and the main page.
const HOUSE = /^(main|world|house|layout|player|rest|cast|place|camera|menu)\.js$|\/(home|visit)\.js$|^people\/(crew|ground)\.js$|^life\/(?!habits)|^(room|daisy|meta|game|bedroom|kitchen|bath|lamps)\//;
const figures = PEOPLE.map(p => { const m = /import\('\.\/([\w-]+\.js)'\)\.then\(m => m\.create/.exec(p.make); return m[1]; }), folders = readdirSync(SRC, { withFileTypes: true }).filter(d => d.isDirectory() && existsSync(`${SRC}${d.name}/person.js`) && /^export default/m.test(code(`${SRC}${d.name}/person.js`))).map(d => d.name);
assert.equal(folders.length, EVERYBODY.length, 'a folder with a person.js is not in src/people/all.js'); let files = 0;
for (const d of folders) for (const f of figures) { const at = `${SRC}${d}/${f}`; if (!existsSync(at)) continue; const way = reach(at); files = Math.max(files, way.size); for (const g of way.keys()) assert(!HOUSE.test(rel(g)), 'needs the house: ' + trail(way, g)); }

// 3. Nobody's name decides anything in what everybody shares.
const NAMES = PEOPLE.map(p => p.id).join('|'), said = [];
for (const d of ['people', 'face', 'finish', 'life', 'wardrobe', 'maker', 'pose', '.']) for (const f of readdirSync(SRC + d)) if (f.endsWith('.js')) for (const l of code(`${SRC}${d}/${f}`).split('\n')) if (new RegExp(`(===|!==) '(${NAMES})'`).test(l)) said.push(`${d}/${f}: ${l.trim().slice(0, 120)}`);
assert.deepEqual(said, [], 'ask person.js instead of asking who it is');
console.log(`plugin: ${EVERYBODY.length} characters, each figure stands without the house (${files} files at most)`);
