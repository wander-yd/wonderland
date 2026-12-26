// node tests/talk.mjs : the conversation. Which tag makes a line whose, what is kept, and that bubbles stay on the picture and off each other.
import assert from 'node:assert/strict';
import './setup/bare.mjs';
import { EVERYBODY } from '../src/people/all.js';
const { speaker, without, listOf, taken } = await import('../src/talk/tags.js'), { createTalk } = await import('../src/talk/talk.js');

// Tags.
const tags = { a: ['w:', '[text]'], b: ['l:', 'l'], c: ['lu:', '小：'] }, who = (text, usual) => { const { who, text: said, how } = speaker(text, { tags, me: 'a', usual }); return [who, said, how]; };
assert.deepEqual(who('l:你好'), ['b', '你好', 'tag']); assert.deepEqual(who('L： 你好'), ['b', '你好', 'tag'], 'capitals and the wide colon'); assert.deepEqual(who('lu:hi'), ['c', 'hi', 'tag'], 'the longest wins');
assert.deepEqual(who('[Hi there]'), ['a', 'Hi there', 'tag']); assert.deepEqual(who('［Ｈｉ］'), ['a', 'Ｈｉ', 'tag'], 'the text itself stays as it was typed'); assert.deepEqual(who('小:早'), ['c', '早', 'tag']);
assert.deepEqual(who('l 你好'), ['b', '你好', 'tag']); assert.deepEqual(who('l你好'), ['b', '你好', 'tag']); assert.deepEqual(who('look at that', 'c'), ['c', 'look at that', 'usual'], 'a letter is not the start of every word');
assert.deepEqual(who('see l: there', 'b'), ['b', 'see l: there', 'usual'], 'only in front'); assert.deepEqual(who('\\l:hi', 'b'), ['a', 'l:hi', 'me']); assert.deepEqual(who('\\\\hi', 'b'), ['a', 'hi', 'forget']); assert.deepEqual(who('l:'), ['b', '', 'tag']);
assert.equal(without('[', '[text]'), null); assert.equal(without('hi', 'text'), null, 'no tag at all'); assert.deepEqual(listOf(' w:  W: x-　y- \\n text '), ['W:', 'x-', 'y-']); assert.deepEqual(taken(tags, 'a', ['Ｌ：']), ['b', 'Ｌ：']); assert.equal(taken(tags, 'b', ['l:']), null);

// Everybody here has tags to begin with, and nobody shares one.
{ const own = Object.fromEntries(EVERYBODY.map(p => [p.id, p.says ?? []])); for (const p of EVERYBODY) { assert(own[p.id].length, p.id + ' has no says in person.js'); assert.equal(taken(own, p.id, own[p.id]), null); for (const s of own[p.id]) assert.equal(speaker(s + '嗨', { tags: own, me: 'x' }).who, p.id); } }

// The conversation, and what is left of it next time.
const kept = new Map(), store = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: k => kept.delete(k) }; let me = 'a', people = ['a', 'b', 'c'].map(id => ({ id, zh: id.toUpperCase(), says: tags[id] })), told = [];
const open = () => createTalk({ people: () => people, me: () => me, store, clock: () => 5 }); let talk = open(); talk.follow(l => told.push(l?.text ?? null));
assert.equal(talk.say('hi').who, 'a'); assert.equal(talk.say('l:yes').who, 'b'); assert.equal(talk.say('and more').who, 'b', 'whoever spoke last goes on'); assert.equal(talk.say('\\mine').who, 'a'); assert.equal(talk.say('again').who, 'b', 'once is once');
assert.equal(talk.say('lu:'), null); assert.equal(talk.say('hey').who, 'c', 'a tag alone changes over'); talk.say('\\\\me'); assert.equal(talk.usual, 'a'); assert.equal(talk.say('   '), null); assert.equal(talk.lines.length, 7); assert(told.includes('yes'));
talk.mode = 'me'; talk.say('l:x'); me = 'c'; assert.equal(talk.say('y').who, 'c'); talk.mode = 'last'; talk.pick('b'); assert.equal(talk.usual, 'b');
const { n } = talk.lines[0]; talk.change(n, { who: 'c', text: 'changed' }); assert.deepEqual([talk.lines[0].who, talk.lines[0].name, talk.lines[0].text], ['c', 'C', 'changed']);
assert.deepEqual(talk.tag('a', 'z: l:'), ['b', 'l:'], 'somebody else has it'); assert.deepEqual(talk.tags.a, tags.a); assert.equal(talk.tag('a', 'z:'), null); assert.equal(talk.say('z:mine').who, 'a');
talk = open(); assert.deepEqual(talk.tags.a, ['z:']); assert.equal(talk.lines.length, 10); assert.equal(talk.usual, 'a'); assert(talk.say('new').n > Math.max(...talk.lines.slice(0, -1).map(l => l.n))); talk.remove(n); assert(!talk.lines.some(l => l.n === n));
talk.pick('b'); people = people.filter(p => p.id !== 'b'); assert.equal(talk.usual, me, 'somebody who is gone does not go on speaking'); assert.equal(talk.lines.find(l => l.who === 'b').name, 'B'); talk.tag('c', ''); assert.deepEqual(talk.tags.c, [], 'no tag at all is fine');
for (let i = 0; i < 1100; i++) talk.say('line ' + i); assert.equal(talk.lines.length, 1000); talk.clear(); assert.deepEqual(JSON.parse(kept.get('wonderland:chat-lines')), []);
kept.set('wonderland:chat-lines', '{"broken":1}'); assert.deepEqual(open().lines, []); const full = createTalk({ people: () => people, me: () => me, store: { getItem: () => null, setItem() { throw 1; } } }); full.say('x'); assert(!full.safe && full.lines.length === 1, 'a browser that keeps nothing');

// Bubbles.
const THREE = await import('three'), { buildWorld } = await import('../src/world.js'), { createBubbles, secondsFor } = await import('../src/talk/bubbles.js'), tagsOn = [];
globalThis.document = { createElement: () => ({ style: {}, textContent: '', replaceChildren(n, text) { this.textContent = text; }, get offsetWidth() { return Math.min(260, 24 + this.textContent.length * 8); }, offsetHeight: 40, remove() { this.gone = true; } }) };
const W = 800, H = 600, lens = new THREE.PerspectiveCamera(62, W / H, 0.06, 150), at = { a: [11.8, 1.45, 9.9], b: [10.8, 1.45, 9.9], c: [4.2, 1.45, 2] }; let off = false;
const bubbles = createBubbles({ box: { clientWidth: W, clientHeight: H, append: e => tagsOn.push(e) }, lens, world: buildWorld(), head: (id, v) => v.set(...at[id]), ring: () => '#000', off: () => off }), from = (p, to) => { lens.position.set(...p); lens.lookAt(...to); lens.updateMatrixWorld(); }, run = s => { for (let i = 0; i < s * 30; i++) bubbles.step(1 / 30); };
const boxOf = e => { const [x, y] = e.style.transform.match(/-?[\d.]+(?=px)/g).map(Number); return { x, y, r: x + e.offsetWidth, b: y + e.offsetHeight }; };
from([15.5, 1.9, 9.9], [9, 1.4, 9.9]); bubbles.say({ who: 'a', text: 'Hello there' }); bubbles.say({ who: 'b', text: 'Hello yourself' }); run(0.5); const [p, q] = tagsOn.map(boxOf); assert(tagsOn.every(e => +e.style.opacity === 1)); assert(p.r <= q.x || q.r <= p.x || p.b <= q.y || q.b <= p.y, 'two bubbles lie on each other');
from([12.6, 1.5, 9.9], [11.8, 1.3, 9.9]); run(0.3); for (const e of tagsOn) { const o = boxOf(e); assert(o.x >= 0 && o.y >= 0 && o.r <= W, 'a bubble leaves the picture'); }
off = true; run(0.1); assert(tagsOn.every(e => +e.style.opacity === 0)); off = false; run(20); assert(tagsOn.every(e => e.gone), 'they go away'); from([6, 1.6, 2], [3, 1.4, 2]); bubbles.say({ who: 'c', text: 'x' }); run(0.5); assert.equal(+tagsOn.at(-1).style.opacity, 0, 'through a wall'); assert(secondsFor('字'.repeat(500)) <= 14);
console.log('talk: tags, who goes on speaking, what is kept, bubbles');
