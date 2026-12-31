// 家具、樹和雪人腳下的柔影。
// Soft shadows where things stand: furniture on the floor, trees and the snowman on the snow.
// One flat mesh for all of them, worked out once, so any number of cameras can draw it.
import * as THREE from 'three';
import { FLOOR_Y, furniture, lamps, posts, outdoors } from './layout.js';
import { snowTop } from './house.js';
import { shape } from './land.js';

// 可以改：柔影的深淺。INDOORS 是室內的顏色，OUTDOORS 是雪地上的。EDGE 越大，邊緣越柔。
const INDOORS = [0.012, 0.004, 0.001], OUTDOORS = [0.004, 0.014, 0.05], EDGE = 0.34;   // EDGE: the share of the picture that fades out, on each side
const OPEN = new Set(['table', 'chair', 'bench']), FLAT = new Set(['rug', 'tatami', 'lotus']);

// Where a shadow lies: [x0, z0, x1, z1, y, strength], and what a wall leaves of it.
export function shadowsOf(list, blocks) {
  const out = [], rugs = list.filter(f => f.k === 'rug').map(f => [f.f, ...f.r]);
  const lay = (f, x, z, w, d, more, strength) => {
    const y = FLOOR_Y[f], q = [x - more, z - more, x + w + more, z + d + more], cut = [...q];
    // It ends at a wall instead of coming out on the other side.
    for (const b of blocks) {
      if (b.kind !== 'wall' || b.y0 > y + 0.1 || b.y1 < y + 0.2 || b.x0 > q[2] || b.x1 < q[0] || b.z0 > q[3] || b.z1 < q[1]) continue;
      const mx = (b.x0 + b.x1) / 2, mz = (b.z0 + b.z1) / 2, alongX = b.x1 - b.x0 > b.z1 - b.z0;
      if (alongX) { if (mz < z + d / 2) cut[1] = Math.max(cut[1], b.z1); else cut[3] = Math.min(cut[3], b.z0); } else if (mx < x + w / 2) cut[0] = Math.max(cut[0], b.x1); else cut[2] = Math.min(cut[2], b.x0);
    }
    if (cut[2] - cut[0] < 0.02 || cut[3] - cut[1] < 0.02) return;
    const rug = rugs.some(([g, a, b, c, e]) => g === f && a < cut[2] && a + c > cut[0] && b < cut[3] && b + e > cut[1]);
    out.push({ q, cut, soft: Math.min(more * 1.5, (q[2] - q[0]) / 2, (q[3] - q[1]) / 2), y: y + (rug ? 0.027 : 0.01), strength });
  };
  for (const { f, r: [x, z, w, d], h, y = 0, k, kitchen } of list) {
    if (h < 0.3 || y > 0.01 || FLAT.has(k) || kitchen && k === 'stool') continue;
    if (k === 'wc') { lay(f, x + w / 2 - 0.115, z + 0.01, 0.23, 0.53, 0.09, 0.7); continue; }      // only its foot stands on the floor
    if (!OPEN.has(k)) { lay(f, x, z, w, d, 0.17, 0.72); continue; }
    lay(f, x, z, w, d, 0.16, 0.42);                                  // light gets under it, so only the legs are dark
    for (const a of [x + 0.05, x + w - 0.05]) for (const b of [z + 0.05, z + d - 0.05]) lay(f, a - 0.03, b - 0.03, 0.06, 0.06, 0.075, 0.6);
  }
  return Object.assign(out, { lay });
}
// list: what stands in the shared rooms.
export function houseShadows(blocks, list = furniture) {
  const out = shadowsOf(list, blocks);
  for (const { f, at: [x, , z], k, stand, out: outside } of lamps) if (!outside && (k === 'floor' || stand)) out.lay(f, x - 0.13, z - 0.13, 0.26, 0.26, 0.08, 0.6);
  for (const [x, z] of posts) out.lay(0, x - 0.1, z - 0.1, 0.2, 0.2, 0.12, 0.5);
  return out;
}

let look;
function material() {
  if (look) return look;
  const n = 64, data = new Uint8Array(n * n * 4).fill(255), side = v => { const t = Math.min(1, Math.min(v + 0.5, n - 0.5 - v) / (n * EDGE)); return t * t * (3 - 2 * t); };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) data[(j * n + i) * 4 + 3] = 255 * side(i) * side(j);
  const map = new THREE.DataTexture(data, n, n); map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.needsUpdate = true;
  return look = new THREE.MeshBasicMaterial({ map, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
}
export function drawShadows(list, trees = []) {
  const pos = [], uv = [], col = [], idx = [];
  // The soft edge is as wide around a sofa as around a chair leg, so the lines go where it ends. Each is [metres, place in the picture].
  const lines = (a, b, soft, from, to) => { const at = v => v < a + soft ? (v - a) / soft * EDGE : v > b - soft ? 1 - (b - v) / soft * EDGE : 0.5; return [from, a + soft, b - soft, to].filter((v, i) => i % 3 === 0 || v > from && v < to).map(v => [v, at(v)]); };
  const sheet = (X, Z, height, tint, strength) => {
    const base = pos.length / 3, w = X.length;
    for (const [z, v] of Z) for (const [x, u] of X) { pos.push(x, height(x, z), z); uv.push(u, v); col.push(...tint, strength); }
    for (let j = 0; j + 1 < Z.length; j++) for (let i = 0; i + 1 < w; i++) { const a = base + j * w + i, b = a + w; idx.push(a, b, b + 1, a, b + 1, a + 1); }
  };
  for (const { q, cut, soft, y, strength } of list) sheet(lines(q[0], q[2], soft, cut[0], cut[2]), lines(q[1], q[3], soft, cut[1], cut[3]), () => y, INDOORS, strength);
  const steps = (c, r, n) => Array.from({ length: n + 1 }, (_, i) => [c - r + 2 * r * i / n, i / n]), onSnow = (x, z, r, n, strength) => sheet(steps(x, r, n), steps(z, r, n), (a, b) => snowTop(a, b) + 0.03, OUTDOORS, strength);
  if (shape.shaded) trees = [];
  for (const t of trees) onSnow(t.x, t.z, t.h * 0.31, 5, 0.42);
  if (trees.length) onSnow(...outdoors.snowman, 0.85, 5, 0.42);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx);
  const m = new THREE.Mesh(g, material()); m.name = 'shadows'; m.renderOrder = 1; m.userData.shared = true; return m;
}
