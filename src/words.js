// 介面文字和翻譯。中文句子本身就是鑰匙，英文在 words/en.js。
// Every word people read, in the language they chose.
//
//   t('坐下')                              the sentence itself is the key: Traditional Chinese is what the code is written in
//   t('現在每秒 {fps} 格', { fps })          values go in by name, so that each language can put them where it wants
//   say(element, '選單')                   puts it in an element and keeps it right when the language changes; say(element, '選單', 'aria-label') for an attribute
//   say.page()                            the same for everything in index.html that has data-t or data-t-label
//
// Menu rows need none of this: src/menu.js translates what they show. A new language is a file like src/words/en.js and a line in LANGUAGES.
// node tests/words.mjs lists what has no translation yet. Until then people see the English, or else the Chinese.
import en from './words/en.js';
import { write } from './kept.js';

// Each name is written in its own language, so that everyone can find theirs.
// 加一種語言：照 words/en.js 做一個檔案，再在這裏加一行。
export const LANGUAGES = { 'zh-Hant': { name: '繁體中文' }, en: { name: 'English', words: en } };
const FIRST = 'zh-Hant', page = globalThis.document?.documentElement;

// index.html has already chosen, before anything loaded: ?lang=, or the last choice, or what the browser speaks.
let now = LANGUAGES[page?.lang] ? page.lang : FIRST; if (page) page.lang = now;
const followers = new Set();
export const language = {
  get now() { return now; },
  choose(id) {
    if (!LANGUAGES[id]) return; write('language', id);
    if (id === now) return; now = id; if (page) page.lang = id; for (const f of followers) f();
  },
  follow(f) { followers.add(f); f(); },                              // runs now, and after every change
};

export function t(zh, values = {}) {
  const words = LANGUAGES[now].words, text = words ? words[zh] ?? en[zh] ?? zh : zh;
  return text.replace(/\{(\w+)\}/g, (all, k) => k in values ? values[k] : all);
}
// Rooms carry their English name with them (layout.js).
// The same in every language there is, the Chinese first.
export const inAll = zh => [zh, ...Object.values(LANGUAGES).flatMap(l => l.words?.[zh] ?? [])];
export const roomName = r => now === 'en' ? r.en : t(r.zh);

export function say(element, zh, where = 'textContent') { language.follow(() => { if (where === 'textContent') element.textContent = t(zh); else element.setAttribute(where, t(zh)); }); return element; }
say.page = () => { for (const e of document.querySelectorAll('[data-t]')) say(e, e.dataset.t); for (const e of document.querySelectorAll('[data-t-label]')) say(e, e.dataset.tLabel, 'aria-label'); };
