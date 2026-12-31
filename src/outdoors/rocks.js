// 石頭和石壁：小溪邊、瀑布旁、高地的邊緣。
// Stones and the cliff. Few flat sides, like the pines; each side takes the snow or the moss by which way it faces, in the shader, so a season is two numbers.
import * as THREE from 'three';
import { GROUND_Y } from '../land.js';
import { solid } from './outside.js';
import { near, along } from './land.js';
import { EDGE, LEVELS, POOL, POND, WIDE, TOP, PLACES } from './map.js';
import { noise } from '../paint.js';
import { clamp, mix, smoothstep } from '../maths.js';

// 可以改：每個季節石頭的顏色（stone），朝上那面蓋着什麼顏色（colour），和多平才算朝上（from，越小蓋得越多）。
export const COVER = { winter: { stone: [0.31, 0.31, 0.33], colour: [0.80, 0.86, 0.93], from: 0.52 }, autumn: { stone: [0.175, 0.16, 0.14], colour: [0.10, 0.125, 0.035], from: 0.74 } };
const ROCK = [1, 1, 1];

function stone(kind) {                                                    // a ball with 80 sides, pushed in and out, then flat sides
  let s = 17 + kind * 71; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296, g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, by = new Map(), v = new THREE.Vector3(), col = [];
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = v.toArray().map(q => q.toFixed(3)).join(); let r = by.get(k); if (!r) by.set(k, r = 0.78 + 0.34 * rnd()); v.multiplyScalar(r); if (v.y > 0.55) v.y = mix(v.y, 0.55, 0.6); p.setXYZ(i, v.x, v.y * 0.78, v.z); }
  g.computeVertexNormals(); for (let i = 0; i < p.count; i += 3) { const k = 0.85 + 0.3 * rnd(); for (let j = 0; j < 3; j++) col.push(...ROCK.map((c, q) => c * k * (1 + (q - 1) * 0.02))); } g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.deleteAttribute('uv'); return g;
}

export function createRocks({ land, scene, clear = () => false }) {
  let s = 4711; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296, list = [], cover = { colour: { value: new THREE.Vector3() }, from: { value: 0.5 } }, grey = { value: new THREE.Vector3() }, tone = { cover, head: 'uniform vec3 grey;', move: 'c *= grey;', parts: { grey }, off: 0.5 };
  const lay = (x, z, size, { sink = 0.35, flat = 1, y = null, always = false } = {}) => { const r = { x, z, y: GROUND_Y + (y ?? land.y(x, z)) + size * (0.75 * flat - sink), size, flat, turn: rnd() * 6.28, kind: list.length % 3, tip: (rnd() - 0.5) * 0.3 }; if (always || !clear(x, z, 0.2 + size)) list.push(r); };      // clear: where a bridge or steps are
  const at = (line, s) => { let i = 1; while (i < line.length - 1 && line[i][2] < s) i++; const [ax, az, as] = line[i - 1], [bx, bz, bs] = line[i], t = clamp((s - as) / (bs - as || 1)), l = Math.hypot(bx - ax, bz - az) || 1; return [mix(ax, bx, t), mix(az, bz, t), (bx - ax) / l, (bz - az) / l]; };
  // Every small fall is a row of stones that holds the water back; then some along the banks, never on a path.
  for (let i = 1; i + 1 < LEVELS.length; i += 2) { const [x, z, dx, dz] = at(land.brook, LEVELS[i][0]); for (const k of [-1.3, -0.98, -0.52, 0.2, 0.74, 1.05, 1.4]) { const by = (rnd() - 0.5) * 0.26, size = (Math.abs(k) > 1 ? 0.34 : 0.14) + rnd() * 0.11; lay(x - dz * k * WIDE + dx * by, z + dx * k * WIDE + dz * by, size, { y: LEVELS[i][1] - (Math.abs(k) > 1 ? 0.05 : 0.15) + 0.06 * rnd(), sink: 0.45 }); } }
  for (let d = 5; d < land.brook.long - 3; d += 0.9) { const [x, z, dx, dz] = at(land.brook, d); if (rnd() < 0.45) continue; const side = rnd() < 0.5 ? -1 : 1, off = WIDE * (0.86 + rnd() * 0.5) * side, a = x - dz * off, b = z + dx * off; if (land.trail(a, b, 2).d > 1.1) lay(a, b, 0.12 + 0.3 * rnd() ** 2); }
  for (const [[x0, z0, a, b], n, big] of [[POOL, 26, 0.75], [POND, 24, 0.5]]) for (let i = 0; i < n; i++) { const t = (i + rnd() * 0.6) / n * 6.283, k = 0.97 + rnd() * 0.12, x = x0 + a * k * Math.cos(t), z = z0 + b * k * Math.sin(t); if (land.trail(x, z, 2).d > 1.1 && near(land.brook, x, z, 2).d > 1.1 && near(land.out, x, z, 2).d > 1.1) lay(x, z, 0.16 + big * rnd() ** 1.6); }

  for (const [x, z, size] of PLACES.climb) lay(x, z, size, { sink: 0.3, always: true });

  // The cliff: a wall of blocks along the edge, in front of the steep ground. Its foot stands lower than the water.
  const from = near(land.edge, 44, -22.2).s, to = near(land.edge, 22, -25).s, cols = Math.round(Math.abs(to - from) / 0.62), rows = 8, P = [], pos = [], col = [];
  for (let i = 0; i <= cols; i++) {
    const [x, z, dx, dz] = at(land.edge, mix(from, to, i / cols)), nx = -dz, nz = dx, side = Math.sign(near(land.edge, x + nx, z + nz).side) || 1, hx = nx * side, hz = nz * side, up = land.y(x + hx * 1.1, z + hz * 1.1), low = Math.min(land.y(x - hx * 0.9, z - hz * 0.9), land.y(x - hx * 0.45, z - hz * 0.45)) - 0.35, wide = along(EDGE.map(([a, b, w]) => [near(land.edge, a, b).s, w]), near(land.edge, x, z).s), show = 1 - smoothstep(4.5, 8, wide);
    P.push(Array.from({ length: rows + 1 }, (_, j) => { const v = j / rows, step = Math.floor(v * 4 + noise(i / cols * 3 + 5, 0.3, 5, 5, 2)) / 4, out = (0.62 - 0.42 * step + 0.42 * (noise(i / cols * 9, v * 2, 9, 7, 4) - 0.5) + 0.22 * (noise(i / cols * 23, v * 4, 23, 9, 8) - 0.5)) * show - (1 - show) * 1.4 - (v === 1 ? 1.1 : 0); return [x - hx * out + dx * 0.18 * (rnd() - 0.5), GROUND_Y + mix(low, up + (v === 1 ? -0.35 : 0.04), v === 1 ? 1 : v * 0.97), z - hz * out + dz * 0.18 * (rnd() - 0.5)]; }));
  }
  const tri = (...q) => { const k = 0.8 + 0.4 * rnd(); for (const p of q) { pos.push(...p); col.push(...ROCK.map(c => c * k)); } };
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const a = P[i][j], b = P[i + 1][j], c = P[i + 1][j + 1], d = P[i][j + 1]; if ((i + j) % 2) { tri(a, b, c); tri(a, c, d); } else { tri(a, b, d); tri(b, c, d); } }
  const wall = new THREE.BufferGeometry(); wall.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wall.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); wall.computeVertexNormals();
  { const n = wall.attributes.normal, p = wall.attributes.position; let out = 0; for (let i = 0; i < n.count; i += 9) { const e = near(land.edge, p.getX(i) + n.getX(i) * 0.3, p.getZ(i) + n.getZ(i) * 0.3).side - near(land.edge, p.getX(i), p.getZ(i)).side; out += e; } }
  for (const [x, z, k] of [[32.55, -27.1, 0.78], [35.5, -27.05, 0.86], [32.0, -26.6, 0.6], [36.1, -26.6, 0.62]]) lay(x, z, k, { y: TOP, sink: 0.62 });      // beside the lip of the fall
  // Icicles along the upper edge of the cliff, in winter. Long and short ones, away from the fall.
  const ice = { pos: [], col: [] }; for (let i = 1; i < cols; i++) { const [x, y, z] = P[i][rows - 1], to = P[i + 1][rows - 1]; if (x < 24.5 || x > 40 || Math.abs(x - 34) < 2.2) continue; const q = P[i][rows], l = Math.hypot(x - q[0], z - q[2]) || 1, ox = (x - q[0]) / l, oz = (z - q[2]) / l; for (let k = 0; k < 6; k++) { const f = (k + rnd()) / 6, a = mix(x, to[0], f) + ox * 0.03, b = mix(z, to[2], f) + oz * 0.03, h = mix(y, to[1], f), long = 0.10 + 0.62 * rnd() ** 2.2, r = 0.018 + 0.035 * long; for (let m = 0; m < 5; m++) { const s = m / 5 * 6.283, t = (m + 1) / 5 * 6.283, c = 0.8 + 0.25 * rnd(); ice.pos.push(a + r * Math.cos(s), h + 0.03, b + r * Math.sin(s), a + r * Math.cos(t), h + 0.03, b + r * Math.sin(t), a, h - long, b); for (let n = 0; n < 3; n++) ice.col.push(0.52 * c, 0.68 * c, 0.80 * c); } } }
  const hung = new THREE.BufferGeometry(); hung.setAttribute('position', new THREE.Float32BufferAttribute(ice.pos, 3)); hung.setAttribute('color', new THREE.Float32BufferAttribute(ice.col, 3)); hung.computeVertexNormals();
  // Some big ones at its foot.
  for (let i = 2; i < cols - 2; i++) { const p = P[i][0], q = P[i][rows]; if (rnd() < 0.4 || Math.abs(p[0] - 34) < 1.9 || land.trail(p[0], p[2], 3).d < 1.9) continue; const l = Math.hypot(p[0] - q[0], p[2] - q[2]) || 1, k = 0.35 + rnd() * 0.5; lay(p[0] + (p[0] - q[0]) / l * k, p[2] + (p[2] - q[2]) / l * k, 0.3 + 0.55 * rnd() ** 1.5); }

  const group = new THREE.Group(), material = solid(scene, { ...tone, off: 0.02, side: THREE.DoubleSide }), cliff = new THREE.Mesh(wall, material); cliff.name = 'outdoor-cliff'; cliff.renderOrder = 0.3; group.add(cliff); const icicles = new THREE.Mesh(hung, solid(scene, { side: THREE.DoubleSide })); icicles.name = 'outdoor-icicles'; icicles.renderOrder = 0.3; group.add(icicles);
  const m = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion(); for (let k = 0; k < 3; k++) { const mine = list.filter(r => r.kind === k), mesh = new THREE.InstancedMesh(stone(k), solid(scene, tone), mine.length); mine.forEach((r, i) => mesh.setMatrixAt(i, m.compose(new THREE.Vector3(r.x, r.y, r.z), q.setFromEuler(e.set(r.tip, r.turn, r.tip)), new THREE.Vector3(r.size * 1.15, r.size * r.flat, r.size * 0.95)))); mesh.computeBoundingSphere(); mesh.name = 'outdoor-stones'; mesh.renderOrder = 0.3; group.add(mesh); }
  return { group, list, cover, dress(name) { icicles.visible = name === 'winter'; cover.colour.value.set(...COVER[name].colour); cover.from.value = COVER[name].from; grey.value.set(...COVER[name].stone); } };
}
