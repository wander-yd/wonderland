// 切菜的規則：刀、切片、一直切也不會變快，還有亂按三百次也不會壞。
// node tests/cutting.mjs : the rules of the knife without a picture, and then the board in the kitchen, with everything a player can do in any order.
import assert from 'node:assert/strict';
import { THREE, kept } from './setup/plain.mjs';
import * as S from '../src/cutting/shapes.js';
import { createCutting, meets, pose, edgeAt, FEEL } from '../src/cutting/cut.js';
import { createHand, WAY } from '../src/cutting/hand.js';
import { createPatience } from '../src/cutting/heard.js';
let wrong = 0; const say = (ok, t) => { if (!ok) { wrong++; console.log('BAD', t); } };

// The faults that the reviewer found in the rules of the knife, each as a check.
{
  const all = (veg, on) => { const vegs = S.SETS[veg](), cut = createCutting({ vegs, on }), hand = createHand(cut); return { vegs, cut, hand }; };
  // 4. low over the skin and then aside: the knife never gets into the vegetable without a touch
  for (const veg of ['carrot', 'mushroom']) { const { cut } = all(veg); let deepest = 0; for (let round = 0; round < 12 && !cut.last; round++) { cut.hold(true); for (let i = 0; i < 40; i++) cut.step(1 / 60); cut.side(-0.02); cut.pull(cut.q - cut.meet - 0.002, 1); for (let k = 0; k < 60; k++) { cut.side(-0.02 + k * 0.0006); cut.step(1 / 60); if (cut.at === 'above') { const h = edgeAt(cut.q), o = cut.vegs[cut.veg].outline(cut.x, 60); for (let i = 0; i < o.length; i += 2) deepest = Math.max(deepest, o[i] - h(o[i + 1])); } } cut.hold(false); cut.tap(); for (let i = 0; i < 60; i++) cut.step(1 / 60); } say(deepest < 0.0004, `${veg}: going aside low over it, the edge is at most ${(deepest * 1e3).toFixed(2)} mm inside`); }
  // 8. quick strokes: how far the knife goes between two pictures, and whether its edge comes down beside the cut
  for (const veg of ['carrot', 'mushroom']) for (const gap of [0.29, 0.34, 0.5]) { let worst = 0, beside = 0; const { cut, hand } = all(veg, w => { if (w === 'touch') beside = Math.max(beside, Math.abs(shown - cut.to)); }); let t = 0, was = cut.q, shown = cut.x; const pic = () => { t += 1 / 60; cut.step(1 / 120); cut.step(1 / 120); if (cut.at !== 'rising') worst = Math.max(worst, was - cut.q); was = cut.q; shown = cut.x; }; for (let i = 0; i < 9 && !cut.last; i++) { hand.press(300, 300, t); const n = Math.round(gap * 0.6 * 60); for (let k = 1; k <= n; k++) { hand.move(300, 300 + 125 * k / n, t); hand.step(1 / 60); pic(); } hand.lift(t); for (let k = n; k < Math.round(gap * 60); k++) pic(); } say(worst < 0.26 && beside < 0.0012, `${veg}, one stroke every ${gap} s: ${cut.slices.length} slices, at most ${(worst * 100).toFixed(0)} % of the way between two pictures, ${(beside * 1e3).toFixed(1)} mm beside in the picture before the touch`); }
  // 9. the last bit falls only when the edge is over it. 11. after the last cut the hand moves nothing any more
  { let ok = true, high = ''; const { cut, vegs } = all('mushroom', (w, b) => { if (w === 'slice' && b.last) { const v = vegs[b.veg], o = v.outline(b.x0 + (b.x1 - b.x0) * 0.999, 60), h = edgeAt(cut.q); let into = 0; for (let i = 0; i < o.length; i += 2) into = Math.max(into, o[i] - h(o[i + 1])); if (into > 0) ok = false; high += ` ${(into * 1e3).toFixed(1)}`; } }); let after = 0; for (let i = 0; i < 9000 && cut.at !== 'done'; i++) { cut.hold(true); if (cut.last) { const q = cut.q; cut.pull(0.2, 4); if (cut.q < q - 1e-9) after++; } else if (cut.at === 'rising') cut.pull(-0.03); else cut.pull(0.05, 3); cut.step(1 / 60); } say(ok && cut.at === 'done', `the last bit of each mushroom falls when the edge is over it (${high} mm)`); say(!after, 'after the last cut the hand cannot push the knife down again'); }
  // 10. the slices are pushed, they do not hop
  { const { cut } = all('carrot'); let hop = 0; for (let i = 0; i < 4000 && cut.slices.length < 8; i++) { if (!cut.taps) cut.tap(); const was = cut.shove; cut.step(1 / 120); cut.step(1 / 120); hop = Math.max(hop, cut.shove - was); } say(hop < 0.0014, `slices lying there move at most ${(hop * 1e3).toFixed(2)} mm between two pictures`); }
  // 22. a cut that has begun stays where it is
  { const { cut } = all('carrot'); cut.hold(true); cut.pull(0.7, 3); cut.step(1 / 60); const x = cut.x, d = cut.deepest; cut.pull(-1); cut.hold(false); for (let i = 0; i < 60; i++) cut.step(1 / 60); cut.hold(true); cut.side(0.006); cut.step(1 / 60); say(cut.to === x && cut.deepest === d && d < cut.meet, 'a cut that has begun is finished at the same place'); }
  // second look, 3. going aside: never more than 5 mm between two pictures on one vegetable, 8 mm on the way to the next one
  for (const veg of ['carrot', 'mushroom']) for (const quick of [false, true]) { const { cut } = all(veg); let one = 0, next = 0; for (let i = 0; i < 9000 && cut.at !== 'done'; i++) { const x = cut.x, v = cut.veg, far = cut.far; if (cut.taps < (quick ? 3 : 1) && (quick || cut.at === 'above' && Math.abs(cut.x - cut.to) < 1e-6)) cut.tap(); cut.step(1 / 120); cut.step(1 / 120); const d = Math.abs(cut.x - x); if (Math.max(far, cut.far) > 0.02) next = Math.max(next, d); else one = Math.max(one, d); } say(one < 0.005 && next < 0.008, `${veg}, ${quick ? 'as fast as it goes' : 'one by one'}: at most ${(one * 1e3).toFixed(1)} mm aside between two pictures${next ? `, ${(next * 1e3).toFixed(1)} on the way to the next one` : ''}`); }
  // 4. tapping: no cut is lost up to four taps a second
  { const out = []; let ok = true; for (const gap of [0.3, 0.26, 0.2, 0.15, 0.1]) { const { cut, hand } = all('carrot'); let t = 0; const run = d => { for (let e = t + d; t < e - 1e-9;) { const k = Math.min(1 / 60, e - t); t += k; hand.step(k); cut.step(k); } }; for (let i = 0; i < 9; i++) { hand.press(300, 300, t); run(gap * 0.4); hand.lift(t); run(gap * 0.6); } run(2.5); out.push(`${gap * 1000} ms: ${cut.slices.length}`); if (gap >= 0.25 ? cut.slices.length !== 9 : cut.slices.length > 9) ok = false; } say(ok, `nine taps make ${out.join(', ')} slices`); }
  // 5. letting go on the way (less than 14 pixels is a tap, which makes a whole cut): the further and the quicker the hand, the sooner the cut goes through by itself, without any gaps
  for (const veg of ['carrot', 'mushroom']) { const out = []; let ok = true; for (const [name, px, long] of [['slow', 110, 1.2], ['usual', 110, 0.35], ['quick', 110, 0.18]]) { const done = []; for (let part = 15; part <= 100; part += 5) { const { cut, hand } = all(veg); let t = 0; const n = Math.max(2, Math.round(long * part / 100 * 60)); hand.press(300, 300, t); for (let k = 1; k <= n; k++) { t += 1 / 60; cut.step(1 / 60); hand.move(300, 300 + px * part / 100 * k / n, t); hand.step(1 / 60); } hand.lift(t + 0.008); for (let i = 0; i < 120; i++) cut.step(1 / 60); done.push(cut.slices.length); } const first = done.indexOf(1); if (first < 0 || done.slice(first).some(v => v !== 1)) ok = false; out.push(`${name} from ${first * 5 + 15} %`); } say(ok, `${veg}, letting go on the way, it still goes through: ${out.join(', ')} of the stroke, and always after that`); }
}

// Strokes of all speeds and pauses. Up to four a second, every stroke that goes far enough makes exactly one slice; what is faster than the knife is dropped, never more slices than strokes.
{
  for (const long of [0.05, 0.08, 0.12, 0.2, 0.4]) for (const pause of [0.03, 0.06, 0.1, 0.18, 0.3]) for (const far of [125, 160]) for (const hz of [60, 30]) {
    const cut = createCutting({ vegs: [S.carrot()] }), hand = createHand(cut); let t = 0; const run = d => { for (let e = t + d; t < e - 1e-9;) { const k = Math.min(1 / hz, e - t); t += k; cut.step(k); } };
    for (let i = 0; i < 8; i++) { hand.press(300, 300, t); const n = Math.max(3, Math.round(long * hz)); for (let k = 1; k <= n; k++) { run(long / n); hand.move(300, 300 + far * k / n, t); hand.step(1 / hz); } hand.lift(t + 0.005); run(pause); } run(1.5);
    const n = cut.slices.length; if (long + pause >= 0.25 ? n !== 8 : n > 8 || n < 3) { wrong++; console.log('BAD', `stroke ${long} s, pause ${pause} s, ${far} px, ${hz} Hz: ${cut.slices.length} of 8`); } }
}

// Two kinds of strokes that were lost before: a whole pull that begins while the knife is still busy with taps, and short quick pulls.
{
  const all = veg => { const cut = createCutting({ vegs: S.SETS[veg]() }), hand = createHand(cut, { metres: 0.0009 }), s = { cut, hand, t: 0, pic() { s.t += 1 / 60; hand.step(1 / 60); cut.step(1 / 120); cut.step(1 / 120); }, run(sec) { for (let i = 0; i < Math.round(sec * 60); i++) s.pic(); } }; s.run(0.3); return s; };
  for (const veg of ['carrot', 'mushroom']) {
    // taps, a pause, then a calm pull that stays down: the knife never waits half way under a hand that has done all, and nothing is lost or counted twice
    let hang = 0, wrong = 0, ways = 0; for (const taps of [1, 2, 3]) for (const pause of [0.03, 0.05, 0.1, 0.15, 0.2, 0.3, 0.4, 0.5, 0.8]) for (const long of [0.2, 0.4, 0.8]) for (const px of [90, 110, 140]) { const s = all(veg), n = Math.round(long * 60); for (let k = 0; k < taps; k++) { s.hand.press(400, 300, s.t); s.run(0.05); s.hand.lift(s.t); if (k < taps - 1) s.run(0.1); } s.run(pause); s.hand.press(400, 300, s.t); for (let i = 1; i <= n; i++) { s.hand.move(400, 300 + px * i / n, s.t + 1 / 60); s.pic(); } s.run(1); ways++; if (s.cut.at === 'inside') hang++; s.hand.lift(s.t + 1); s.run(1.5); if (s.cut.slices.length !== taps + 1) wrong++; }
    say(!hang && !wrong, `${veg}: taps and then a whole pull, ${ways} ways: the knife hangs half way ${hang} times, ${wrong} times a cut is missing or too many`);
    // short quick pulls, lifted while the finger still moves
    let less = 0, tried = 0; const want = veg === 'mushroom' ? 9 : 8; for (const px of [45, 55, 70]) for (const long of [0.06, 0.083, 0.12]) for (const every of [0.3, 0.4, 0.6]) for (const stay of [0, 0.02, 0.04]) { const s = all(veg), t0 = s.t, ev = []; for (let k = 0; k < 8; k++) { const a = t0 + 0.05 + k * every, n = Math.max(3, Math.round(long * 60)); ev.push([a, 'press', 300, 300]); for (let i = 1; i <= n; i++) ev.push([a + long * i / n, 'move', 300, 300 + px * i / n]); ev.push([a + long + stay, 'lift']); } let i = 0; while (s.t < t0 + 8 * every + 2) { s.pic(); while (i < ev.length && ev[i][0] <= s.t) { const [et, w, x, y] = ev[i++]; w === 'lift' ? s.hand.lift(et) : s.hand[w](x, y, et); } } tried++; if (s.cut.slices.length !== want) less++; }
    say(!less, `${veg}: eight short quick pulls (45 to 70 pixels), ${tried} ways: ${less} times not all of them cut`);
  }
}

// Do slices sink into the board or into each other? Every finished slice is taken as its real mesh, put where table.js puts it, and its points are looked up inside the neighbours.
{
  const VEGS = S.SETS;
  const turnY = (p, a) => [p[0] * Math.cos(a) + p[2] * Math.sin(a), p[1], -p[0] * Math.sin(a) + p[2] * Math.cos(a)], turnZ = (p, a) => [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a), p[2]];
  function inside(poly, y, z) { let c = false; const n = poly.length / 2; for (let i = 0, j = n - 1; i < n; j = i++) { const yi = poly[i * 2], zi = poly[i * 2 + 1], yj = poly[j * 2], zj = poly[j * 2 + 1]; if ((zi > z) !== (zj > z) && y < (yj - yi) * (z - zi) / (zj - zi) + yi) c = !c; } return c; }
  for (const [name, make] of Object.entries(VEGS)) for (const thick of [0, 'least', 'most', 'mixed']) {
    const vegs = make(), cut = createCutting({ vegs }); let i = 0; cut.hold(true); const f = FEEL[name];
    while (cut.at !== 'done' && i < 60000) { if (cut.at === 'above') cut.side(thick === 'least' ? f.least - f.thick : thick === 'most' ? f.most - f.thick : thick === 'mixed' ? (f.most - f.thick) * Math.sin(cut.slices.length * 2.3) : 0); if (cut.at === 'rising') cut.pull(-0.08); else cut.pull(0.06, 3); cut.step(1 / 60); i++; } for (let k = 0; k < 90; k++) cut.step(1 / 60);
    const parts = cut.slices.map(b => { const v = vegs[b.veg], p = S.piece(v, b.x0, b.x1, { rings: 4, n: v.points ?? 40, from: [b.x1, b.low, 0] }), w = cut.where(b), at = [b.x1 + 0.0011 + w.push, w.y + 0.0003, b.aside * w.k], pts = []; for (let q = 0; q < p.pos.length; q += 3) { const r = turnY(turnZ([p.pos[q], p.pos[q + 1], p.pos[q + 2]], -w.turn), b.twist * w.k); pts.push([r[0] + at[0], r[1] + at[1], r[2] + at[2]]); } return { b, v, w, at, pts }; });
    let sink = 0, into = 0, where = '', right = -1; for (const p of parts) for (const q of p.pts) { sink = Math.min(sink, q[1]); right = Math.max(right, q[0]); }
    for (let a = 0; a < parts.length; a++) for (const o of [a - 2, a - 1, a + 1, a + 2]) { const B = parts[o]; if (!B) continue; for (const q of parts[a].pts) { const l = turnZ(turnY([q[0] - B.at[0], q[1] - B.at[1], q[2] - B.at[2]], -B.b.twist * B.w.k), B.w.turn), x = l[0] + B.b.x1, y = l[1] + B.b.low, z = l[2]; if (x <= B.b.x0 || x >= B.b.x1) continue; const n = B.v.points ?? 40, line = B.v.outline(x, n); if (!inside(line, y, z)) continue; let d = Math.min(x - B.b.x0, B.b.x1 - x); for (let k = 0; k < n; k++) d = Math.min(d, Math.hypot(line[k * 2] - y, line[k * 2 + 1] - z)); if (d > into) { into = d; where = `${a} in ${o}`; } } }
    const ok = sink > -0.0005 && into < 0.0005 && right < 0.215; if (!ok) wrong++; if (!ok) console.log('BAD', name.padEnd(9), String(thick || 'usual').padEnd(6), `${parts.length} slices, deepest in the board ${(-sink * 1e3).toFixed(2)} mm, in each other ${(into * 1e3).toFixed(2)} mm (${where}), furthest right ${(right * 1e3).toFixed(0)} mm`);
  }
}

// Two hundred cuts with the same hand: neither faster nor louder nor bigger. And: chance decides nothing but tiny differences.
{
  const VEGS = S.SETS;
  for (const way of ['pull', 'rub']) for (const veg of ['carrot', 'mushroom']) {
    let t = 0, n = 0, cut, hand; const times = [], loud = [], thick = [], patience = createPatience(), fresh = () => { const was = hand?.down; cut = createCutting({ vegs: VEGS[veg](), on: (w, e) => { if (w === 'board') { times.push(t); loud.push(patience.heard(t)); } if (w === 'slice') thick.push((e.x1 - e.x0) * 1e3); } }); hand = createHand(cut); hand.way = way; hand.press(300, 300, t); }; fresh();
    while (times.length < 200 && t < 900) { t += 1 / 60; const ph = t * 1.1 * 2 * Math.PI; if (way === 'pull') hand.move(300, 300 - 60 * Math.cos(ph), t); else hand.move(300 + 70 * Math.sin(ph * 1.2), 300, t); hand.step(1 / 60); for (let k = 0; k < 2; k++) cut.step(1 / 120); if (cut.at === 'done') fresh(); }
    const gaps = times.slice(1).map((v, i) => v - times[i]).filter(g => g < 3), part = (a, b) => gaps.slice(a, b).reduce((x, y) => x + y, 0) / (b - a), first = part(0, 60), last = part(gaps.length - 60, gaps.length); const db = v => (20 * Math.log10(v)).toFixed(1);
    say(times.length === 200 && last / first > 0.93, `${way} ${veg}: 200 cuts in ${t.toFixed(0)} s, one every ${first.toFixed(2)} s at first and ${last.toFixed(2)} s at the end; loudness ${db(loud[0])} dB, after 30 s ${db(loud[times.findIndex(v => v > times[0] + 30)])} dB, at the end ${db(loud.at(-1))} dB; slices ${Math.min(...thick).toFixed(1)} to ${Math.max(...thick).toFixed(1)} mm`);
  }
  { const p = createPatience(); let t = 0; for (; t < 40; t += 0.7) p.heard(t); const low = p.level(); const back = p.heard(t + 11); say(low < 0.41 && back === 1, `after 40 s of cutting the sounds are ${(20 * Math.log10(low)).toFixed(1)} dB, after a rest of 11 s as before`); }
}

// The board in the kitchen: three hundred times whatever somebody might do, in any order. Nothing gets stuck, lost or out of numbers.
{
  const { createCutting: board, STAND } = await import('../src/cutting/cutting.js'), { createWork } = await import('../src/cutting/work.js'); let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, any = l => l[Math.floor(rnd() * l.length)];
  globalThis.innerWidth = 900; globalThis.innerHeight = 600; const slab = new THREE.PlaneGeometry(1, 1, 4, 4).rotateX(-Math.PI / 2).translate(17.45, 0.92, 1.1); slab.setAttribute('light', new THREE.BufferAttribute(new Uint8Array(slab.attributes.position.count * 4).fill(160), 4, true));
  const scene = new THREE.Scene(), lens = new THREE.PerspectiveCamera(50, 1.5, 0.05, 50), camera = { yaw: 0, pitch: 0.2, zoom: 3, dist: 3, least: 0, look(x, y) { this.yaw -= x; this.pitch += y; }, place: ([x, y]) => [x / 450 - 1, 1 - y / 300] }, player = { x: 16.6, y: 0, z: 1.1, facing: 1, moves: { stance: 'stand', air: false, take() { return true; } } }, rest = { seat: null };
  let may = true; const cutting = board({ scene, stone: new THREE.Mesh(slab), player, rest, motion: () => null }), work = createWork({ cutting, player, rest, camera, lens, may: () => may }); let t = 0; const down = new Set();
  const run = s => { for (let e = t + s; t < e;) { t += 1 / 30; lens.position.set(player.x, 1.5, player.z); lens.rotation.set(-camera.pitch, camera.yaw, 0, 'YXZ'); lens.updateMatrixWorld(true); work.step(1 / 30); cutting.step(1 / 30); } }, ev = (id, type) => ({ pointerId: id, button: 0, buttons: 1, pointerType: 'touch', timeStamp: t * 1000, type });
  const DO = { begin: () => work.begin(any([undefined, 'carrot', 'mushroom'])), end: () => work.end(), away: () => { work.go({ x: 1, z: 0 }); }, still: () => work.go({ x: 0.1, z: 0 }), take: () => work.fetch(any(['carrot', 'mushroom'])), next: () => work.next(), tap: () => work.tap(), taps: () => { for (let i = 0; i < 25; i++) { work.tap(); run(0.3); } }, seat: () => { rest.seat = {}; run(0.1); rest.seat = null; }, busy: () => { may = false; run(0.1); may = true; },
    down: () => { const id = any([1, 2]); if (!down.has(id) && work.down(rnd() * 900, rnd() * 600, ev(id))) down.add(id); }, move: () => { for (const id of down) work.move(rnd() * 900, rnd() * 600, ev(id)); }, up: () => { for (const id of down) { work.up(ev(id, any(['pointerup', 'pointercancel']))); down.delete(id); break; } } };
  for (let round = 0; round < 300; round++) {
    const did = []; for (let i = 0; i < 8; i++) { const n = any(Object.keys(DO)); did.push(n); DO[n](); run(rnd() * 0.4); }
    for (const id of down) work.up(ev(id, 'pointerup')); down.clear(); run(0.05);
    // From wherever it is, a player can always go on: put it down, come back, get a vegetable, cut one slice.
    const say2 = (ok, what) => assert(ok, `${what}, after ${did.join(', ')}`); if (round % 3) continue; work.end(); say2(!cutting.on, 'the knife is not put down'); run(1.2); say2(!cutting.fetching, 'a vegetable is left hanging on its way'); say2(cutting.table.down > 0.97 && !cutting.table.held, 'the knife does not lie down'); say2(camera.zoom === 3 && camera.least === 0, 'the view does not go back');
    say2(work.begin('carrot'), 'nobody can begin again'); run(2.4); say2(cutting.ready, 'the knife is not ready'); say2(Math.abs(player.x - STAND.x) < 0.2 && player.z === STAND.z, 'not at the board'); const made = cutting.cut.made; work.tap(); run(1); say2(cutting.cut.made === made + 1, 'a tap does not cut');
    cutting.group.traverse(o => say2(o.matrixWorld.elements.every(Number.isFinite), `${o.name || o.type} is nowhere`));
  }
  assert(['pull', 'rub'].includes(kept.get('wonderland.cutting') ?? work.way));
}

assert.equal(wrong, 0, `${wrong} faults`); console.log('cutting: the knife, the slices and three hundred orders all right');
