// node tools/clipping.mjs [who,..|all] [outfit,..|all] [pose,..|all] : how deep things go into each other, in millimetres, without drawing.
// Every character in every outfit goes through every stance, step, gesture (src/life/acts.js) and ready pose (src/pose/presets.js). For each it measures
//   hand   a hand inside cloth or body that is not its own sleeve          hair   hair inside clothes or body that was outside while standing as modelled
//   arm    a forearm inside the trunk, a leg or a skirt                    skin   skin, or the plain clothes worn beneath pieces, that has come out through what covers it
// What lies underneath is not told by names: it is whatever is covered in the pose the figure was modelled in. So new clothes need no list here.
//   --save   writes the results to tests/clipping.json, which node tests/clipping.mjs compares with.      --top=30   how many of the worst to print
import { readFileSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import '../tests/setup/bare.mjs';
console.warn = () => {};                                                      // nobody has a moving face here: it changes no shape, but its blinks and glances would use up the chance that says with which hand somebody thinks
const THREE = await import('three'), { OUTFITS } = await import('../src/wardrobe/wearers.js'), { ACTS, actsOf } = await import('../src/life/acts.js'), { POSES: READY, MOTIONS, solve } = await import('../src/pose/presets.js'), { createStudio } = await import('../src/pose/studio.js'), { fingersOf } = await import('../src/live/fingers.js'), { PRESSED } = await import('../tests/setup/drawn.mjs');
if (!globalThis.fetch?.disk) { globalThis.fetch = Object.assign(async u => { if (/\/face\/cut\//.test(u)) throw new Error('no moving face'); const b = readFileSync(new URL(u)); return { ok: true, json: async () => JSON.parse(b), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length), get body() { return new Response(b).body; } }; }, { disk: true }); THREE.TextureLoader.prototype.loadAsync = async () => new THREE.Texture(); }
const V = (...a) => new THREE.Vector3(...a);
export const MAKE = Object.fromEntries((await import('../src/people/all.js')).PEOPLE.map(p => [p.id, outfit => p.make(() => 0, 1, { outfit })]));
export const KINDS = ['hand', 'arm', 'hair', 'skin'], FILE = new URL('../tests/clipping.json', import.meta.url);

// ---- the poses: { sit, crouch, prone, air, speed, act, ready }
export const POSES = { stand: {}, walk: { speed: 1.4 }, run: { speed: 4 }, crouch: { crouch: 1 }, prone: { prone: 1 }, jump: { air: true }, sit: { sit: true }, kneel: { sit: true, h: 0.09, kneel: true } };
for (const a in ACTS) if (!/^(hug|pat|draw|doze|reach|blow)$/.test(a)) POSES[a] = { act: a };      // those six need somebody or something to reach for, or only close the eyes
for (const a of ['wave', 'think', 'read', 'drink', 'laugh', 'yawn', 'stretch', 'hair', 'play', 'snack', 'cheer', 'warm']) POSES['sit+' + a] = { sit: true, act: a };
for (const p of READY) if (p.in !== 'lumo') POSES['ready:' + (p.in === 'sit' ? 'sit-' : '') + p.id] = { sit: p.in === 'sit', ready: p };
for (const m of MOTIONS) if (m.in !== 'lumo') m.keys.forEach((k, i) => { POSES[`motion:${m.id}${i + 1}`] = { sit: m.in === 'sit', ready: k }; });

// ---- somebody to pose
let luck = 1; Math.random = () => (luck = luck * 16807 % 2147483647) / 2147483647;      // chance that is the same every time
export async function person(who, outfit) {
  // The joints of the fingers come later, and change which point follows which bone: before anything is looked at they have to be there, or the hands are measured with straight fingers.
  const her = await MAKE[who](outfit); for (let i = 0; i < 400 && her.motion.rig.hand && !fingersOf(her.motion); i++) await new Promise(r => setTimeout(r, 5));
  const joined = her.motion.shoulder; joined?.detail('high'); await joined?.ready;
  const player = { x: 0, y: 0, z: 0, facing: 0, speed: 0, vx: 0, vz: 0 }, studio = createStudio({ people: () => [{ id: who, motion: her.motion }] }); let was = null;
  function run(n, p) {
    const v = p.speed ?? 0; for (let i = 0; i < n; i++) {
      player.speed = player.vz = v; player.z += v / 60; if (p.air) player.y = 0.35 * Math.sin(Math.PI * Math.min(1, (i + 1) / n / 1.6)); studio.step(1 / 60);
      her.update(1 / 60, null, !p.sit && (p.speed || p.crouch || p.prone || p.air) ? { player, seating: null } : undefined);
    }
  }
  // Takes a pose, always from the same start, so that the hair does not hang where the pose before left it. Returns the moments to look at: how many steps on for each.
  function pose(name) {
    const p = POSES[name], acts = actsOf(her.motion); acts.drop(); acts.stop(); if (studio.held(who)) studio.release(who, true); luck = 1; Object.assign(her.motion.state, { time: 0, hold: 5, lean: 0, phase: 0, still: 1 });
    Object.assign(player, { speed: 0, vz: 0, z: 0, y: 0, moves: { crouch: p.crouch ?? 0, prone: p.prone ?? 0, air: !!p.air, wind: 0, vy: 0 } }); her.place(0, 0, 0, 0); if (p.sit) her.sit({ x: 0, y: 0, z: 0, facing: 0, h: p.h ?? 0.45, back: 0.4, wide: 0.62, deep: 0.5, front: 0.25, pose: p.kneel ? 'kneel' : 'sit' }); her.springs.reset(); if (her.seat) while (her.share < 1) run(1, p); run(p.air ? 20 : 100, p); for (let i = 0; i < 300 && her.seat && !her.motion.palms.settled; i++) run(1, p);      // until the hands lie on the lap
    was = p; if (p.act) { luck = 1; acts.play(p.act, { long: Infinity }); run(66, p); return [0, 40]; }
    if (p.ready) { const h = studio.take(who); run(2, p); h.body.pose = solve(h.body, p.ready, p.sit ? { start: h.body.copy() } : {}); run(60, p); return [0]; }
    return p.speed ? [0, 9, 9, 9] : [0];
  }
  return { who, her, pose, run: n => run(n, was ?? {}) };
}

// ---- what is worn, as points and triangles
const ARM = /^(lowerArm|elbow|hand|finger|thumb|cuff)/, HAND = /^(hand|finger|thumb)/, HAIR = /^(hair|front|flow|braid|scalp|inner|sidehair|fronthair|hairline|bangs)$/, HEAD = /^(face|ear|flat|slit|halo|glow|ink|hem|underhem|gloss|metal|gold|silver|stroke|leather|strap|lace|button|badge|toy|wing|tape|ribbon|bow|bag|pink|sprout|bloom|legvine|legbloom)/, OWN_SKIN = /^(body|skin|hands?|leg|net|neck)$/;
const LOOSE = /^(wing|tail|head|ext|ear|hair)/;                              // what is worn on the head or hangs behind is no cover
const CELL = 0.03, FAR = 0.09;
export function gather(her) {
  const list = []; her.group.traverse(m => { if (!m.isSkinnedMesh || !m.visible || !m.geometry.index?.count || m.material.side === THREE.BackSide || HEAD.test(m.name) || m.material.transparent || her.closet.meshesOf('back').includes(m)) return; list.push(m); });
  const bones = list[0].skeleton.bones, out = [];
  for (const mesh of list) {
    const { position: p, skinIndex: j, skinWeight: w } = mesh.geometry.attributes, idx = mesh.geometry.index.array, used = [...new Set(idx)], to = new Map(used.map((v, i) => [v, i])), n = used.length, pos = new Float32Array(n * 3), J = new Uint16Array(n * 4), W = new Float32Array(n * 4), main = new Uint16Array(n);
    used.forEach((v, i) => { let most = -1, sum = 0; for (let c = 0; c < 3; c++) pos[i * 3 + c] = p.getComponent(v, c); for (let c = 0; c < 4; c++) { const a = w.getComponent(v, c); J[i * 4 + c] = j.getComponent(v, c); W[i * 4 + c] = a; sum += a; if (a > most) { most = a; main[i] = J[i * 4 + c]; } } for (let c = 0; c < 4; c++) W[i * 4 + c] /= sum || 1; });
    const { userData: u } = mesh; const { fix } = mesh.geometry.attributes, joined = fix && her.motion?.shoulder?.on ? her.motion.shoulder : null;      // joined shoulders: what their cloth has to move in this pose
    out.push({ mesh, name: mesh.name, n, bind: pos, more: joined && ((i, v) => joined.added(fix, used[i], v)), J, W, main, used, idx: Uint32Array.from(idx, v => to.get(v)), far: (u.far ?? u.look?.push ?? u.look?.sink ?? 0) + (u.deep?.value ?? 0), hair: HAIR.test(mesh.name) && !u.slot, skin: OWN_SKIN.test(mesh.name) && !u.slot || !!u.zone || !!u.skin });
  }
  return { parts: out, bones, skeleton: list[0].skeleton, flat: () => her.motion.palms?.flat ?? 0 };
}
const mat = new THREE.Matrix4();
export function placed({ parts, bones, skeleton, flat }) {                          // where all points are now, sleeves and palms on a lap pressed flat as they are drawn
  const now = flat?.() ?? 0;
  const M = bones.map((b, i) => mat.multiplyMatrices(b.matrixWorld, skeleton.boneInverses[i]).elements.slice());
  return parts.map(({ n, bind, more, J, W, mesh, used }) => { const P = new Float32Array(n * 3), add = V(), press = now && mesh.geometry.attributes.pressed, k0 = PRESSED * now; for (let i = 0; i < n; i++) { add.set(0, 0, 0); more?.(i, add); let x = bind[i * 3] + add.x, y = bind[i * 3 + 1] + add.y, z = bind[i * 3 + 2] + add.z; if (press) { const o = used[i]; x += press.getX(o) * k0; y += press.getY(o) * k0; z += press.getZ(o) * k0; } let a = 0, b = 0, c = 0; for (let k = i * 4; k < i * 4 + 4; k++) { const w = W[k]; if (!w) continue; const m = M[J[k]]; a += w * (m[0] * x + m[4] * y + m[8] * z + m[12]); b += w * (m[1] * x + m[5] * y + m[9] * z + m[13]); c += w * (m[2] * x + m[6] * y + m[10] * z + m[14]); } P[i * 3] = a; P[i * 3 + 1] = b; P[i * 3 + 2] = c; } return P; });
}
// Triangles by the boxes of space they touch. near() finds the closest one that a test allows: { d: signed distance, over its outer side positive, tri }.
export function grid(tris) {                                                       // tris: { count, at: Float32Array(9 each) }
  const { count, at } = tris, map = new Map(), key = (x, y, z) => (x + 512) * 1048576 + (y + 512) * 1024 + z + 512, f = v => Math.floor(v / CELL), nor = new Float32Array(count * 3), seen = new Uint32Array(count); let turn = 0;
  for (let t = 0; t < count; t++) { const o = t * 9, ax = at[o + 3] - at[o], ay = at[o + 4] - at[o + 1], az = at[o + 5] - at[o + 2], bx = at[o + 6] - at[o], by = at[o + 7] - at[o + 1], bz = at[o + 8] - at[o + 2], nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, l = Math.hypot(nx, ny, nz); if (l < 1e-10) continue; nor[t * 3] = nx / l; nor[t * 3 + 1] = ny / l; nor[t * 3 + 2] = nz / l;
    const lo = c => f(Math.min(at[o + c], at[o + 3 + c], at[o + 6 + c])), hi = c => f(Math.max(at[o + c], at[o + 3 + c], at[o + 6 + c])); for (let x = lo(0); x <= hi(0); x++) for (let y = lo(1); y <= hi(1); y++) for (let z = lo(2); z <= hi(2); z++) { const k = key(x, y, z), l = map.get(k); if (l) l.push(t); else map.set(k, [t]); } }
  const tri = new THREE.Triangle(), p = V(), q = V(), a = V(), b = V(), c = V();
  function near(x, y, z, far, ok) {
    p.set(x, y, z); turn++; const X = f(x), Y = f(y), Z = f(z), rings = Math.ceil(far / CELL); let best = far, at1 = -1, d = 0;
    for (let r = 0; r <= rings && (r - 1) * CELL < best; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (let k = -r; k <= r; k += Math.abs(i) === r || Math.abs(j) === r ? 1 : 2 * r || 1) { const l = map.get(key(X + i, Y + j, Z + k)); if (!l) continue; for (const t of l) { if (seen[t] === turn) continue; seen[t] = turn; const o = t * 9, high = (x - at[o]) * nor[t * 3] + (y - at[o + 1]) * nor[t * 3 + 1] + (z - at[o + 2]) * nor[t * 3 + 2]; if (Math.abs(high) >= best || !ok(t)) continue; tri.a.fromArray(at, o); tri.b.fromArray(at, o + 3); tri.c.fromArray(at, o + 6); tri.closestPointToPoint(p, q); const l = q.distanceTo(p); if (l < best) { best = l; at1 = t; d = Math.abs(high) > 0.6 * l ? Math.sign(high) * l : 0; } } }      // beside an edge is neither in nor out
    return at1 < 0 ? null : { d, t: at1 };
  }
  // Whether something is hit from its inner side when looking from a point: so there is cloth or body on that side too, and the point lies within.
  const ray = new THREE.Ray(), hit = V();
  function shut(x, y, z, dx, dy, dz, far, ok) {
    ray.origin.set(x, y, z); ray.direction.set(dx, dy, dz); turn++; for (let r = 0; r <= far; r += CELL / 2) { const l = map.get(key(f(x + dx * r), f(y + dy * r), f(z + dz * r))); if (!l) continue; for (const t of l) { if (seen[t] === turn) continue; seen[t] = turn; if (nor[t * 3] * dx + nor[t * 3 + 1] * dy + nor[t * 3 + 2] * dz <= 0 || !ok(t)) continue; const o = t * 9; tri.a.fromArray(at, o); tri.b.fromArray(at, o + 3); tri.c.fromArray(at, o + 6); if (ray.intersectTriangle(tri.a, tri.b, tri.c, false, hit)) return true; } }
    return false;
  }
  // The same as near, for a point that may have gone inside: how deep, or null.
  const within = (x, y, z, far, ok) => { const r = near(x, y, z, far, ok); if (!r || r.d > -0.001) return null; const o = r.t * 3; a.set(nor[o], nor[o + 1], nor[o + 2]); if (!shut(x, y, z, -a.x, -a.y, -a.z, 0.45, ok)) return null;
    b.set(a.y, a.z, a.x).cross(a).normalize(); c.crossVectors(a, b); let n = 0; for (const e of [b, c]) for (const f of [1, -1]) if (shut(x, y, z, e.x * f, e.y * f, e.z * f, 0.45, ok)) n++; return n > 2 ? r : null; };      // a skirt is open below, so one side may be
  return { near, within, shut, nor };
}
// All cloth as one list of triangles. in: the ones that face the body, such as linings, are left out.
export function surface(body, P, keep) {
  const { parts } = body; let count = 0; parts.forEach((q, i) => { if (!q.hair) count += (keep?.[i]?.length ?? q.idx.length / 3); }); const at = new Float32Array(count * 9), part = new Uint16Array(count), bone = new Uint16Array(count), from = new Uint32Array(count); let o = 0;
  parts.forEach((q, i) => { if (q.hair) return; const n = keep?.[i]?.length ?? q.idx.length / 3; for (let k = 0; k < n; k++) { const t = keep?.[i] ? keep[i][k] : k; for (let c = 0; c < 3; c++) { const v = q.idx[t * 3 + c]; at[o * 9 + c * 3] = P[i][v * 3]; at[o * 9 + c * 3 + 1] = P[i][v * 3 + 1]; at[o * 9 + c * 3 + 2] = P[i][v * 3 + 2]; } part[o] = i; from[o] = t; bone[o++] = q.main[q.idx[t * 3]]; } });
  return { count, at, part, bone, from };
}
const SEGMENTS = [['hips', 'spine'], ['spine', 'chest'], ['chest', 'neck'], ['neck', 'head'], ...['L', 'R'].flatMap(s => [['upperArm' + s, 'lowerArm' + s], ['lowerArm' + s, 'hand' + s], ['upperLeg' + s, 'lowerLeg' + s], ['lowerLeg' + s, 'foot' + s]])];
// Looks once at the pose they were modelled in: which triangles face outwards, and what covers each point.
export function study(her) {
  const body = gather(her), rest = body.parts.map(q => q.bind), inv = body.skeleton.boneInverses, at = {}; body.bones.forEach((b, i) => { at[b.name] = V().setFromMatrixPosition(mat.copy(inv[i]).invert()); });
  const lines = SEGMENTS.filter(([a, b]) => at[a] && at[b]).map(([a, b]) => new THREE.Line3(at[a], at[b])), all = surface(body, rest), { nor } = grid(all), c = V(), q = V(), best = V(), keep = body.parts.map(q => q.hair ? null : []);
  for (let t = 0; t < all.count; t++) { if (LOOSE.test(body.bones[all.bone[t]].name)) continue; const o = t * 9; c.set((all.at[o] + all.at[o + 3] + all.at[o + 6]) / 3, (all.at[o + 1] + all.at[o + 4] + all.at[o + 7]) / 3, (all.at[o + 2] + all.at[o + 5] + all.at[o + 8]) / 3); let d = 9; for (const l of lines) { l.closestPointToPoint(c, true, q); const e = q.distanceTo(c); if (e < d) { d = e; best.copy(q); } } c.sub(best).normalize(); if (c.x * nor[t * 3] + c.y * nor[t * 3 + 1] + c.z * nor[t * 3 + 2] > -0.2) keep[all.part[t]].push(all.from[t]); }
  const out = surface(body, rest, keep), g = grid(out), names = body.bones.map(b => b.name.replace(/_(half|swing|mid)$/, '')), side = names.map(n => /L\d*$/.test(n) ? 1 : /R\d*$/.test(n) ? 2 : 0), arm = names.map(n => /^(upperArm|lowerArm|elbow|hand|finger|thumb|cuff|shoulder)/.test(n)), fore = names.map(n => ARM.test(n)), hand = names.map(n => HAND.test(n)), same = (a, b) => arm[a] === arm[b] && (!arm[a] || fore[a] === fore[b]) && (!side[a] || !side[b] || side[a] === side[b]);      // an arm doesn't cover the trunk, nor one leg the other; and a bent arm may well leave a wide sleeve
  body.parts.forEach((q, i) => {                                             // over: which part covers a point (+1), 0 for none
    q.over = new Uint16Array(q.n); q.inside = new Float32Array(q.n); const P = rest[i];
    for (let v = 0; v < q.n; v++) { const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2]; if (q.hair) { const r = g.near(x, y, z, 0.04, () => true); q.inside[v] = r && r.d < 0 ? -r.d : 0; continue; } if (!q.skin || hand[q.main[v]] || LOOSE.test(names[q.main[v]])) continue; const r = g.near(x, y, z, 0.06, t => out.part[t] !== i && same(q.main[v], out.bone[t]) && !(q.skin && body.parts[out.part[t]].skin)); if (r && r.d < -0.0004) q.over[v] = out.part[r.t] + 1; }
  });
  return { body, keep, side, arm, fore, hand, names, same };
}
// How deep, as { hand, arm, hair, skin } in millimetres: the fourth deepest point, so that one stray corner says nothing. where: what goes into what.
export function measure(her, s) {
  her.group.updateMatrixWorld(true); const { body, keep, side, arm, fore, hand, names, same } = s, P = placed(body), out = surface(body, P, keep), g = grid(out), deep = { hand: [], arm: [], hair: [], skin: [] };
  if (P.some(p => !Number.isFinite(p[0]))) throw new Error('nowhere: the pose gives no numbers');
  body.parts.forEach((q, i) => {
    const p = P[i], step = q.n > 900 ? 3 : 1;                                // every third point will do
    for (let v = 0; v < q.n; v += step) {
      const b = q.main[v], x = p[v * 3], y = p[v * 3 + 1], z = p[v * 3 + 2], tell = (kind, d, t) => deep[kind].push([d * 1000, q.name, names[b], body.parts[out.part[t]].name, names[out.bone[t]]]);
      if (q.hair) { if (q.inside[v] > 0.002) continue; const r = g.within(x, y, z, FAR, () => true); if (r) tell('hair', -r.d, r.t); continue; }
      if (fore[b]) { const r = g.within(x, y, z, FAR, t => !(arm[out.bone[t]] && side[out.bone[t]] === side[b]) && !fore[out.bone[t]]); if (r) tell(hand[b] ? 'hand' : 'arm', -r.d, r.t); }
      if (q.over[v]) { const o = q.over[v] - 1, r = g.near(x, y, z, 0.06, t => out.part[t] === o && same(b, out.bone[t])), hidden = q.far - body.parts[o].far; if (r && r.d > Math.max(0, hidden) + 0.001 && !g.shut(x, y, z, g.nor[r.t * 3], g.nor[r.t * 3 + 1], g.nor[r.t * 3 + 2], 0.3, t => out.part[t] !== i)) tell('skin', r.d - Math.max(0, hidden), r.t); }
    }
  });
  const res = {}, where = {}, many = {}; for (const k of KINDS) { deep[k].sort((a, b) => b[0] - a[0]); const w = deep[k][Math.min(3, deep[k].length - 1)]; res[k] = deep[k].length > 3 ? Math.round(w[0]) : 0; many[k] = deep[k].length; where[k] = w ? `${w[1]}/${w[2]} in ${w[3]}/${w[4]}` : ''; } return { res, where, many };
}

// All poses in one outfit: { pose: { hand, arm, hair, skin } }, the worst moment of each.
export async function outfit(p, id, names = Object.keys(POSES)) {
  if (p.who === 'lotus' && id === 'gown') p = await person('lotus', id);      // she has a figure of her own for it (src/lotus/home.js)
  if (!await p.her.wear(id)) throw new Error('no such outfit: ' + id); const s = study(p.her), all = {};
  for (const name of names) { const best = { res: {}, where: {}, many: {} }; for (const n of p.pose(name)) { if (n) p.run(n); const m = measure(p.her, s); for (const k of KINDS) if (!(best.res[k] >= m.res[k])) for (const f in best) best[f][k] = m[f][k]; } all[name] = best; }
  return all;
}
export const outfitsOf = her => [her.closet.wears, ...Object.keys(OUTFITS).filter(id => !OUTFITS[id].single && !OUTFITS[id].brought && id !== her.closet.wears)];

// Several characters at the same time, each in a process of its own.
export const everybody = async (people, out = 'all', pose = 'all') => Object.fromEntries(await Promise.all(people.map(w => new Promise((ok, no) => { let got; const c = spawn(process.execPath, [fileURLToPath(import.meta.url), w, out, pose, '--part'], { stdio: ['inherit', 'inherit', 'inherit', 'ipc'] }); c.on('message', m => { got = m; }); c.on('exit', n => got ? ok([w, got]) : no(new Error(`${w}: ${n}`))); }))));
// The known state: { who: { outfit: { pose: [hand, arm, hair, skin] } } }. What is measured now replaces what was there, the rest stays.
export const known = () => { try { return JSON.parse(readFileSync(FILE)); } catch { return {}; } };
function save(all) {
  const was = known(); for (const w in all) for (const o in all[w]) for (const n in all[w][o]) ((was[w] ??= {})[o] ??= {})[n] = KINDS.map(k => all[w][o][n].res[k]);
  writeFileSync(FILE, '{\n' + Object.entries(was).map(([w, l]) => `${JSON.stringify(w)}: {\n` + Object.entries(l).map(([o, q]) => ` ${JSON.stringify(o)}: ${JSON.stringify(q)}`).join(',\n') + '\n}').join(',\n') + '\n}\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), flags = args.filter(a => a.startsWith('--')), [who = 'all', out = 'all', pose = 'all'] = args.filter(a => !a.startsWith('--')), names = pose === 'all' ? undefined : pose.split(','), people = who === 'all' ? Object.keys(MAKE) : who.split(',');
  if (flags.includes('--part')) { const p = await person(who), all = {}; for (const id of out === 'all' ? outfitsOf(p.her) : out.split(',')) all[id] = await outfit(p, id, names); process.send(all, () => process.exit(0)); }
  else {
    const t0 = Date.now(), all = await everybody(people, out, pose);
    const rows = []; for (const w in all) for (const o in all[w]) for (const n in all[w][o]) { const { res, where, many } = all[w][o][n]; for (const k of KINDS) if (res[k]) rows.push([res[k], k, w, o, n, where[k], many[k]]); }
    const cases = Object.values(all).reduce((s, o) => s + Object.values(o).reduce((a, q) => a + Object.keys(q).length, 0), 0), mid = l => l.sort((a, b) => a - b)[Math.floor(l.length / 2)] ?? 0;
    console.log(`${cases} cases in ${Math.round((Date.now() - t0) / 1000)} s\nkind   over 10 mm  over 20 mm  over 40 mm  middle of those that touch`); for (const k of KINDS) { const l = rows.filter(r => r[1] === k).map(r => r[0]); console.log(k.padEnd(6), ...[10, 20, 40].map(n => String(l.filter(v => v > n).length).padStart(10)), ' ', mid(l) + ' mm'); }
    const top = +(flags.find(f => f.startsWith('--top='))?.slice(6) ?? 20); for (const k of KINDS) { console.log('\n' + k); for (const r of rows.filter(r => r[1] === k).sort((a, b) => b[0] - a[0]).slice(0, top)) console.log(String(r[0]).padStart(4), 'mm', r.slice(2, 5).join(' ').padEnd(38), r[5], `(${r[6]} points)`); }
    if (flags.includes('--save')) { save(all); console.log('saved'); }
  }
}
