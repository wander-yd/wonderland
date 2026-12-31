// node tests/hand.mjs : your own hand in AR (src/ar/hand.js): it is found where it is in the room, a finger that arrives touches once, a hand that is too far before them or behind them doesn't,
// it goes on touching while it trembles, and it lets go when it leaves or the phone loses it. The outline lies over the hand in the picture.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { THREE } from './setup/plain.mjs';
const { createHand, placeHand } = await import('../src/ar/hand.js'), java = readFileSync(new URL('../apps/ar/java/app/wonderland/ar/Hands.java', import.meta.url), 'utf8'), V = (x, y, z) => new THREE.Vector3(x, y, z);
assert(/v \* 10000/.test(java) && /"flat\\?":/.test(java.replaceAll('\\"', '"')), 'the app and the page count in ten thousandths');
// A pointing hand as MediaPipe tells it, from the photograph apps/ar/hand.jpg.
const solid = [169,863,358,419,567,195,504,318,23,433,90,-250,160,50,-369,245,-135,41,248,-413,-29,259,-619,-102,231,-797,-315,7,-60,49,77,-170,-297,175,90,-369,145,175,-113,-181,61,-27,-102,53,-347,44,284,-330,39,361,-75,-318,299,-89,-240,215,-276,-85,319,-324,-129,387,-172];
const size = 0.095 / Math.hypot(...[0, 1, 2].map(k => (solid[27 + k] - solid[k]) / 1e4)), bones = Array.from({ length: 21 }, (_, i) => V(solid[i * 3], -solid[i * 3 + 1], -solid[i * 3 + 2]).multiplyScalar(size / 1e4)), TIP = 8;
const camera = new THREE.PerspectiveCamera(62, 0.45, 0.05, 40), eyes = (x, y, z, yaw = 0) => { camera.position.set(x, y, z); camera.rotation.set(0, yaw, 0); camera.updateMatrixWorld(); };
// What the app would say of a hand whose index finger's tip is at `tip` in the room.
const seen = (tip, blur = 0) => ({ late: 60, ms: 40, solid, flat: bones.flatMap(b => { const p = b.clone().sub(bones[TIP]).applyQuaternion(camera.quaternion).add(tip).project(camera); return [(p.x + 1) / 2, (1 - p.y) / 2].map(v => Math.round((v + (Math.random() - 0.5) * blur) * 1e4)); }) });
eyes(0.1, 1.3, 0.7, 0.1); for (const tip of [V(0, 1.2, 0.35), V(0.1, 1.35, 0.2), V(-0.05, 1.1, 0.1)]) { const p = placeHand(seen(tip), camera.projectionMatrix.elements)[TIP].applyMatrix4(camera.matrixWorld); assert(p.distanceTo(tip) < 0.012, `${p.toArray()} instead of ${tip.toArray()}`); }
assert.equal(placeHand({ solid, flat: solid.slice(0, 42).fill(5000) }, camera.projectionMatrix.elements), null, 'a hand without a size');

// Somebody made of one box, 24 cm deep; its front is 12 cm before 0.
const box = new THREE.Box3(V(-0.2, 0, -0.12), V(0.2, 1.6, 0.12)), boxes = { hit(r) { const point = r.intersectBox(box, V(0, 0, 0)); return point && { name: 'chest', part: point.y > 1.4 ? 'head' : 'chest', side: null, point: point.clone() }; } }, body = { x: 0, z: 0 };
let hand, clock = 0; const start = () => { hand = createHand(); clock = 0; }, step = (tip, blur) => { clock += 33; hand.learn({ now: clock, hand: tip ? { ...seen(tip, blur) } : tip === null ? { late: 60, ms: 40 } : undefined }, camera); return hand.update(camera, boxes, body); };
const many = (n, f, blur) => Array.from({ length: n }, (_, i) => step(typeof f === 'function' ? f(i) : f, blur)).filter(Boolean); eyes(0, 1.3, 0.75);
start(); assert.deepEqual(many(20, V(0, 1.2, 0.35)), [], '23 cm before them'); assert(hand.dot.visible && hand.mesh.visible); const faint = hand.dot.material.opacity; assert.deepEqual(many(12, i => V(0, 1.2, 0.35 - i * 0.02)), ['on'], 'the finger arrives'); assert(hand.dot.material.opacity > faint);
assert.deepEqual(many(40, V(0, 1.2, 0.13), 0.004), [], 'it trembles'); assert.deepEqual(many(45, i => V(0, Math.min(1.5, 1.2 + i * 0.012), 0.12)), ['on'], 'on to the head'); assert.deepEqual(many(12, i => V(0, 1.5, 0.12 + i * 0.03)), ['off'], 'it leaves');
start(); many(12, i => V(0, 1.2, 0.3 - i * 0.02)); assert(hand.touching); assert.deepEqual(many(3, null), ['off'], 'the phone sees no hand any more'); assert(!hand.mesh.visible);
start(); many(12, i => V(0, 1.2, 0.3 - i * 0.02)); assert.deepEqual(many(20, undefined), ['off'], 'nothing is heard any more');
start(); assert.deepEqual(many(20, V(0.35, 1.2, 0.12)), [], 'beside them'); assert(!hand.dot.visible); start(); eyes(0, 1.3, 0.55); assert.deepEqual(many(20, V(0, 1.2, -0.5)), [], 'far behind them'); assert(!hand.mesh.visible, 'a hand behind them hides nothing');
// Looks that take up to 0.3 s: a finger that rests goes on touching, once. On the border between two parts it doesn't change all the time. A hand that can't be theirs is told once in a while.
for (const slow of [100, 200, 300]) { eyes(0, 1.3, 0.75); start(); const all = []; for (let i = 0; i < 180; i++) { clock += 33; hand.learn({ now: clock, hand: i % Math.round(slow / 33) ? undefined : { ...seen(V(0, 1.2, i < 30 ? 0.3 : 0.11), 0.003), late: slow } }, camera); all.push(hand.update(camera, boxes, body)); } assert.deepEqual(all.filter(Boolean), ['on'], `${slow} ms`); assert(all.length && hand.mesh.visible); }
start(); const turns = many(300, i => V(0, 1.4 + 0.004 * Math.sin(i * 1.7), 0.11)); assert(turns.length <= 3, `${turns.length} touches on a border`);
start(); const tiny = { ...seen(V(0, 1.2, 0.2)) }; tiny.flat = tiny.flat.map(v => 5000 + Math.round((v - 5000) * 0.1)); for (let i = 0; i < 4; i++) { assert(!hand.lost); clock += 33; hand.learn({ now: clock, hand: tiny }, camera); } assert(hand.lost && !hand.lost, 'a hand far off');
assert(/aspect \* \(1 \+ 2 \* ROOM\) \/ 4\) \* 4/.test(java), 'MediaPipe refuses a picture whose rows are not a multiple of 4');
eyes(0, 1.3, 0.9); assert(hand.near(camera, body)); eyes(0, 1.3, 2); assert(!hand.near(camera, body));
console.log('hand: found within 12 mm, a finger that arrives touches once, trembles without letting go, and leaves');
