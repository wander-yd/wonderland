// The apps' notice of a newer version: when it shows and when it stays away.
import assert from 'node:assert/strict';
import { news, newer } from '../src/news.js';

assert(newer('1.2.0', '1.1.9')); assert(newer('1.10.0', '1.9.0')); assert(newer('2.0.0', '1.99.99'));
assert(!newer('1.1.0', '1.1.0')); assert(!newer('1.1.0', '1.2.0')); assert(!newer('0.9.9', '1.0.0')); assert(!newer(null, '1.0.0')); assert(!newer('x', '1.0.0'));

class Element { constructor(tag) { this.tag = tag; this.children = []; } setAttribute() {} append(...e) { this.children.push(...e); } remove() { body.children = body.children.filter(e => e !== this); } }
const body = new Element('body'); globalThis.document = { createElement: t => new Element(t), body };
const kept = new Map(), store = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) }, app = 'wonderland.example', waits = [0, 0];
let answers, asked = 0; globalThis.fetch = async () => { asked++; const a = answers.shift(); if (!a) throw new TypeError('offline'); return { ok: true, json: async () => a }; };
const run = (list, host = app) => { answers = list; asked = 0; return news({ host, store, waits }); };

assert.equal(await run([{ now: '1.1.0', latest: '1.2.0' }], 'wonderland-flax.vercel.app'), null); assert.equal(asked, 0, 'the website asks');
assert.equal(await run([]), null); assert.equal(asked, 2, 'offline: twice, then quiet');
assert.equal(await run([{ now: '1.2.0', latest: '1.2.0' }]), null);
const box = await run([{ now: '1.1.0', latest: null }, { now: '1.1.0', latest: '1.2.0' }]); assert(box && body.children.includes(box));
const [words, get, later] = box.children; assert.match(words.children.at(-1), /v1\.2\.0/); assert.equal(get.href, 'https://github.com/wander-yd/wonderland/releases/latest');
get.onclick(); assert.equal(body.children.length, 0); assert(await run([{ now: '1.1.0', latest: '1.2.0' }]), 'not installed yet, so it may ask at the next start');
body.children[0].children[2].onclick(); assert.equal(body.children.length, 0); assert.equal(await run([{ now: '1.1.0', latest: '1.2.0' }]), null, 'later means later');
assert(await run([{ now: '1.1.0', latest: '1.3.0' }]), 'the next version asks again'); assert.equal(typeof later.onclick, 'function');
console.log('news: only in the apps, only when newer, once per "later"');
