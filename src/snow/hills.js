// 把堆出來的雪畫出來：雪堆、雪屋的牆，和裏面比較暗的光。
// Draws the snow of src/snow/field.js, block by block, with the light of the ground round it and what the snow itself leaves of the sky.
//
//   const hills = createHills({ field, light, material });  hills.group goes into the scene
//   hills.step(dt)      once a picture: draws again what a stroke changed, and a little of the light round it
import * as THREE from 'three';
import { SNOW } from './light.js';
import { snowTop } from '../house.js';
import { clamp, smooth } from '../maths.js';

// 可以改：BRIGHT 是堆起來的雪比旁邊的雪地亮多少倍，INSIDE 是完全看不到天空的地方還剩多少光。
const BRIGHT = 1.25, INSIDE = 0.28;
const AGAIN = 0.5, GRID = 0.75;                                          // seconds between two looks at whether a lamp was switched; metres between two readings of the ground's light

export function createHills({ field, light, material, fire = null }) {
  const group = new THREE.Group(), blocks = new Map(), dim = new Set(), queue = [], fresh = new Map(), still = new THREE.Matrix4(), { place } = field; group.name = 'snow-hills'; let fine = true, late = 0, key = '', burns = 0, map = null;
  const W = Math.round(place.w / GRID) + 1, D = Math.round(place.d / GRID) + 1;
  // The light of the ground on a coarse grid, so that a corner needn't look for its own.
  function read() { map = []; let k = ''; for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) { const a = light.at(place.x + i * GRID, place.z + j * GRID); map.push([...a.base, ...a.day, ...a.lamp]); k += a.key; } const changed = k !== key; key = k; return changed; }
  function here(x, z) {
    const u = clamp((x - place.x) / GRID, 0, W - 1.001), v = clamp((z - place.z) / GRID, 0, D - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, n = i + W * j, p = map[n], q = map[n + 1], r = map[n + W], s = map[n + W + 1], o = p.map((c, k) => (c * (1 - a) + q[k] * a) * (1 - b) + (r[k] * (1 - a) + s[k] * a) * b); return { base: o.slice(0, 4), day: o.slice(4, 7), lamp: o.slice(7) };
  }
  function shine(o) { if (!o) return; const nor = o.geometry.attributes.normal.array; light.lay(o.geometry, still, here, (x, y, z, i) => INSIDE + (1 - INSIDE) * field.open(x, y, z, [nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]], !fine), (x, y, z, i, sun) => field.sunny(x + nor[i * 3] * 0.16, y + nor[i * 3 + 1] * 0.16, z + nor[i * 3 + 2] * 0.16, sun));
    if (!fire) return; const p = o.geometry.attributes.position, g = o.geometry.attributes.glow; for (let i = 0; i < p.count; i++) g.array[i] = fire.glow(p.getX(i), p.getY(i), p.getZ(i), [nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]]); g.needsUpdate = true; }
  function build(id) {
    const m = field.mesh(id); if (!m || !m.idx.length) return null;
    const g = new THREE.BufferGeometry(), n = m.pos.length / 3, F = (a, k) => new THREE.Float32BufferAttribute(a, k); g.setAttribute('position', F(m.pos, 3)); g.setAttribute('normal', F(m.nor, 3)); g.setAttribute('grain', F(m.rough, 1)); g.setAttribute('glow', F(new Float32Array(n), 1)); g.setIndex(m.idx);
    const col = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) { const v = i - i % 3, up = smooth(m.pos[v + 1] - snowTop(m.pos[v], m.pos[v + 2]), 0, 0.4); col[i] = SNOW[i % 3] * (1 + (BRIGHT - 1) * up); }      // at its foot it is as bright as the ground
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); const o = new THREE.Mesh(light.ready(g), material); o.matrixAutoUpdate = false; o.userData.noHint = true; shine(o); return o;
  }
  const swap = () => { for (const [id, o] of fresh) { const was = blocks.get(id); if (was) { group.remove(was); was.geometry.dispose(); blocks.delete(id); } if (o) { group.add(o); blocks.set(id, o); } } fresh.clear(); };
  return {
    group, blocks,
    // The quality mode: 'high', 'medium' or 'low'.
    detail(level) { fine = level !== 'low'; },
    step(dt, all = false) {
      if (!map) read();
      // A stroke changes some eight blocks. Each picture makes one of them, and they appear together, so that no picture takes long and no seam opens.
      do {
        if (!queue.length && field.touched.size) { queue.push(...field.touched); field.touched.clear(); }
        if (queue.length) { const id = queue.shift(); fresh.set(id, build(id)); if (!queue.length) { for (const id of blocks.keys()) if (!fresh.has(id)) dim.add(id); swap(); } }
      } while (all && (queue.length || field.touched.size));
      if ((late -= dt) < 0 && blocks.size) { late = AGAIN; if (read()) for (const id of blocks.keys()) dim.add(id); }
      if (fire && fire.stamp !== burns) { burns = fire.stamp; for (const id of blocks.keys()) dim.add(id); }
      if (!queue.length) for (const id of dim) { dim.delete(id); shine(blocks.get(id)); if (!all) break; }
    },
  };
}
