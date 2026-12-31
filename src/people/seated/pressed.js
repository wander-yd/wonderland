// 手臂和手放下以後，袖子和手掌順著腿和椅子壓平；算好一次就停住，不用每個畫面再算。
// Sleeves, cuffs and palms give way where they would be drawn inside what they lie on. Every point of an arm that is too deep goes out the short way (up from a lap, sideways from the side of a thigh)
// and takes the cloth round it along, so that nothing is torn; all layers and the outline at the same place go together. Straps and buttons under a hand are pressed down.
// Worked out once, a few milliseconds a picture, for the place where the arms will lie (seated.js). The materials add it before the bones move them (resting() in src/around.js).
//
//   const pressed = createPressed(grid, { meshes, names }, within)        heights.js. within: arms.js. meshes(): what is worn. names(mesh): the joint each of its bones is
//     const list = yield* pressed.work(still, maps, lap, tubes)   still: them as they will sit, arms and all (lying/still.js). maps: { L, R }, what lies under each arm; lap: the same without the arms. tubes: the trunk
//     pressed.show(list)                                        puts it on what they wear. How much of it counts says the uniform `lap` in src/around.js
import * as THREE from 'three';
import { smooth } from '../../maths.js';
import { PRESSED as MOST } from '../../around.js';
import { NONE } from './heights.js';

// 可以改：GAP 是壓平後離腿多遠（公尺），FLAT 是袖子最多壓多深，TIP 是手掌和手指最多壓多深，SQUASH 是手下面的小東西最多壓低多少。SOFT 是旁邊的布跟著走多遠（次數，越大越圓順）。
const GAP = 0.004, FLAT = 0.1, TIP = 0.014, SQUASH = 0.03, SOFT = 14;
const NEAR = 0.012;                       // what is sewn on goes with the cloth this near to it, metres. MOST is the largest move that fits into the numbers for the graphics card
const ARM = /^(lowerArm|elbow|hand|finger|thumb|cuff)/, PALM = /^(hand|finger|thumb)/, LAP = /^(hips|upperLeg|lowerLeg|knee|skirt)/, LIMB = /^(shoulder|upperArm|lowerArm|elbow|hand|finger|thumb|cuff)/, FREE = /^(neck|head|wing|tail|ext|hair|back|lock|wisp|bob|braid|ribbon|foot|toe)/;
const HANGING = /^(toy|charm|metal|gloss|gold|silver|bag|flow)$/, BARE = /^(skin|hands?|body|nail)/, NOT = /^(hair|fringe|halo|glow|wing|face|ear|flat|inner)$/, side = n => /([LR])\d*(_\w+)?$/.exec(n)?.[1];

export function createPressed(grid, { meshes, names }, within) {
  const { cols, rows, cell, x: x0, z: z0 } = grid; let net = null, worn = '', shown = null;

  // Every place of the arms once, whichever meshes meet there, and who its neighbours are. For what they wear now; it stays until that changes.
  function* build(list) {
    const ids = new Map(), at = [], share = [], bare = [], lap = [], uses = [], links = [], of = [], order = [...list].sort((a, b) => (a.name === 'ink') - (b.name === 'ink'));
    const add = (a, b) => { if (!links[a].includes(b)) { links[a].push(b); links[b].push(a); } };
    for (const m of order) {
      const { position: X, skinIndex: J, skinWeight: W } = m.geometry.attributes, called = names(m).map(n => n ?? ''), arm = called.map(n => ARM.test(n) ? { L: 1, R: -1 }[side(n)] ?? 0 : 0), palm = called.map(n => +PALM.test(n)), leg = called.map(n => +LAP.test(n)), own = new Int32Array(X.count).fill(-1), skin = BARE.test(m.name), sewn = HANGING.test(m.name);
      for (let i = 0; i < X.count; i++) {
        if (i % 3000 === 2999) yield; let a = 0, p = 0, l = 0; for (let j = 0; j < 4; j++) { const w = W.getComponent(i, j); if (!w) continue; const b = J.getComponent(i, j); a += w * arm[b]; p += w * palm[b]; l += w * leg[b]; }
        const under = l > 0.6 && !sewn; if (Math.abs(a) < 0.02 && !under) continue; const x = X.getX(i), y = X.getY(i), z = X.getZ(i), key = ((Math.round(x * 1e4) + 2e4) * 4e4 + Math.round(y * 1e4) + 1e4) * 4e4 + Math.round(z * 1e4) + 2e4; let n = ids.get(key);
        if (n === undefined) { n = uses.length; ids.set(key, n); at.push(x, y, z); share.push(a); bare.push(skin ? p > 0.4 ? 2 : 1 : 0); lap.push(+(under && Math.abs(a) < 0.02)); links.push([]); uses.push([m, i]); } own[i] = n;
      }
      const ix = m.geometry.index?.array; if (ix && m.name !== 'ink') for (let t = 0; t < ix.length; t += 3) { if (t % 9000 === 8997) yield; for (let e = 0; e < 3; e++) { const a = own[ix[t + e]], b = own[ix[t + (e + 1) % 3]]; if (a >= 0 && b >= 0 && a !== b) add(a, b); } }
      of.push({ m, own });
    }
    // Trims, linings and what is sewn on go with the cloth next to them.
    const boxes = new Map(), id = (x, y, z) => ((Math.floor(x / NEAR) + 200) * 1000 + Math.floor(y / NEAR) + 100) * 1000 + Math.floor(z / NEAR) + 200, cloth = n => !lap[n] && !bare[n], n = uses.length;
    for (let i = 0; i < n; i++) if (cloth(i)) { const k = id(at[i * 3], at[i * 3 + 1], at[i * 3 + 2]); if (boxes.has(k)) boxes.get(k).push(i); else boxes.set(k, [i]); } yield;
    for (let i = 0; i < n; i++) {
      if (i % 700 === 699) yield; if (!cloth(i)) continue; const best = [], [x, y, z] = [at[i * 3], at[i * 3 + 1], at[i * 3 + 2]];
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) for (const o of boxes.get(id(x + a * NEAR, y + b * NEAR, z + c * NEAR)) ?? []) { if (uses[o][0] === uses[i][0]) continue; const d = Math.hypot(x - at[o * 3], y - at[o * 3 + 1], z - at[o * 3 + 2]); if (d < NEAR) best.push([d, o]); } best.sort((a, b) => a[0] - b[0]); for (const [, o] of best.slice(0, 3)) add(i, o);
    }
    return { n, share, bare, lap, uses, links: links.map(l => Int32Array.from(l)), of };
  }

  // Which cells an arm covers, where nothing else is higher than the lap.
  function* covered(still, lap) {
    const arm = yield* grid.read(grid.blank(), still, n => ARM.test(n)), all = yield* grid.read(grid.blank(), still, n => !LIMB.test(n) && !FREE.test(n), 9), out = new Uint8Array(arm.length);
    for (let r = 1; r < rows - 1; r++) for (let c = 1; c < cols - 1; c++) { const k = r * cols + c; if (arm[k] > -1) for (const d of [0, 1, -1, cols, -cols]) if (all[k + d] < lap[k + d] + 0.004) out[k + d] = 1; } return out;
  }

  function* work(still, maps, lap, tubes = []) {
    const list = meshes().filter(m => m.visible && !NOT.test(m.name)), name = list.map(m => m.geometry.uuid).join(); if (name !== worn) { net = yield* build(list); worn = name; }
    const { n, share, bare, lap: legs, uses, links, of } = net, X = new Float64Array(n * 3), D = new Float64Array(n * 3), E = new Float64Array(n * 3), high = { L: grid.high(maps.L), R: grid.high(maps.R) }, turns = new Map(of.map(({ m }) => [m, grid.turns(m, still)])), over = yield* covered(still, lap), moved = [], known = new Uint8Array(n), wake = i => { if (!known[i]) { known[i] = 1; moved.push(i); } };
    for (let i = 0; i < n; i++) { if (i % 4000 === 3999) yield; const [m, j] = uses[i]; grid.spot(turns.get(m), m.geometry.attributes, j, X, i * 3); }
    // Straps, buttons and pockets under a hand or a sleeve: down to what they lie on.
    for (let i = 0; i < n; i++) if (legs[i]) { const c = Math.round((X[i * 3] - x0) / cell), r = Math.round((X[i * 3 + 2] - z0) / cell); if (c < 2 || r < 2 || c > cols - 3 || r > rows - 3 || !over[r * cols + c]) continue; let top = NONE; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) top = Math.max(top, lap[(r + a) * cols + c + b]); const up = X[i * 3 + 1] - top - 0.001; if (up > 0.0025 && up < SQUASH) { D[i * 3 + 1] = -up; wake(i); } } yield;
    // One point out of what it lies on.
    const g = 0.02, way = [0, 0, 0], push = i => {
      if (!legs[i] && bare[i] < 2 && Math.abs(share[i]) >= 0.02) { const d = within(tubes, X[i * 3] + D[i * 3], X[i * 3 + 1] + D[i * 3 + 1], X[i * 3 + 2] + D[i * 3 + 2], way), f = d * (1 - smooth(d, FLAT * 0.7, FLAT)) * smooth(Math.abs(share[i]), 0, 0.6); if (f > 0) { for (let c = 0; c < 3; c++) D[i * 3 + c] += way[c] * f; wake(i); } }      // a sleeve against the belly
      if (legs[i] || Math.abs(share[i]) < 0.02) return; const H = share[i] > 0 ? high.L : high.R, x = X[i * 3] + D[i * 3], y = X[i * 3 + 1] + D[i * 3 + 1], z = X[i * 3 + 2] + D[i * 3 + 2], h = H(x, z); let d = h + GAP - y; if (h < -1 || d <= 0) return;
      const was = H(X[i * 3], X[i * 3 + 2]) + GAP - X[i * 3 + 1], low = h - 0.2, gx = (Math.max(H(x + g, z), low) - Math.max(H(x - g, z), low)) / (2 * g), gz = (Math.max(H(x, z + g), low) - Math.max(H(x, z - g), low)) / (2 * g), l2 = 1 + gx * gx + gz * gz, steep = smooth(Math.sqrt(l2 - 1), 1.2, 3), tip = bare[i] === 2, most = tip ? TIP : FLAT, deep = Math.max(was, d) * (1 - steep) + d / Math.sqrt(l2) * steep, f = (1 - smooth(deep, most * 0.7, most)) * smooth(Math.abs(share[i]), 0, 0.6); if (f <= 0) return; if (!tip) d -= Math.min(0.08 * d, 0.0035);
      D[i * 3] += -gx * d / l2 * steep * f; D[i * 3 + 1] += d * f * (1 - steep + steep / l2); D[i * 3 + 2] += -gz * d / l2 * steep * f; wake(i);
    };
    for (let i = 0; i < n; i++) { if (i % 4000 === 3999) yield; push(i); }
    // The cloth round it goes along: only what has moved, and one ring more in every round.
    for (let round = 0; round < SOFT; round++) {
      if (round) for (let a = 0, end = moved.length; a < end; a++) push(moved[a]); for (let a = 0, end = moved.length; a < end; a++) for (const o of links[moved[a]]) wake(o); yield;
      for (const i of moved) { E[i * 3] = D[i * 3]; E[i * 3 + 1] = D[i * 3 + 1]; E[i * 3 + 2] = D[i * 3 + 2]; }
      for (const i of moved) { const L = links[i]; if (legs[i] || L.length < 2) continue; const k = bare[i] === 2 ? 0.35 : 0.6; for (let c = 0; c < 3; c++) { let s = 0; for (const o of L) s += E[o * 3 + c]; D[i * 3 + c] += (s / L.length - D[i * 3 + c]) * k; } } yield;
    }
    for (let a = 0, end = moved.length; a < end; a++) push(moved[a]);
    // Back into the shape as it was modelled: the turn of the bones is taken off again, point by point.
    const out = []; for (const { m, own } of of) {
      if (out.some(o => o.g === m.geometry)) continue; const { skinIndex: J, skinWeight: W } = m.geometry.attributes, B = turns.get(m), at = [], by = []; yield;
      for (let i = 0; i < own.length; i++) {
        const o = own[i] * 3; if (o < 0 || Math.abs(D[o]) + Math.abs(D[o + 1]) + Math.abs(D[o + 2]) < 1e-5) continue; let a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, p = 0, q = 0, k = 0; for (let j = 0; j < 4; j++) { const w = W.getComponent(i, j); if (!w) continue; const M = B[J.getComponent(i, j)]; a += w * M[0]; b += w * M[1]; c += w * M[2]; d += w * M[4]; e += w * M[5]; f += w * M[6]; p += w * M[8]; q += w * M[9]; k += w * M[10]; }
        const x = D[o], y = D[o + 1], z = D[o + 2], A = e * k - f * q, F = f * p - d * k, C = d * q - e * p, det = a * A + b * F + c * C || 1e-12; at.push(i);
        for (const v of [(A * x + (c * q - b * k) * y + (b * f - c * e) * z) / det, (F * x + (a * k - c * p) * y + (c * d - a * f) * z) / det, (C * x + (b * p - a * q) * y + (a * e - b * d) * z) / det]) by.push(Math.round(Math.max(-1, Math.min(1, v / MOST)) * 32767));
      }
      if (at.length) out.push({ g: m.geometry, at: Uint32Array.from(at), by: Int16Array.from(by) });
    }
    return out;
  }

  function show(list) {
    if (list === shown) return; for (const { g, at } of shown ?? []) { const a = g.attributes.pressed; if (a) { for (const i of at) a.array.fill(0, i * 4, i * 4 + 3); a.needsUpdate = true; } } shown = list;
    for (const { g, at, by } of list ?? []) { const a = g.attributes.pressed ?? g.setAttribute('pressed', new THREE.BufferAttribute(new Int16Array(g.attributes.position.count * 4), 4, true)).attributes.pressed; at.forEach((i, k) => a.array.set(by.subarray(k * 3, k * 3 + 3), i * 4)); a.needsUpdate = true; }
  }
  return { work, show, forget() { worn = ''; net = null; } };
}
