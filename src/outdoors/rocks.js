// 石頭和石壁：小溪邊、瀑布旁、高地的邊緣。
// Stones and the cliff, all of them blocks cut flat by a few planes with their edges taken off (carve.js). Each side takes the snow or the moss by which way it faces, in the shader, so a season is two numbers.
// The cliff is built as rock lies: big masses, 2 to 4 m wide, that stand forward or back; each in beds with its own heights; each bed broken into blocks with dark cracks between. What stands back leaves a ledge, and on it lies thick snow.
import * as THREE from 'three';
import { GROUND_Y } from '../land.js';
import { solid } from './outside.js';
import { near, along } from './land.js';
import { EDGE, LEVELS, POOL, POND, WIDE, TOP, PLACES } from './map.js';
import { carve, triangles, snowOn } from './carve.js';
import { clamp, mix, smoothstep } from '../maths.js';

// 可以改：每個季節石頭的顏色（stone），朝上那面蓋着什麼顏色（colour），和多平才算朝上（from，越小蓋得越多）。
export const COVER = { winter: { stone: [0.31, 0.31, 0.33], colour: [0.80, 0.86, 0.93], from: 0.52 }, autumn: { stone: [0.175, 0.16, 0.14], colour: [0.10, 0.125, 0.035], from: 0.74 } };
// 可以改：BEVEL 是石頭的邊削掉多寬（公尺，大塊的），GLOW 是那條邊亮多少，SNOW 是石頭上的雪多厚。
const FALL = 34, GAP = 1.08;                                                // where the water comes down, and half as wide as the rock leaves free for it
const BEVEL = 0.07, GLOW = 1.28, SNOW = 0.15, WHITE = [0.80, 0.86, 0.93];
const many = seed => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const body = () => ({ pos: [], nor: [], col: [] }), shape = ({ pos, nor, col }) => { const g = new THREE.BufferGeometry(); for (const [k, v] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, 3)); return g; };

// A stone about 1 wide to each side, its top at 0.56. Broad below, broken above, no two sides alike. With it the snow that lies on it.
function stone(kind) {
  const rnd = many(29 + kind * 71), n = 7 + kind % 2, turn = rnd(), planes = [[(rnd() - 0.5) * 0.24, 1, (rnd() - 0.5) * 0.24, 0.55], [0, -1, 0, 0.6]];
  for (let i = 0; i < n; i++) { const a = (i + turn + 0.5 * rnd()) / n * 6.283, up = -0.1 + 0.4 * rnd(); planes.push([Math.cos(a), up, Math.sin(a), (0.78 + 0.2 * rnd()) * Math.hypot(1, up)]); }
  for (let i = 0; i < 5; i++) { const a = (i + 0.8 * rnd()) / 5 * 6.283, up = 0.7 + 0.9 * rnd(); planes.push([Math.cos(a), up, Math.sin(a), 0.78 + 0.13 * rnd()]); }
  const faces = carve(planes, 0.022), rock = body(), cap = body(), tone = new Map();
  triangles(faces, (p, m, f) => { if (!tone.has(f)) tone.set(f, (f.edge ? GLOW : 0.9 + 0.2 * rnd()) * (m[1] < -0.3 ? 0.6 : 1)); const k = tone.get(f) * mix(0.72, 1, smoothstep(-0.35, 0.15, p[1])); rock.pos.push(...p); rock.nor.push(...m); rock.col.push(k, k, k); });
  const top = faces.reduce((a, f) => f.n[1] > a.n[1] ? f : a); snowOn(top.ring, 0.17, (p, m) => { cap.pos.push(...p); cap.nor.push(...m); cap.col.push(...WHITE); }, 0.05);
  return { rock: shape(rock), cap: shape(cap) };
}

export function createRocks({ land, scene, clear = () => false }) {
  const rnd = many(4711), list = [], cover = { colour: { value: new THREE.Vector3() }, from: { value: 0.5 } }, grey = { value: new THREE.Vector3() }, tone = { cover, head: 'uniform vec3 grey;', move: 'c *= grey;', parts: { grey }, off: 0.5 };
  const lay = (x, z, size, { sink = 0.35, flat = 1, y = null, always = false } = {}) => { const r = { x, z, y: GROUND_Y + (y ?? land.y(x, z)) + size * (0.75 * flat - sink), size, flat, turn: rnd() * 6.28, kind: list.length % 3, tip: (rnd() - 0.5) * 0.3 }; if (always || !clear(x, z, 0.2 + size)) list.push(r); };      // clear: where a bridge or steps are
  const at = (line, s) => { let i = 1; while (i < line.length - 1 && line[i][2] < s) i++; const [ax, az, as] = line[i - 1], [bx, bz, bs] = line[i], t = clamp((s - as) / (bs - as || 1)), l = Math.hypot(bx - ax, bz - az) || 1; return [mix(ax, bx, t), mix(az, bz, t), (bx - ax) / l, (bz - az) / l]; };
  // Every small fall is a row of stones that holds the water back; then some along the banks, never on a path.
  for (let i = 1; i + 1 < LEVELS.length; i += 2) { const [x, z, dx, dz] = at(land.brook, LEVELS[i][0]); for (const k of [-1.3, -0.98, -0.52, 0.2, 0.74, 1.05, 1.4]) { const by = (rnd() - 0.5) * 0.26, size = (Math.abs(k) > 1 ? 0.34 : 0.14) + rnd() * 0.11; lay(x - dz * k * WIDE + dx * by, z + dx * k * WIDE + dz * by, size, { y: LEVELS[i][1] - (Math.abs(k) > 1 ? 0.05 : 0.15) + 0.06 * rnd(), sink: 0.45 }); } }
  for (let d = 5; d < land.brook.long - 3; d += 0.9) { const [x, z, dx, dz] = at(land.brook, d); if (rnd() < 0.45) continue; const side = rnd() < 0.5 ? -1 : 1, off = WIDE * (0.86 + rnd() * 0.5) * side, a = x - dz * off, b = z + dx * off; if (land.trail(a, b, 2).d > 1.1) lay(a, b, 0.12 + 0.3 * rnd() ** 2); }
  for (const [[x0, z0, a, b], n, big] of [[POOL, 26, 0.75], [POND, 24, 0.5]]) for (let i = 0; i < n; i++) { const t = (i + rnd() * 0.6) / n * 6.283, k = 0.97 + rnd() * 0.12, x = x0 + a * k * Math.cos(t), z = z0 + b * k * Math.sin(t); if (land.trail(x, z, 2).d > 1.1 && near(land.brook, x, z, 2).d > 1.1 && near(land.out, x, z, 2).d > 1.1) lay(x, z, 0.16 + big * rnd() ** 1.6); }

  for (const [x, z, size] of PLACES.climb) lay(x, z, size, { sink: 0.3, always: true });

  // The cliff. Everything is told in metres along the edge, up, and out of the rock.
  const wide = d => along(EDGE.map(([a, b, w]) => [near(land.edge, a, b).s, w]), d), side = (() => { const [x, z, dx, dz] = at(land.edge, near(land.edge, 34, -26.6).s); return near(land.edge, x - dz, z + dx).side > 0 ? 1 : -1; })();
  const place = (d, out, y) => { const [x, z, dx, dz] = at(land.edge, d); return [x + dz * side * out, y, z - dx * side * out]; }, rock = body(), white = body(), ice = body(), feet = [];
  const start = near(land.edge, FALL, -26.6).s, from = near(land.edge, 41.6, -23.9).s, to = near(land.edge, 24.6, -24.8).s, first = Math.min(from, to), last = Math.max(from, to);
  // One block: from a to b along the edge, low to high, its front `out` metres from the edge.
  function block(a, b, low, high, out, { tone = 1, snow = true, lean = 0.04, cuts = 3, bent = 1, face = 0 } = {}) {
    const w = (b - a) / 2, h = (high - low) / 2, mid = (a + b) / 2, [cx, , cz] = place(mid, 0, 0), [ox, , oz] = place(mid, 1, 0).map((v, i) => v - [cx, 0, cz][i]), [sx, sz] = [-oz, ox], back = 1.25, yaw = face + (rnd() - 0.5) * 0.3, roll = (rnd() - 0.5) * 0.09 * bent, planes = [[1, roll + 0.1 * (rnd() - 0.5), 0, w + 0.01], [-1, 0.1 * (rnd() - 0.5) - roll, 0, w + 0.01], [roll, 1, 0.03 + 0.05 * rnd(), h], [0, -1, 0, h + 0.02], [0, 0, -1, back], [yaw, lean + 0.16 * rnd(), 1, 0.06]];
    for (let i = 0; i < cuts; i++) { const e = i % 2 ? 1 : -1, t = 0.35 + 1.1 * rnd() ** 1.5, r = (0.1 + 0.75 * rnd() ** 1.6) * Math.min(w, 0.9), v = (rnd() - 0.4) * 0.8; planes.push([e * t, v, 1, t * w + Math.abs(v) * h * 0.6 - r * t]); }      // the corners towards you, broken off
    if (h > 0.25 && rnd() < 0.75) planes.push([(rnd() - 0.5) * 1.1, 0.9, 1, h * 0.9 - 0.02 - 0.24 * rnd()]);
    const faces = carve(planes, Math.min(BEVEL, w * 0.2, h * 0.25)), world = ([u, y, o]) => [cx + sx * u + ox * (o + out), GROUND_Y + (low + high) / 2 + y, cz + sz * u + oz * (o + out)], turned = ([u, y, o]) => [sx * u + ox * o, y, sz * u + oz * o], mine = tone * (0.9 + 0.2 * rnd()), tones = new Map();
    triangles(faces, (p, m, f) => { if (m[2] < -0.8) return; if (!tones.has(f)) tones.set(f, f.edge ? (m[2] > 0.3 && m[1] > -0.4 ? GLOW : 0.85) : (0.95 + 0.1 * rnd()) * (Math.abs(m[0]) > 0.9 ? 0.62 : 1) * (m[1] < -0.5 ? 0.5 : 1)); const y = (p[1] + h) / 2 / h, k = mine * tones.get(f) * mix(0.8, 1.04, y) * mix(0.45, 1, smoothstep(-0.9, -0.25, p[2])); rock.pos.push(...world(p)); rock.nor.push(...turned(m)); rock.col.push(k, k, k * 1.01); });
    const top = faces.reduce((a, f) => f.n[1] > a.n[1] ? f : a); if (snow) { snowOn(top.ring, SNOW * (0.8 + 0.7 * rnd()) * Math.min(1, w * 1.6), (p, m) => { white.pos.push(...world(p)); white.nor.push(...turned(m)); white.col.push(...WHITE); }, 0.035); }
  }
  // How far out the ground itself reaches at a height: where the slope is gentle the blocks stand on it like steps.
  const reach = (d, y) => { let o = 1.6; while (o > -1 && land.y(...[0, 2].map(i => place(d, o, 0)[i])) < y) o -= 0.1; return o; };
  const behind = y => 1.15 * Math.sqrt(2 * Math.max(0, TOP - 0.1 - y) / 9.81) - 0.36;      // the rock behind the falling water: a hand behind it all the way down (fall.js)
  // 可以改：一大片岩壁多寬、一層多高（公尺，最小和最大）。
  const MASS = [1.3, 3.1], BED = [0.4, 1.5];
  const joints = []; for (const way of [-1, 1]) { let d = start + way * GAP; joints.push(d); while (way < 0 ? d > first : d < last) { d += way * mix(...MASS, rnd()); joints.push(d); } } joints.sort((a, b) => a - b);
  for (let i = 0; i + 1 < joints.length; i++) {
    const a = joints[i], b = joints[i + 1], mid = (a + b) / 2, fall = Math.abs(mid - start) < 0.1, by = !fall && Math.min(Math.abs(a - start), Math.abs(b - start)) < GAP + 0.1, [ux, , uz] = place(mid, -1.3, 0), [lx, , lz] = place(mid, 1.2, 0); if (wide(mid) > 4.2) continue;
    const low = Math.min(land.y(lx, lz), LEVELS[0][1]) - 0.4, high = fall ? TOP - 0.34 : land.y(ux, uz) + 0.03 + (by ? 0.12 : 0.1 * rnd()), forward = fall ? 0 : by ? 0.6 : i % 2 ? 0.1 + 0.2 * rnd() : 0.5 + 0.4 * rnd(), tall = !fall && rnd() < 0.42, face = fall ? 0 : (i % 2 ? 1 : -1) * (0.1 + 0.4 * rnd()), shade = 0.86 + 0.26 * rnd(); let y = low, step = 0;
    const beds = []; while (y < high - 0.05) { let t = fall ? 0.5 + 0.35 * rnd() : tall && y > low ? mix(1.5, 2.6, rnd()) : mix(...BED, rnd() ** 1.4); if (high - y - t < 0.35) t = high - y; beds.push([y, y + t]); y += t; }
    beds.forEach(([y0, y1], k) => {
      const up = k / Math.max(1, beds.length - 1), foot = fall ? behind((y0 + y1) / 2) : Math.max(0, reach(mid, (y0 + y1) / 2)), out = foot + forward + (fall ? 0 : 0.62 * (1 - up)) + (rnd() - 0.5) * (fall ? 0.08 : 0.34); if (!fall && land.trail(...[0, 2].map(i => place(mid, out, 0)[i]), 3).d < 1.3) return;
      const n = Math.max(1, Math.round((b - a) / mix(0.7, tall ? 1.3 : 2.6, rnd()))), cut = [a, ...Array.from({ length: n - 1 }, (_, i) => mix(a, b, (i + 0.7 + 0.6 * rnd()) / n)), b];
      for (let j = 0; j < n; j++) { const o = out + (j || n > 1 ? (rnd() - 0.5) * 0.46 : 0), drop = fall ? 0 : k === beds.length - 1 ? rnd() * 0.05 : rnd() * 0.12; block(cut[j], cut[j + 1], y0, y1 - drop, o, { tone: fall ? 0.55 : shade, snow: !fall, face }); if (k === 0) feet.push([(cut[j] + cut[j + 1]) / 2, o]);
        // Icicles hang in groups under some of the edges, the long ones in the middle.
        if (!fall && k > 0 && rnd() < 0.62) { const w = cut[j + 1] - cut[j], long = 0.2 + 0.5 * rnd(), c = mix(cut[j], cut[j + 1], 0.3 + 0.4 * rnd()), half = Math.min(w * 0.36, 0.2 + 0.35 * rnd()); for (let q = 0; q < half * 26; q++) { const f = (rnd() * 2 - 1), l = long * (1 - f * f * 0.8) * (0.35 + 0.65 * rnd()), r = 0.016 + 0.04 * l, [x, , z] = place(c + f * half, o + 0.03 - 0.05 * rnd(), 0), h = GROUND_Y + y1 - 0.03; for (let m = 0; m < 5; m++) { const s = m / 5 * 6.283, t = (m + 1) / 5 * 6.283, g = 0.85 + 0.2 * rnd(); ice.pos.push(x + r * Math.cos(s), h, z + r * Math.sin(s), x + r * Math.cos(t), h, z + r * Math.sin(t), x, h - l, z); for (const e of [s, t, (s + t) / 2]) ice.nor.push(Math.cos(e), 0.2, Math.sin(e)); ice.col.push(0.66 * g, 0.80 * g, 0.90 * g, 0.66 * g, 0.80 * g, 0.90 * g, 0.42 * g, 0.62 * g, 0.76 * g); } } } }
    });
  }
  for (const [x, z, k] of [[32.3, -27.35, 0.55], [35.7, -27.4, 0.62], [31.6, -26.9, 0.4], [36.75, -26.8, 0.42]]) lay(x, z, k, { y: TOP, sink: 0.5 });      // beside the lip of the fall
  // At its foot lies what has come down: a big one, with smaller ones close beside it.
  for (const [d, o] of feet) { const [x, , z] = place(d, o, 0); if (rnd() < 0.45 || Math.abs(x - FALL) < 2 || land.trail(x, z, 3).d < 2.1) continue; const big = 0.34 + 0.42 * rnd() ** 1.4, put = (e, f, size) => { const [px, , pz] = place(d + e, o + f, 0); if (land.trail(px, pz, 3).d > 1.9) lay(px, pz, size); }; put(0, 0.2 + big * 0.5, big); for (let i = 0, n = 1 + Math.floor(2.4 * rnd()); i < n; i++) { const e = i % 2 ? 1 : -1; put(e * (big + 0.12 + 0.2 * rnd()), 0.35 + big * (0.4 + 0.6 * rnd()), big * (0.3 + 0.25 * rnd())); } }

  const group = new THREE.Group(), material = solid(scene, { ...tone, off: 0.02, side: THREE.DoubleSide }), winter = [];
  for (const [name, g, m] of [['outdoor-cliff', rock, material], ['outdoor-icicles', ice, solid(scene, { side: THREE.DoubleSide, off: 0.02 })], ['outdoor-caps', white, solid(scene, { off: 0.1 })]]) { const mesh = new THREE.Mesh(shape(g), m); mesh.name = name; mesh.renderOrder = 0.3; group.add(mesh); if (g !== rock) winter.push(mesh); }
  const m = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion(); for (let k = 0; k < 3; k++) { const mine = list.filter(r => r.kind === k), { rock, cap } = stone(k);
    for (const [name, g, material] of [['outdoor-stones', rock, solid(scene, tone)], ['outdoor-stone-caps', cap, solid(scene, { off: 0.5 })]]) { const mesh = new THREE.InstancedMesh(g, material, mine.length); mine.forEach((r, i) => mesh.setMatrixAt(i, m.compose(new THREE.Vector3(r.x, r.y, r.z), q.setFromEuler(e.set(r.tip, r.turn, r.tip)), new THREE.Vector3(r.size * 1.15, r.size * r.flat, r.size * 0.95)))); mesh.computeBoundingSphere(); mesh.name = name; mesh.renderOrder = 0.3; group.add(mesh); if (g === cap) winter.push(mesh); } }
  return { group, list, cover, dress(name) { for (const o of winter) o.visible = name === 'winter'; cover.colour.value.set(...COVER[name].colour); cover.from.value = COVER[name].from; grey.value.set(...COVER[name].stone); } };
}
