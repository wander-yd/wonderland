// node tests/game.mjs : every look of the game room. Lumo still finds his place there and a way to it, also when the
// room changes around him; the way from the living room to the pet corner stays open; the screens can be drawn at any time.
import assert from 'node:assert/strict';
import { buildWorld, furnish } from '../src/world.js';
import { createPlayer } from '../src/player.js';
import { createMind, SPOTS } from '../src/lumo/mind.js';
import { styles } from '../src/game/styles.js';
import { upstairs } from '../src/room/shapes-of.js';
import * as games from '../src/game/games.js';
import { foxes, lastTrain, FILM } from '../src/game/films.js';
import { createTv, TURN } from '../src/game/tv.js';
import { createDiscs, discOf, MOST } from '../src/game/discs.js';
import * as lounge from '../src/game/lounge.js';

const spot = SPOTS.find(s => s.id === 'pool'), world = buildWorld(), mind = createMind(world, { random: () => 0.5 }); let put = null;
for (const { id, zh } of styles) {
  const look = await import(`../src/game/${id}.js`); assert.equal(look.id, id); assert.equal(look.zh, zh); assert.equal(look.floor, 0);
  for (const list of [look.blocks, look.seats, look.lamps]) for (const b of list) assert.equal(b.f, 0, `${id}: something is on the wrong floor`);
  Object.assign(mind.me, { x: 4.7, y: 1.2, z: 1.2, down: 0 });       // where the cabinets, the desk and the shelves are
  for (const k in put) world[k].splice(-put[k].length || Infinity); put = furnish(upstairs(look.blocks)); for (const k in put) world[k].push(...put[k]);
  mind.learn(); assert(mind.air.free(mind.me.x, mind.me.y, mind.me.z, 0.3), `${id}: Lumo is stuck in something`);
  assert(mind.air.free(...spot.at), `${id}: Lumo's place is taken`); assert(mind.air.way([9.3, 1.3, 7.6], spot.at), `${id}: Lumo can't get there`);
  const p = createPlayer(world); for (let i = 0; i <= 40; i++) { const t = i / 40, x = 5.6 - 1.1 * t, z = 3.8 + 2.2 * t; assert(!p.blocked(x, z, 0), `${id}: the way to the pet corner is blocked at ${x.toFixed(1)}, ${z.toFixed(1)}`); }
}
// Nothing stands within three centimetres behind the television's picture, where it could come through.
{ const { TV, build } = await import('../src/game/lounge.js'), { Shapes } = await import('../src/shapes.js'), shapes = new Shapes(), [X, Y, Z] = TV.at; build(shapes); const near = [];
  for (const [mat, { pos, idx }] of Object.entries(shapes.groups)) for (let i = 0; i < idx.length; i += 3) { const [lo, hi] = [Math.min, Math.max].map(f => [0, 1, 2].map(k => f(...[0, 1, 2].map(j => pos[idx[i + j] * 3 + k])))); if (lo[0] < X + 0.035 && hi[0] > X - 0.01 && lo[1] < Y + TV.h / 2 && hi[1] > Y - TV.h / 2 && lo[2] < Z + TV.w / 2 && hi[2] > Z - TV.w / 2) near.push(`${mat} ${lo.map(v => v.toFixed(2))}`); }
  assert.deepEqual(near, [], 'right behind the picture of the television'); }
// The games run on numbers alone, so a canvas that writes nothing down is enough.
const g = new Proxy({}, { get: (o, k) => k in o ? o[k] : (...a) => { for (const v of a) if (typeof v === 'number') assert(Number.isFinite(v), `${String(k)} got ${v}`); return { addColorStop() {} }; }, set: (o, k, v) => { o[k] = v; return true; } });
for (const [name, draw] of Object.entries({ ...games, foxes, lastTrain })) for (const t of [0, 0.4, 7.77, FILM * 0.3, FILM * 0.6, FILM * 0.99, 123.4, 86400]) assert.doesNotThrow(() => draw(g, 256, 256, t), name);
// The television: round and round, kept for the next visit, and your own video stays on this device: it is closed for the next one, waits when you are far and is never kept.
const kept = new Map(), store = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) }, clips = [], open = async f => { if (f.bad) throw new Error('no'); const c = { shut: false, video: { paused: true, volume: 1, async play() { this.paused = false; }, pause() { this.paused = true; } }, close() { this.shut = true; } }; clips.push(c); return { video: c.video, close: () => c.close() }; };
const tv = createTv({ store, open }); assert.equal(tv.mode, 'game'); assert.deepEqual([tv.next() && tv.mode, tv.next() && tv.mode, tv.next() && tv.mode], ['film', 'off', 'game']); assert(!tv.set('own') && tv.mode === 'game', 'a video nobody chose');
await assert.rejects(tv.pick({ name: 'x', bad: true })); assert(tv.mode === 'game' && !tv.own); await tv.pick({ name: 'trip.mp4' }); assert(tv.mode === 'own' && !clips[0].video.paused);
tv.update({ here: true, far: 2 }); assert.equal(clips[0].video.volume, tv.loud); tv.update({ here: true, far: 8 }); assert(clips[0].video.volume < tv.loud / 2); tv.update({ here: true, far: 2, sound: false }); assert.equal(clips[0].video.volume, 0); tv.update({ here: true, far: Infinity }); assert(clips[0].video.paused, 'it plays on upstairs'); tv.update({ here: true, far: 2 }); assert(!clips[0].video.paused); tv.update({ here: false, far: 2 }); assert(clips[0].video.paused);
await tv.pick({ name: 'two.mp4' }); assert(clips[0].shut && !clips[1].shut); tv.set('film'); assert(clips[1].video.paused); assert(![...kept.values()].join().includes('mp4')); tv.set('own'); assert.equal(createTv({ store, open }).mode, 'film'); assert(tv.over); tv.aim(40); assert.equal(createTv({ store, open }).turn, TURN); assert.equal(createTv({ store: { getItem: () => '{"mode":"film"}', setItem() {} } }).turn, 0, 'what was kept before the television could turn'); tv.above(); assert(!createTv({ store, open }).over, 'the screen overhead comes back by itself');
console.log(`game room: ${styles.length} looks, Lumo and the way through are fine, ${Object.keys(games).length} games play, the television works`);
// Watching with company: on every shape of page the player is whole, at least 200 points and never under the view of the sofa; and whoever sits there is in that view, you first of all.
{ const { layout, points, small, stand } = await import('../src/game/company.js'), over = (a, b) => a[0] < b[0] + b[2] - 0.1 && b[0] < a[0] + a[2] - 0.1 && a[1] < b[1] + b[3] - 0.1 && b[1] < a[1] + a[3] - 0.1; let some = 0;
  for (let W = 320; W <= 2560; W += 80) for (let H = 200; H <= 1440; H += 62) for (const row of [0, 76]) for (const edges of [[0, 0, 0, 0], [44, 0, 44, 21], [0, 47, 0, 34]]) { const p = layout([W, H], { row, edges }), on = `${W}x${H} row ${row} edges ${edges}`; if (!p) continue; some++; const [x, y, w, h] = p.tube;
    assert(w >= 200 && h >= 200, on); assert(!over(p.tube, p.sofa), on); assert(x >= edges[0] && y >= edges[1] - 0.01 && x + w <= W - edges[2] + 0.01 && y + h <= H - Math.max(row, 0) + 0.01, on + ' player ' + p.tube); assert(p.sofa[0] >= 0 && p.sofa[1] >= 0 && p.sofa[0] + p.sofa[2] <= W + 0.01 && p.sofa[1] + p.sofa[3] <= H - row + 0.01 && p.sofa[2] > 100 && p.sofa[3] > 100, on + ' sofa ' + p.sofa); assert(w < W - 1, on + ': a player over the whole width makes Chrome cut the picture off'); }
  for (const [W, H] of [[360, 740], [390, 844], [844, 390], [882, 395], [768, 1024], [1280, 800], [1920, 1080]]) { const [x, y, w, h] = small([W, H]) ?? assert.fail(`no small player on ${W}x${H}`); assert(w >= 356 && h >= 200 && x >= 0 && x + w <= W && y + h + 50 <= H, `${W}x${H}: ${[x, y, w, h]}`); assert(y >= 108 || x + w <= W - 262, `${W}x${H}: the small player lies on the buttons`); } assert.equal(small([700, 260]), null);
  assert(some > 1500, 'a view of the sofa on ' + some); for (const [W, H] of [[360, 740], [390, 844], [844, 390], [882, 395], [768, 1024], [1280, 800], [1920, 1080]]) assert(layout([W, H]), `none on ${W}x${H}`); assert.deepEqual(layout([844, 390], { ended: true }), { tube: null, sofa: [0, 0, 844, 390] });
  // Turned as far as it goes, no corner of the television is in the wall, and it stays out of whoever stands at the cabinet.
  for (const d of [-TURN, 0, TURN]) { const { a: turn } = lounge.aim(d), x = lounge.TV.at[0], e = Math.sin(Math.abs(turn)) * lounge.TV.w / 2; assert(x + e < 5.03 && x - e > 4.66 - 0.2, `${d}: ${x - e} to ${x + e}`); assert(Math.abs(Math.hypot(...lounge.TV.out) - 1) < 1e-9); } lounge.aim(0); assert.deepEqual([lounge.TV.at[0], lounge.TV.out[0]], [4.965, -1]);
  const free = a => a[0] > 0.3 && a[0] < 4.7 && a[2] > 0.35 && a[2] < 4.9, seats = lounge.seats.filter(s => s.tv && s.pose === 'lounge'), man = (s, tall) => ({ facing: s.facing, ...points({ x: s.at[0], y: 0, z: s.at[1] }, s, tall) }); assert(seats.length > 4);
  for (const shape of [0.46, 0.49, 0.7, 1, 2.2]) for (const a of seats) for (const b of [null, ...seats.filter(s => s !== a && Math.hypot(s.at[0] - a.at[0], s.at[1] - a.at[1]) < 1.2 && !s.floor && !a.floor && !s.flat && !a.flat)]) for (const tall of [1.58, 1.75]) { const who = [man(a, tall), ...b ? [man(b, 1.6)] : []], v = stand(who, shape, free), on = `${a.at} with ${b?.at} in ${shape}`; assert(v, on); assert(free(v.from), on);
    const f = v.to.map((q, i) => q - v.from[i]), len = Math.hypot(...f), n = f.map(q => q / len), flat = Math.hypot(n[0], n[2]), side = [-n[2] / flat, 0, n[0] / flat]; for (const p of who) { const q = p.head.map((c, i) => c - v.from[i]), z = q[0] * n[0] + q[1] * n[1] + q[2] * n[2]; assert(Math.abs(q[0] * side[0] + q[2] * side[2]) / z / Math.tan(v.fov * Math.PI / 360) / shape < 1, on + ': somebody is cut off'); } } }
// Links to YouTube, as people copy them.
{ const { readLink } = await import('../src/game/tube.js'), id = 'M7lc1UVf-VE'; for (const s of [id, `https://youtu.be/${id}?si=x`, `youtube.com/watch?v=${id}&t=5`, `https://m.youtube.com/shorts/${id}`, `https://www.youtube.com/live/${id}`, `看這個 https://music.youtube.com/watch?v=${id}`]) assert.equal(readLink(s)?.id, id, s);
  { const box = new Map(), store = { getItem: k => box.get(k) ?? null, setItem: (k, v) => box.set(k, v), removeItem: k => box.delete(k) }, a = createDiscs(store), id = n => 'abcdefghi' + String(n).padStart(2, '0');
    for (const bad of [null, {}, 'x', { id: '<b>' }, { list: 'a b' }]) assert.equal(discOf(bad), null); assert.equal(discOf({ id: id(1), from: 'x' }).from, 0);
    a.put({ id: id(1), list: null, from: 0 }); a.now.from = 83; a.line({ id: id(2), list: null, from: 0 }); a.keep(); assert(!a.going && a.next.id === id(2)); let b = createDiscs(store); assert.deepEqual([b.now.id, b.now.from, b.next.id, b.all.length], [id(1), 83, id(2), 2]);
    b.put({ id: id(1), list: null, from: 0 }); assert.deepEqual([b.now.from, b.all.length], [83, 2], 'the same video is one disc and goes on where it was'); b.put(b.next); assert.equal(b.next, null, 'after the last one nothing comes'); b.out(); assert.equal(createDiscs(store).now, null);
    b.put(b.all[0]); for (let n = 3; n < 60; n++) b.line({ id: id(n), list: null, from: 0 }); assert(b.all.length === MOST && b.all.includes(b.now), 'the shelf is full'); b.drop(b.now); assert(b.now === null && b.all.length === MOST - 1); }
  assert.equal(readLink(`https://youtu.be/${id}?t=1h2m3s`).from, 3723); assert.equal(readLink('https://www.youtube.com/playlist?list=PL1234567890ab').list, 'PL1234567890ab'); for (const s of ['', 'hello', 'https://example.com/watch?v=' + id, 'https://youtube.com.evil.example/watch?v=' + id, 'https://youtube.com/watch?v=short']) assert.equal(readLink(s), null, s); }
// Both apps let the page reach the same few places, and nothing that only looks like them.
{ const { readFileSync } = await import('node:fs'), of = (f, re) => readFileSync(new URL('../apps/' + f, import.meta.url), 'utf8').match(re)[1].replaceAll('\\\\', '\\'), a = of('windows/Program.cs', /Tube = new Regex\(@"(.*?)"\)/), b = of('android/java/app/wonderland/home/HouseActivity.java', /TUBE = Pattern\.compile\("(.*?)"\)/); assert.equal(a, b); const re = new RegExp(a);
  for (const h of ['www.youtube.com', 'i.ytimg.com', 'rr1---sn-x.googlevideo.com']) assert(re.test(h), h); for (const h of ['example.com', 'notyoutube.com', 'youtube.com.example', 'youtubeXcom']) assert(!re.test(h), h); }
