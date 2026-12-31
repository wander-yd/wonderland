// node tests/face.mjs : how a face moves, without drawing it.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import './setup/bare.mjs';
const { createMoves, REST, FEELINGS, HEADS, HOW, MOUTHS, blinkAt } = await import('../src/face/face.js');
let seed = 5; const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296, dt = 1 / 60, run = (m, s, o = {}, see = () => {}) => { let v; for (let t = 0; t < s; t += dt) see(v = m.update(dt, o)); return v; };

for (const set of [...Object.values(FEELINGS), ...Object.values(MOUTHS)]) for (const k in set) assert(k in REST, `${k} is no part of the face`);
// Blinks: about as often as people do, all the way shut, both eyes together, with steps in between.
{ const m = createMoves(random); let n = 0, was = 0, most = 0, half = 0; run(m, 120, { calm: true }, s => { assert.equal(s.shutL, s.shutR); if (s.shutL > 0.5 && was <= 0.5) n++; if (s.shutL > 0.2 && s.shutL < 0.8) half++; was = s.shutL; most = Math.max(most, s.shutL); assert(s.open < 0.001); }); assert(n > 20 && n < 60, `${n} blinks in two minutes`); assert(most > 0.95 && half > n); }
assert.equal(blinkAt(0.08), 1); assert.equal(blinkAt(1), 0);
// Every expression arrives, and leaves nothing behind.
for (const [name, set] of Object.entries(FEELINGS)) { const m = createMoves(random); m.feel = name; const kept = run(m, 3, { calm: true }); for (const k in set) assert(Math.abs(m.now[k] - set[k]) < 0.02, `${name}: ${k}`); assert(kept.over > 0.95, `${name} does not show through the hair`); m.feel = null; assert.equal(run(m, 3, { calm: true }).over, 0, `${name} stays in the hair`); for (const k in REST) assert(Math.abs(m.now[k] - REST[k]) < 0.02, `${name} leaves ${k}`); }
// Talking opens and closes the mouth, and it stays shut afterwards.
{ const m = createMoves(random); let open = 0, shut = 0; run(m, 20, { talk: true }, s => { if (s.open > 0.25) open++; if (s.open < 0.06) shut++; }); assert(open > 200 && shut > 60, `${open} ${shut}`); assert(run(m, 1).open < 0.01); }
// One eye alone, from outside; asleep wins; looking stays within the eye.
{ const m = createMoves(random); m.drive = { shutL: 1, shutR: 0, open: 0.5 }; const s = run(m, 1); assert(s.shutL > 0.98 && s.shutR < 0.02 && Math.abs(s.open - 0.5) < 0.01); m.drive = null; assert(run(m, 1, { shut: true }).shutR > 0.98); assert(run(m, 1, { look: [9, -9] }).lookX <= 1); }
// Every part has a pace, every expression a head, and the head comes back.
assert.deepEqual(Object.keys(HOW).sort(), Object.keys(REST).sort()); assert.deepEqual(Object.keys(HEADS).sort(), Object.keys(FEELINGS).sort());
for (const [name, to] of Object.entries(HEADS)) { const m = createMoves(random); m.feel = name; run(m, 2); to.forEach((v, i) => assert(Math.abs(m.head[i] - v) < 0.1, `${name}: head`)); m.feel = null; run(m, 2); assert.deepEqual(m.head, [0, 0, 0]); m.feel = name; run(m, 1, { calm: true }); assert(m.head.every(v => Math.abs(v) < 0.1), 'the head moves although little movement was asked for'); }
// The brows lead, the mouth follows, the cheeks come last; nothing goes far past its place, and changing one's mind halfway leaves nothing behind.
{ const m = createMoves(random), half = {}; m.feel = 'laugh'; run(m, 2, {}, () => { half.t = (half.t ?? 0) + dt; for (const k of ['browL', 'browR', 'lift', 'blush']) if (!half[k] && m.now[k] > FEELINGS.laugh[k] / 2) half[k] = half.t; for (const k of ['browL', 'lift', 'open']) assert(m.now[k] < FEELINGS.laugh[k] * 1.25, `${k} swings too far`); }); assert(half.browL <= half.browR && half.browR < half.lift && half.lift < half.blush, JSON.stringify(half)); }
{ const m = createMoves(random); for (const name of Object.keys(FEELINGS)) { m.feel = name; run(m, 0.07); } m.feel = null; run(m, 4, { calm: true }); for (const k in REST) assert(Math.abs(m.now[k] - REST[k]) < 0.02, `${k} is left over`); }
// Blinking, glancing about and talking alone never show through the hair; very long pictures break nothing.
{ const m = createMoves(random); run(m, 60, {}, s => assert(s.over < 0.05)); run(m, 30, { talk: true }, s => assert(s.over < 0.05, 'talking')); m.feel = 'surprise'; for (let i = 0; i < 40; i++) { const s = m.update(i % 3 ? 0.4 : 0); for (const k in s) assert(Number.isFinite(s[k]) && Math.abs(s[k]) < 4, `${k} ${s[k]}`); } }

// Faces cut out of the own picture (src/face/parts.js, tools/face-parts.py).
const { MUCH, muchOf, createParts } = await import('../src/face/parts.js'), SRC = new URL('../src/', import.meta.url), CUT = new URL('face/cut/', SRC), names = Object.keys(MUCH), at = (u, f) => readFileSync(new URL(f, u));
const own = Object.fromEntries([...String(at(SRC, '../tools/face-parts.py')).match(/^WHO = .*/m)[0].matchAll(/'([\w-]+)': \('([^']+)'/g)].map(m => [m[1], m[2]])), sizeOf = b => { const kind = b.toString('latin1', 12, 16), v = b.readUInt32LE(21); return kind === 'VP8X' ? [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)] : kind === 'VP8L' ? [1 + (v & 0x3fff), 1 + (v >> 14 & 0x3fff)] : [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]; };
assert.deepEqual(Object.keys(own).sort(), [...names].sort(), 'MUCH in src/face/parts.js and WHO in tools/face-parts.py name different people'); assert.deepEqual(readdirSync(CUT).sort(), names.flatMap(w => [`${w}.json`, `${w}.webp`]).sort());
for (const who of names) {
  const d = JSON.parse(at(CUT, `${who}.json`)), [W, H] = d.size, hash = createHash('sha256'), say = t => `${who}: ${t}`;
  for (const b of [at(SRC, own[who]), ...['blank', 'eyes', 'shut', 'mouth'].map(n => at(SRC, `maker/faces/${who}/${n}.webp`))]) hash.update(b); assert.equal(d.made, hash.digest('hex').slice(0, 12), say('the face has changed since it was cut. Run python3 tools/face-parts.py ' + who + ' and look at every expression with node tools/face.cjs'));
  assert.deepEqual(sizeOf(at(SRC, own[who])), d.size); assert.deepEqual(sizeOf(at(CUT, `${who}.webp`)), d.atlas);
  for (const l of [d.lash.open.top, d.lash.open.low, d.lash.shut.top, d.lash.shut.low, d.lid.y, d.mouth.mid, d.mouth.half]) assert(l.length === 33 && l.every(Number.isFinite), say('a line without its 33 places'));
  for (const [k, { at: [x, y, w, h], box: [X, Y, across, down] }] of Object.entries(d.pieces)) { assert(x >= 0 && y >= 0 && x + w <= d.atlas[0] && y + h <= d.atlas[1], say(`${k} is cut off`)); assert(X >= 0 && Y >= 0 && X + across <= W && Y + down <= H, say(`${k} lies outside the face`)); }
  for (const k of ['lash', 'shut', 'iris', 'white', 'brow']) assert(d.pieces[k] || k === 'brow' && existsSync(new URL(`${who}/brows.js`, SRC)), say(`no ${k}`));      // brows.js: they are no part of the picture assert(d.lid.y[16] - d.lash.open.low[16] > 0.02 * H, say('the eye is not open')); assert(d.mouth.y > Math.max(...d.lid.y) + 0.05 * H, say('the mouth is not below the eyes'));
  // What the graphics card is told, in every expression and on the way there: numbers, lids that never cross, an iris that stays in the eye, and both eyes alike where the expression is.
  const parts = createParts({ group: { children: [] }, skins: [] }, { ...d, who, much: muchOf(who), parts: null, skin: null }), u = parts.uniforms, all = v => typeof v === 'number' ? [v] : Array.isArray(v) ? v.flatMap(all) : v?.isColor || v?.isVector2 || v?.isVector3 || v?.isVector4 ? v.toArray() : [], same = (a, b) => Math.abs(a - b) < 0.01;
  for (const [name, set] of Object.entries({ ...FEELINGS, ...MOUTHS, aside: { lookX: 1, lookY: 1 }, other: { lookX: -1, lookY: -1 }, shut: { shutL: 1, shutR: 1 } })) for (const k of [0.3, 0.7, 1]) {
    const s = Object.fromEntries(Object.keys(REST).map(n => [n, REST[n] + ((set[n] ?? REST[n]) - REST[n]) * k])); parts.show(s, true, true); for (const [n, { value }] of Object.entries(u)) assert(all(value).every(Number.isFinite), say(`${name}: ${n}`));
    u.lashNow.value.forEach(v => assert(v.x < v.y && v.z < v.w, say(`${name}: the lash is inside out`))); const [box] = [d.pieces.iris.box]; u.irisMove.value.forEach(v => assert(box[0] + box[2] + v.x < d.lid.x[1] + 2 && box[0] + v.x > d.lid.x[0] - 2, say(`${name}: the iris leaves the eye`)));
    if (s.shutL === s.shutR && !s.lookX) u.lashNow.value.forEach((v, i) => assert(same(v.x, v.z) && same(v.y, v.w) && same(u.lidNow.value[i].x, u.lidNow.value[i].y), say(`${name}: the eyes differ`)));
  }
}
console.log('face: blinks, expressions, talking and one eye alone are fine, and so are the pieces of ' + names.join(', '));

// How large a painted face has to be, and when nobody sees it (src/face/seen.js).
{ const { SHARES, sheetFor, tallIn, createSeen, pictures } = await import('../src/face/seen.js'), T = await import('three'), WHOLE = 1223;
  assert.equal(SHARES.at(-1), 1, 'close by it is as fine as it was drawn'); assert.equal(sheetFor(9999, WHOLE), 1); assert.equal(sheetFor(1, WHOLE), SHARES[0]);
  for (let px = 1; px < 1500; px += 7) assert(sheetFor(px, WHOLE) * WHOLE >= Math.min(px, WHOLE), `${px} points high, painted with fewer`);
  let now = 1, turns = 0; for (let i = 0; i < 400; i++) { const k = sheetFor(WHOLE / 2 + (i % 2 ? 6 : -6), WHOLE, now); if (k !== now) turns++; now = k; } assert(turns <= 1, `changes its size ${turns} times on the spot`);
  const lens = new T.PerspectiveCamera(60, 0.5, 0.1, 100), head = new T.Matrix4().makeTranslation(0, 1.5, 0), tall = (x, y, z, to = [0, 1.5, 0]) => { lens.position.set(x, y, z); lens.lookAt(...to); lens.updateMatrixWorld(); return tallIn(head, lens, 0.25, 1300); };
  assert(tall(0, 1.5, 1) > 200 && tall(0, 1.5, 4) < 80 && tall(0.9, 1.5, 0.3) > 0, 'from in front and from the side'); assert.equal(tall(0, 1.5, -2), 0, 'from behind'); assert.equal(tall(0, 1.5, 2, [0, 1.5, 9]), 0, 'behind the camera'); assert.equal(tall(0, 1.5, 2, [5, 1.5, 2]), 0, 'beside the picture');
  const geometry = new T.PlaneGeometry(0.2, 0.25), face = Object.assign(new T.Mesh(geometry), { isSkinnedMesh: true, name: 'face' }), group = new T.Group(); group.add(face); const seen = createSeen({ group, bones: { head: { matrixWorld: head } } }), look = z => { tall(0, 1.5, z); pictures.n++; face.onBeforeRender({ getCurrentViewport: v => v.set(0, 0, 650, 1300) }, null, lens); };
  assert.equal(seen.take(), Infinity, 'only time has passed: nobody can tell'); look(1); const near = seen.take(); assert(near > 200 && near < 9999); look(-1); assert.equal(seen.take(), 0, 'a picture was made, and nobody saw it'); }
