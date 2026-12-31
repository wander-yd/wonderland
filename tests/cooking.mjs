// 煮湯的規則：湯跟着湯勺轉、停手會靜下來、不會愈攪愈快；亂按三百次，鍋蓋、湯勺和菜都不會卡住。
// node tests/cooking.mjs : the soup without a picture, and then the pot in the kitchen beside the board, with everything a player can do in any order.
import assert from 'node:assert/strict';
import { THREE } from './setup/plain.mjs';
const { createCutting: board } = await import('../src/cutting/cutting.js');
const { createWork } = await import('../src/cutting/work.js');
const { createCook } = await import('../src/cooking/cook.js');
const { createPot, POT } = await import('../src/cooking/pot.js');
const { burners } = await import('../src/kitchen/kitchen.js');

globalThis.innerWidth = 900; globalThis.innerHeight = 600; let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, any = l => l[Math.floor(rnd() * l.length)];
const slab = new THREE.PlaneGeometry(1, 1, 4, 4).rotateX(-Math.PI / 2).translate(17.45, 0.92, 1.1); slab.setAttribute('light', new THREE.BufferAttribute(new Uint8Array(slab.attributes.position.count * 4).fill(160), 4, true));
function kitchen() {
  const scene = new THREE.Scene(), lens = new THREE.PerspectiveCamera(50, 1.5, 0.05, 50), camera = { yaw: 0, pitch: 0.2, zoom: 3, dist: 3, least: 0, look(x, y) { this.yaw -= x; this.pitch += y; }, place: ([x, y]) => [x / 450 - 1, 1 - y / 300] };
  const player = { x: 16.6, y: 0, z: 1.6, facing: 1, moves: { stance: 'stand', air: false, take() { return true; } } }, rest = { seat: null }, k = { may: true, there: true, who: 'a', t: 0 }, sounds = {}, lid = [0, 0, 0];
  const cutting = board({ scene, stone: new THREE.Mesh(slab), player, rest, motion: () => null }), list = burners.map(q => ({ ...q, on: false, heat: 0 })), stove = { list, toggle(q, on = !q.on) { q.on = on; q.heat = on ? 1 : 0; } };
  const pot = createPot({ scene, light: cutting.light }); let cook = null; const work = createWork({ cutting, player, rest, camera, lens, may: () => k.may && !cook?.on });
  cook = createCook({ pot, cutting, stove, moving: { get: id => ({ shift(...p) { assert.equal(id, 'lid'); lid.splice(0, 3, ...p); }, show(on) { lid.seen = on; } }) }, tip: () => { sounds.tip = (sounds.tip ?? 0) + 1; }, player, rest, camera, lens, motion: () => null, self: () => k.who, may: () => k.may && !work.on, stands: () => k.there, heard: n => { sounds[n] = (sounds[n] ?? 0) + 1; }, play: (n, at, loud) => { assert(at.every(Number.isFinite) && loud > 0 && loud <= 1, n); sounds[n] = (sounds[n] ?? 0) + 1; } });
  // In every picture: the ladle never goes through the wall of the pot, and nothing jumps.
  const p = new THREE.Vector3(), before = new THREE.Vector3(), l0 = [0, 0, 0]; let through = 0, leap = 0, hop = 0;
  const watch = () => { for (let y = 0.004; y < 0.285; y += 0.01) { p.set(y < 0.05 ? 0 : 0.034, y, 0).applyMatrix4(pot.tool.matrixWorld); const h = p.y - POT.y, d = Math.hypot(p.x - POT.x, p.z - POT.z); if (h > 0 && h < POT.high) through = Math.max(through, Math.min(d - 0.114, 0.137 - d)); } p.setFromMatrixPosition(pot.tool.matrixWorld); if (cook.on || Math.hypot(player.x - POT.x, player.z - POT.z) < 5) { if (before.lengthSq()) leap = Math.max(leap, p.distanceTo(before)); hop = Math.max(hop, Math.hypot(...lid.map((v, i) => v - l0[i]))); } before.copy(p); l0.splice(0, 3, ...lid); };
  const pic = dt => { k.t += dt; lens.position.set(player.x, 1.5, player.z); lens.rotation.set(-camera.pitch, camera.yaw, 0, 'YXZ'); lens.updateMatrixWorld(true); work.step(dt); cutting.step(dt); cook.step(dt); watch(); }, run = (s, dt = 1 / 30) => { for (let e = k.t + s; k.t < e - 1e-9;) pic(dt); };
  return { k, lens, scene, camera, player, rest, cutting, stove, pot, work, cook, lid, sounds, run, get through() { return through; }, get leap() { return leap; }, get hop() { return hop; }, bowl: () => new THREE.Vector3().setFromMatrixPosition(pot.tool.matrixWorld) };
}
const cut = (h, n) => { h.work.begin('carrot'); h.run(2.6); for (let i = 0; i < n; i++) { h.work.tap(); h.run(0.7); } h.work.end(); h.run(1.3); };
const soaked = (h, what) => { const p = h.bowl(); assert(Math.hypot(p.x - POT.x, p.z - POT.z) < 0.09 && p.y < POT.y + 0.08, `${what}: the ladle is not in the soup`); }, resting = h => { const p = h.bowl(); return h.cook.dip === 0 ? p.distanceTo(new THREE.Vector3(17.555, 0.959, 1.85)) < 0.002 : h.cook.dip === 1 && Math.hypot(p.x - POT.x, p.z - POT.z) < 0.035; };
const smoothly = (h, what = '') => { assert(h.through < 0.004, `the ladle goes ${(h.through * 1e3).toFixed(1)} mm through the pot ${what}`); assert(h.leap < 0.09 && h.hop < 0.075, `the ladle jumps ${(h.leap * 100).toFixed(1)} cm, the lid ${(h.hop * 100).toFixed(1)} cm ${what}`); };

// Lid, three handfuls, ladle, and then the soup goes round with the hand.
{
  const h = kitchen(); cut(h, 9); assert.equal(h.cutting.slices, 9); assert(h.cook.begin()); assert(h.stove.list[0].on, 'the fire is lit'); h.run(9); assert(h.cook.ready, `still busy with ${h.cook.plan}`); assert.equal(h.cook.off, 1); assert.equal(h.cutting.slices, 0); assert(h.pot.pieces.length >= 9, `${h.pot.pieces.length} pieces in the pot`); soaked(h, 'ready'); assert(h.sounds.plop > 0 && h.sounds.lid === 2);
  // two hundred rounds: as quick at the end as at the beginning, and calm a few seconds after the last one
  const once = []; for (let i = 0; i < 200; i++) { const from = h.pot.turned; h.cook.tap(); h.run(1.75, 1 / 60); once.push(Math.abs(h.pot.turned - from)); } assert(Math.max(...once.slice(5)) / Math.min(...once.slice(5)) < 1.05, `a round moves the soup by ${Math.min(...once.slice(5))} to ${Math.max(...once.slice(5))}`); assert(Math.abs(h.pot.spin) < 7); h.cook.end(); h.run(9); assert.equal(h.pot.spin, 0, 'the soup does not come to rest'); assert(resting(h)); smoothly(h); assert.equal(h.sounds.tip, 1, 'told how to stir once');
  // the ladle held still, in the middle and beside it: the soup comes to rest too
  h.cook.begin(); h.run(3); h.cook.tap(); h.run(1.8); assert(Math.abs(h.pot.spin) > 1); const e = { pointerId: 1, button: 0, buttons: 1 }, mid = new THREE.Vector3(POT.x, POT.y + 0.078, POT.z).project(h.lens); assert(h.cook.down((mid.x + 1) * 450, (1 - mid.y) * 300, e)); assert(h.cook.fingers.get(1).stirs); h.run(12); assert(Math.abs(h.pot.spin) < 0.05, `it turns on: ${h.pot.spin}`); h.cook.up(e); h.cook.end(); h.run(1);
  // every piece stays on the soup and inside the pot
  for (const p of h.pot.pieces) assert(Math.hypot(p.m.position.x, p.m.position.z) < POT.wide - 0.017 && Math.abs(p.m.position.y - 0.08) < 0.02 && Math.hypot(p.m.position.x, p.m.position.z) + p.size < 0.1135);
  // pictures come slowly: the same soup
  h.cook.begin(); h.run(4, 0.1); assert(h.cook.ready); h.cook.tap(); h.run(2, 0.1); assert(Number.isFinite(h.pot.spin) && Math.abs(h.pot.spin) <= 7);
  // far away for a while: clean, and the lid is on
  h.cook.end(); h.run(2); h.player.x = 5; h.run(95, 0.1); assert(!h.stove.list[0].on, 'the fire burns on'); assert.equal(h.cook.off, 0); assert.deepEqual(h.lid.map(Math.abs), [0, 0, 0]); assert.equal(h.pot.pieces.length, 0);
}
// The lid puts out the burner on which it is laid, and that one cannot be lit under it. A fire that somebody put out stays out.
{ const h = kitchen(), [fire, , , under] = h.stove.list; h.stove.toggle(under, true); h.cook.begin(); h.run(3); assert(!under.on && h.cook.off === 1 && h.cook.covered(under) && !h.cook.covered(fire)); h.cook.end(); h.run(1); h.stove.toggle(fire, false); h.cook.begin(); h.run(3); assert(!fire.on, 'it is lit again'); }
// Broken off in the middle of every step, at every tenth of a second: nothing jumps, nothing hangs in the air, what was in the hand is on the board or in the pot.
for (const how of [[], [true], [false, true]]) for (let after = 0.1; after < 6; after += 0.1) { const h = kitchen(), say = `after ${after.toFixed(1)} s, ${how}`; cut(h, 14); const all = h.cutting.slices; h.cook.begin(); h.run(after); h.cook.end(...how); h.run(1.2); assert.equal(h.cutting.slices + h.pot.pieces.length, all, `slices are missing ${say}`); assert(resting(h) && (h.cook.off === 0 || h.cook.off === 1), `something hangs in the air ${say}`); for (const { m } of h.cutting.table.pieces()) assert(m.getWorldPosition(new THREE.Vector3()).distanceTo(new THREE.Vector3(17.45, 0.95, 1.1)) < 0.3, `a slice hangs in the air ${say}`); smoothly(h, say); }
// More and more goes in: the pot never holds more than it can show for long.
{ const h = kitchen(); for (let i = 0; i < 4; i++) { cut(h, 14); assert(h.cook.begin()); h.run(12); assert(h.cook.ready); h.cook.end(); h.run(3); } assert(h.pot.pieces.length <= 24, `${h.pot.pieces.length} pieces`); }
// A quality without the small things in the middle of it.
{ const h = kitchen(); h.cook.begin(); h.run(3); h.k.there = false; h.run(0.1); assert(!h.cook.on && !h.pot.tool.visible && !h.pot.group.visible && !h.cook.may()); assert(!h.lid.seen, 'the lid stays alone'); h.run(1); assert(resting(h)); h.k.there = true; h.run(0.1); assert(h.lid.seen); assert(h.pot.tool.visible && h.cook.begin()); }
// Three hundred times whatever somebody might do.
{
  const h = kitchen(), { k, cook, work, cutting, player, rest, run } = h, down = new Set(), ev = (id, type) => ({ pointerId: id, button: 0, buttons: 1, pointerType: 'touch', timeStamp: k.t * 1000, type });
  const DO = { cook: () => { player.x = 16.9; player.z = 1.6; cook.begin(); }, cook2: () => { cook.begin(); run(2.5); }, end: () => cook.end(), away: () => { for (const w of [work, cook]) w.go({ x: 1, z: 0 }); }, still: () => cook.go({ x: 0.1, z: 0 }), tap: () => cook.tap(), taps: () => { for (let i = 0; i < 6; i++) { cook.tap(); run(0.5); } }, seat: () => { rest.seat = {}; run(0.1); rest.seat = null; }, busy: () => { k.may = false; run(0.1); k.may = true; }, who: () => { k.who = k.who === 'a' ? 'b' : 'a'; run(0.1); }, low: () => { k.there = false; run(0.1); k.there = true; }, cut: () => { work.begin(any(['carrot', 'mushroom'])); run(2.4); for (let i = 0; i < 3; i++) { work.tap(); run(0.6); } }, stop: () => work.end(), fire: () => h.stove.toggle(any(h.stove.list)), far: () => { if (!cook.on && !work.on) { player.x = 5; run(any([1, 95]), 0.1); player.x = 16.7; } },
    down: () => { const id = any([1, 2]); if (!down.has(id) && cook.down(rnd() * 900, rnd() * 600, ev(id))) down.add(id); }, move: () => { for (const id of down) cook.move(rnd() * 900, rnd() * 600, ev(id)); }, up: () => { for (const id of down) { cook.up(ev(id, any(['pointerup', 'pointercancel']))); down.delete(id); break; } } };
  for (let round = 0; round < 300; round++) {
    const did = [], say = (ok, what) => assert(ok, `${what}, after ${did.join(', ')}`); for (let i = 0; i < 8; i++) { const n = any(Object.keys(DO)); did.push(n); DO[n](); say(!(cook.on && work.on), 'cooking and cutting at once'); run(rnd() * 0.5); }
    for (const id of down) cook.up(ev(id, 'pointerup')); down.clear(); if (round % 3) continue;
    work.end(); cook.end(); run(1.8); say(!cook.on && !cook.fingers.size, 'the ladle is not put down'); say(resting(h), 'the ladle hangs somewhere'); say(cook.off === 0 || cook.off === 1, 'the lid hangs in the air'); say(h.camera.zoom === 3 && h.camera.least === 0, 'the view does not go back');
    const lying = cutting.slices; player.x = 16.9; player.z = 1.6; say(cook.begin(), 'nobody can begin again'); run(3.6 + Math.ceil(lying / 12) * 2.5); say(cook.ready && cook.off === 1, `it is still busy with ${cook.plan}`); say(!cutting.slices, 'something stays on the board'); soaked(h, did.join(', ')); smoothly(h, did.join(', ')); say(h.pot.pieces.length <= 24 + lying, 'too much in the pot'); const from = h.pot.turned; cook.tap(); run(1.8); say(Math.abs(h.pot.turned - from) > 0.5, 'the soup stands still');
    h.scene.traverse(o => say(o.matrixWorld.elements.every(Number.isFinite), `${o.name || o.type} is nowhere`));
  }
}
console.log('cooking: the lid, the soup, the ladle and three hundred orders all right');
