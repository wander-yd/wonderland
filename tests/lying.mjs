// node tests/lying.mjs [0..4] : everybody lies down in every bed. Nothing floats, nothing is pressed far into the bed or hangs over its edge, hair and skirts lie on it, then nothing moves but the breath, they turn over without a jump and without going through the bed, and on getting up all is as it was (src/people/lying/). The number is one of the people.
import assert from 'node:assert/strict';
import { PEOPLE } from '../tools/contact.mjs';
const THREE = await import('three'), { wholeWorld, wear, takeOff } = await import('../tools/world.mjs'), { upstairs } = await import('../src/room/shapes-of.js'), { groundOf } = await import('../src/people/ground.js'), { FLOOR_Y } = await import('../src/layout.js'), { frameOf } = await import('../src/people/lying/press.js'), { read, outside } = await import('../src/people/lying/bed.js');
for (const f of ['./all.mjs', '../tools/whole.mjs']) assert((await import('node:fs')).readFileSync(new URL(f, import.meta.url), 'utf8').includes(`lying: ${PEOPLE.length}`), `${f} runs this test for fewer people than there are, or more: lying: ${PEOPLE.length}`);      // or whoever is new is never laid down
const DT = 1 / 60, TOUCH = ['head', 'chest', 'hips', 'footL', 'footR'], v = new THREE.Vector3(), q = new THREE.Quaternion(), faults = []; let turns = 0, most = 0, n = 0, deepest = 0, times = 0, bare = -9;
const world = wholeWorld(), ground = groundOf(world), run = (her, i) => { while (i--) her.update(DT); }, shown = her => { const l = []; her.group.traverse(o => { if (o.isSkinnedMesh && o.visible) l.push(o); }); return l; };
const down = (her, s) => { const y = FLOOR_Y[s.f]; her.place(s.at[0], y, s.at[1], s.facing); her.sit({ ...s, x: s.at[0], z: s.at[1], y }); let i = 0; while (her.laid.k < 1 && i++ < 2500) her.update(DT); times = Math.max(times, i); return i < 2500; };
const kept = her => new Map(shown(her).filter(o => o.geometry.attributes.normal).map(o => [o.geometry, [o.geometry.attributes.position.array.slice(), o.geometry.attributes.normal.array.slice()]]));
function back(her, was, where) { her.stand(); run(her, 260); assert(!her.laid.holds && her.laid.k === 0 && !her.laid.dent, `${where}: still lying after getting up`); for (const [g, [p, m]] of was) for (const [a, b] of [[g.attributes.position.array, p], [g.attributes.normal.array, m]]) for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 1e-6) assert.fail(`${where}: hair or clothes are not as they were after getting up`); }
// Where every fifth point of what is drawn is, seen from the bed.
function points(her, bed, names, each) { const f = frameOf({ ...bed.seat }); her.group.updateMatrixWorld(true); for (const o of shown(her)) if (names(o)) for (let i = 0; i < o.geometry.attributes.position.count; i += 5) { o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld); each(f.x(v.x, v.z), v.y - bed.seat.y, f.z(v.x, v.z), o, i); } }

// Turning over: the whole way, how far a joint goes from one picture to the next and how deep the body is in the bed.
function over(her, where) {
  const { lie } = her.motion, key = lie.key, last = {}, joints = ['hips', 'chest', 'head', 'handL', 'handR', 'footL', 'footR']; assert(lie.turn(), `${where}: does not turn over`); let i = 0, seen = 0;
  while ((lie.key === key || lie.turning !== null || her.laid.k < 1) && i++ < 3000) {
    her.update(DT); her.group.updateMatrixWorld(true); for (const j of joints) { const p = her.bones[j].getWorldPosition(new THREE.Vector3()); if (last[j] && p.distanceTo(last[j]) > 0.03) faults.push(`${where}: ${j} jumps ${(p.distanceTo(last[j]) * 100).toFixed(1)} cm while turning over`); last[j] = p; }
    if (lie.turning === null || ++seen % 12) continue; const { bed } = lie.now, f = frameOf({ ...bed.seat }); for (const c of lie.body.samples) { const b = her.bones[c.bone]; if (!b) continue; v.copy(c.p).applyQuaternion(b.getWorldQuaternion(q)).add(b.getWorldPosition(new THREE.Vector3())); const deep = bed.height(f.x(v.x, v.z), f.z(v.x, v.z)) - v.y + bed.seat.y; most = Math.max(most, deep); if (deep > 0.2) faults.push(`${where}: ${c.bone} goes ${(deep * 100).toFixed(0)} cm into the bed while turning over`); }
  }
  assert(i < 3000 && seen, `${where}: does not come to rest after turning over`);
}
// The belly under a skirt of their own: for each direction and height how far the skirt and what is worn on the hips under it reach, seen from the hips.
const HANGS = /^(skirt|hem)/;
function belly(her, inside = null) {
  const out = new Map(), hips = her.bones.hips; her.group.updateMatrixWorld(true); const into = hips.matrixWorld.clone().invert();
  for (const o of shown(her)) { if (/^(ink|hair|inner|cardigan|lining|jacket|rib|fringe)$/.test(o.name)) continue; const { skinIndex: I, skinWeight: W } = o.geometry.attributes, b = o.skeleton.bones, skirt = /^skirt$/.test(o.name); if (!skirt && b.some(x => HANGS.test(x.name)) && Array.from({ length: Math.ceil(I.count / 5) }, (_, i) => i * 5).some(i => [0, 1, 2, 3].some(k => W.getComponent(i, k) > 0.1 && HANGS.test(b[I.getComponent(i, k)].name)))) continue;
    for (let i = 0; i < I.count; i++) { let w = 0; for (let k = 0; k < 4; k++) if (/^(hips|spine)$/.test(b[I.getComponent(i, k)].name)) w += W.getComponent(i, k); if (!skirt && w < 0.6) continue; o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld).applyMatrix4(into); if (v.y < 0 || v.y > 0.14 || v.z < 0.03) continue; const k = `${Math.round(Math.atan2(v.x, v.z) * 5)},${Math.round(v.y / 0.03)}`, e = out.get(k) ?? [0, 0, []], far = Math.hypot(v.x, v.z); out.set(k, e); if (skirt) e[0] = Math.max(e[0], far); else if (!inside) e[2].push([o.name + i, far]); else if (inside.has(o.name + i)) e[1] = Math.max(e[1], far); } }
  return inside ? out : new Set([...out.values()].flatMap(([wide, , l]) => l.filter(([, far]) => far < wide).map(([n]) => n)));
}

const beds = []; for (const at of ['room', 'daisy', 'meta', 'bedroom']) for (const { id } of (await import(`../src/${at}/styles.js`)).styles) beds.push([at, id]); beds.push(['game', 'lounge']);      // its floor sofas are flat
const people = []; for (const [i, p] of PEOPLE.entries()) if (process.argv[2] === undefined || i === +process.argv[2]) people.push([p.id, await p.make(ground, 0, { outfit: p.outfit })]);
const visits = new Set(PEOPLE.filter(p => p.visits).map(p => p.id));      // whoever is there only while somebody plays them never turns over by themselves
for (const [at, id] of beds) {
  const look = await import(`../src/${at}/${id}.js`), put = wear(world, look);
  for (const s of upstairs(look.seats)) if ((s.pose === 'lie' || s.flat) && !s.pad) for (const [who, her] of people) {
    let where = `${who} in ${at}/${id}, ${s.zh}`; const place = where, was = kept(her), stood = her.bones.skirt0_1 && belly(her); n++; assert(down(her, s), `${where}: does not come to rest`);
    const settled = () => { const { now, body } = her.motion.lie, { bed } = now, dent = her.laid.dent, deep = {};
    for (const p of body.samples) { v.copy(p.p).applyQuaternion(now.turns[p.bone]).add(now.joints[p.bone]); deep[p.bone] = Math.max(deep[p.bone] ?? -9, bed.height(v.x, v.z) - v.y); for (const e of bed.edges) if (((e.x !== undefined ? e.x - v.x : e.z - v.z) * e.side) > 0.02 && /^(foot|head|hand)/.test(p.bone)) faults.push(`${where}: ${p.bone} hangs over the edge`); }
    for (const b of TOUCH) if (deep[b] < -0.03) faults.push(`${where}: ${b} floats ${(-deep[b] * 100).toFixed(1)} cm over the bed`); const most = Math.max(...Object.values(deep)); deepest = Math.max(deepest, most); if (most > 0.13) faults.push(`${where}: pressed ${(most * 100).toFixed(1)} cm into the bed`);
    if (!now.rests.L || !now.rests.R) faults.push(`${where}: an arm rests on nothing`);
    let under = 0, all = 0;      // not what lies under them, and not the hair: some of it is tucked away under the shoulders on purpose
    points(her, bed, o => /^(skirt|braid|flow)$/.test(o.name), (x, y, z) => { if (outside(x, z)) return; const h = read(dent.H, x, z); if (h < bed.flat - 0.12 || read(dent.low, x, z) < 8) return; all++; if (y < h - 0.03) under++; }); if (under > all * 0.03) faults.push(`${where}: ${(under / all * 100).toFixed(1)} % of a skirt, a braid or long ribbons are in the bed`);
    if (stood) { const most = Math.max(...[...belly(her, stood).values()].filter(([wide]) => wide).map(([wide, far]) => far - wide)); bare = Math.max(bare, most); if (most > 0.006) faults.push(`${where}: the belly comes ${(most * 100).toFixed(1)} cm through the skirt`); }
    // At rest.
    const limbs = Object.entries(her.bones).filter(([b]) => !/^(spine|chest|neck|head|eye|jaw|halo)/.test(b)), then = limbs.map(([, b]) => b.quaternion.clone()); run(her, 60); limbs.forEach(([b, o], i) => { const a = o.quaternion.angleTo(then[i]); if (a > 0.004 && !/wing|finger|thumb|index|middle|ring|little|lid/i.test(b)) faults.push(`${where}: ${b} still moves, ${a.toFixed(3)}`); });
    };
    settled(); if (s.pose === 'lie' && n % 2 && !visits.has(who)) { over(her, place); where = `${place}, turned over`; settled(); if (n % 4 === 1) { over(her, where); where = `${place}, turned back`; settled(); } turns++; } back(her, was, place);
  }
  takeOff(world, put);
}
// Every outfit of the closet on everybody, in one bed: long skirts lie on the legs and the bed.
const { OUTFITS } = await import('../src/wardrobe/wearers.js'), look = await import('../src/bedroom/maps.js'), put = wear(world, look), s = upstairs(look.seats).find(s => s.pose === 'lie'); let worn = 0;
for (const [who, her] of people) for (const id of Object.keys(OUTFITS).filter(id => !OUTFITS[id].single)) {
  const where = `${who} in ${id}`; await her.wear(id); run(her, 30); const was = kept(her); worn++; if (!down(her, s)) { faults.push(`${where}: does not come to rest`); continue; } const { bed } = her.motion.lie.now; let top = 0, low = 0, all = 0;
  points(her, bed, o => o.geometry.attributes.loose && !/hem/.test(o.name), (x, y, z, o, i) => { assert(Number.isFinite(x + y + z), `${where}: a point is nowhere`); if (!(o.geometry.attributes.loose.getX(i) > 0.02)) return; all++; top = Math.max(top, y - bed.flat); const h = outside(x, z) ? -9 : read(her.laid.dent.H, x, z); if (h > bed.flat - 0.12 && read(her.laid.dent.low, x, z) > 8 && y < h - 0.03) low++; });
  if (top > 0.62) faults.push(`${where}: a skirt stands ${(top * 100).toFixed(0)} cm over the bed`); if (low > all * 0.03) faults.push(`${where}: ${(low / all * 100).toFixed(1)} % of a skirt are in the bed`); back(her, was, where);
}
takeOff(world, put); assert(!faults.length, `lying down:\n  ${[...new Set(faults)].join('\n  ')}`);
console.log(`lying: ${people.map(p => p[0]).join(', ')}: ${n} times in the beds, at most ${(deepest * 100).toFixed(0)} cm into them${bare > -9 ? `, the belly at most ${(bare * 100).toFixed(1)} cm out of the skirt` : ''} and settled after ${(times * DT).toFixed(0)} s; ${worn} times in clothes of the closet; ${turns} times turned over, at most ${(most * 100).toFixed(0)} cm deep; all as before on getting up`);
