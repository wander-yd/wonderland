// Everything people read has a translation in every language, with the same {values} in it.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { LANGUAGES, t, language, roomName } from '../src/words.js';

// Chinese in the code that nobody reads in the menu: bone names in model files, Lumo's own notes, numbers as they are said, and lines to read for a recording. Rooms carry their English in layout.js.
const SKIP = /src\/(words\/|words\.js|guest\/(bones|figure)\.js|lumo\/mind\.js|voice\/(words|lines)\.js)/, HAN = /\p{Script=Han}/u;
// Written twice, the first one is lost without a word.
for (const id of readdirSync(new URL('../src/words/', import.meta.url))) { const seen = new Set(); for (const [, zh] of readFileSync(new URL('../src/words/' + id, import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, '').matchAll(/(?<=[{,]\s*)'((?:[^'\\]|\\.)*)':/g)) { assert(!seen.has(zh), `${id} has ${zh} twice`); seen.add(zh); } }
const found = new Map(), add = (zh, where) => { if (HAN.test(zh) && !found.has(zh)) found.set(zh, where); };
for (const f of readdirSync(new URL('../src/', import.meta.url), { recursive: true }).map(f => 'src/' + f.replaceAll('\\', '/')).filter(f => f.endsWith('.js') && !SKIP.test(f))) {
  const text = readFileSync(new URL('../' + f, import.meta.url), 'utf8'); if (!HAN.test(text)) continue;
  text.split('\n').forEach((line, i) => {
    const code = line.replace(/(^|\s)\/\/.*$/, ''), where = `${f}:${i + 1}`;
    for (const [all, zh] of code.matchAll(/'((?:[^'\\]|\\.)*)'/g)) if (!code.replace(/\s+/g, ' ').includes(`zh: ${all}, en: `)) add(zh, where);
    // `${name} 的衣服` can't be looked up. Written out for the few names there are, or t('… {name} …', { name }).
    for (const [, zh] of code.matchAll(/`([^`]*)`/g)) if (HAN.test(zh)) {
      const like = new RegExp('^' + zh.split(/\$\{[^}]*\}/).map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.+') + '$');
      for (const [id, l] of Object.entries(LANGUAGES)) if (l.words) assert(Object.keys(l.words).some(k => like.test(k)), `${where}: use t('…{value}…', { value }) instead of \`${zh}\` (${id})`);
    }
  });
}
for (const [, zh] of readFileSync(new URL('../index.html', import.meta.url), 'utf8').matchAll(/data-t(?:-label)?="([^"]*)"/g)) add(zh, 'index.html');
assert(found.size > 100, `only ${found.size} sentences found`);

const holes = s => [...s.matchAll(/\{\w+\}/g)].map(m => m[0]).sort().join();
for (const [id, { words }] of Object.entries(LANGUAGES)) if (words) {
  const missing = [...found].filter(([zh]) => !words[zh]); assert(!missing.length, `no ${id} for:\n` + missing.map(([zh, where]) => `  ${where}  ${zh}`).join('\n'));
  for (const [zh, text] of Object.entries(words)) { assert.equal(holes(text), holes(zh), `${id}: other values in ${zh}`); assert(id === 'ja' || !HAN.test(text), `${id}: still Chinese: ${text}`); }
}

let changes = 0; language.follow(() => { changes++; });
assert.equal(t('起身'), '起身'); language.choose('en'); assert.equal(t('起身'), 'Get up'); assert.equal(t('{name}：{cm} 公分', { name: '小白', cm: 160 }), '小白: 160 cm');
assert.equal(t('沒有這句'), '沒有這句'); assert.equal(roomName({ zh: '走廊', en: 'Landing' }), 'Landing'); language.choose('xx'); assert.equal(language.now, 'en'); assert.equal(changes, 2);
console.log(`words: ${found.size} sentences, all in ${Object.keys(LANGUAGES).join(', ')}`);
