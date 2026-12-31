// 睡覺時蓋被子：躺下時被子退到腳邊，再拉上來蓋到脖子下面；起來時退回去。
// The blankets of the beds. While nobody lies there a blanket is a part of the room like any other (Shapes.cover) and costs nothing. When somebody lies down it is
// swapped for a cloth (src/cloth.js) in the same colours and the same light: pushed down to the foot, laid over the body once, pulled up to the neck. Then it lies still.
//
//   const covers = createCovers({ scene, rooms })      rooms: from createRooms(), each with r.room
//   covers.update(dt, player, people)                  people: [{ rest: { seat, share, up }, who, bare }]   who: their figure or home, with motion and maybe her.springs. bare: they want it folded back at their feet
//   covers.over(seat)                                  the box round the blanket of the bed under this seat, or null
//   covers.detail(level)                               fewer threads on 'low'
import * as THREE from 'three';
import { createCloth, createRelief, THICK } from './cloth.js';
import { smooth, clamp } from './maths.js';
import { FLOOR_Y } from './layout.js';

// 可以改：被子拉到脖子下面多少（公尺）；拉上來和退回去要幾秒；退到腳邊時還蓋着床尾多少（公尺）。
export const BELOW = 0.05, PULL = 1.3, PUSH = 0.35, OPEN = 0.1;
const BACK = 0.9;                                    // seconds it takes when somebody who goes on lying there folds it back
const FAR = 9;                                       // metres: from there on a bed is left as it is
const READ = 1500, ROUNDS = 60, FIRST = 14;          // points of the body looked at in one picture, rounds of falling, and how many of them before it is pulled up
const STEP = { high: 0.027, medium: 0.03, low: 0.042 }, LAYER = 0.016, ROLL = 4, EDGE = 0.017;      // metres between two threads, between two layers when folded, and the rolled edge at the neck
const MARK = 0.05, PAD = 0.035;                      // how far apart the points are that are followed while somebody turns over, and how far the cloth keeps off them
const MOVED = 0.03, WATCH = ['hips', 'chest', 'upperLegL', 'upperLegR', 'lowerLegL', 'lowerLegR', 'footL', 'footR', 'lowerArmL', 'lowerArmR', 'handL', 'handR'];

const v = new THREE.Vector3();

export function createCovers({ scene, rooms }) {
  const beds = new Map(); let level = 'high';

  // The bed under this seat, in the look its room has now.
  function bedOf(seat) {
    const y = FLOOR_Y[seat.f];
    for (const r of rooms) {
      const { shapes, main } = r.room, sin = Math.sin(seat.facing), cos = Math.cos(seat.facing); if (!shapes?.covers.length) continue;
      const on = shapes.covers.filter(({ box: [lo, hi] }) => { if (lo[1] < y || lo[1] > y + 1.5) return false; return [0.2, 0.8, 1.4].some(d => { const x = seat.at[0] + sin * d, z = seat.at[1] + cos * d; return x > lo[0] - 0.2 && x < hi[0] + 0.2 && z > lo[2] - 0.2 && z < hi[2] + 0.2; }); }); if (!on.length) continue;
      let b = beds.get(on[0]); if (!b) beds.set(on[0], b = make(on, main, shapes, seat, y)); return b;
    }
    return null;
  }

  function make(pieces, main, shapes, seat, y) {
    const sin = Math.sin(seat.facing), cos = Math.cos(seat.facing), all = [[], [], []];      // along the body, across, up
    const along = (x, z) => x * sin + z * cos, across = (x, z) => x * cos - z * sin;
    for (const { box: [lo, hi] } of pieces) { for (const x of [lo[0], hi[0]]) for (const z of [lo[2], hi[2]]) { all[0].push(along(x, z)); all[1].push(across(x, z)); } all[2].push(lo[1], hi[1]); }
    const foot = Math.max(...all[0]), long = foot - Math.min(...all[0]), wide = [Math.min(...all[1]), Math.max(...all[1])], low = Math.min(...all[2]) - y, bed = pieces[0].bed - y;
    // w: from the foot towards the head. Which piece lies on top there, and its place in the pattern.
    const rows = pieces.map(p => { const a = p.box.map(q => along(q[0], q[2])), hue = shapes.groups[p.mat].col.slice(p.from * 3, p.from * 3 + 3); return { mat: p.mat, from: foot - Math.max(...a), to: foot - Math.min(...a), top: p.box[1][1] - y, hue, p }; });
    const fold = rows.find(r => r.to > long - 0.02 && r.to - r.from < 0.5 && rows.length > 1);      // the sheet turned back at the neck
    const topAt = w => { let best = null; for (const r of rows) if (w >= r.from - 0.01 && w <= r.to + 0.01 && (!best || r.top > best.top)) best = r; return best ?? rows[0]; };
    const place = (w, u, h, out, k) => { const a = foot - w; out[k] = a * sin + u * cos; out[k + 1] = h + y; out[k + 2] = a * cos - u * sin; };
    return { pieces, main, shapes, y, sin, cos, foot, long, wide, low, bed, rows, fold, topAt, place, along, across, reach: foot - along(seat.at[0], seat.at[1]) + 0.12, state: 'away', open: 1, people: [], cloth: null, mesh: null };
  }

  const meshOf = (b, mat) => b.main.children.find(m => m.name === mat);
  // The blanket in the room's own list: its corners stay, only its triangles go.
  function original(b, on) {
    for (const { mat, corners: [from, to] } of b.pieces) { const { index } = meshOf(b, mat).geometry, { idx } = b.shapes.groups[mat]; for (let i = from; i < to; i++) index.array[i] = on ? idx[i] : idx[from]; index.addUpdateRange(from, to - from); index.needsUpdate = true; }
  }

  // The light of the old blanket on a grid over the bed: every fourth thread is enough for baked light.
  function* lightOf(b) {
    const { cloth: { cols }, count } = b, refs = [], one = [0, 0, 0], own = count - ROLL;
    b.names = Object.keys(b.main.children.find(m => m.name === b.pieces[0].mat).geometry.attributes).filter(n => n === 'light' || n === 'day');
    for (const p of b.pieces) { const g = b.shapes.groups[p.mat], a = meshOf(b, p.mat).geometry.attributes; for (let i = p.from; i < p.to; i++) {
      const x = g.pos[i * 3], h = g.pos[i * 3 + 1], z = g.pos[i * 3 + 2]; if (g.nor[i * 3 + 1] < -0.3 || b.pieces.some(q => q !== p && x > q.box[0][0] + 0.02 && x < q.box[1][0] - 0.02 && h > q.box[0][1] + 0.02 && h < q.box[1][1] - 0.01 && z > q.box[0][2] + 0.02 && z < q.box[1][2] - 0.02)) continue;
      refs.push([x, h, z, a, i]);
    } }
    const R = Math.ceil((own - 1) / 4) + 1, C = Math.ceil((cols - 1) / 4) + 1, grid = new Float32Array(R * C * 8);
    for (let r = 0; r < R; r++) { if (r % 4 === 3) yield; for (let c = 0; c < C; c++) {
      const k = (Math.min(own - 1, r * 4) * cols + Math.min(cols - 1, c * 4)) * 3; b.place(b.flat[k], b.flat[k + 1], b.flat[k + 2], one, 0); let sum = 0; const o = (r * C + c) * 8;
      for (const [x, h, z, a, i] of refs) { const d = (x - one[0]) ** 2 + (z - one[2]) ** 2 + 2 * (h - one[1]) ** 2, w = 1 / (2e-4 + d * d); sum += w; b.names.forEach((n, q) => { const { array } = a[n]; for (let j = 0; j < 4; j++) grid[o + q * 4 + j] += array[i * 4 + j] * w; }); }
      for (let j = 0; j < 8; j++) grid[o + j] /= sum || 1;
    } }
    b.lit = { grid, C, of: b.pieces.map(p => meshOf(b, p.mat).geometry.attributes).map(a => [a.light, a.light.version, a.day]) };
  }
  const stale = b => b.lit.of.some(([light, version, day], i) => { const a = meshOf(b, b.pieces[i].mat).geometry.attributes; return a.light !== light || light.version !== version || a.day !== day; });

  // In small pieces, one a picture, so that nothing stutters: the old blanket lies there meanwhile.
  function* take(b) {
    const step = STEP[level] ?? STEP.high, hang = b.bed + THICK - b.low + 0.02, rows = Math.ceil(b.reach / step) + 1, cols = 2 * Math.ceil((b.wide[1] - b.wide[0] + 2 * hang) / step / 2) + 1, count = rows + ROLL, n = count * cols;
    b.step = step; b.count = count; b.nor = new Float32Array(rows * cols * 3); b.laid = new Float32Array(n * 3); b.small = ((rows - 1) * step - b.long + OPEN) / ((rows - 1) * step); b.cloth = createCloth({ rows, cols, step, wide: b.wide, low: b.low }); b.relief = createRelief(b.reach + 0.1, b.wide, b.bed);
    b.lie(b.long); yield;
    const geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = [], mats = [], of = [];
    for (let r = 0; r < count; r++) {      // the pattern goes on where the old blanket had it, and a turned back sheet stays at the neck
      const w = b.long - (rows - 1 - Math.min(r, rows - 1)) * step, p = b.topAt(clamp(w, 0.02, b.long - 0.02)); of.push(p); const one = [0, 0, 0];
      for (let c = 0; c < cols; c++) { const k = r * cols + c; b.place(w, b.cloth.start + c * step, 0, one, 0); uv[k * 2] = one[0]; uv[k * 2 + 1] = one[2]; }
    }
    for (const mat of new Set(of.map(p => p.mat))) { const from = idx.length; for (let r = 0; r < count - 1; r++) if (of[r].mat === mat) for (let c = 0; c < cols - 1; c++) { const k = r * cols + c, f = k + cols; idx.push(k, f, f + 1, k, f + 1, k + 1, k, f + 1, f, k, k + 1, f + 1); } geo.addGroup(from, idx.length - from, mats.length); mats.push(meshOf(b, mat).material); yield; }      // both sides: folded open it shows the other one
    const model = meshOf(b, b.pieces[0].mat).geometry.attributes; b.of = of;
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    for (const name of ['light', 'day', 'layer']) if (model[name]) geo.setAttribute(name, new THREE.BufferAttribute(new model[name].array.constructor(n * 4), 4, model[name].normalized)); geo.setIndex(idx);
    const mid = [0, 0, 0]; b.place(b.reach / 2, (b.wide[0] + b.wide[1]) / 2, b.bed, mid, 0); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(...mid), 1.9);
    const mesh = b.mesh = new THREE.Mesh(geo, mats); mesh.name = 'blanket'; mesh.userData.shared = true; mesh.matrixAutoUpdate = false; yield; yield* lightOf(b); scene.add(mesh); original(b, false);
  }
  function giveBack(b) { b.taking = null; if (!b.mesh) return; if (b.state !== 'away') original(b, true); scene.remove(b.mesh); b.mesh.geometry.dispose(); b.mesh = b.cloth = b.relief = b.lit = b.reading = null; b.state = 'away'; b.open = 1; b.calm = false; for (const p of b.people) p.springs?.tuck?.(null); b.people = []; }

  // Which way is out of the cloth as it has fallen: there the layers lie on each other.
  function normals({ cloth: { at, rows, cols }, nor }) {
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const o = (r * cols + c) * 3, l = c ? o - 3 : o, g = c < cols - 1 ? o + 3 : o, d = r ? o - cols * 3 : o, e = r < rows - 1 ? o + cols * 3 : o, ax = at[e] - at[d], ay = at[e + 1] - at[d + 1], az = at[e + 2] - at[d + 2], bx = at[g] - at[l], by = at[g + 1] - at[l + 1], bz = at[g + 2] - at[l + 2];
      const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, n = Math.hypot(x, y, z); if (n < 1e-7) { nor[o] = nor[o + 1] = 0; nor[o + 2] = 1; } else { nor[o] = x / n; nor[o + 1] = y / n; nor[o + 2] = z / n; }
    }
    return nor;
  }

  // Where the points of the cloth are drawn: as it has fallen, with everything beyond b.open of its length folded to and fro on top.
  function draw(b) {
    const { cloth: { at, rows, cols }, count, mesh: { geometry: { attributes: A } }, lit: { grid, C } } = b, P = A.position.array, col = A.color.array, S = b.laid;
    const up3 = normals(b), last = rows - 1, bend = Math.max(2, last * b.open), spots = [];
    for (let r = 0; r < count; r++) {
      const s = Math.min(r, last), k = Math.min(Math.floor(s / bend), 8), t = s - k * bend, flip = k % 2 === 1, a = flip ? bend - t : t, i = Math.min(last - 1, Math.floor(a)), f = a - i, turn = r > last ? (r - last) / ROLL * Math.PI : 0, ahead = EDGE * Math.sin(turn) * (flip ? -1 : 1), down = EDGE * (1 - Math.cos(turn));
      const up = k + smooth(clamp((t - bend + 3) / 3, 0, 1)) * (s < last ? 0.5 : 0) + (k ? smooth(clamp(t / 3, 0, 1)) * 0.5 - 0.5 : 0), band = b.fold && s > last - (b.fold.to - b.fold.from) / b.step ? 0.4 : 0; spots.push([a, flip]);
      for (let c = 0; c < cols; c++) {
        const q = (i * cols + c) * 3, o = (r * cols + c) * 3; let w = at[q] + (at[q + 3 * cols] - at[q]) * f + ahead, u = at[q + 1] + (at[q + 3 * cols + 1] - at[q + 1]) * f, h = at[q + 2] + (at[q + 3 * cols + 2] - at[q + 2]) * f; const lift = (up + band) * LAYER;
        if (lift) { w += up3[q] * lift; u += up3[q + 1] * lift; h += up3[q + 2] * lift; } h -= down;
        S[o] = w; S[o + 1] = u; S[o + 2] = h; b.place(w, u, h, P, o);
      }
    }
    const spot = (r, c) => (clamp(r, 0, count - 1) * cols + clamp(c, 0, cols - 1)) * 3, [L, D] = b.names.map(n => A[n].array);
    for (let r = 0; r < count; r++) { const { hue } = b.of[r], [a, flip] = spots[r], gr = a / 4 | 0, fr = a / 4 - gr; for (let c = 0; c < cols; c++) {
      const o = (r * cols + c) * 3, l = spot(r, c - 1), g = spot(r, c + 1), d = spot(r - 1, c), e = spot(r + 1, c), ax = S[e] - S[d], ay = S[e + 1] - S[d + 1], az = S[e + 2] - S[d + 2], bx = S[g] - S[l], by = S[g + 1] - S[l + 1], bz = S[g + 2] - S[l + 2];
      let nh = ax * by - ay * bx, nw = ay * bz - az * by, long = Math.hypot(nh, nw, az * bx - ax * bz) || 1; if (flip) nh = -nh, nw = -nw; nh = Math.max(0, nh / long); nw /= long;
      const hollow = r < rows ? ((S[l + 2] + S[g + 2] + S[d + 2] + S[e + 2]) / 4 - S[o + 2]) * 14 + ((S[spot(r, c - 3) + 2] + S[spot(r, c + 3) + 2] + S[spot(r - 3, c) + 2] + S[spot(r + 3, c) + 2]) / 4 - S[o + 2]) * 3 : 0, shade = clamp(0.8 + 0.2 * nh + 0.12 * nw * (1 - nh) - hollow * 1.1, 0.5, 1.12);
      col[o] = hue[0] * shade; col[o + 1] = hue[1] * shade; col[o + 2] = hue[2] * shade;
      const gc = c / 4 | 0, fc = c / 4 - gc, p = (gr * C + gc) * 8, right = fc ? 8 : 0, over = fr ? C * 8 : 0, z = (r * cols + c) * 4;
      for (let j = 0; j < 4; j++) { const mix = q => (grid[p + q] * (1 - fc) + grid[p + right + q] * fc) * (1 - fr) + (grid[p + over + q] * (1 - fc) + grid[p + over + right + q] * fc) * fr; L[z + j] = mix(j); if (D) D[z + j] = mix(4 + j); }
    } }
    for (const n in A) if (n !== 'uv' && n !== 'layer') A[n].needsUpdate = true;
  }

  // Reading a body takes a while, so it goes on over several pictures.
  function* read(b) {
    b.relief.clear(); b.marks = []; const taken = new Set(), parts = new Map(); yield; let left = READ;
    for (const { body, springs } of b.people) { const put = q => b.relief.put(b.foot - b.along(q.x, q.z), b.across(q.x, q.z), q.y - b.y), away = (springs?.all ?? []).filter(s => { v.setFromMatrixPosition(s.bone.matrixWorld); const under = b.foot - b.along(v.x, v.z) < b.rim - 0.02; if (under && v.y - b.y > b.bed - 0.12 && v.y - b.y < b.bed + 0.5) put(v); return under || s.c?.away; }), loose = new Set(away.map(s => s.bone)), list = []; body.traverse(o => { if (o.isMesh && o.name !== 'ink' && !o.name.endsWith('Line')) list.push(o); });
      for (const o of list) {
        let seen = o.visible; for (let p = o.parent; p && seen; p = p.parent) seen = p.visible || p === body || !p.parent; if (!seen) continue; const { position: { count: n }, skinIndex: I, skinWeight: W } = o.geometry.attributes, swings = I && o.skeleton.bones.map(q => loose.has(q)), part = I && o.skeleton.bones.map(q => { if (!parts.has(q)) parts.set(q, parts.size + 1); return parts.get(q); });
        for (let i = 0; i < n; i += 2) {
          if (swings && [0, 1, 2, 3].some(j => W.getComponent(i, j) > 0.4 && swings[I.getComponent(i, j)])) continue;      // what swings is put away under the blanket (tuck); it shrinks to where its bone is, so the cloth covers that spot too. A lock whose bone is above the rim is not put away
          o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld); const h = v.y - b.y; if (h > b.bed - 0.12 && h < b.bed + 0.5) b.relief.put(b.foot - b.along(v.x, v.z), b.across(v.x, v.z), h);
          // Each bone has points of its own: a finger or a hem that lies on the body now may leave it on the way.
          const cell = ((Math.floor(v.x / MARK) & 255) << 16 | (Math.floor(v.y / MARK) & 255) << 8 | Math.floor(v.z / MARK) & 255) * 1024 + (part ? part[I.getX(i)] : 0); if (!taken.has(cell)) { taken.add(cell); b.marks.push([o, i]); }
          if (--left <= 0) { left = READ; yield; }
        }
      } }
    yield; b.high = b.relief.done();
  }
  // While somebody turns over, the cloth lies on a few hundred points of what is drawn, MARK metres apart, which read() has picked: so few can be read in every picture.
  function follow(b) {
    b.relief.clear(); for (const [o, i] of b.marks) { o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld); b.relief.put(b.foot - b.along(v.x, v.z), b.across(v.x, v.z), v.y - b.y + PAD); }
    b.cloth.feet(b.relief.foot()); b.high = b.relief.done();
  }
  const neckOf = (b, { bones }) => { (bones.neck ?? bones.head).getWorldPosition(v); return b.foot - b.along(v.x, v.z); };
  const rimOf = b => Math.min(...b.people.map(p => neckOf(b, p))) - BELOW;
  const poseOf = b => b.people.flatMap(({ bones }) => WATCH.flatMap(n => bones[n] ? bones[n].getWorldPosition(v).toArray() : []));
  const tuck = (b, rim) => { for (const p of b.people) p.springs?.tuck?.(rim === null ? null : q => b.foot - b.along(q.x, q.z) < rim - 0.02); };

  const frontOf = ({ cloth: { at, rows, cols }, open }) => at[(Math.min(rows - 1, Math.floor((rows - 1) * open)) * cols + (cols >> 1)) * 3];      // how far up it covers now

  function step(b, dt, here) {
    const lying = here.filter(p => p.rest.share === 1 && !p.rest.up), moving = here.some(p => p.rest.share < 1 || p.rest.up), same = lying.length === b.people.length && lying.every(p => b.people.some(q => q.motion === p.motion));
    if (b.state === 'away') { if (!here.length) { b.taking = null; return; } b.taking ??= b.take(); if (!b.taking.next().done) return; b.taking = null; b.state = 'opening'; draw(b); return; }
    let dirty = stale(b); if (dirty) for (const _ of lightOf(b));
    const close = (to, back = PUSH) => { if (b.open === to) return true; b.open = to > b.open ? Math.min(to, b.open + (1 - b.small) * dt / PULL) : Math.max(to, b.open - (1 - b.small) * dt / back); dirty = true; return b.open === to; };
    if (b.state !== 'opening' && (moving || !same)) { b.state = 'opening'; }
    if (b.state === 'opening') {
      if (close(b.small)) { tuck(b, null); b.people = []; if (!moving && lying.every(p => p.motion.laid?.ready ?? true)) { b.people = lying; if (!lying.length) { b.lie(b.long); b.state = 'closing'; } else { b.rim = rimOf(b); b.reading = read(b); b.state = 'reading'; } dirty = true; } }
    } else if (b.state === 'reading') {
      if (b.reading.next().done) { b.cloth.lay(b.rim, b.high, null, b.relief.foot()); b.small = clamp((b.reach - b.rim + OPEN) / b.reach, 0.05, 0.5); b.open = b.small; b.pose = poseOf(b); b.left = ROUNDS; b.state = 'covering'; dirty = true; }
    } else if (b.state === 'covering') {
      if (b.left) { b.cloth.fall(b.high, b.left < 15 ? 0.5 : 0.9); b.left--; dirty = true; }
      const to = here.some(p => p.bare) ? b.small : 1; if (ROUNDS - b.left >= FIRST) close(to, BACK);
      tuck(b, Math.min(b.rim, frontOf(b))); if (!b.left && b.open === to) { // turned over, or an arm somewhere else: it falls once more. On the way over, looking and falling take turns, a picture each
        const now = poseOf(b), turns = b.people.some(p => p.motion.lie?.turning != null); if (turns) { b.again = null; b.rolled = b.rolled === 1 ? 2 : 1; if (b.rolled === 1) follow(b); else b.left = 1; } else if (b.rolled) { b.rolled = false; b.pose = now; b.again = read(b); } else if (b.again) { if (b.again.next().done) { b.again = null; b.cloth.feet(b.relief.foot()); b.left = 25; } } else if (now.some((q, i) => Math.abs(q - b.pose[i]) > MOVED)) { b.pose = now; b.again = read(b); }
      }
    } else if (b.state === 'closing' && close(1)) return giveBack(b);
    if (dirty) draw(b);
  }

  return {
    detail(l) { level = l; },
    over(seat) { const b = seat.pose === 'lie' && !seat.pad ? bedOf(seat) : null; return b && (b.around ??= [0, 1, 2, 3, 4, 5].map(i => i < 3 ? Math.min(...b.pieces.map(p => p.box[0][i])) : Math.max(...b.pieces.map(p => p.box[1][i - 3])))); },
    // For tests: what each bed is doing.
    get beds() { return [...new Set(beds.values())]; },
    update(dt, player, people) {
      const by = new Map();
      for (const { rest, who, bare } of people) { const s = rest.seat; if (s?.pose !== 'lie' || s.pad || !who?.motion?.rig) continue; const b = bedOf(s); if (!b) continue; if (!by.has(b)) by.set(b, []); by.get(b).push({ rest, bare, motion: who.motion, bones: (who.figure ?? who.her ?? who).bones ?? who.motion.rig.bones, body: who.figure?.group ?? who.her?.group ?? who.group ?? who.motion.rig.group, springs: who.her?.springs ?? who.springs }); }
      for (const b of new Set([...beds.values(), ...by.keys()])) {
        if (!rooms.some(r => r.room.main === b.main)) { if (b.mesh) { scene.remove(b.mesh); b.mesh.geometry.dispose(); b.mesh = null; for (const p of b.people) p.springs?.tuck?.(null); } for (const [k, o] of beds) if (o === b) beds.delete(k); continue; }      // the room has another look now
        if (Math.abs(player.y - b.y) > 2 || Math.hypot(player.x - b.pieces[0].box[0][0], player.z - b.pieces[0].box[0][2]) > FAR) { giveBack(b); continue; }
        b.take ??= () => take(b); b.lie ??= rim => { const top = w => b.topAt(clamp(w, 0, b.long)).top - THICK - 0.012; b.cloth.lay(rim, w => w > b.long + 0.03 ? b.bed : top(w), b.low); b.flat = b.cloth.at.slice(); };
        step(b, dt, by.get(b) ?? []);
      }
    },
  };
}
