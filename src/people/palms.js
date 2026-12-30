// 坐著的時候，手真的放在腿上：看清楚手下面是什麼，手掌貼上去，手指再彎下來。
// Hands that lie on a lap instead of floating over it. Once somebody sits, what is drawn between their hips and knees is read as a map of heights: thighs, trousers, a skirt, whatever is worn.
// Then each palm is laid on it, turned the way the cloth slopes there, and from then on it stays on that spot while the body breathes and looks about. It asks only what is drawn, so it goes on working when
// legs get thicker, clothes change or the pose under it becomes another one.
//
//   const palms = motion.palms = createPalms(motion, { meshes, names });     meshes(): what is worn now. names(mesh): which joint each of its bones belongs to
//   palms.update(seat, dt, still)       every picture, before the arms. still: the legs have arrived
//   palms.on(s)                         how much this hand lies on something, 0 to 1
//   palms.spot(s)                       where its wrist is then, seen from the figure, and palms.turned(s) which way the hand is turned
//   palms.far(s)                        (x, y, z) => how far a point is from what lies under this hand, for the fingers (src/life/grip.js)
//   palms.forget()                      other clothes
import * as THREE from 'three';
import { clamp, glide, D } from '../maths.js';
import { FREE, WAYS } from './guard.js';

// 可以改：TRY 是手可以往膝蓋（正）或往腰（負）移多少來找更貼的地方（大腿長度的幾分之幾），LAND 是手放下去要幾秒，ROOM 是皮膚離布多遠（公尺），ROUGH 是還沒看清楚時先猜低多少（公尺），TILT 是寬袖口把手墊高的時候，手腕最多抬幾度，SOFT 是寬袖口可以被壓扁多少（公尺），END 是袖口最多把手墊高多少（公尺），EARLY 是手快放下時提早幾公尺張開手指，OVER 是疊在上面的左手往左幾公尺，剛好蓋着右手的手指。
const TRY = [0, 0.05, -0.05, -0.1, 0.1, 0.15, 0.2], LAND = 0.45, ROOM = 0.006, ROUGH = 0.01, TILT = 24, SOFT = 0, END = 0.012, EARLY = 0.04, OVER = 0.045;
// How fine the map is, in metres, how far it reaches to the sides, back and ahead of the hips, and how many points are looked at in one picture.
const CELL = 0.01, SIDE = 0.34, BACK = 0.06, AHEAD = 0.66, EACH = 1500, NONE = -9;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), SIDES = [['L', 1], ['R', -1]], SKIN = /^(body|hands?|skin|gloves?)$/, ARMS = /^(shoulder|upperArm|lowerArm|elbow|hand|finger|thumb|cuff|chest)/, LINES = /^(ink|hem|underhem|halo|glow|wing)$/;

export function createPalms(motion, { meshes, names }) {
  const { rig: { group, bones, at }, manner: M, size } = motion, cell = CELL * size, cols = Math.round(2 * SIDE / CELL) + 1, rows = Math.round((BACK + AHEAD) / CELL) + 1, v = V(), into = new THREE.Matrix4(), m = new THREE.Matrix4();
  const side = () => ({ on: 0, to: 0, held: 0, map: null, at: V(), turned: new THREE.Quaternion(), goal: V(), turn: new THREE.Quaternion() }), hands = { L: side(), R: side() }, kept = new Map(); let reading = null, key = '', done = false, rested = 0;

  // The heights, row by row from behind the hips to beyond the knees. A cell nothing covers is NONE.
  const blank = () => new Float32Array(rows * cols).fill(NONE), col = x => (x / size + SIDE) / CELL, row = z => ((z - at.hips.z) / size + BACK) / CELL;
  function triangle(map, a, b, c) {
    const x0 = Math.max(0, Math.ceil(col(Math.min(a.x, b.x, c.x)))), x1 = Math.min(cols - 1, Math.floor(col(Math.max(a.x, b.x, c.x)))), z0 = Math.max(0, Math.ceil(row(Math.min(a.z, b.z, c.z)))), z1 = Math.min(rows - 1, Math.floor(row(Math.max(a.z, b.z, c.z)))); if (x0 > x1 || z0 > z1) return;
    const ax = col(a.x), az = row(a.z), bx = col(b.x), bz = row(b.z), cx = col(c.x), cz = row(c.z), d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(d) < 1e-9) return;
    for (let r = z0; r <= z1; r++) for (let q = x0; q <= x1; q++) { const u = ((bz - cz) * (q - cx) + (cx - bx) * (r - cz)) / d, w = ((cz - az) * (q - cx) + (ax - cx) * (r - cz)) / d; if (u < -1e-6 || w < -1e-6 || u + w > 1 + 1e-6) continue; const y = u * a.y + w * b.y + (1 - u - w) * c.y, k = r * cols + q; if (y > map[k]) map[k] = y; }
  }
  // Every mesh, some points a picture. want(name): whether a point that follows this joint counts.
  function* read(map, want) {
    let spent = 0; for (const mesh of meshes()) {
      if (!mesh.isSkinnedMesh || !mesh.visible || LINES.test(mesh.name) || mesh.material.side === THREE.BackSide || mesh.material.transparent || !mesh.geometry.index) continue;
      const { skinIndex: J, skinWeight: W } = mesh.geometry.attributes, home = names(mesh).map(n => !!n && want(n)), ix = mesh.geometry.index.array, main = i => { let b = 0; for (let c = 1; c < 4; c++) if (W.getComponent(i, c) > W.getComponent(i, b)) b = c; return home[J.getComponent(i, b)]; }, spots = new Map();
      if (!home.some(Boolean)) continue; const spot = i => { let p = spots.get(i); if (!p) { spots.set(i, p = mesh.getVertexPosition(i, V()).applyMatrix4(m)); spent++; } return p; };
      const fresh = () => m.multiplyMatrices(into.copy(group.matrixWorld).invert(), mesh.matrixWorld); fresh();
      for (let i = 0; i < ix.length; i += 3) { if (!main(ix[i]) || !main(ix[i + 1]) || !main(ix[i + 2])) continue; triangle(map, spot(ix[i]), spot(ix[i + 1]), spot(ix[i + 2])); if (spent > EACH) { spent = 0; yield; fresh(); } }
    }
  }
  // How high it is at x, z, and where the map ends, far below.
  function high(map, x, z) { const c = clamp(col(x), 0, cols - 1.001), r = clamp(row(z), 0, rows - 1.001), i = c | 0, k = r | 0, p = c - i, q = r - k, n = k * cols + i; const a = map[n], b = map[n + 1], d = map[n + cols], e = map[n + cols + 1]; return Math.min(a, b, d, e) < -1 ? Math.max(a, b, d, e) : (a * (1 - p) + b * p) * (1 - q) + (d * (1 - p) + e * p) * q; }

  // The skin of a palm down to the wrist, glove and all, as seen from the wrist.
  const skins = {}; function skinOf(s, back, moves, d) {
    const key = s + moves; if (skins[key]) return skins[key]; const all = [], cuffs = [], ends = [], low = 'lowerArm' + s, name = 'hand' + s, mine = new RegExp(moves ? `^(hand|finger).*${s}$` : `^(hand|finger|thumb).*${s}$`), end = moves ? 0.09 * size : 1;      // fingers that can bend see to themselves beyond the knuckles (grip.js), and up to there they are taken as straight
    for (const mesh of meshes()) { const home = names(mesh), k = home.indexOf(name); if (k < 0 || !mesh.isSkinnedMesh || !mesh.visible || LINES.test(mesh.name) || mesh.material.side === THREE.BackSide) continue; const cuff = !SKIN.test(mesh.name); const { position: P, skinIndex: J, skinWeight: W } = mesh.geometry.attributes; for (let i = 0; i < P.count; i++) { let much = 0, arm = 0; for (let c = 0; c < 4; c++) if (mine.test(home[J.getComponent(i, c)] ?? '')) much += W.getComponent(i, c); else if (home[J.getComponent(i, c)] === low) arm += W.getComponent(i, c); const p = V().fromBufferAttribute(P, i).sub(at[name]); if (much > 0.5 && p.dot(back) < 0 && p.y < 0.01 * size && p.dot(d) < end) (cuff ? cuffs : all).push(moves && p.dot(d) > 0.05 * size ? p.addScaledVector(back, Math.max(0, -0.02 * size - p.dot(back))) : p); else if (cuff && arm + much > 0.9 && p.dot(back) < 0 && p.dot(d) > -0.02 * size) ends.push(p); } }
    const few = (l, n) => l.filter((_, i) => i % Math.ceil(l.length / n) === 0); if (!all.length) for (const a of [0, 0.5, 1]) all.push(V(0, -0.085 * a * size).addScaledVector(back, -0.013 * size));
    return skins[key] = [few(all, 260), few(cuffs, 120), few(ends, 80)];
  }
  // Lays one hand down: over its thigh, or further in, with the fingers turned inwards by some degrees. The usual place is not always a good one, as where a hem ends right behind the wrist.
  // So some places before and after it are tried, and the one where the palm lies closest counts. The one on top follows the one beneath, and the left one stays about level with the right.
  function lay(s, j, map, inward, bones) {
    const h = hands[s], paired = inward > 0.5; let least = Infinity, best = null; for (const by of paired && j > 0 ? [shift] : TRY) { const cost = put(s, j, map, inward, by, bones) + (Math.abs(by) * 0.1 + (j > 0 ? Math.abs(by - shift) * 0.3 : 0)) * size; if (cost < least) { least = cost; best = [h.goal.clone(), h.turn.clone(), h.held]; if (j < 0) shift = by; } }
    if (!best) return false; h.goal.copy(best[0]); h.turn.copy(best[1]); h.held = best[2]; return true;
  }
  // One place: how far the palm is from the cloth there on average, in metres, and Infinity where nothing is.
  let shift = 0;
  const n = V(0, 1, 0), along = V(), across = V(), spotOf = { hip: V(), knee: V() }, box = new THREE.Matrix4(), hand4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  function put(s, j, map, inward, by, bones = motion.rig.bones, tilt = 0) {
    const h = hands[s], f = motion.rig.fingers?.sides[s], [d, , back] = f?.palm ?? [V(0, -1, 0), null, V(j, 0, 0)], long = 0.085 * size;
    bones.hips.updateMatrix(); spotOf.hip.copy(bones['upperLeg' + s].position).applyMatrix4(bones.hips.matrix); spotOf.knee.copy(bones['lowerLeg' + s].position).applyQuaternion(bones['upperLeg' + s].quaternion).add(bones['upperLeg' + s].position).applyMatrix4(bones.hips.matrix);
    const apart = inward !== M.lapIn, uneven = j * M.lapUneven, mid = V().lerpVectors(spotOf.hip, spotOf.knee, M.lapAlong + uneven + (apart ? 0.1 : 0) + by); mid.x *= 1 - inward; const yaw = -j * (apart ? 16 : M.lapTurn - 60 * uneven) * D; mid.x += j * (M.lapSide + (inward > 0.5 && j > 0 ? OVER : 0)) * size;
    // The slope under the palm: a plane through what is there.
    let sx = 0, sz = 0, sy = 0, k = 0; const pts = []; for (let a = -2; a <= 4; a++) for (let b = -2; b <= 2; b++) { const u = a * 0.021 * size, w = b * 0.016 * size, x = mid.x + Math.sin(yaw) * u + Math.cos(yaw) * w, z = mid.z + Math.cos(yaw) * u - Math.sin(yaw) * w, y = high(map, x, z); if (y > -1) { pts.push([x, y, z]); sx += x; sy += y; sz += z; k++; } } if (k < 16) return Infinity;
    sx /= k; sy /= k; sz /= k; let xx = 1e-6, zz = 1e-6, xz = 0, xy = 0, zy = 0; for (const [x, y, z] of pts) { xx += (x - sx) ** 2; zz += (z - sz) ** 2; xz += (x - sx) * (z - sz); xy += (x - sx) * (y - sy); zy += (z - sz) * (y - sy); }
    const e = xx * zz - xz * xz, gx = clamp((xy * zz - zy * xz) / e, -0.35, 0.35), gz = clamp((zy * xx - xy * xz) / e, -0.6, 0.6); n.set(-gx, 1, -gz).normalize();
    along.set(Math.sin(yaw), 0, Math.cos(yaw)).addScaledVector(n, -along.dot(n)).normalize();
    if (tilt > 0) { v.copy(n); n.addScaledVector(along, tilt).normalize(); along.addScaledVector(v, -tilt).normalize(); }
    box.makeBasis(along, across.crossVectors(n, along), n); hand4.makeBasis(d, across.crossVectors(back, d), back); h.turn.setFromRotationMatrix(box).multiply(q.setFromRotationMatrix(hand4).invert());
    // Then as low as its skin allows.
    const [skin, cuffs, ends] = skinOf(s, back, !!f, d), x = mid.x - along.x * long * 0.62, z = mid.z - along.z * long * 0.62, up = [];
    for (const a of skin) { v.copy(a).applyQuaternion(h.turn); const y = high(map, x + v.x, z + v.z); if (y > -1) up.push(y - v.y - Math.max(0, a.dot(d) - long) * 0.12); }
    const flat = up.length; for (const a of cuffs) { v.copy(a).applyQuaternion(h.turn); const y = high(map, x + v.x, z + v.z); if (y > -1) up.push(y - v.y - SOFT * size); }      // a wide cuff that goes with the hand is pressed flat a little, and holds the hand up beyond that
    if (flat) { const most = Math.max(...up.slice(0, flat)) + END * size; for (const a of ends) { v.copy(a).applyQuaternion(h.turn); const y = high(map, x + v.x, z + v.z); if (y > -1) up.push(Math.min(most, y - v.y - SOFT * size)); } }      // the end of a sleeve, too, but one that hangs far down lies on the lap
    if (!up.length) return Infinity;      // fingers can bend up a little themselves
    const top = Math.max(...up); h.held = top - Math.max(...up.slice(0, flat));
    // A wide cuff holds the hand up. Then the wrist is up and the fingers reach down.
    if (h.held > 0.004 * size && !tilt) return put(s, j, map, inward, by, bones, Math.min(h.held / long / 1.3, Math.tan(TILT * D)));
    h.goal.set(x, top + ROOM * size, z); h.map = map; let gap = 0; for (let i = 0; i < flat; i++) gap += Math.min(0.05 * size, top - up[i]) / flat;
    // The sleeve behind the wrist comes down at a slant. What it would go through counts, too.
    for (const back of [0.03, 0.07]) { const y = high(map, x - along.x * back * size, z - along.z * back * size); if (y > -1) gap += 0.6 * Math.max(0, y + (motion.guard?.sleeve[s] ?? 0) * 0.8 - h.goal.y - back * 0.7 * size); }
    return gap + 0.5 * Math.max(0, h.held) + 0.08 * size * Math.max(0, Math.hypot(gx, 1.5 * gz) - 0.35);      // and nobody rests a hand on a steep fold
  }
  // The one that lies on the other has that hand under it.
  function* both(map) {
    // Between knees that are apart there is nothing to lie on: then each has its own thigh.
    let inward = M.lapIn > 0.5 && !bridged(map) ? 0 : M.lapIn; hands.R.to = lay('R', -1, map, inward) ? 1 : 0;
    if (inward > 0.5 && wideCuff()) { inward = 0; hands.R.to = lay('R', -1, map, 0) ? 1 : 0; } if (inward < 0.5) hands.L.to = lay('L', 1, map, inward) ? 1 : 0;
    else { for (let t = 0; t < 400 && hands.R.to && (hands.R.on < 0.99 || hands.R.at.distanceTo(hands.R.goal) > 0.002); t++) yield; for (let t = 0; t < 12; t++) yield; const higher = map.slice(); yield* read(higher, n => /^(hand|finger|thumb|cuff)\w*R$/.test(n)); hands.L.to = lay('L', 1, higher, inward) ? 1 : 0; }
    kept.set(key, [map, copy(hands.L), copy(hands.R)]);
  }
  // Before anything was read: thighs as thick as guard.js measured them, on somebody who sits there already (sitting.js asks its own figure). So the hands come down about right the first time, too.
  function guess(rig) {
    const { guard } = motion; if (!guard) return null; const map = blank(), hip = new THREE.Matrix4(); rig.bones.hips.updateMatrix();
    for (const t of guard.tubes) if (t.bent) {
      const b = rig.bones[t.name]; b.updateMatrix(); hip.multiplyMatrices(rig.bones.hips.matrix, b.matrix); const rounds = t.bent.length / WAYS, ring = []; for (let r = 0; r < rounds; r++) for (let i = 0; i < WAYS; i++) { const a = i / WAYS * Math.PI * 2, w = Math.max(0, t.bent[r * WAYS + i] - ROUGH * size); ring.push(V(Math.sin(a) * w, 0, Math.cos(a) * w).addScaledVector(t.axis, t.along(r)).applyMatrix4(hip)); }
      for (let r = 1; r < rounds; r++) for (let i = 0; i < WAYS; i++) { const k = (i + 1) % WAYS, a = ring[(r - 1) * WAYS + i], c = ring[(r - 1) * WAYS + k], d = ring[r * WAYS + i], e = ring[r * WAYS + k]; triangle(map, a, c, d); triangle(map, c, e, d); }
    }
    let inward = M.lapIn > 0.5 && !bridged(map, rig) ? 0 : M.lapIn; if (inward > 0.5) { lay('R', -1, map, inward, rig.bones); if (wideCuff()) inward = 0; } for (const [s, j] of [...SIDES].reverse()) hands[s].to = lay(s, j, map, inward, rig.bones) ? 1 : 0; if (inward > 0.5) hands.L.goal.y += 0.022 * size; return [map, copy(hands.L), copy(hands.R)];
  }
  const wideCuff = () => hands.R.held > 0.015 * size;      // two such sleeves don't fit on top of each other
  const bridged = (map, { group, bones } = motion.rig) => { const [a, b] = ['upperLegL', 'lowerLegL'].map(n => { bones[n].updateWorldMatrix(true, false); return V().setFromMatrixPosition(bones[n].matrixWorld).applyMatrix4(into.copy(group.matrixWorld).invert()); }), p = a.lerp(b, M.lapAlong), own = high(map, p.x, p.z); for (let k = -3; k <= 3; k++) if (high(map, 0, p.z + k * 0.012 * size) < own - 0.03 * size) return false; return true; };
  const keyOf = seat => `${seat.pose}${seat.h.toFixed(2)}${!!motion.rig.fingers}`, copy = h => ({ to: h.to, map: h.map, goal: h.goal.clone(), turn: h.turn.clone() }), take = (h, k) => { h.to = k.to; h.map = k.map; h.goal.copy(k.goal); h.turn.copy(k.turn); };
  function* look() { const map = blank(); yield* read(map, n => !ARMS.test(n) && !FREE.test(n) || /^skirt/.test(n)); yield* both(map); }

  return {
    update(seat, dt, still) {
      const fits = seat && (seat.pose === 'sit' || seat.pose === 'kneel') && !seat.up;
      if (!fits) { reading = null; key = ''; done = false; for (const s of 'LR') { hands[s].to = 0; if (!seat) hands[s].on = 0; } }
      else { const now = keyOf(seat); if (now !== key) { key = now; done = false; reading = null; const old = kept.get(key); if (old) { take(hands.L, old[1]); take(hands.R, old[2]); done = true; } }
        if (still && !done) { reading ??= look(); if (reading.next().done) { reading = null; done = true; } } }
      const e = 1 - Math.exp(-dt * 9); for (const s of 'LR') { const h = hands[s]; if (h.on === 0) { h.at.copy(h.goal); h.turned.copy(h.turn); } else if (h.to) { h.at.lerp(h.goal, e); h.turned.slerp(h.turn, e); } h.on = h.to > h.on ? Math.min(h.to, h.on + dt / LAND) : Math.max(h.to, h.on - dt / LAND); }
      rested = done && still && ['L', 'R'].every(s => hands[s].on === hands[s].to && hands[s].at.distanceTo(hands[s].goal) < 0.0015 * size) ? rested + dt : 0;
    },
    // The same for the figure nobody sees that tells where somebody will end up (sitting.js): lying there already, if this seat is known.
    known(seat, rig) {
      const k = kept.get(keyOf(seat)) ?? guess(rig); if (!k) return null; const [, L, R] = k;
      if (!seat.up) for (const [h, o] of [[hands.L, L], [hands.R, R]]) { take(h, o); h.at.copy(o.goal); h.turned.copy(o.turn); }
      const of = s => s === 'L' ? L : R; return { update() {}, on: s => of(s).to, spot: s => of(s).goal, turned: s => of(s).turn };
    },
    on: s => glide(hands[s].on), spot: s => hands[s].at, turned: s => hands[s].turned,
    // Another function whenever the map is another one, so that the fingers look again then. coming: on its way down, a hand opens its fingers a little before it touches.
    far(s, coming = false) { const h = hands[s], { map } = h; if (!h.far || h.of !== map) { h.of = map; const to = up => map ? (x, y, z) => (y - high(map, x, z)) * 0.92 - ROOM - up : () => 1; h.far = [to(0), to(EARLY * size)]; } return h.far[+coming]; },
    forget() { kept.clear(); for (const k in skins) delete skins[k]; key = ''; done = false; reading = null; },
    // Whether they have come to rest and the fingers have followed, for tests and pictures.
    get settled() { return rested > 0.8; },
  };
}
