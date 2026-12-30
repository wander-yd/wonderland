// node tests/walk.mjs [number] [everyday]: the house with every changing room in its first to fifth look (0 to 4), at Christmas or with the furniture of every day
// 1. Explores every spot a walker can reach and checks each room is among them.
// 2. Walks a real route through every room, up, down and into the forest.
// 3. Turns the camera at thousands of spots and checks it is never inside a wall.
// 4. Pushes a walker around at random and checks it never gets through a wall.
// 7. Sits on every seat, looks around and gets up again.
// 8. Checks that the fire and the wind follow where you are.
// 6. Saves and restores a spot, and refuses one that no longer fits.
// 5. Checks that the baked light belongs to this layout.
import assert from 'node:assert/strict';
import { buildWorld, roomAt } from '../src/world.js';
import { wholeWorld } from '../tools/world.mjs';
import { createPlayer } from '../src/player.js';
import { clearShare, EYE } from '../src/camera.js';
import { rooms, outdoors, SIZE, furniture, seats } from '../src/layout.js';
import { buildHouse } from '../src/house.js';
import { SETS } from '../tools/bake.mjs';
import { shapesOf, upstairs } from '../src/room/shapes-of.js';

const turn = +(process.argv[2] ?? 0), sets = await Promise.all(Object.entries(SETS).map(async ([at, list]) => ({ at, ...await import(`../src/${at}/styles.js`), looks: await Promise.all(list.map(s => import(`../src/${at}/${s.id}.js`))) })));
const now = sets.map(s => s.looks[turn % s.looks.length]), house = buildHouse(buildWorld());       // before the rooms' things join the lists
const everyday = process.argv[3] === 'everyday', dress = looks => wholeWorld(looks, { house, everyday });
if (everyday) for (const { line, gone, now: its } of house.swaps) if (gone === true) furniture.splice(furniture.indexOf(line), 1, ...its);
const other = sets.map((s, i) => s.looks.map(l => dress(now.map((n, j) => j === i ? l : n))));
const world = dress(now); for (const l of now) { furniture.push(...upstairs(l.blocks)); seats.push(...upstairs(l.seats)); }
console.log(now.map(l => l.id).join(', '));
const G = 0.1;
const probe = createPlayer(world);
const key = (i, j, y) => `${i},${j},${Math.round(y * 5)}`;

// Reachable spots, remembering how each was reached.
const start = { i: Math.round(outdoors.start.x / G), j: Math.round(outdoors.start.z / G), y: 0 };
const seen = new Map([[key(start.i, start.j, 0), { ...start, from: null }]]), queue = [seen.values().next().value];
for (let q = 0; q < queue.length; q++) {
  const c = queue[q];
  for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const i = c.i + a, j = c.j + b, x = i * G, z = j * G;
    if (x < -9 || x > 26 || z < -8 || z > 24 || probe.blocked(x, z, c.y)) continue;
    const y = probe.floorAt(x, z, c.y), k = key(i, j, y); if (probe.solid(x, z, y)) continue;
    assert(c.y - y < 0.45, `a walker can fall ${(c.y - y).toFixed(1)} m at x ${x.toFixed(1)}, z ${z.toFixed(1)}`);
    if (seen.has(k)) continue;
    const n = { i, j, y, from: c }; seen.set(k, n); queue.push(n);
  }
}
const byRoom = {};
for (const n of queue) (byRoom[roomAt(n.i * G, n.y, n.j * G).id] ??= []).push(n);
const want = [...new Set(rooms.map(r => r.id)), 'petyard', 'forest'];
const missing = want.filter(id => !byRoom[id]);
assert.deepEqual(missing, [], 'rooms that cannot be reached');
console.log(`reachable: all ${want.length} places, ${queue.length} spots`);

// A real walk to the middle of every room and back to the start.
const mid = id => {
  const s = byRoom[id], mx = s.reduce((t, n) => t + n.i, 0) / s.length, mz = s.reduce((t, n) => t + n.j, 0) / s.length;
  return s.reduce((b, n) => Math.hypot(n.i - mx, n.j - mz) < Math.hypot(b.i - mx, b.j - mz) ? n : b);
};
const route = n => { const r = []; for (; n; n = n.from) r.push(n); return r.reverse(); };
const p = createPlayer(world); let time = 0;
const visited = new Set();
const follow = pts => {
  for (const n of pts) {
    let t = 0;
    while (Math.hypot(n.i * G - p.x, n.j * G - p.z) > 0.06) {
      const dx = n.i * G - p.x, dz = n.j * G - p.z, d = Math.hypot(dx, dz), v = Math.min(1, d * 6);
      p.update(1 / 60, dx / d * v, dz / d * v, false); t += 1 / 60;
      assert(t < 4, `stuck at x ${p.x.toFixed(2)}, y ${p.y.toFixed(2)}, z ${p.z.toFixed(2)}`);
    }
    time += t; visited.add(roomAt(p.x, p.y, p.z).id);
  }
};
for (const id of want) { const r = route(mid(id)); follow(r); follow([...r].reverse()); }
assert.equal(visited.size, want.length);
console.log(`walked: every place and back, ${Math.round(time / 60)} minutes of walking`);

// The camera, from spots all over the house.
let looks = 0;
for (let i = 0; i < queue.length; i += 37) {
  const n = queue[i], a = [n.i * G, n.y + EYE, n.j * G];
  for (let k = 0; k < 16; k++, looks++) {
    const yaw = k * Math.PI / 8, pitch = [-0.3, 0.18, 0.7][k % 3], d = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
    const to = a.map((v, j) => v + d[j] * 3.4); if (to[1] < 0.15) to[1] = 0.15;
    const t = clearShare(world, a, to), c = a.map((v, j) => v + (to[j] - v) * t);
    assert(!world.camBlocks.some(b => c[0] > b.x0 && c[0] < b.x1 && c[1] > b.y0 && c[1] < Math.min(b.yA, b.yB) && c[2] > b.z0 && c[2] < b.z1), `camera in a wall at ${c}`);
  }
}
console.log(`camera: ${looks} views, none inside a wall`);

// Random pushing, at uneven frame rates.
let s = 7; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
let steps = 0;
for (let run = 0; run < 60; run++) {
  const q = createPlayer(world), from = queue[Math.floor(rnd() * queue.length)];
  q.x = from.i * G; q.z = from.j * G; q.y = from.y;
  let a = 0;
  for (let i = 0; i < 1500; i++, steps++) {
    if (i % 40 === 0) a = rnd() * 6.283;
    const oy = q.y;
    q.update(rnd() < 0.05 ? 0.1 : 1 / 60, Math.sin(a), Math.cos(a), rnd() < 0.7);
    assert(!q.blocked(q.x, q.z, q.y), `inside a wall at ${q.x}, ${q.y}, ${q.z}`);
    assert(oy - q.y < 0.45, `fell at ${q.x}, ${q.z}`);
    const [x0, z0, x1, z1] = outdoors.bounds;
    assert(q.x >= x0 && q.x <= x1 && q.z >= z0 && q.z <= z1, 'left the forest');
    if (q.y > 0.5) assert(q.x > 0 && q.x < SIZE.w && q.z > 0 && q.z < SIZE.d, 'upstairs but outside');
  }
}
console.log(`random pushing: ${steps} steps, no wall passed`);

// The doorway spot of each room is free in every look, and the choice is kept.
sets.forEach((s, i) => {
  for (const w of other[i]) assert(!createPlayer(w).blocked(s.DOORWAY.at[0], s.DOORWAY.at[2], s.DOORWAY.at[1]), `the doorway of ${s.at} is not free`);
  const kept = {}, shelf = { getItem: k => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } }, first = s.styles[0].id;
  assert.equal(s.chosen(shelf), first); for (const o of s.styles) { s.choose(o.id, shelf); assert.equal(s.chosen(shelf), o.id); } for (const k in kept) kept[k] = 'gone'; assert.equal(s.chosen(shelf), first);
  console.log(`${s.at}: the choice is kept`);
});

const { fingerprint, houseStamp, kitchenStamp, nooksStamp, NO_LIGHT } = await import('../tools/bake.mjs'), { stamp } = await import('../src/light-data.js');
const { sources } = await import('../src/light.js'), old = 'the light is out of date: run "npm run bake"';
assert.equal(stamp, houseStamp(house, sources), old);
assert.equal((await import('../src/kitchen/light.js')).stamp, kitchenStamp(house, sources), old);
{ const { stamp, default: { count } } = await import('../src/kitchen/nooks-light.js'), nooks = (await import('../src/kitchen/kitchen.js')).buildNooks(); assert.equal(stamp, nooksStamp(house, nooks), old); assert.equal(count, Object.entries(nooks.groups).reduce((n, [k, g]) => n + (NO_LIGHT.has(k) ? 0 : g.pos.length / 3), 0), old); }
assert.equal((await import('../src/festive/light.js')).stamp, fingerprint(house.festive.groups, sources), old);
for (const s of sets) for (const l of s.looks) assert.equal((await import(`../src/${s.at}/${l.id}-light.js`)).stamp, fingerprint(shapesOf(l).groups, l.lamps), old);
console.log('light: up to date');

const { load, save } = await import('../src/save.js'), box = {}, store = { getItem: k => box[k] ?? null, setItem: (k, v) => { box[k] = v; } };
const spot = { x: 15, y: 3, z: 10.5, facing: 1, yaw: 2, pitch: 0.2, zoom: 3 }, who = createPlayer(world);
save(spot, store); assert.deepEqual(load(who, store), spot);
for (const bad of [{ ...spot, x: 12 }, { ...spot, y: 7 }, { ...spot, x: 900 }, { ...spot, zoom: null }, { x: 1 }, 'x']) { save(bad, store); assert.equal(load(who, store), null, JSON.stringify(bad)); }
assert.equal(load(who, { getItem() { throw new Error('off'); } }), null);
console.log('saved spot: restored, and bad ones refused');

// Every seat: offered from a spot you can walk to, yourself in full view from outside, a clear view through your own eyes, and back to the same spot. The kind of view is never changed for you.
const { FLOOR_Y } = await import('../src/layout.js'), { createRest, seatNear, eyeOf, outsideOf } = await import('../src/rest.js'), { createCamera } = await import('../src/camera.js');
const lens = { position: { set(x, y, z) { Object.assign(this, { x, y, z }); } }, lookAt() {} };
for (const s of seats) if (!s.pad && !s.flat) {                       // the floor you roll about on: tests/roll.mjs
  const name = `${s.zh} at ${s.at}`, n = queue.find(n => Math.abs(n.y - FLOOR_Y[s.f]) < 0.3 && seatNear(world, { x: n.i * G, y: n.y, z: n.j * G }) === s);
  assert(n, `cannot get to ${name}`);
  const q = createPlayer(world), cam = createCamera(lens, world), was = { x: n.i * G, y: n.y, z: n.j * G }; Object.assign(q, was);
  const rest = createRest(world, q, cam), run = (t, moving) => { for (let i = 0; i < t * 60; i++) { if (!rest.update(1 / 60, moving)) q.update(1 / 60, 0, 0, false); cam.update(1 / 60, q); } };
  run(0.1, true); assert(rest.sit()); run(1.5, true);
  assert.equal(rest.share, 1, name); assert(Math.hypot(q.x - s.at[0], q.z - s.at[1]) < 1e-9, name);
  const o = outsideOf(world, s, 3.4, 0); assert.equal(o.hidden, 0, `something hides you at ${name}`); assert(!o.buried, `the camera is in the furniture at ${name}`);
  assert.equal(cam.zoom, 3.4); assert(cam.dist > 1.6, `too close to see yourself at ${name}: ${cam.dist}`);
  cam.zoom = 0; run(1.5, true);                                      // the switch, while seated
  const e = eyeOf(s), d = [-Math.sin(cam.yaw) * Math.cos(cam.pitch), -Math.sin(cam.pitch), -Math.cos(cam.yaw) * Math.cos(cam.pitch)], l = s.look.map((v, i) => v - e[i]), m = Math.hypot(...l);
  assert(d.every((v, i) => Math.abs(v - l[i] / m) < 0.01), `looks the wrong way from ${name}`);
  assert(!world.blocks.some(b => b.kind !== 'hidden' && e[0] > b.x0 && e[0] < b.x1 && e[1] > b.y0 && e[1] < b.y1 && e[2] > b.z0 && e[2] < b.z1), `eyes inside something at ${name}`);
  assert.equal(rest.spot().x, was.x); assert.equal(rest.spot().zoom, 0);
  run(0.2, false); run(1, true);
  assert.equal(rest.seat, null, `cannot get up from ${name}`); assert(Math.hypot(q.x - was.x, q.z - was.z) < 0.01 && !q.blocked(q.x, q.z, q.y)); assert.equal(cam.eye, EYE); assert.deepEqual(cam.aside, [0, 0]); assert.equal(cam.zoom, 0);
  assert(rest.sit(s)); run(1.5, false); assert.equal(cam.dist, 0, 'the next seat keeps the view'); rest.leave(); assert.equal(cam.zoom, 0);
}
console.log(`seats: all ${seats.filter(s => !s.pad && !s.flat).length} work`);

const { windAt, fireAt, underfoot } = await import('../src/sound.js'), ways = (await import('../src/hearing/ways.js')).createWays(world), heard = (_, ear) => { const f = fireAt(ways, ear), w = windAt(ear); return { fire: f.gain, fireTone: f.tone, wind: w.gain, windTone: w.tone }; };
const sofa = heard(world, [11, 1.2, 7.7]), hearth = heard(world, [8.3, 1.5, 7.7]), bed = heard(world, [15.4, 4, 7.95]), outside = heard(world, [6.2, 1.4, 18]), window = heard(world, [14, 1.2, 11.5]), middle = heard(world, [9, 1.5, 6]);
assert(hearth.fire > sofa.fire && sofa.fire > bed.fire * 3 && bed.fire > outside.fire && sofa.fireTone > bed.fireTone);
assert(outside.wind > window.wind * 2 && window.wind > middle.wind);
assert.deepEqual([underfoot(6.2, -0.12, 15), underfoot(9, 0.02, 7), underfoot(15, 0, 9)], ['snow', 'soft', 'wood']);
console.log('sound: follows where you are');
