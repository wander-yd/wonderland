// 選單的規則：每樣東西都有位置，沒有超過上限，打常用的字找得到。
// node tests/interface.mjs --new writes down where something new stands (tests/places.json). It never moves what is there: that needs the owner's yes, and then the line in places.json is changed by hand.
// The rules of the menu that can be checked without a browser: everything has a place, nothing is over a limit, and what people type finds what they mean. tools/interface.cjs checks the rest in the real house.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { PARTS, BEHIND as behind, TOOLS as tools, LIMITS, POSING } from '../src/places.js';
import { ALSO, ALSO_NEW } from '../src/words/also.js';
import { find } from '../src/search.js';
import { LANGUAGES } from '../src/words.js';

const files = readdirSync(new URL('../src/', import.meta.url), { recursive: true }).map(f => f.replaceAll('\\', '/')).filter(f => f.endsWith('.js') && !/^(places|words\/also)\.js$/.test(f)), en = LANGUAGES.en.words;
const sources = new Map(files.map(f => [f, readFileSync(new URL('../src/' + f, import.meta.url), 'utf8').replace(/(^|\s)\/\/.*$/gm, '')])), everything = [...sources.values()].join('\n');
// 擺姿勢 has two ways (src/pose/way.js), each with its own pages and its own files with rows. Everything below holds for both.
const NOT_IN = { before: /^pose\/(page|over|poses-page)\.js$/, new: /^pose\/before\// };

// Limits. Raising one needs the owner's yes, so the numbers stand here a second time.
assert.deepEqual(LIMITS, { parts: 6, pages: 4, side: 4, round: 4, top: 3, screens: 2 }, 'a limit was changed: ask the owner first');
assert(Object.keys(PARTS).length <= LIMITS.parts, 'too many parts');
const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), dock = page.match(/<div id="dock">([\s\S]*?)<\/div>/)[1]; assert((dock.match(/<button/g) ?? []).length <= LIMITS.round, 'too many round buttons: put it into the list of 視角 (views.js) or the menu');

const places = {}, built = {};
for (const way of Object.keys(POSING)) {
const BEHIND = { ...behind, ...POSING[way].behind }, TOOLS = { ...tools, posing: [tools.posing[0], tools.posing[1], POSING[way].pages] };
const code = new Map([...sources].filter(([f]) => !NOT_IN[way].test(f))), all = [...code.values()].join('\n');
for (const [id, [, , pages]] of [...Object.entries(PARTS), ...Object.entries(TOOLS)]) assert(Object.keys(pages).length <= LIMITS.pages, `too many pages in ${id}: put it behind another page (BEHIND)`);
// Every page once, with a short name in both languages.
const pages = [...[...Object.values(PARTS), ...Object.values(TOOLS)].flatMap(([, , p]) => Object.entries(p)), ...Object.entries(BEHIND)], ids = pages.map(([id]) => id); assert.equal(new Set(ids).size, ids.length, 'a page stands twice');
const wide = s => [...s].length, short = [...Object.values(PARTS).flatMap(([zh, , p]) => [zh, ...Object.values(p).map(q => q[0])]), ...Object.values(TOOLS).flatMap(([, , p]) => Object.keys(p).length > 1 ? Object.values(p).map(q => q[0]) : [])];
for (const zh of short) { assert(wide(zh) <= 4, `"${zh}" is longer than 4 characters`); assert(en[zh] && wide(en[zh]) <= 9, `"${zh}" needs a name of at most 9 letters in English, not "${en[zh]}"`); }
for (const [zh] of Object.values(BEHIND)) assert(en[zh], `no English for ${zh}`);

// Whatever the code adds has a place, and whatever has a place is added by some code.
const rows = pages.flatMap(([, [, ...r]]) => r), doors = rows.filter(r => r[0] === '>').map(r => r.slice(1)); for (const [id, r] of pages) assert.equal(new Set(r.slice(1)).size, r.length - 1, `something stands twice on ${id}`);
for (const [f, text] of code) for (const [, is] of text.matchAll(/\bis: '([^']+)'/g)) assert(rows.includes(is), `src/${f}: "${is}" has no place in src/places.js`);
for (const r of new Set(rows)) if (r[0] !== '>') assert(all.includes(`'${r}'`) || new RegExp(`\\b${r}:`).test(all), `places.js: nothing is called "${r}"`);
for (const id of Object.keys(BEHIND)) assert(doors.includes(id) || all.includes(`menu.show('${id}')`), `no row › leads to ${id}`); for (const id of doors) assert(BEHIND[id] || TOOLS[id], `› leads to nothing: ${id}`);
// Nobody chooses a page for themselves, and there are no kinds but the ones of menu.js.
const kinds = ['pick', 'list', 'pictures', 'words', 'switch', 'slider', 'colours', 'button', 'text', 'own'];
for (const [f, text] of code) for (const line of text.split('\n')) if (/\bmenu\.add\(|\badd\(\{ is|\brow\(\{ is/.test(line)) { assert(!/\btab: /.test(line), `src/${f} chooses a page itself; say what it is and put it into places.js`); for (const [, k] of line.matchAll(/kind: '(\w+)'/g)) assert(kinds.includes(k), `src/${f}: there is no kind "${k}"`); }
for (const [f, text] of code) { assert(!/\b(is|kind|place): ["`]/.test(text), `src/${f}: write is, kind and place with ' ', so that this check can read them`); for (const [, is] of text.matchAll(/is: '([^']+)', kind: 'pick'[^\n]*?options: \(\) =>/g)) assert.fail(`src/${f}: "${is}" can grow, so it is a list, not a pick`); }
built[way] = { pages, short, BEHIND, TOOLS, all }; places[way] = Object.fromEntries(pages.map(([id, [, ...r]]) => [id, r]));
}
// What has a place keeps it. Whatever is new on a page, over the picture, or a sentence, is written down once, so that it is seen in the change.
// places.json: pages is the old way of posing, new says where the new one differs (null: that page is not there).
const file = new URL('places.json', import.meta.url), known0 = JSON.parse(readFileSync(file)), known = { before: known0.pages, new: Object.fromEntries(Object.entries({ ...known0.pages, ...known0.new }).filter(([, r]) => r)) };
const now = { over: [...sources].flatMap(([f, text]) => f === 'menu.js' ? [] : [...text.matchAll(/place: '(\w+)'/g)].map(([, p]) => `${f} ${p}`)).sort(), text: [...new Set([...sources].flatMap(([f, text]) => f === 'menu.js' ? [] : [...text.matchAll(/is: '([^']+)', kind: 'text'/g)].map(([, is]) => is)))].sort() };      // both ways of posing say pose-sorry
for (const way in known) for (const [id, r] of Object.entries(known[way])) { const gone = r.filter(is => built[way].all.includes(`'${is}'`) || is[0] === '>' ? !places[way][id]?.includes(is) : false); assert(!gone.length, `moved away from ${id}: ${gone}. What has a place keeps it; ask the owner first`); }
if (process.argv.includes('--new')) {
  const differs = Object.fromEntries([...new Set([...Object.keys(places.before), ...Object.keys(places.new)])].filter(id => String(places.before[id]) !== String(places.new[id])).map(id => [id, places.new[id] ?? null]));
  writeFileSync(file, JSON.stringify({ pages: places.before, new: differs, ...now }, null, 1).replace(/\n {3,}/g, ' ').replace(/\n {2}\]/g, ' ]') + '\n');
} else {
  assert.deepEqual(places.before.top, known0.pages.top, 'the first page was changed: ask the owner first'); assert.deepEqual(now.over, known0.over, 'something new over the picture: does it belong to a page, or into the list of 視角? Otherwise ask the owner first'); assert.deepEqual(now.text, known0.text, 'a new sentence on a page: only for what cannot be undone, went wrong, is owed, or where a file goes. If it is one of these: node tests/interface.mjs --new');
  for (const way in places) for (const [id, r] of Object.entries(places[way])) for (const is of r) assert(known[way][id]?.includes(is), `new: "${is}" on ${id}. Say why it stands there in the pull request, then: node tests/interface.mjs --new`);
}
const ids = Object.values(places).flatMap(Object.keys), all = everything, code = sources;
// Pages that other files open by name.
for (const [f, text] of code) for (const [, id] of text.matchAll(/menu\.show\('([^']+)'\)/g)) assert(ids.includes(id) || PARTS[id] || tools[id], `src/${f} opens a page that is not there: ${id}`);

// Other names belong to something, and what people type finds what they mean.
const more = Object.fromEntries(ALSO_NEW.map(([zh, w]) => [zh, [ALSO[zh], w].filter(Boolean).join(' ')])), pages = Object.values(built).flatMap(b => b.pages), short = Object.values(built).flatMap(b => b.short), BEHIND = { ...built.before.BEHIND, ...built.new.BEHIND }, TOOLS = built.new.TOOLS;
for (const zh of Object.keys({ ...ALSO, ...more })) assert(all.includes(`'${zh}'`) || pages.some(([, [n]]) => n === zh), `also.js: nothing is called "${zh}"`);
const names = new Set([...Object.keys(ALSO), ...short, ...Object.values(BEHIND).map(([zh]) => zh), ...Object.values(TOOLS).map(([zh]) => zh)]), entries = [...names].map(zh => ({ zh, names: [zh, en[zh] ?? zh], also: more[zh] ?? ALSO[zh] ?? '' }));
const { _, ...phrases } = JSON.parse(readFileSync(new URL('phrases.json', import.meta.url))), lost = [];
for (const [q, want] of Object.entries(phrases)) { const ok = want.split('|').filter(w => names.has(w)); if (ok.length && !find(q, entries).slice(0, 3).some(e => ok.includes(e.zh))) lost.push(`${q}: ${find(q, entries).map(e => e.zh).slice(0, 4).join(', ') || 'nothing'} instead of ${want}`); }
assert(!lost.length, 'searching finds something else:\n' + lost.join('\n'));
// The ways through the menu written in the documents and shown to people are there.
const titles = new Set([...pages.map(([, [zh]]) => zh), ...[...Object.values(PARTS), ...Object.values(TOOLS)].map(([zh]) => zh)]), said = [...files.map(f => ['src/' + f, code.get(f)]), ...['README.md', 'docs/guide.md', 'docs/assets.md', 'AGENTS.md'].map(f => [f, readFileSync(new URL('../' + f, import.meta.url), 'utf8')])];
for (const [f, text] of said) for (const [way, part, , on] of text.matchAll(/選單 > ([\p{sc=Han}]+)( > ([\p{sc=Han}]+))?/gu)) { assert(Object.values(PARTS).some(([zh]) => zh === part), `${f}: ${way}: there is no part ${part}`); assert(!on || titles.has(on) || all.includes(`'${on}`), `${f}: ${way}: there is no ${on}`); }
console.log(`interface: ${new Set(Object.values(places).flatMap(p => Object.values(p).flat())).size} things on ${new Set(ids).size} pages, ${Object.keys(phrases).length} ways to ask for them`);
