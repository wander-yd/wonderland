// node tests/sound.mjs : sounds come through the doorways, the files are there, and what everyone does is heard once.
import assert from 'node:assert/strict';
import './setup/bare.mjs';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
const { underfoot, snowDeep } = await import('../src/sound.js');
const { buildWorld } = await import('../src/world.js');
const { rooms, FLOOR_Y, ceilings, seats, furniture } = await import('../src/layout.js');
const { createWays, openings, space, ECHOES, echoOf } = await import('../src/hearing/ways.js');
const { RECORDED } = await import('../src/hearing/recorded.js');
const { SONGS, createMusic } = await import('../src/hearing/music.js');
const { CUES, between, createDoings } = await import('../src/hearing/doings.js');
const { RECORD } = await import('../src/hearing/record-player.js');
const { running } = await import('../src/hearing/water.js');
const { ACTS } = await import('../src/life/acts.js');
const { SNOWS, stepOn, inSnow, snowOf, snowTone, nextPiece } = await import('../src/hearing/steps.js');
const { SMALL } = await import('../src/small-sounds.js');
const { THINGS } = await import('../src/things/all.js');

const world = buildWorld(), ways = createWays(world), eye = r => [r.r[0] + r.r[2] / 2, FLOOR_Y[r.f] + 1.5, r.r[1] + r.r[3] / 2], fire = [7.5, 0.9, 7.7];
// Every room is joined to the living room by some way, so no room is cut off when a wall is moved.
const joined = new Set(['living']); for (let more = true; more;) { more = false; for (const { a, b } of openings(world)) for (const [p, q] of [[a, b], [b, a]]) if (joined.has(p) && !joined.has(q)) { joined.add(q); more = true; } }
const real = rooms.filter(r => !r.open); for (const r of real) assert(joined.has(r.id), `no way for sounds to ${r.id}`);
for (const r of real) { const e = eye(r), h = ways.heard(e, fire); assert(h.gain > 0 && h.gain <= 1 && h.tone >= 200 && h.from.every(Number.isFinite), r.id); const own = ways.heard(e, [e[0] + 0.3, e[1], e[2]]); assert(own.gain > 0.9 && own.tone > 8000, `${r.id}: beside you it must be clear`); assert(echoOf(r.id) in ECHOES, r.id); }
// Nearer is louder; round a corner is duller and seems to come from the doorway, not from the wall.
const near = ways.heard([8.4, 1.5, 7.7], fire), far = ways.heard([11, 1.5, 7.7], fire), book = eye(rooms.find(r => r.id === 'books')), round = ways.heard(book, fire), snow = ways.heard([6.2, 1.5, 17], fire);
assert(near.gain > far.gain && far.gain > round.gain && round.gain > snow.gain && far.tone > round.tone && round.tone > snow.tone); assert(Math.hypot(...round.from.map((v, i) => v - fire[i])) > 0.5, 'through the wall'); assert.equal(space(6.2, 1, 17), 'out'); assert.equal(echoOf('out'), null);
{ const t = performance.now(); for (let i = 0; i < 2000; i++) ways.heard(book, fire); assert((performance.now() - t) / 2000 < 0.5, 'too slow to do ten times a second for every sound'); }

// The files, and their sources in credits.txt.
const has = f => existsSync(new URL('../sounds/' + f, import.meta.url)), credits = readFileSync(new URL('../sounds/credits.txt', import.meta.url), 'utf8');
for (const [name, { file, level }] of Object.entries(RECORDED)) { assert(has(`small/${file}.mp3`), name); assert(level > 0 && level <= 1.5, name); }
for (const { id } of SONGS) assert(has(`music/${id}.mp3`), id); assert(has('music/score.mp3'));
for (const f of readdirSync(new URL('../sounds/', import.meta.url), { recursive: true }).map(f => f.replaceAll('\\', '/')).filter(f => f.endsWith('.mp3'))) assert(credits.includes(f.replace('.mp3', '').split('/').pop()), `where does ${f} come from? Write it in sounds/credits.txt`);

// Every floor and every snow has its steps, no piece follows itself, and the parts of a step are over before the next one at a walk. An unknown snow is the usual one.
for (const y of [[6.2, -0.12, 17], [10.7, 0, 10.2]]) for (const { id } of SNOWS) assert(stepOn(underfoot(...y), id).file); assert.equal(snowOf('gone'), SNOWS[0]); assert(snowTone(0) < 600 && snowTone(1) === 20000);
for (const { file, parts } of [...SNOWS.map(s => stepOn('snow', s.id)), stepOn('wood'), stepOn('soft')]) { assert(has(file + '.mp3'), file); for (const { many, long, after } of parts) { assert(after + long < 0.33, file); const got = new Set(); for (let i = 0, last = -1; i < 400; i++) { const n = nextPiece(many, last, Math.random()); assert(n !== last && n >= 0 && n < many, file); got.add(last = n); } assert.equal(got.size, many, file); } }

// Deep snow sounds other than a trodden path, bit by bit, and never so long that it runs into the next step. In the middle it is what it was before.
{ const [path, usual, deep] = [0, 0.08, 0.4].map(inSnow); assert(deep.loud > path.loud * 1.2 && deep.rate < path.rate * 0.9 && deep.top < path.top && deep.late > path.late); assert(Object.values(usual).every(v => Math.abs(v - 1) < 0.18), JSON.stringify(usual)); for (const { long, after } of stepOn('snow', 'powder').parts) assert(after * deep.late + long / deep.rate < 0.33, 'a step runs into the next'); assert(snowDeep(6.2, 13.4) < 0.03 && snowDeep(-10, -8) > 0.05, `${snowDeep(6.2, 13.4)} ${snowDeep(-10, -8)}`); }

// What everyone does: each cue falls inside its gesture, and is heard once.
for (const [name, list] of Object.entries(CUES)) { assert(ACTS[name], name); for (const c of list) { assert(RECORDED[c.name] || SMALL[c.name], c.name); assert(c.at < ACTS[name].long, `${name}: ${c.name} comes too late`); } }
const count = (name, long) => { let n = 0; for (let i = 0; i < Math.round(long * 10); i++) n += between(name, i / 10, (i + 1) / 10).length; return n; };
assert.equal(count('read', 22), 3); assert.equal(count('drink', 13), 1); assert.equal(count('brew', 9), 2); assert.equal(count('wave', 3), 0);
{ const log = [], acts = { name: null, time: 0 }, who = { id: 'a', acts, at: { x: 1, y: 0, z: 1 }, seat: null }, lumo = { x: 0, y: 0, z: 0, asleep: false }; let purr = null; const d = createDoings({ people: () => [{ ...who }], pet: () => lumo, play: n => log.push(n), purr: at => { purr = at; } });
  const run = s => { for (let i = 0; i < s * 20; i++) { if (acts.name) acts.time += 0.05; d.step(0.05); } };
  run(0.5); who.seat = seats[0]; run(0.5); assert.deepEqual(log, ['cloth']); acts.name = 'read'; acts.time = 0; run(15); assert.deepEqual(log, ['cloth', 'page', 'page']); assert.equal(purr, null); lumo.asleep = true; run(0.3); assert(purr); }

// The record player stands in the living room, within reach, and says what it does. A song goes on being chosen before there is any sound.
const kind = furniture.filter(f => f.k === 'record'); assert.equal(kind.length, 1); assert.equal(space(RECORD.at[0], 1, RECORD.at[2]), 'living');
{ const told = [], music = createMusic({ song: 'gone', chosen: id => told.push(id) }), it = THINGS.map(make => { try { return make({ music }); } catch { return null; } }).find(q => q?.id === 'record'), body = { x: RECORD.hand[0], y: 0, z: RECORD.hand[2] + 0.5 };
  assert.equal(music.song, SONGS[0].id, 'an unknown song'); assert.equal(it.near({ body, rest: {} }).length, 1); assert.equal(it.near({ body: { ...body, y: 3 }, rest: {} }).length, 0); assert.equal(it.text(), '放唱片'); it.use(); assert(music.on); assert.equal(it.text(), '停下唱片'); music.play('bach'); assert.deepEqual(told, ['bach']); it.reset(); assert(!music.on); }

assert.deepEqual(running({ list: [{ on: true, hand: 1 }, { in_: false, level: 0.5, drain: 2 }, { in_: true, level: 1 }] }, { list: [{ on: true, mouth: 3 }, { on: false }] }).map(q => q.at), [1, 2, 3]);
console.log(`sound: ${openings(world).length} openings, ${Object.keys(RECORDED).length} recorded sounds, ${SONGS.length} songs, all with a source`);
