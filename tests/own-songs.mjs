// node tests/own-songs.mjs : the player's own songs: kept, played in turn, brought to one loudness, and gone when they are taken away.
import assert from 'node:assert/strict';
import './setup/bare.mjs';
const { createOwnSongs, levelOf, nameOf, isOwn } = await import('../src/hearing/own-songs.js');
const { createMusic, SONGS } = await import('../src/hearing/music.js');
const { openStore } = await import('../src/guest/store.js');

// A loud song is turned down, a faint one up, a pause in it changes nothing, and silence breaks nothing.
const tone = (loud, s = 8) => Float32Array.from({ length: s * 8000 }, (_, i) => loud * Math.SQRT2 * Math.sin(i * 0.3)), near = (a, b) => assert(Math.abs(a / b - 1) < 0.02, `${a}, not ${b}`);
near(levelOf([tone(0.29)]), 0.2); near(levelOf([tone(0.029), tone(0.029)]), 2); assert.equal(levelOf([tone(0.001)]), 3); near(levelOf([Float32Array.from([...tone(0.058), ...new Float32Array(64000)])]), 1); assert.equal(levelOf([new Float32Array(8000)]), 1); assert.equal(levelOf([new Float32Array(5)]), 1);
assert.equal(nameOf('My_long  song.v2.mp3'), 'My long song.v2'); assert.equal(nameOf('.mp3'), '♪'); assert(!SONGS.some(s => isOwn(s.id)));

// Nothing here keeps files, so they last as long as the page, and it says so.
const store = await openStore({ open() { throw new Error('off'); } }), rows = []; store.list = async () => [...rows]; const add = store.add; store.add = (row, f) => { rows.push(row); return add(row, f); };
const gone = []; URL.revokeObjectURL = src => gone.push(src); let made = 0; URL.createObjectURL = () => 'blob:' + ++made;
const own = createOwnSongs({ open: async () => store, test: async f => { if (/txt$/.test(f.name)) throw new Error('no sound'); return 0.5; } }), told = [];
const got = await own.add([new File(['a'], 'one.mp3'), new File(['b'], 'notes.txt'), new File(['c'], 'two.flac')]); const [one, two] = got.songs;
assert.deepEqual([got.songs.length, got.wrong, got.kept], [2, ['notes.txt'], false]); assert.deepEqual(own.list().map(s => s.zh), ['one', 'two']); assert.equal(own.level(one), 0.5);

// On the record player: a pretend <audio>, whose end is told by hand.
let el; globalThis.Audio = class { constructor() { el = this; this.src = ''; this.paused = true; this.duration = 100; this.on = {}; } addEventListener(n, f) { this.on[n] = f; } play() { this.paused = false; return Promise.resolve(); } pause() { this.paused = true; } };
const loud = [], music = createMusic({ own, song: one, chosen: id => told.push(id) }), tick = () => new Promise(r => setTimeout(r)); assert.equal(music.song, one, 'last time it was this one');
music.plug({ createMediaElementSource: () => ({ connect() {} }) }, { voice: () => ({ in: {}, gain: { value: 0 }, set: (at, v) => loud.push(v) }) }); assert.equal(music.songs().length, SONGS.length + 2);
music.play(); await tick(); assert.equal(el.src, 'blob:1'); assert(!el.paused); music.step(0.1, { music: 1, score: 0 }); const half = loud.at(-1);
el.on.ended(); await tick(); assert.equal(music.song, two, 'your own follow one another'); assert.equal(el.src, 'blob:2'); assert.deepEqual(gone, ['blob:1']); el.on.ended(); await tick(); assert.equal(music.song, one);
music.play('bach'); assert(el.src.endsWith('bach.mp3')); music.step(0.1, { music: 1, score: 0 }); assert.equal(loud.at(-1), half * 2);
// Another choice, or a stop, while the file is still on its way.
music.play(two); music.play('bach'); await tick(); assert(el.src.endsWith('bach.mp3')); music.play(two); music.stop(); await tick(); assert(el.paused && !music.on); 
// Nothing plays while the page is hidden, also when the file comes only then.
music.play(one); music.hush(true); await tick(); assert(el.paused); music.hush(false); assert(!el.paused);
// Taken away: another one lies there and nothing plays. The first of the house lies there.
music.leave(one); await own.remove(one); assert(!music.on && el.paused); assert.equal(music.song, SONGS[0].id, 'a second press must not take the next one too'); music.play(two); await tick(); el.on.error(); assert(!music.on); assert.equal(music.failed, two); music.leave(two); await own.remove(two); assert.equal(music.songs().length, SONGS.length);
// A song from last time that is gone.
const later = createMusic({ own, song: one }); await tick(); assert.equal(later.song, SONGS[0].id); assert.equal(createMusic({ song: one }).song, SONGS[0].id);
console.log('own songs: kept, in turn, one loudness, gone when taken away');
