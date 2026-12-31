// 東西可以放在哪裏：桌面、櫃面、架子上，平的、放得下、上面沒有別的東西。
// Where something can be put down: worked out from what is drawn, so that every table, shelf and window sill counts, new ones too.
//
//   const tops = createTops({ drawn, meshes, seats })      drawn(): the shapes of the house, [{ groups }]; meshes(): what is drawn besides, as three.js objects; seats: where people sit, and other places that stay free: { f: floor, h: height, at: [x, z] }
//   tops.find(body, { long, wide, high }, taken)    the best free place in front of somebody: [x, y, z, ry], or null. taken(x, y, z): whether something loose is there
//   tops.holds(x, y, z, r)                          whether there is still something flat under this point
//   tops.version()                                  another number when the furniture has changed
import * as THREE from 'three';
import { FLOOR_Y } from '../layout.js';

// 可以改：可以放多低到多高（從腳底算，公尺），離身體多近到多遠。
const LOW = 0.33, HIGH = 1.4, NEAR = 0.34, FAR = 0.86;
// 可以改：放的時候手和東西上面要留多少空位（公尺）。
const ROOM = 0.1, EDGE = 0.03;      // EDGE: from the edge of the table
// 可以改：比 TABLE 低的地方（公尺）比較不會選，桌子就在旁邊時不會放到旁邊的矮櫃上。
const TABLE = 0.6, LOWER = 0.8;
const RUN = 64, FLAT = 0.985, EVEN = 0.006, NOT = /^(glow|flame|fire|glass|contact|shade)$/;      // RUN: triangles looked at together. EVEN: how uneven a place may be

export function createTops({ drawn, meshes = () => [], seats = [] }) {
  const known = new WeakMap(), v = new THREE.Vector3(), all = []; let had = [], count = 0, spot = null, list = [];
  function boxes(key, pos, n, at) {
    let b = known.get(key); if (b) return b; b = new Float32Array(Math.ceil(n / 3 / RUN) * 6);
    for (let r = 0; r * 6 < b.length; r++) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = r * RUN * 3, end = Math.min(n, i + RUN * 3); i < end; i++) for (let k = 0; k < 3; k++) { const q = pos[at(i) * 3 + k]; if (q < lo[k]) lo[k] = q; if (q > hi[k]) hi[k] = q; } b.set([...lo, ...hi], r * 6); }
    known.set(key, b); return b;
  }
  // The triangles in a box, as nine numbers each.
  function near(x0, y0, z0, x1, y1, z1) {
    all.length = 0;
    const from = (key, pos, idx, m) => {
      const n = idx?.length ?? pos.length / 3, at = idx ? i => idx[i] : i => i, b = boxes(key, pos, n, at), t = []; let lo = [x0, y0, z0], hi = [x1, y1, z1];
      if (m) { const box = new THREE.Box3(new THREE.Vector3(...lo), new THREE.Vector3(...hi)).applyMatrix4(m.clone().invert()); lo = box.min.toArray(); hi = box.max.toArray(); }
      for (let r = 0; r * 6 < b.length; r++) { const o = r * 6; if (b[o] > hi[0] || b[o + 1] > hi[1] || b[o + 2] > hi[2] || b[o + 3] < lo[0] || b[o + 4] < lo[1] || b[o + 5] < lo[2]) continue;
        for (let i = r * RUN * 3, end = Math.min(n, i + RUN * 3); i < end; i += 3) {
          for (let k = 0; k < 3; k++) { const a = at(i + k) * 3; if (m) { v.set(pos[a], pos[a + 1], pos[a + 2]).applyMatrix4(m); t[k * 3] = v.x; t[k * 3 + 1] = v.y; t[k * 3 + 2] = v.z; } else for (let c = 0; c < 3; c++) t[k * 3 + c] = pos[a + c]; }
          if (Math.min(t[0], t[3], t[6]) > x1 || Math.max(t[0], t[3], t[6]) < x0 || Math.min(t[1], t[4], t[7]) > y1 || Math.max(t[1], t[4], t[7]) < y0 || Math.min(t[2], t[5], t[8]) > z1 || Math.max(t[2], t[5], t[8]) < z0) continue; all.push([...t]);
        } }
    };
    for (const { groups } of drawn()) for (const mat in groups) if (!NOT.test(mat) && groups[mat].idx.length) from(groups[mat], groups[mat].pos, groups[mat].idx);
    for (const root of meshes()) root.traverseVisible(o => { if (!o.isMesh || o.isInstancedMesh || o.userData.loose || NOT.test(o.name) || [o.material].flat()[0].transparent) return; const p = o.geometry.attributes.position; if (p && !p.isInterleavedBufferAttribute) from(o.geometry, p.array, o.geometry.index?.array, o.matrixWorld); });
    return all.map(t => { const [ax, ay, az, bx, by, bz, cx, cy, cz] = t, nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay), ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az), nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); return { t, up: ny / (Math.hypot(nx, ny, nz) || 1), lo: [Math.min(ax, bx, cx), Math.min(ay, by, cy), Math.min(az, bz, cz)], hi: [Math.max(ax, bx, cx), Math.max(ay, by, cy), Math.max(az, bz, cz)] }; });
  }
  // The flat heights right under or over a point.
  function heights(list, x, z) {
    const out = []; for (const { t, up, lo, hi } of list) {
      if (up < FLAT || x < lo[0] || x > hi[0] || z < lo[2] || z > hi[2]) continue; const [ax, ay, az, bx, by, bz, cx, cy, cz] = t, d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(d) < 1e-12) continue;
      const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, w = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d; if (u < -1e-4 || w < -1e-4 || u + w > 1.0001) continue; out.push(u * ay + w * by + (1 - u - w) * cy);
    } return out.sort((a, b) => b - a);
  }
  // Flat under all of it, and nothing in the way over it. Turned things are taken as wide as they are long.
  function fits(list, x, y, z, r, high) {
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; if (!heights(list, x + Math.sin(a) * r, z + Math.cos(a) * r).some(h => Math.abs(h - y) < EVEN)) return false; }
    return !list.some(({ lo, hi, up }) => hi[1] > y + EVEN && lo[1] < y + high && lo[0] < x + r && hi[0] > x - r && lo[2] < z + r && hi[2] > z - r);
  }
  const sat = (x, y, z, r) => seats.some(s => Math.abs(y - FLOOR_Y[s.f] - s.h) < 0.2 && Math.hypot(x - s.at[0], z - s.at[1]) < 0.22 + r);
  return {
    find(body, { long, wide, high }, taken = () => false) {
      const { x, y, z, facing } = body, r = Math.max(long, wide) / 2, key = [x, y, z, facing].map(v => Math.round(v * 20)).join() + high; if (spot?.key === key && spot.n === count) return spot.at && !taken(...spot.at) ? spot.at : spot.at && (spot = null);
      list = near(x - 1.1, y + 0.1, z - 1.1, x + 1.1, y + HIGH + high + ROOM, z + 1.1); let best = null, least = Infinity;
      for (let d = NEAR; d <= FAR; d += 0.06) for (const a of [0, 0.22, -0.22, 0.45, -0.45, 0.7, -0.7]) {
        const bad = Math.abs(a) * 0.35 + Math.abs(d - 0.5) * 0.8; if (bad > least) continue; const X = x + Math.sin(facing + a) * d, Z = z + Math.cos(facing + a) * d;
        for (const h of heights(list, X, Z)) { const all = bad + Math.max(0, TABLE - h + y) * LOWER; if (all < least && h > y + LOW && h < y + HIGH && !sat(X, h, Z, r) && fits(list, X, h, Z, r, high + ROOM) && fits(list, X, h, Z, r + EDGE, 0) && !taken(X, h, Z)) { best = [X, h, Z, facing]; least = all; break; } }
      }
      spot = { key, n: count, at: best }; return best;
    },
    holds: (x, y, z, r = 0.02) => { const l = near(x - r, y - 0.05, z - r, x + r, y + 0.05, z + r); return heights(l, x, z).some(h => Math.abs(h - y) < 0.012); },
    version() { const now = drawn().map(d => d.groups); if (now.length !== had.length || now.some((g, i) => g !== had[i])) { had = now; count++; spot = null; } return count; },
  };
}
