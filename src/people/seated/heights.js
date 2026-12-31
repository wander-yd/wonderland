// 坐著的時候，身邊和身上每個地方有多高：椅面、扶手、靠墊、牆，還有腿、裙子和放在下面的那隻手。
// How high everything is round somebody who sits, always as they see it: x to their left, z ahead, y over their floor. NONE where nothing is.
//
//   const lap = yield* lapOf(near, seat)      the furniture as it is drawn. near: from under.js
//     lap.high(x, z)       seat, cushions, armrests; a table over the knees is left out;  lap.low(x, z): the seat alone, for a skirt that falls on it
//     lap.behind(x, y)     how far forward what stands behind them comes there: backrest, cushions, a wall
//   plain(seat)          the same where there is no house: a seat as large as it says it is, and nothing behind it
//   const grid = createGrid(motion, { meshes, names })      the body between hips and knees, in finer cells. meshes(): what is worn. names(mesh): the joint each of its bones is
//     const map = grid.blank(lap)                a new map with the furniture in it
//     yield* grid.read(map, still, want, hem)    adds what is drawn of them at this moment (still.js). want(name): whether what follows this joint counts. hem: how far above the hips cloth of the trunk counts, in metres
//     grid.high(map) => (x, z) => height
import * as THREE from 'three';
export const NONE = -9;
// 可以改：OVER 是比椅面高多少以內的東西可以放手（扶手、靠墊），LOW 是短裙落下來時，椅面上高多少以內才算椅面（公尺）。
const OVER = 0.27, LOW = 0.05;
const CELL = 0.02, WIDE = 0.62, BEHIND = 0.45, FAR = 0.8, TALL = 1.5, FRONT = 0.08;      // the furniture: cells of 2 cm, so far to the sides, back and ahead of the middle of the seat; and what is further ahead than FRONT is not behind anybody

// A triangle in a map: at each crossing it covers the highest one stays that is lower than `top`. x and z in cells.
function note(map, cols, rows, ax, ay, az, bx, by, bz, cx, cy, cz, top) {
  const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx))), x1 = Math.min(cols - 1, Math.floor(Math.max(ax, bx, cx))), z0 = Math.max(0, Math.ceil(Math.min(az, bz, cz))), z1 = Math.min(rows - 1, Math.floor(Math.max(az, bz, cz))); if (x0 > x1 || z0 > z1) return;
  const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(d) < 1e-9) return;
  for (let r = z0; r <= z1; r++) for (let q = x0; q <= x1; q++) { const u = ((bz - cz) * (q - cx) + (cx - bx) * (r - cz)) / d, w = ((cz - az) * (q - cx) + (ax - cx) * (r - cz)) / d; if (u < -1e-6 || w < -1e-6 || u + w > 1 + 1e-6) continue; const y = u * ay + w * by + (1 - u - w) * cy, k = r * cols + q; if (y < top && y > map[k]) map[k] = y; }
}

export function* lapOf(near, seat) {
  const cols = Math.round(2 * WIDE / CELL) + 1, rows = Math.round((BEHIND + FAR) / CELL) + 1, tall = Math.round(TALL / CELL) + 1, made = n => new Float32Array(cols * n).fill(NONE), map = made(rows), seatOnly = made(rows), wall = made(tall), top = seat.h + OVER, least = seat.h + LOW;
  yield* near(seat, TALL, (_, u, y, v) => {
    const most = Math.max(y[0], y[1], y[2]), deep = Math.min(y[0], y[1], y[2]); if (most < 0.02) return; const [a, b, c] = v.map(x => (x + WIDE) / CELL);
    if (most > seat.h && Math.min(u[0], u[1], u[2]) < FRONT) note(wall, cols, tall, a, u[0], y[0] / CELL, b, u[1], y[1] / CELL, c, u[2], y[2] / CELL, FRONT);      // the same from in front
    if (deep > top) return; const [p, q, r] = u.map(z => (z + BEHIND) / CELL); note(map, cols, rows, a, y[0], p, b, y[1], q, c, y[2], r, top); if (deep <= least) note(seatOnly, cols, rows, a, y[0], p, b, y[1], q, c, y[2], r, least);
  });
  const at = (map, rows, from) => (x, z) => { const q = Math.round((x + WIDE) / CELL), r = Math.round((z + from) / CELL); return q < 0 || r < 0 || q >= cols || r >= rows ? NONE : map[r * cols + q]; };
  return { high: at(map, rows, BEHIND), low: at(seatOnly, rows, BEHIND), behind: at(wall, tall, 0) };
}

export function plain({ h, wide = 0.5, front = 0.2, back = 0.25 }) { const high = (x, z) => Math.abs(x) <= wide / 2 && z >= -back - 0.05 && z <= front ? h : NONE; return { high, low: high, behind: () => NONE }; }

const FINE = 0.008, SIDE = 0.42, BACK = 0.3, AHEAD = 0.72, TRUNK = /^(hips|spine|chest)/, LINES = /^(ink|hem|underhem|halo|glow|wing|flow|ribbon)$/;
export function createGrid(motion, { meshes, names }) {
  const { rig: { group, at }, size } = motion, cell = FINE * size, cols = Math.round(2 * SIDE / FINE) + 1, rows = Math.round((BACK + AHEAD) / FINE) + 1, x0 = -SIDE * size, z0 = at.hips.z - BACK * size, mains = new WeakMap(), m = new THREE.Matrix4(), into = new THREE.Matrix4();
  // For each point of a mesh the bone that it follows most.
  function mainOf({ geometry }) {
    const { skinIndex: J, skinWeight: W } = geometry.attributes, had = mains.get(geometry); if (had && had.J === J && had.version === J.version) return had.main; const main = new Uint16Array(J.count);
    for (let i = 0; i < J.count; i++) { let b = 0; for (let c = 1; c < 4; c++) if (W.getComponent(i, c) > W.getComponent(i, b)) b = c; main[i] = J.getComponent(i, b); } mains.set(geometry, { J, version: J.version, main }); return main;
  }
  // The matrix of each bone of a mesh from the shape as it was modelled into the frame of the figure, 12 numbers each.
  function turns(mesh, still) { into.copy(still.at(group)).invert(); return mesh.skeleton.bones.map((b, i) => { const e = m.multiplyMatrices(into, still.at(b)).multiply(mesh.skeleton.boneInverses[i]).multiply(mesh.bindMatrix).elements; return [e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14]]; }); }
  // One point where it is drawn, into out[k ...].
  function spot(B, { position: P, skinIndex: J, skinWeight: W }, i, out, k) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i); let a = 0, b = 0, c = 0; for (let j = 0; j < 4; j++) { const w = W.getComponent(i, j); if (!w) continue; const e = B[J.getComponent(i, j)]; a += w * (e[0] * x + e[1] * y + e[2] * z + e[3]); b += w * (e[4] * x + e[5] * y + e[6] * z + e[7]); c += w * (e[8] * x + e[9] * y + e[10] * z + e[11]); } out[k] = a; out[k + 1] = b; out[k + 2] = c;
  }
  function* read(map, still, want, hem = 0.1) {
    const top = into.copy(still.at(group)).invert().multiply(still.at(motion.rig.bones.hips)).elements[13] + hem * size;
    for (const mesh of meshes()) {
      if (!mesh.visible || LINES.test(mesh.name) || mesh.material.side === THREE.BackSide || mesh.material.transparent || !mesh.geometry.index) continue; const called = names(mesh), ok = called.map(n => !!n && want(n)); if (!ok.some(Boolean)) continue;
      const { attributes: A, index } = mesh.geometry, main = mainOf(mesh), trunk = called.map(n => TRUNK.test(n ?? '')), B = turns(mesh, still), n = main.length, X = new Float32Array(n * 3), use = new Uint8Array(n); yield;
      for (let i = 0; i < n; i++) { if (i % 4000 === 3999) yield; if (!ok[main[i]]) continue; spot(B, A, i, X, i * 3); if (trunk[main[i]] && X[i * 3 + 1] > top) continue; use[i] = 1; X[i * 3] = (X[i * 3] - x0) / cell; X[i * 3 + 2] = (X[i * 3 + 2] - z0) / cell; }
      const ix = index.array; for (let t = 0; t < ix.length; t += 3) { const a = ix[t], b = ix[t + 1], c = ix[t + 2]; if (use[a] && use[b] && use[c]) note(map, cols, rows, X[a * 3], X[a * 3 + 1], X[a * 3 + 2], X[b * 3], X[b * 3 + 1], X[b * 3 + 2], X[c * 3], X[c * 3 + 1], X[c * 3 + 2], 9); if (t % 9000 === 8997) yield; }
    }
    return map;
  }
  const blank = lap => { const map = new Float32Array(rows * cols).fill(NONE); if (lap) for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) map[r * cols + c] = lap.high(x0 + c * cell, z0 + r * cell); return map; };
  const high = map => (x, z) => { const c = (x - x0) / cell, r = (z - z0) / cell; if (c < 0 || r < 0 || c > cols - 1.001 || r > rows - 1.001) return NONE; const i = c | 0, k = r | 0, p = c - i, q = r - k, n = k * cols + i, a = map[n], b = map[n + 1], d = map[n + cols], e = map[n + cols + 1]; return Math.min(a, b, d, e) < -1 ? Math.max(a, b, d, e) : (a * (1 - p) + b * p) * (1 - q) + (d * (1 - p) + e * p) * q; };
  return { blank, read, high, turns, spot, cols, rows, cell, x: x0, z: z0 };
}
