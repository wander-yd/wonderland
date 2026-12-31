// node tools/contact.mjs [who,..|all] [stairs,stand,seats,hold|all] : where bodies and the house do not fit together, without drawing.
// Everybody in src/people/all.js stands on the stairs and on the floor, on every spot one can walk to, sits and lies on every seat of the house and of every look, and holds things.
// The drawn shapes are measured, not the boxes one bumps into. What it finds is told by cause, because the cause is what gets mended:
//   stairs  bent    both feet are on the same height and still both knees are bent; level: the same on a level floor
//   stand   none    a part of the body is in a thing that has no solid box        wide  the thing has a box, but the body is wider than BODY in src/player.js        low  its box is so low that one steps on it
//   seats   head    centimetres between the back of the head and what is behind it, lying or half lying        in  how deep the body is in the furniture, 12 at most
//   hold    gap     centimetres between a hand and the thing in it        in  how deep the hand is in the thing        cuff  the same for its sleeve
//   --save writes the results to tests/contact.json, which node tests/contact.mjs compares with (not the stairs: there it has to be none).       --fine  every 12 cm instead of every 24 (four times as long)       --top=20  how many places to print
// It does not see: moving from one pose to the next, two people touching, loose hair and cloth, and the small things that a look adds in props().
import { readFileSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { gather, placed, grid } from './clipping.mjs';                      // first: it makes 'three' and the models load in Node
const THREE = await import('three'), { FLOOR_Y, seats } = await import('../src/layout.js'), { roomAt } = await import('../src/world.js'), { createPlayer, reach } = await import('../src/player.js'), { groundOf } = await import('../src/people/ground.js');
const { shapesOf, upstairs } = await import('../src/room/shapes-of.js'), { createSeating } = await import('../src/place.js'), { PEOPLE } = await import('../src/people/all.js'), { actsOf } = await import('../src/life/acts.js'), { fingersOf } = await import('../src/live/fingers.js'), { wholeWorld, wear } = await import('./world.mjs');
export { PEOPLE };
export const FILE = new URL('../tests/contact.json', import.meta.url), CHECKS = ['stairs', 'stand', 'seats', 'hold'], known = () => { try { return JSON.parse(readFileSync(FILE)); } catch { return {}; } };

// ---- the house as triangles
// Every room that can change its look: the folder with its looks, and the room it is.
const LOOKS = [['game', 'game'], ['room', 'lotus'], ['daisy', 'daisy'], ['meta', 'reserved'], ['bedroom', 'bedroom']];
// A look without the blankets that one gets under (src/covers.js).
const bare = ({ groups, covers }) => Object.fromEntries(Object.entries(groups).map(([mat, g]) => [mat, { ...g, idx: g.idx.filter((_, i) => !covers.some(c => c.mat === mat && i >= c.corners[0] && i < c.corners[1])) }]));
// Curtains are drawn apart from the rest (src/moving.js), but one can lean on them.
const curtainsOf = ({ groups, moves = [] }) => Object.fromEntries(moves.filter(m => m.id.startsWith('curtain:')).flatMap(m => m.parts.map(({ mat, idx }) => [`${mat}, ${m.id}`, { pos: groups[mat].pos, idx }])));
const world = wholeWorld(), { house: H } = world, house = [H.groups, curtainsOf(H), H.kitchen.fixed.groups, H.kitchen.small.groups], AIR = /^(glow|flame|fire|glass)$/, GROUND = /^(floor|ground|snow)$/;
// Triangles no longer than 25 cm, as { at: nine numbers each, name: what they are made of }.
export function triangles(sets, skip) {
  const at = [], name = [], long = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), mid = (p, q) => p.map((v, i) => (v + q[i]) / 2);
  const add = (a, b, c, n, deep = 0) => {
    const ab = long(a, b), bc = long(b, c), ca = long(c, a), most = Math.max(ab, bc, ca); if (most < 0.25 || deep > 14) { at.push(...a, ...b, ...c); name.push(n); return; }
    if (most === ab) { const m = mid(a, b); add(a, m, c, n, deep + 1); add(m, b, c, n, deep + 1); } else if (most === bc) { const m = mid(b, c); add(a, b, m, n, deep + 1); add(a, m, c, n, deep + 1); } else { const m = mid(c, a); add(a, b, m, n, deep + 1); add(m, b, c, n, deep + 1); }
  };
  for (const set of sets) for (const [n, { pos, idx }] of Object.entries(set)) if (!AIR.test(n) && !skip?.test(n)) for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map(k => [0, 1, 2].map(i => pos[idx[t + k] * 3 + i])); if (a[0] > -1 && a[0] < 19 && a[2] > -1 && a[2] < 14 && a[1] < 6.5) add(a, b, c, n);
  }
  return { at: Float32Array.from(at), name, count: name.length };
}
// The house alone, and each look with its own furniture in the world.
// last: the toilets too, after everything else, and then what the furniture list gives a seat (seatOn in src/layout.js). A figure breathes and looks round on from seat to seat, so a new seat before the others would shift their numbers a little.
export async function* places(last = false) {
  const own = { label: 'house', world, sets: house, own: house }; yield { ...own, seats: seats.filter(s => !s.wc && !s.on) };
  for (const [at, room] of LOOKS) for (const id of (await import(`../src/${at}/styles.js`)).styles.map(s => s.id)) {
    const look = await import(`../src/${at}/${id}.js`), made = shapesOf(look), own = [bare(made), curtainsOf(made)], here = { ...world, blocks: [...world.blocks], solids: [...world.solids], camBlocks: [...world.camBlocks], surfaces: [...world.surfaces], flats: [...world.flats], drawn: [...world.drawn], under: null }; wear(here, look);
    yield { label: `${at}/${id}`, room, world: here, own, sets: [...house, ...own], seats: upstairs(look.seats) };
  }
  if (last) for (const which of ['wc', 'on']) yield { ...own, seats: seats.filter(s => s[which]) };
}
// How deep a point is in the nearest drawn surface, looked up in small cells: [metres, what it is], or nothing.
function solidOf(T) {
  const C = 0.06, map = new Map(), normal = new Float32Array(T.count * 3), key = (x, y, z) => (Math.floor(x / C) + 99) * 4e6 + (Math.floor(z / C) + 99) * 2000 + Math.floor(y / C) + 99, tri = new THREE.Triangle(), p = new THREE.Vector3(), q = new THREE.Vector3(), n = new THREE.Vector3();
  const away = (x, y, z, t) => (x - T.at[t * 9]) * normal[t * 3] + (y - T.at[t * 9 + 1]) * normal[t * 3 + 1] + (z - T.at[t * 9 + 2]) * normal[t * 3 + 2], load = t => { tri.a.fromArray(T.at, t * 9); tri.b.fromArray(T.at, t * 9 + 3); tri.c.fromArray(T.at, t * 9 + 6); };
  for (let t = 0; t < T.count; t++) {
    load(t); tri.getNormal(n).toArray(normal, t * 3); const lo = [0, 1, 2].map(k => Math.floor((Math.min(tri.a.getComponent(k), tri.b.getComponent(k), tri.c.getComponent(k)) - 0.03) / C) * C + C / 2), hi = [0, 1, 2].map(k => Math.max(tri.a.getComponent(k), tri.b.getComponent(k), tri.c.getComponent(k)) + 0.03 + C / 2);
    for (let x = lo[0]; x <= hi[0]; x += C) for (let y = lo[1]; y <= hi[1]; y += C) for (let z = lo[2]; z <= hi[2]; z += C) { if (Math.abs(away(x, y, z, t)) > 0.09) continue; const k = key(x, y, z), l = map.get(k); if (l) l.push(t); else map.set(k, [t]); }
  }
  return (x, y, z) => {
    const list = map.get(key(x, y, z)); if (!list) return null; let best = 0.08, deep = 0, which = 0; p.set(x, y, z);
    for (const t of list) { const h = away(x, y, z, t); if (Math.abs(h) >= best) continue; load(t); const d = tri.closestPointToPoint(p, q).distanceTo(p); if (d < best) { best = d; which = t; deep = Math.abs(h) > 0.6 * d && h < 0 ? d : 0; } }
    return deep ? [deep, T.name[which]] : null;
  };
}
// The triangles around a point, for measuring one pose.
function around(T, c, r = 2) { const at = [], name = []; for (let t = 0; t < T.count; t++) { const o = t * 9; if (Math.abs(T.at[o] - c[0]) > r || Math.abs(T.at[o + 1] - c[1]) > 2.6 || Math.abs(T.at[o + 2] - c[2]) > r) continue; for (let k = 0; k < 9; k++) at.push(T.at[o + k] - c[k % 3]); name.push(T.name[t]); } return { ...grid({ count: name.length, at: Float32Array.from(at) }), at, name, c }; }
const ray = new THREE.Ray(), corner = [0, 1, 2].map(() => new THREE.Vector3()), hit = new THREE.Vector3();
function look(N, from, way) { let best = Infinity; ray.set(from.clone().sub(hit.fromArray(N.c)), way); for (let t = 0; t < N.name.length; t++) { corner.forEach((v, k) => v.fromArray(N.at, t * 9 + k * 3)); if (ray.intersectTriangle(...corner, false, hit)) best = Math.min(best, hit.distanceTo(ray.origin)); } return best; }

// ---- somebody, as points that know which part of the body they are
const partOf = (q, bone) => q.hair ? 'hair' : /^(head|neck)/.test(bone) ? 'head' : /^(hand|finger|thumb|lowerArm|upperArm|shoulder)/.test(bone) ? 'arm' : /^(foot|toe|lowerLeg|upperLeg|knee|skirt)/.test(bone) ? 'leg' : 'trunk', HANGS = /^(wing|tail|ext|trail)/;
export function points(her, each) {
  const body = gather(her), at = placed(body), out = [];
  body.parts.forEach((q, i) => { const step = Math.max(1, Math.floor(q.n / each)); for (let v = 0; v < q.n; v += step) { const bone = body.bones[q.main[v]].name; if (!HANGS.test(bone)) out.push({ x: at[i][v * 3], y: at[i][v * 3 + 1], z: at[i][v * 3 + 2], part: partOf(q, bone), bone, skin: q.skin }); } });
  return out;
}
const make = (P, ground) => P.make(ground, 1, { outfit: P.outfit, world }), bend = (rig, s) => 2 * Math.acos(Math.min(1, Math.abs(rig.bones['lowerLeg' + s].quaternion.w))) * 180 / Math.PI;

// ---- the four checks. Each gives { numbers for tests/contact.json, worst: lines to read }
async function stairs(P) {
  const { motion: m } = await make(P, groundOf(world)), player = createPlayer(world), out = { same: 0, bent: 0, level: 0 }, worst = [];
  const knees = b => { m.stand(b); m.state.hip = m.state.time = 0; for (let i = 0; i < 70; i++) m.update(1 / 60, b, null, 0); return { least: Math.min(bend(m.rig, 'L'), bend(m.rig, 'R')), same: Math.abs(m.feet.L.p.y - m.feet.R.p.y) < 0.01 }; }, usual = knees({ x: 8, y: 0, z: 3.2, facing: 0 }).least;
  for (const r of world.ramps) for (let i = 1; i < 40; i += 2) for (const w of [0.3, 0.7]) for (let f = 0; f < 4; f++) {
    const e = i / 40, along = r.axis === 'x', b = { x: r.x0 + (r.x1 - r.x0) * (along ? e : w), y: r.yA + (r.yB - r.yA) * e, z: r.z0 + (r.z1 - r.z0) * (along ? w : e), facing: f * Math.PI / 2 }, k = knees(b); if (!k.same) continue;
    out.same++; if (k.least > usual + 20) { out.bent++; worst.push([k.least, `stairs: both feet on one stair, both knees ${k.least.toFixed(0)}° at ${[b.x, b.y, b.z].map(v => v.toFixed(2))} facing ${f * 90}°`]); }
  }
  for (const y0 of FLOOR_Y) for (let x = 0.2; x < 18; x += 0.5) for (let z = 0.2; z < 12.2; z += 0.5) { const y = player.floorAt(x, z, y0 + 0.02); if (y < y0 - 0.02 || player.blocked(x, z, y) || player.rampAt(x, z, y)) continue; const k = knees({ x, y, z, facing: 0 }); if (k.same && k.least > usual + 20) { out.level++; worst.push([k.least, `level floor: both knees ${k.least.toFixed(0)}° at ${[x, y, z].map(v => v.toFixed(2))}`]); } }
  return { numbers: out, worst };
}

async function stand(P, { step = 0.24 } = {}) {
  const floor = { y: 0, near: () => null }, ground = Object.assign(() => floor.y, { near: (...a) => floor.near(...a) }), her = await make(P, ground), seen = new Set(), keep = new Set(), out = {}, worst = []; her.place(0, 0, 0, 0); for (let i = 0; i < 90; i++) her.update(1 / 60);
  const body = points(her, 220).filter((p, i) => { const k = [p.x, p.y, p.z].map(v => Math.round(v / 0.035)).join() + p.part; return p.y > 0.12 && !seen.has(k) && seen.add(k) && keep.add(i); });      // shoes on the floor are the other check's
  for await (const place of places()) {
    const inside = solidOf(triangles(place.own, GROUND)), player = createPlayer(place.world), found = { spots: 0, bad: 0, none: 0, wide: 0, low: 0 }, by = new Map(), { near } = groundOf(place.world);
    // Where the pose for an empty room touches something they are looked at again as they stand there really: a wide body steps aside and arms give way.
    const real = (x, y, z, facing) => {
      const p = createPlayer(place.world, { x, y, z, facing }); p.girth = her.motion.guard.girth; for (let i = 0; i < 40; i++) p.update(1 / 30, 0, 0, false); floor.y = p.y; floor.near = near; her.place(p.x, p.y, p.z, facing); for (let i = 0; i < 24; i++) her.update(1 / 30); const l = points(her, 220).filter((_, i) => keep.has(i)); floor.near = () => null; return { l, y: p.y };
    };
    const why = (x, y, z, feet) => { let c = 'none'; for (const b of place.world.solids) if (x > b.x0 - 0.05 && x < b.x1 + 0.05 && y > b.y0 - 0.05 && y < b.y1 + 0.05 && z > b.z0 - 0.05 && z < b.z1 + 0.05) { if (b.y1 > reach(feet)) return 'wide'; c = 'low'; } return c; };
    // What one steps on lifts the foot (src/people/ground.js), so a leg below its top is not in it.
    const steps = [...place.world.surfaces, ...place.world.blocks.filter(b => b.kind === 'step').map(b => ({ ...b, y: b.yA }))], lifted = (x, y, z, feet) => steps.some(s => s.y > feet + 0.01 && s.y < feet + 0.36 && y < s.y + 0.03 && x > s.x0 - 0.05 && x < s.x1 + 0.05 && z > s.z0 - 0.05 && z < s.z1 + 0.05);
    // Everywhere one can walk to from the hall, or from the top of the stairs.
    const spots = new Map(), todo = (!place.room || place.room === 'game' ? [7.68, 0, 4.32] : [6.96, 3, 1.68]), queue = [[Math.round(todo[0] / 0.12), Math.round(todo[2] / 0.12), todo[1]]];
    while (queue.length) { const [i, j, y] = queue.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = (i + a) * 0.12, z = (j + b) * 0.12, mx = (i + a / 2) * 0.12, mz = (j + b / 2) * 0.12; if (x < 0.1 || x > 17.9 || z < 0.1 || z > 12.1) continue; const half = player.floorAt(mx, mz, y); if (half < y - 0.3 || player.blocked(mx, mz, half)) continue; const to = player.floorAt(x, z, half); if (to < half - 0.3 || player.blocked(x, z, to)) continue; const k = `${i + a},${j + b},${Math.round(to * 10)}`; if (spots.has(k)) continue; spots.set(k, [i + a, j + b, to]); queue.push([i + a, j + b, to]); } }
    const every = Math.round(step / 0.12); for (const [i, j, y] of spots.values()) {
      const x = i * 0.12, z = j * 0.12, room = roomAt(x, y + 0.5, z)?.id; if (i % every || j % every || place.room && room !== place.room) continue; const causes = new Set(); found.spots++;
      for (let f = 0; f < 4; f++) {
        const c = [1, 0, -1, 0][f], s = [0, 1, 0, -1][f], touching = (l, y) => { const hits = {}; for (const p of l) { const r = inside(p.x, p.y, p.z); if (r && r[0] > 0.015 && !lifted(p.x, p.y, p.z, y)) (hits[`${p.part} in ${r[1]}, ${why(p.x, p.y, p.z, y)}`] ??= []).push(r[0]); } return hits; };
        let hits = touching(body.map(p => ({ part: p.part, x: x + p.x * c + p.z * s, y: y + p.y, z: z - p.x * s + p.z * c })), y); if (!Object.values(hits).some(h => h.length >= 3)) continue;
        { const now = real(x, y, z, f * Math.PI / 2); hits = touching(now.l, now.y); }
        for (const k in hits) if (hits[k].length >= 3) { const id = `${place.label === 'house' ? room : place.label}: ${k}`, o = by.get(id) ?? { n: 0, most: 0 }; causes.add(k.split(', ')[1]); o.n++; if (hits[k].length > o.most) { o.most = hits[k].length; o.at = `${[x, y, z].map(v => v.toFixed(2))} facing ${f * 90}°`; } by.set(id, o); }
      }
      if (causes.size) found.bad++; for (const c of causes) found[c]++;
    }
    out[place.label] = found; for (const [k, o] of by) worst.push([o.n, `${k}: ${o.n} times, worst at ${o.at}`]);
  }
  return { numbers: out, worst };
}

async function sitting(P) {
  let real = groundOf(world); const her = await make(P, Object.assign((...a) => real(...a), Object.fromEntries(['wall', 'near', 'soft', 'tread', 'under', 'lap'].map(k => [k, (...a) => real[k](...a)])))), out = {}, worst = [], turned = new THREE.Quaternion(); if (her.motion.rig.hand) while (!fingersOf(her.motion)) await new Promise(r => setTimeout(r, 5));      // the hands come to rest with their fingers
  for await (const place of places(true)) {
    real = groundOf(place.world);
    const T = triangles(place.sets), seating = createSeating(place.world), count = {};
    for (const s of place.seats) {
      if (s.pad) continue;                                                  // anywhere on it; the seats on it are looked at one by one
      const y = FLOOR_Y[s.f], from = { x: s.at[0] + Math.sin(s.facing) * 0.5, y, z: s.at[1] + Math.cos(s.facing) * 0.5, facing: s.facing }, player = { ...from, vx: 0, vz: 0, speed: 0 }, rest = { seat: s, share: 0, up: false, from }; her.place(from.x, y, from.z, s.facing);
      for (let i = 0; i < 130 || i < 900 && her.motion.palms?.open; i++) { rest.share = Math.min(1, i / 50); player.x = from.x + (s.at[0] - from.x) * rest.share; player.z = from.z + (s.at[1] - from.z) * rest.share; her.update(1 / 60, null, { player, seating: seating(rest) }); }      // until the hands lie still, too (src/people/seated/)
      const N = around(T, [s.at[0], y + s.h, s.at[1]]), body = points(her, 300), deep = {}; for (const p of body) { const r = N.near(p.x - N.c[0], p.y - N.c[1], p.z - N.c[2], 0.12, () => true); if (r?.d < -0.03) (deep[p.part] ??= []).push(-r.d); }
      const e = { in: 0 }; for (const k in deep) if (deep[k].length >= 3) e.in = Math.max(e.in, +(Math.max(...deep[k]) * 100).toFixed(1));
      if (s.pose !== 'sit' && s.pose !== 'kneel') {
        const h = her.bones.head; h.getWorldQuaternion(turned); const c = h.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.09, 0).applyQuaternion(turned)), back = new THREE.Vector3(0, 0, -1).applyQuaternion(turned), own = Math.max(...body.filter(p => /^head/.test(p.bone)).map(p => { const v = new THREE.Vector3(p.x, p.y, p.z).sub(c), far = v.dot(back); return v.addScaledVector(back, -far).length() < 0.08 && far < 0.16 ? far : 0; }));
        // The nearest of a few ways back, a little to each side, up and down: whoever turns the upper body a little must not count as lying on air.
        e.head = +Math.min(100, (Math.min(...[[0, 0], [0.2, 0], [-0.2, 0], [0, 0.2], [0, -0.2]].map(([x, y]) => look(N, c, new THREE.Vector3(x, y, -1).normalize().applyQuaternion(turned)))) - own) * 100).toFixed(1);
      }
      const id = `${place.label} ${s.zh}`, key = `${id} ${count[id] = (count[id] ?? 0) + 1}`; out[key] = e; worst.push([Math.max(e.in, e.head ?? 0), `${key}: ${e.head === undefined ? '' : `head ${e.head} cm off what is behind it, `}deepest ${e.in} cm${Object.keys(deep).length ? ` (${Object.keys(deep)})` : ''}`]);
    }
  }
  return { numbers: out, worst };
}

async function hold(P) {
  const her = await make(P, () => 0), acts = actsOf(her.motion); if (her.motion.rig.hand) while (!fingersOf(her.motion)) await new Promise(r => setTimeout(r, 5)); const out = {}, worst = [], v = new THREE.Vector3();
  for (const [act, hands] of [['play', 'LR'], ['read', 'LR'], ['drink', 'R']]) {
    acts.drop(); acts.stop(); her.place(0, 0, 0, 0); for (let i = 0; i < 60; i++) her.update(1 / 60); const before = new Set(); her.group.traverse(o => { if (o.isMesh && o.visible) before.add(o); });
    acts.play(act, { long: Infinity, ...(act === 'drink' && { sips: [2] }) }); for (let i = 0; i < 240; i++) her.update(1 / 60);      // four seconds on the cup is at the mouth
    her.group.updateMatrixWorld(true);
    const at = []; her.group.traverse(o => { let seen = o.isMesh && !o.isSkinnedMesh && !!o.geometry.index; for (let p = o; p && seen; p = p.parent) seen = p.visible; if (!seen || before.has(o) && !/^(pad|book|cup)$/.test(o.parent?.name)) return; const g = o.geometry; for (const i of g.index.array) at.push(...v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(o.matrixWorld).toArray()); });
    if (!at.length) throw Error(`${P.id} holds nothing when they ${act}`); const thing = grid({ count: at.length / 9, at: Float32Array.from(at) }), body = points(her, 1e9).filter(p => /^(hand|finger|thumb)/.test(p.bone));
    for (const s of hands) {
      let gap = 20, part = ''; const deep = { hand: 0, cuff: 0 }; for (const p of body) { if (!p.bone.endsWith(s)) continue; const r = thing.near(p.x, p.y, p.z, 0.2, () => true); if (!r) continue; const d = r.d * 100, k = p.skin ? 'hand' : 'cuff'; gap = Math.min(gap, Math.abs(d)); if (-d > deep[k]) { deep[k] = -d; if (p.skin) part = ` (${p.bone})`; } }
      const e = out[act + s] = { gap: +gap.toFixed(1), in: +deep.hand.toFixed(1), cuff: +deep.cuff.toFixed(1) }; worst.push([Math.max(e.gap, e.in), `${act}, hand ${s}: ${e.gap} cm away, ${e.in} cm deep${e.in ? part : ''}${e.cuff ? `, sleeve ${e.cuff} cm` : ''}`]);
    }
  }
  return { numbers: out, worst };
}

export const check = { stairs, stand, seats: sitting, hold };

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), flag = n => args.find(a => a.startsWith('--' + n)), [who = 'all', what = 'all'] = args.filter(a => !a.startsWith('--')), names = who === 'all' ? PEOPLE.map(p => p.id) : who.split(','), kinds = what === 'all' ? CHECKS : what.split(','), top = +(flag('top')?.split('=')[1] ?? 20), fine = !!flag('fine');
  if (flag('save') && fine) throw Error('tests/contact.json holds the coarse numbers: save without --fine');
  const one = async id => {                                                 // each person in a process of their own
    if (names.length === 1) { const p = PEOPLE.find(p => p.id === id), out = {}; for (const k of kinds) { const { numbers, worst } = await check[k](p, fine ? { step: 0.12 } : {}); out[k] = { numbers, worst: worst.sort((a, b) => b[0] - a[0]).slice(0, 200) }; } return out; }
    return new Promise((done, fail) => { let said = ''; const p = spawn(process.execPath, [fileURLToPath(import.meta.url), id, kinds.join(), '--json', ...fine ? ['--fine'] : []], { stdio: ['ignore', 'pipe', 'inherit'] }); p.stdout.on('data', d => { said += d; }); p.on('close', c => c ? fail(Error(id)) : done(JSON.parse(said))); });
  };
  const all = Object.fromEntries(await Promise.all(names.map(async id => [id, await one(id)])));
  if (flag('json')) process.stdout.write(JSON.stringify(all[names[0]])); else for (const id of names) for (const k of kinds) { const { numbers, worst } = all[id][k]; console.log(`\n${id}, ${k}${k === 'stairs' ? ': ' + JSON.stringify(numbers) : k === 'stand' ? ': ' + Object.entries(numbers).map(([l, n]) => `${l} ${n.bad} of ${n.spots} (none ${n.none}, wide ${n.wide}, low ${n.low})`).join('; ') : ''}`); for (const [, line] of worst.slice(0, top)) console.log('  ' + line); }
  if (flag('save')) { const now = known(); for (const id of names) for (const k of kinds) if (k !== 'stairs') (now[id] ??= {})[k] = all[id][k].numbers; writeFileSync(FILE, '{\n' + Object.entries(now).map(([id, k]) => `"${id}": {\n` + Object.entries(k).map(([n, v]) => ` "${n}": {${Object.entries(v).map(([a, b]) => `\n  ${JSON.stringify(a)}: ${JSON.stringify(b)}`)}}`).join(',\n') + '}').join(',\n') + '\n}\n'); }
}
