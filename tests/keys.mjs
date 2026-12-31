// node tests/keys.mjs : the keys, and F, which uses whatever is in front of you.
// Every key is written once and shown in the guide, and every seat, lamp and thing in the house can be chosen with F by turning to it.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import './setup/bare.mjs';
const { KEYS, keyOf, capOf } = await import('../src/keys.js'), { choose, faces, createUse } = await import('../src/use.js'), { createThings } = await import('../src/things/things.js');
const { buildWorld } = await import('../src/world.js'), { createPlayer } = await import('../src/player.js'), { createRest, seatsBy } = await import('../src/rest.js'), { createSitting } = await import('../src/sitting.js'), { createLamps, places } = await import('../src/lamps/lamps.js'), { seats, FLOOR_Y, furniture } = await import('../src/layout.js');

// 1. No key does two things, none is one the browser needs, and the guide has them all.
const codes = Object.values(KEYS).flat(), SRC = new URL('../src/', import.meta.url), read = f => readFileSync(new URL(f, SRC), 'utf8').replace(/^\s*\/\/.*$/gm, '');
assert.equal(new Set(codes).size, codes.length, 'a key stands twice in src/keys.js'); for (const c of codes) assert(!/^(Control|Meta|Alt|F\d)/.test(c), c + ' belongs to the browser'); for (const k in KEYS) { assert.equal(keyOf({ code: KEYS[k][0] }), k); assert(capOf(k)); }
const guide = read('guide.js'), said = new Set([...guide.matchAll(/keys: '([^']+)'/g)].flatMap(m => m[1].split(' '))), between = ['surprise', 'sad', 'angry', 'guide'];
for (const k in KEYS) assert(said.has(k) || between.includes(k), `${k} is not in the guide`); for (const k of said) assert(KEYS[k] || k[0] === '@' || k === '–', `the guide speaks of ${k}, which is not in src/keys.js`);
for (const m of readFileSync(new URL('../index.html', SRC), 'utf8').matchAll(/data-key="([^"]*)"/g)) assert(KEYS[m[1]], 'index.html: no key ' + m[1]);
// Letters and numbers are asked for by name. Undo in the posing page is Ctrl+Z as everywhere.
for (const f of readdirSync(SRC, { recursive: true })) if (/\.js$/.test(f) && !/^(keys|live[\\/]qrcode)\.js$|^live/.test(f)) for (const l of read(f.replaceAll('\\', '/')).split('\n')) if (/'(Key[A-Z]|Digit\d|Numpad\d)'/.test(l) && !/ctrlKey/.test(l)) assert.fail(`${f} names a key by itself, use src/keys.js: ${l.trim().slice(0, 100)}`);

// 1b. Sets of keys: the ready ones, one's own, and what is kept. Nothing is ever without a key, and no key does two things.
{ const { USUAL, SETS, OWN, sets, tableOf, chord, usesCtrl, allowed, follow, holding, PADS } = await import('../src/keys.js'), { GROUPS } = await import('../src/keys-page.js'), once = () => { const all = Object.values(KEYS).flat(); assert.equal(new Set(all).size, all.length); for (const k in KEYS) assert(KEYS[k].length, `${k} has no key`); };
  const kept = new Map(); globalThis.localStorage = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: k => kept.delete(k) }; const press = (code, more = {}) => ({ code, ...more });
  assert.equal(sets.now, 'usual'); assert.deepEqual({ ...KEYS }, USUAL); assert.equal(sets.change('jump', 'KeyJ'), null); assert.deepEqual({ ...KEYS }, USUAL, 'a ready set never changes'); assert(chord(press('KeyW', { ctrlKey: true })));
  for (const id in SETS) { sets.choose(id); once(); } sets.choose('ctrl'); assert.equal(keyOf(press('ControlLeft')), 'crouch'); assert.equal(keyOf(press('KeyX')), 'floor'); assert(usesCtrl() && !chord(press('KeyW', { ctrlKey: true })) && !chord(press('ControlLeft', { ctrlKey: true })) && chord(press('KeyZ', { ctrlKey: true })), 'walking with Ctrl down, and undo still undoes');
  for (const code of ['Space', 'Enter']) assert(chord(press(code, { target: { closest: () => ({}) } })) && !chord(press(code, { target: {} })), 'a button that has the keyboard is pressed, and nothing else happens');
  let told = 0; follow(() => told++); sets.choose('mine'); assert.equal(keyOf(press('KeyX')), 'floor', 'begins as the set you had'); assert.equal(told, 2);
  assert.equal(sets.change('jump', 'KeyF'), 'use'); assert.deepEqual([KEYS.jump[0], KEYS.use[0], capOf('use')], ['KeyF', 'Space', '空白鍵']); once(); assert.equal(sets.change('jump', 'ArrowUp'), null, 'the second key of walking'); assert.deepEqual(KEYS.ahead, ['KeyW']); once(); for (const bad of ['Escape', 'F5', 'Tab', 'MetaLeft', 'AltLeft']) { assert(!allowed(bad)); assert.equal(sets.change('jump', bad), null); } sets.change('menu', 'KeyJ'); assert.deepEqual(KEYS.menu, ['Escape']);
  // A thousand changes at random.
  let r = 7; const rnd = n => (r = r * 48271 % 2147483647) % n, codes = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(c => 'Key' + c).concat('Space', 'ArrowUp', 'ArrowDown', 'Numpad1', 'Digit1', 'ShiftLeft', 'ShiftRight', 'ControlLeft', 'Enter'), all = Object.keys(USUAL); for (let i = 0; i < 1000; i++) { sets.change(all[rnd(all.length)], codes[rnd(codes.length)]); once(); }
  const was = JSON.stringify(KEYS); sets.choose('second'); sets.choose('usual'); assert.deepEqual({ ...KEYS }, USUAL); sets.load(); sets.choose('mine'); assert.equal(JSON.stringify(KEYS), was, 'kept'); sets.reset(); assert.deepEqual({ ...KEYS }, USUAL); once();
  for (const bad of ['7', '{', '{"set":"gone","own":4}', '{"set":"mine","own":{"mine":{"jump":"KeyW","use":"KeyW","x":"KeyJ","run":5}}}']) { kept.set('wonderland:keys', bad); sets.load(); const list = Object.values(KEYS).flat(); assert.equal(new Set(list).size, list.length); } assert.deepEqual(tableOf({ jump: 'KeyW' }).ahead, ['ArrowUp']);
  kept.clear(); sets.load(); assert.deepEqual({ ...KEYS }, USUAL); assert.deepEqual(new Set(GROUPS.flatMap(([, g]) => Object.keys(g))), new Set(all.filter(k => k !== 'menu')), 'the page 換按鍵 has every key'); assert.equal(OWN.length, 2);
  assert.equal(new Set(Object.values(PADS)).size, Object.keys(PADS).length, 'a button of the gamepad does two things'); for (const k in PADS) { assert(KEYS[k]); assert.equal(keyOf(press('pad:' + k)), k); } holding('sony'); assert.equal(capOf('jump'), '✕'); assert.equal(capOf('names'), 'N'); holding(null); assert.equal(capOf('jump'), '空白鍵'); }

// Texts never name a key by itself: it may be another one by now. {use} stands for it. The first hint is older than any change.
for (const f of readdirSync(SRC, { recursive: true })) if (/\.js$/.test(f) && !/-(light|off|data)\.js$|^words/.test(f)) for (const [, text] of read(f.replaceAll('\\', '/')).matchAll(/'([^'\n]*按(?:住|著|着)? ?(?:[A-Z]|空白鍵|Shift)(?![a-zA-Z])[^'\n]*)'/g)) assert.fail(`${f}: "${text}" names a key by itself, write {use} or another name of src/keys.js`);

// 2. What you face wins, then what is nearer. What is behind you only when there is nothing else, and it doesn't jump between two that are alike.
const me = { x: 0, z: 0, facing: 0 }, o = (id, x, z) => ({ id, at: [x, 1, z] }), pick = (list, last) => choose(me, list, last)?.id;
assert.equal(pick([o('lamp', 0, 1), o('seat', 0.7, 0.1), o('somebody', -0.6, -0.6)]), 'lamp'); assert.equal(pick([o('far', 0, 1.1), o('near', 0, 0.7)]), 'near'); assert.equal(pick([o('behind', 0, -0.8)]), 'behind'); assert(!faces(me, o('behind', 0, -0.8))); assert(faces(me, o('under', 0, -0.2)));
assert.equal(pick([]), undefined); assert.equal(pick([o('a', 0.3, 1), o('b', -0.32, 1)], 'b'), 'b'); assert.equal(pick([o('a', 0, 1), o('b', -1, 0)], 'b'), 'a');

// 3. The key itself: one thing at a time, and what goes first does.
{ const log = [], button = { id: 'use', hidden: true, firstElementChild: {}, addEventListener() {} }, prompts = { pic() {} }; let first = null, free = true, list = [];
  const use = createUse({ button, prompts, you: () => me, first: () => first, free: () => free }); use.add(() => list); const q = (id, z) => ({ id, zh: '開燈', icon: 'lamp', at: [0, 1, z], use: () => log.push(id) });
  assert.equal(use.press(), false); list = [q('a', 1), q('b', -1)]; use.press(); assert.deepEqual(log, ['a'], 'asks again when pressed'); use.step(0.2); assert.equal(button.hidden, false); assert(button.firstElementChild.textContent);
  first = { id: 'up', zh: '起身', icon: 'jump', use: () => log.push('up') }; use.press(); assert.equal(log.at(-1), 'up'); free = false; use.press(); assert.equal(log.length, 2); use.step(0.2); assert(button.hidden); }

// 4. The whole house: from somewhere to stand, turned to it, F means exactly this seat, lamp or thing. Also for somebody who isn't the player.
const world = buildWorld(), player = createPlayer(world), rest = createRest(world, player), sitting = createSitting({ rest, player, world, sound: { sit() {} }, rolls() {} });
const lamps = createLamps({ parts: {}, sources: [], rooms: [], bulbs() {} }), { nearTub } = await import('../src/bath/water.js'), { tapList } = await import('../src/bath/taps.js'), { toiletList } = await import('../src/bath/toilets.js'), { spoutOf } = await import('../src/bath/tub.js'), tubs = furniture.filter(f => f.k === 'tub').map(f => { const { at: [x, z], chain, drain } = spoutOf(f), y = FLOOR_Y[f.f], up = p => [p[0], p[1] + y, p[2]]; return { id: f.id, f, y, hand: [x, y + f.h + 0.06, z], chain: up(chain), drain: up(drain) }; });
const { buildKitchen, burners } = await import('../src/kitchen/kitchen.js'), kitchen = buildKitchen();
const { sidesOf, floorOf, place } = await import('../src/curtains/cloth.js'), hung = (await import('../src/layout.js')).curtains.map(c => { const sides = sidesOf(c); return { ...c, floor: floorOf(c), sides, edges: sides.map(s => s.end) }; });
const { STAND: AT_BOARD, PLACE: BOARD } = await import('../src/cutting/cutting.js'), { STAND: AT_POT } = await import('../src/cooking/cook.js'), { POT } = await import('../src/cooking/pot.js');
const env = { curtains: { list: hung }, closet: {}, music: { on: false }, menu: { refresh() {} }, rooms: { list: [] }, lamps, baths: { list: tubs, near: (p, seat) => nearTub(tubs, p, seat), next: () => 'fill' }, taps: { list: tapList() }, toilets: { list: toiletList(), next: () => 'open' }, hearth: { lit: true }, cupboards: { ready: true, list: kitchen.fixed.opens.map(q => ({ ...q, now: q.hand })) }, stove: { list: burners }, fridge: { box: [12.2, 0, 0.1, 13, 1.8, 0.85], inReach: p => p.z > 0.85 && Math.hypot(p.x - 12.6, p.z - 0.85) < 1.1 }, tv: { next() {} }, screens: () => ({ TV: { at: [4.965, 1.42, 1.5], w: 1.6, h: 0.9 } }), wardrobe: { open() {} }, work: { may: () => true, near: far => Math.hypot(player.x - AT_BOARD.x, player.z - AT_BOARD.z) < far }, cook: { covered: () => false, may: () => true, near: far => Math.hypot(player.x - AT_POT.x, player.z - AT_POT.z) < far } };
const from = [], you = { id: 'you', you: true, body: player, rest }, things = createThings({ env, you, key: { add: f => from.push(f) }, point: { add() {} } }); from.push(sitting.near);
const stand = (x, y, z, f) => Object.assign(player, { x, y, z, facing: f, vx: 0, vz: 0, vy: 0, speed: 0 });
function reached(id, [X, y, Z]) {
  for (let r = 0.3; r < 1.75; r += 0.1) for (let a = 0; a < 6.28; a += 0.26) { const x = X + Math.sin(a) * r, z = Z + Math.cos(a) * r; if (player.blocked(x, z, y)) continue; stand(x, y, z, Math.atan2(X - x, Z - z)); if (choose(player, from.flatMap(f => f()))?.id === id) return true; }
  return false;
}
let n = 0; const missed = [], want = (id, at, name) => { n++; if (!reached(id, at)) missed.push(name); };
for (const s of seats) if (!s.taken && !s.flat && !s.pad) want(s, [s.at[0], FLOOR_Y[s.f], s.at[1]], `seat ${s.zh ?? ''} ${s.at}`);
for (const { s, points } of places()) for (const { p } of points) want('lamp:' + s, p, `lamp ${s} ${p}`);
for (const b of tubs) { const [x, z, w, d] = b.f.r; let ok = false; for (let i = 0; i < 60 && !ok; i++) { const X = x + w / 2 + Math.sin(i) * (w / 2 + 0.4), Z = z + d / 2 + Math.cos(i) * (d / 2 + 0.4); if (player.blocked(X, Z, b.y)) continue; for (let f = 0; f < 6.28 && !ok; f += 0.5) { stand(X, b.y, Z, f); ok = choose(player, from.flatMap(g => g()))?.id === 'bath:' + b.id; } } n++; if (!ok) missed.push('tub ' + b.id); }
for (const q of env.taps.list) want('basin:' + q.id, [q.hand[0], q.y, q.hand[2]], 'tap ' + q.id); for (const q of env.toilets.list) want('toilet:' + q.id, [q.bowl[0], q.y, q.bowl[2]], 'toilet ' + q.id); for (const q of env.stove.list) want('stove:' + q.id, [q.hand[0], 0, q.hand[2]], q.id);
want('board:board', [BOARD.x, 0, BOARD.z], 'the chopping board'); want('pot:pot', [POT.x, 0, POT.z], 'the pot');
// Where one works at something, F means that again, also when a drawer or the oven under it was chosen before.
for (const [at, id] of [[AT_BOARD, 'board:board'], [AT_POT, 'pot:pot']]) { stand(at.x, 0, at.z, at.facing); const all = from.flatMap(f => f()); for (const last of [null, ...all.map(o => o.id)]) assert.equal(choose(player, all, last)?.id, id, `standing there after ${last}, F does something else`); }
{ const { list } = env.cupboards, over = (a, b) => Math.hypot(a.hand[0] - b.hand[0], a.hand[2] - b.hand[2]) < 0.05 && a.hand[1] > b.hand[1]; for (const q of list) if (!list.some(o => over(o, q))) want('cupboard:' + q.id, [q.hand[0], 0, q.hand[2]], q.id);
  player.moves.take('crouch'); for (const q of list) if (!list.some(o => over(q, o)) && list.some(o => over(o, q))) want('cupboard:' + q.id, [q.hand[0], 0, q.hand[2]], 'crouching, ' + q.id); player.moves.take('stand'); }
for (const q of hung) for (const s of q.sides) { const [x, , z] = place(q, (s.from + s.end) / 2, 0); want('curtain:' + q.id, [x, q.floor, z], 'curtain ' + s.id); }
want('fire:fire', [7.2, 0, 7.7], 'fire'); want('fire:log', [7.05, 0, 9.2], 'logs');
for (const { s, candles = [] } of (await import('../src/layout.js')).switches) for (const [x, , z] of candles) want('candle:' + s, [x, 0, z], `candle ${s}`);
want('fridge:fridge', [12.6, 0, 0.85], 'fridge'); want('closet:closet', [12.68, 3, 6.4], 'closet'); want('tv:TV', [4.965, 0, 1.5], 'television'); want('record:record', [5.86, 0, 3.4], 'record player');
assert.deepEqual(missed, [], 'F cannot choose these from anywhere');
const other = { id: 'somebody', body: { x: 12.6, y: 0, z: 1.5, facing: Math.PI, vy: 0 }, rest: { seat: null, share: 0 } }; stand(1, 0, 11, 0); assert(things.near(other).some(q => q.id === 'fridge:fridge'), 'things know only the player'); Object.assign(other.body, { x: 13.2, y: 3, z: 6.4 }); assert(!things.near(other).some(q => q.id.startsWith('closet')), 'the closet opens your menu');

// 5. Lumo's Shift goes down in the air and runs on the floor, and the one that is held never changes over. Ahead twice goes faster, in the air only.
{ const on = {}, el = { addEventListener() {} }; globalThis.addEventListener = (k, f) => { on[k] = f; }; globalThis.document = { ...globalThis.document, addEventListener() {} }; const { createInput } = await import('../src/input.js'), input = createInput(el, { yaw: 0, look() {} }, {}); let at = 0;
  const key = (code, down = true, ms = 1000) => { at += ms; on[down ? 'keydown' : 'keyup']({ code, timeStamp: at, target: {}, preventDefault() {} }); }, now = () => { const { rise, run } = input.read(0.01); return [rise, run]; };
  key('ShiftLeft'); assert.deepEqual(now(), [0, true]); input.flying = true; assert.deepEqual(now(), [0, true], 'taking off with Shift down'); key('ShiftLeft', false); key('ShiftLeft'); assert.deepEqual(now(), [-1, false]); input.flying = false; assert.deepEqual(now(), [0, false], 'landing with Shift down'); key('ShiftLeft', false); key('ShiftLeft'); assert.deepEqual(now(), [0, true]); key('ShiftLeft', false);
  input.flying = true; key('KeyX'); assert.equal(now()[0], -1); key('KeyX', false); key('Space'); assert.equal(now()[0], 1); key('Space', false); key('KeyW'); assert(!now()[1]); key('KeyW', false, 80); key('KeyW', true, 80); assert(now()[1], 'ahead twice'); input.flying = false; assert(!now()[1]); input.flying = true; key('KeyW', false); key('KeyW'); assert(!now()[1], 'too slow for twice'); }
console.log(`keys: ${codes.length} keys, each once; F reaches ${n} seats, lamps and things`);
