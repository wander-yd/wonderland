// node tests/odd.mjs : the picture of something odd. Joints and state come back out of the grey cells, also when the picture was made smaller, and what is private stays out.
import assert from 'node:assert/strict';
import './setup/bare.mjs';
const THREE = await import('three'), { packJoints, putJoints, seal, open, cells, read } = await import('../src/odd.js'), { everything } = await import('../src/kept.js');

// 1. A skeleton with everything that can happen to a joint: turned any way, moved, grown, hidden, or untouched.
let n = 7; const chance = () => (n = n * 16807 % 2147483647) / 2147483647, bone = (rest = new THREE.Vector3(chance(), chance(), chance())) => ({ quaternion: new THREE.Quaternion(), position: rest.clone(), scale: new THREE.Vector3(1, 1, 1), visible: true, rest });
const make = () => { n = 7; return Array.from({ length: 200 }, () => bone()); }, was = make(); was.forEach((o, i) => {
  if (i % 5) o.quaternion.set(chance() - 0.5, chance() - 0.5, chance() - 0.5, chance() - 0.5).normalize(); if (i % 7 === 0) o.position.x += 0.3; if (i % 11 === 0) o.scale.set(1.1, 0.9, 1); if (i % 13 === 0) o.visible = false;
}); delete was[0].rest;
const parts = [packJoints(was)], say = { who: 'lotus', kept: { 'wears:lotus': '{"v":1}' }, name: '房間 é' }, now = make(); delete now[0].rest;
const back = await open(await seal({ say, parts })); assert.deepEqual(back.say, say); putJoints(now, back.parts[0]);
now.forEach((o, i) => { assert(o.quaternion.angleTo(was[i].quaternion) < 0.004, `joint ${i} is turned another way`); assert(o.position.distanceTo(was[i].position) < 0.0003); assert(o.scale.distanceTo(was[i].scale) < 1e-4); assert.equal(o.visible, was[i].visible); });
assert.throws(() => putJoints(make().slice(0, 150), back.parts[0]), /joints/);

// 2. Out of a picture of another size, with noise in it. A cut one gives nothing instead of nonsense.
const bytes = await seal({ say, parts }), list = cells(bytes), ACROSS = 96, SIZE = 4, w = ACROSS * SIZE, rows = Math.ceil(list.length / ACROSS), h = 60 + rows * SIZE, big = new Float32Array(w * h).fill(200);
list.forEach((v, i) => { const x0 = i % ACROSS * SIZE, y0 = h - (Math.floor(i / ACROSS) + 1) * SIZE; for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) big[(y0 + y) * w + x0 + x] = v * 85; });
function smaller(k) {                                // every point is the mean of what it covers, as in a chat
  const W = Math.round(w * k), H = Math.round(h * k), data = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = 0, all = 0; const X0 = x * w / W, X1 = (x + 1) * w / W, Y0 = y * h / H, Y1 = (y + 1) * h / H; for (let b = Math.floor(Y0); b < Y1; b++) for (let a = Math.floor(X0); a < X1; a++) { const s = (Math.min(a + 1, X1) - Math.max(a, X0)) * (Math.min(b + 1, Y1) - Math.max(b, Y0)); if (s <= 1e-9) continue; v += (big[b * w + a] ?? 0) * s; all += s; } const q = v / all + (chance() - 0.5) * 20, i = (y * W + x) * 4; data[i] = data[i + 1] = data[i + 2] = q; }
  return { data, width: W, height: H };
}
for (const k of [1, 0.9, 0.75, 0.6, 0.5]) assert.deepEqual(read(smaller(k)), bytes, `made ${k} times as large`);
const whole = smaller(1), cut = { data: whole.data.slice(0, w * (h - 6) * 4), width: w, height: h - 6 }; assert.equal(read(cut), null);

// 3. What was said and what is large stays here.
const kept = { 'wonderland:who': 'lotus', 'wonderland:chat-lines': 'secret', other: 'x' }, store = { get length() { return Object.keys(kept).length; }, key: i => Object.keys(kept)[i], getItem: k => kept[k] };
assert.deepEqual(everything(['chat-lines'], store), { who: 'lotus' }); assert.deepEqual(everything([], { get length() { throw 1; } }), {});
const { readFileSync } = await import('node:fs'), code = readFileSync(new URL('../src/odd.js', import.meta.url), 'utf8'), out = code.match(/PRIVATE = \[([^\]]+)\]/)[1]; for (const k of ['chat', 'chat-lines', 'poses', 'motions', 'live']) assert(out.includes(`'${k}'`), k + ' would leave this browser');
console.log(`odd: ${bytes.length} bytes in ${rows} rows of cells, read back at five sizes`);
