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

// 可以改：每個季節石頭的顏色（stone）、石壁的顏色（cliff），朝上那面蓋着什麼顏色（colour），和多平才算朝上（from，越小蓋得越多）。
export const COVER = { winter: { stone: [0.235, 0.245, 0.27], cliff: [0.185, 0.195, 0.225], colour: [0.80, 0.86, 0.93], from: 0.52 }, autumn: { stone: [0.175, 0.16, 0.14], cliff: [0.13, 0.12, 0.108], colour: [0.10, 0.125, 0.035], from: 0.74 } };
// 可以改：BEVEL 是石頭的邊削掉多寬（公尺，大塊的），GLOW 是那條邊亮多少，SNOW 是石頭上的雪多厚。
const FALL = 34, GAP = 1.08;                                                // where the water comes down, and half as wide as the rock leaves free for it
const BEVEL = 0.07, GLOW = 1.2, SNOW = 0.15, WHITE = [0.80, 0.86, 0.93];
const many = seed => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const body = () => ({ pos: [], nor: [], col: [] }), shape = ({ pos, nor, col }) => { const g = new THREE.BufferGeometry(); for (const [k, v] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, 3)); return g; };

// Kind 3 is for the small ones: without the narrow sides along its edges, a third of the triangles.
// A stone about 1 wide to each side, its top at 0.56. Broad below, broken above, no two sides alike.
const rounded = ring => ring.flatMap((p, i) => { const q = ring[(i + 1) % ring.length], c = Math.hypot(p[0] - q[0], p[2] - q[2]) < 0.08 ? [0.5] : [0.22, 0.78]; return c.map(t => p.map((v, k) => mix(v, q[k], t))); });
const cutRing = (ring, o) => ring.flatMap((p, i) => { const q = ring[(i + 1) % ring.length], a = p[2] - o, b = q[2] - o; return [...a >= 0 ? [p] : [], ...a >= 0 !== b >= 0 ? [p.map((v, k) => mix(v, q[k], a / (a - b)))] : []]; });      // what of a top lies further out than o
function stone(kind) {
  const rnd = many(29 + kind * 71), n = 7 + kind % 2, turn = rnd(), planes = [[(rnd() - 0.5) * 0.24, 1, (rnd() - 0.5) * 0.24, 0.55], [0, -1, 0, 0.6]];
  for (let i = 0; i < n; i++) { const a = (i + turn + 0.5 * rnd()) / n * 6.283, up = -0.1 + 0.4 * rnd(); planes.push([Math.cos(a), up, Math.sin(a), (0.78 + 0.2 * rnd()) * Math.hypot(1, up)]); }
  for (let i = 0; i < 5; i++) { const a = (i + 0.8 * rnd()) / 5 * 6.283, up = 0.7 + 0.9 * rnd(); planes.push([Math.cos(a), up, Math.sin(a), 0.88 + 0.13 * rnd()]); }
  const faces = carve(planes, kind < 3 ? 0.022 : 0), rock = body(), tone = new Map();
  triangles(faces, (p, m, f) => { if (!tone.has(f)) tone.set(f, (f.edge ? GLOW : 0.9 + 0.2 * rnd()) * (m[1] < -0.3 ? 0.6 : 1)); const k = tone.get(f) * mix(0.72, 1, smoothstep(-0.35, 0.15, p[1])); rock.pos.push(...p); rock.nor.push(...m); rock.col.push(k, k, k); });
  return shape(rock);
}

export function createRocks({ land, scene, clear = () => false }) {
  const rnd = many(4711), list = [], cover = { colour: { value: new THREE.Vector3() }, from: { value: 0.5 } }, grey = { value: new THREE.Vector3() }, dark = { value: new THREE.Vector3() }, tone = { cover, head: 'uniform vec3 grey;', move: 'c *= grey;', parts: { grey }, off: 0.5, grain: ['stone'] }, soaked = { ...tone, head: 'uniform vec3 grey; attribute float wet;', move: 'c *= grey * mix(vec3(0.64, 0.68, 0.72), vec3(1.0), smoothstep(wet, wet + 0.09, p.y));' };
  const lies = (x, z, r) => { const mid = land.y(x, z); return mix(mid, Math.min(mid, land.y(x - r, z), land.y(x + r, z), land.y(x, z - r), land.y(x, z + r)), mid > LEVELS[0][1] + 0.3 ? 0.7 : 0); };      // on a slope a stone lies as low as its lower side
  const lay = (x, z, size, { sink = 0.35, flat = 1, y = null, always = false } = {}) => { const r = { x, z, y: GROUND_Y + (y ?? lies(x, z, size * 0.8)) + size * (0.75 * flat - sink), size, flat, turn: rnd() * 6.28, kind: size < 0.3 ? 3 : list.length % 3, tip: (rnd() - 0.5) * 0.3 }; if (always || !clear(x, z, 0.2 + size)) list.push(r); };      // clear: where a bridge or steps are
  const at = (line, s) => { let i = 1; while (i < line.length - 1 && line[i][2] < s) i++; const [ax, az, as] = line[i - 1], [bx, bz, bs] = line[i], t = clamp((s - as) / (bs - as || 1)), l = Math.hypot(bx - ax, bz - az) || 1; return [mix(ax, bx, t), mix(az, bz, t), (bx - ax) / l, (bz - az) / l]; };
  // Every small fall is a row of stones that holds the water back; then some along the banks, never on a path.
  for (let i = 1; i + 1 < LEVELS.length; i += 2) { const [x, z, dx, dz] = at(land.brook, LEVELS[i][0]); for (const k of [-1.3, -0.98, -0.52, 0.2, 0.74, 1.05, 1.4]) { const by = (rnd() - 0.5) * 0.26, size = (Math.abs(k) > 1 ? 0.34 : 0.14) + rnd() * 0.11; lay(x - dz * k * WIDE + dx * by, z + dx * k * WIDE + dz * by, size, { y: LEVELS[i][1] - (Math.abs(k) > 1 ? 0.05 : 0.15) + 0.06 * rnd(), sink: 0.45 }); } }
  for (let d = 5; d < land.brook.long - 3; d += 0.9) { const [x, z, dx, dz] = at(land.brook, d); if (rnd() < 0.45) continue; const side = rnd() < 0.5 ? -1 : 1, off = WIDE * (0.86 + rnd() * 0.5) * side, a = x - dz * off, b = z + dx * off; if (land.trail(a, b, 2).d > 1.1) lay(a, b, 0.12 + 0.3 * rnd() ** 2); }
  for (const [[x0, z0, a, b], n, big] of [[POOL, 26, 0.75], [POND, 24, 0.5]]) for (let i = 0; i < n; i++) { const t = (i + rnd() * 0.6) / n * 6.283, k = 0.97 + rnd() * 0.12, x = x0 + a * k * Math.cos(t), z = z0 + b * k * Math.sin(t); if (land.trail(x, z, 2).d > 1.1 && near(land.brook, x, z, 2).d > 1.1 && near(land.out, x, z, 2).d > 1.1 && land.y(x, z) < 1) lay(x, z, 0.16 + big * rnd() ** 1.6); }

  for (const [x, z, size] of PLACES.climb) lay(x, z, size, { sink: 0.3, always: true });

  // The cliff. Everything is told in metres along the edge, up, and out of the rock.
  const wide = d => along(EDGE.map(([a, b, w]) => [near(land.edge, a, b).s, w]), d), side = (() => { const [x, z, dx, dz] = at(land.edge, near(land.edge, 34, -26.6).s); return near(land.edge, x - dz, z + dx).side > 0 ? 1 : -1; })();
  const place = (d, out, y) => { const [x, z, dx, dz] = at(land.edge, d); return [x + dz * side * out, y, z - dx * side * out]; }, rock = body(), white = body(), ice = body(), feet = [], tops = [];
  const start = near(land.edge, FALL, -26.6).s, from = near(land.edge, 41.6, -23.9).s, to = near(land.edge, 24.6, -24.8).s, first = Math.min(from, to), last = Math.max(from, to);
  // One block: from a to b along the edge, low to high, its front `out` metres from the edge. shut: its back can be seen from the hill; sunk: metres lower than told.
  function block(a, b, low, high, out, { tone = 1, snow = true, lean = 0.04, cuts = 3, bent = 1, face = 0, hang = false, above = -9, back = 1.25, whole = false, shut = false, sunk = 0 } = {}) {
    const w = (b - a) / 2, h = (high - low) / 2, mid = (a + b) / 2, [cx, , cz] = place(mid, 0, 0), [ox, , oz] = place(mid, 1, 0).map((v, i) => v - [cx, 0, cz][i]), [sx, sz] = [oz, -ox], yaw = face + (rnd() - 0.5) * 0.3 * bent, roll = (rnd() - 0.5) * 0.16 * bent, planes = [[1, roll + 0.1 * (rnd() - 0.5), 0, w + 0.03], [-1, 0.1 * (rnd() - 0.5) - roll, 0, w + 0.03], [roll, 1, 0.03 + 0.05 * rnd(), h], [0, -1, 0, h + 0.02], [0, 0, -1, back], [yaw, lean + 0.16 * rnd(), 1, 0.06]];
    for (let i = 0; i < cuts; i++) { const e = i % 2 ? 1 : -1, t = 0.35 + 1.1 * rnd() ** 1.5, r = (0.1 + 0.75 * rnd() ** 1.6) * Math.min(w, 0.9), v = (rnd() - 0.4) * 0.8; planes.push([e * t, v, 1, t * w + Math.abs(v) * h * 0.6 - r * t]); }      // the corners towards you, broken off
    for (const e of [-1, 1]) for (const v of [1, -1]) if (bent > 0.5 && rnd() < (v > 0 ? 0.6 : 0.3)) { const t = 0.35 + 0.9 * rnd(); planes.push([e, v * t, 0.35 * rnd(), w + t * h - (v > 0 ? 0.12 + 0.5 * rnd() ** 2 : 0.2 * rnd()) * Math.min(w, h, 0.9)]); }      // and the corners of its outline, so that it is no brick
    if (h > 0.25 && rnd() < 0.6) planes.push([(rnd() - 0.5) * 1.1, 0.9, 1, h * 0.9 - 0.02 - 0.24 * rnd()]);
    const faces = carve(planes, Math.min(BEVEL, w * 0.2, h * 0.25)), world = ([u, y, o]) => [cx + sx * u + ox * (o + out), GROUND_Y + (low + high) / 2 + y - sunk, cz + sz * u + oz * (o + out)], turned = ([u, y, o]) => [sx * u + ox * o, y, sz * u + oz * o], mine = tone * (0.9 + 0.2 * rnd()), tones = new Map();
    triangles(faces, (p, m, f) => { if (m[2] < -0.8 && !whole) { if (!shut) return; tones.set(f, 1); } if (!tones.has(f)) tones.set(f, f.edge ? (m[2] > 0.3 && m[1] > -0.4 ? GLOW : 0.85) : (0.95 + 0.1 * rnd()) * (Math.abs(m[0]) > 0.9 ? 0.75 : 1) * (m[1] < -0.5 ? 0.7 : 1)); const y = (p[1] + h) / 2 / h, k = mine * tones.get(f) * mix(0.8, 1.04, y) * (!whole && !shut ? mix(0.45, 1, smoothstep(-0.9, -0.25, p[2])) : 1); rock.pos.push(...world(p)); rock.nor.push(...turned(m)); const w = mix(0.62, 1, smoothstep(0.02, 0.16, world(p)[1] - GROUND_Y - LEVELS[0][1])); rock.col.push(k * w, k * w, k * w * 1.01); });
    const top = faces.reduce((a, f) => f.n[1] > a.n[1] ? f : a); const shelf = cutRing(top.ring, above - out - 0.12), all = shelf.reduce((s, p, i) => { const q = shelf[(i + 1) % shelf.length]; return [s[0] + (p[2] * q[0] - p[0] * q[2]) / 2, s[1] + Math.hypot(p[0] - q[0], p[2] - q[2])]; }, [0, 0]); if (snow && high > LEVELS[0][1] + 0.25 && Math.abs(all[0]) > 0.12 * all[1]) { snowOn(rounded(rounded(shelf)), SNOW * (0.8 + 0.7 * rnd()) * Math.min(1, w * 1.6), (p, m) => { white.pos.push(...world(p)); white.nor.push(...turned(m)); white.col.push(...WHITE); }, 0.045);
      // Icicles hang in groups from the front rim of the snow, the long ones in the middle of a group.
      if (hang) {
        const long = 0.22 + 0.5 * rnd(), c = (rnd() - 0.5) * w, half = Math.min(w * 0.7, 0.22 + 0.35 * rnd()), front = (u, y) => { let o = 9, up = 0; for (const [a, b, c, d] of planes) if (c > 0) { const v = (d - a * u - b * y) / c; if (v < o) { o = v; up = b / Math.hypot(a, b, c); } } return [o, up]; };
        for (let i = 0; i < half * 26; i++) {
          const f = rnd() * 2 - 1, u = c + f * half, deep = long * (1 - f * f * 0.8) * (0.35 + 0.65 * rnd()), r = 0.016 + 0.04 * deep, v = h - 0.03; if (Math.abs(u) > w - 0.08 || front(u, v)[1] > 0.3) continue; const [x, y, z] = world([u, h - 0.05, Math.max(front(u, v)[0], front(u, v - deep * 0.7)[0] - 0.02) + 0.005]);
          for (let m = 0; m < 5; m++) { const s = m / 5 * 6.283, e = (m + 1) / 5 * 6.283, g = 0.85 + 0.2 * rnd(); ice.pos.push(x + r * Math.cos(s), y, z + r * Math.sin(s), x + r * Math.cos(e), y, z + r * Math.sin(e), x, y - deep, z); for (const v of [s, e, (s + e) / 2]) ice.nor.push(Math.cos(v), 0.2, Math.sin(v)); ice.col.push(0.66 * g, 0.80 * g, 0.90 * g, 0.66 * g, 0.80 * g, 0.90 * g, 0.42 * g, 0.62 * g, 0.76 * g); } } }
    }
  }
  // How far out the ground itself reaches at a height: where the slope is gentle the blocks stand on it like steps.
  const reach = (d, y) => { let o = 1.6; while (o > -1 && land.y(...[0, 2].map(i => place(d, o, 0)[i])) < y) o -= 0.1; return o; };
  const behind = y => 1.15 * Math.sqrt(2 * Math.max(0, TOP - 0.1 - y) / 9.81) - 0.46 - 0.24 * smoothstep(TOP - 1.3, TOP - 0.5, y);      // the rock behind the falling water: a hand behind it all the way down (fall.js)
  // 可以改：一大片岩壁多寬、一層多高（公尺，最小和最大）。
  const MASS = [1.3, 3.1], BED = [0.55, 1.5];
  const joints = []; for (const way of [-1, 1]) { let d = start + way * GAP; joints.push(d); while (way < 0 ? d > first : d < last) { d += way * mix(...MASS, rnd()); joints.push(d); } } joints.sort((a, b) => a - b);
  for (let i = 0; i + 1 < joints.length; i++) {
    const a = joints[i], b = joints[i + 1], mid = (a + b) / 2, fall = Math.abs(mid - start) < 0.1, by = !fall && Math.min(Math.abs(a - start), Math.abs(b - start)) < GAP + 0.1, [ux, , uz] = place(mid, -1.3, 0), [lx, , lz] = place(mid, 1.2, 0); if (wide(mid) > 4.2) continue;
    const low = Math.min(land.y(lx, lz), LEVELS[0][1]) - 0.4, high = fall ? TOP - 0.34 : by ? TOP + 0.12 : land.y(ux, uz) + 0.03 + 0.1 * rnd() - (i < 1 || i + 2 >= joints.length ? 1.5 : i < 2 || i + 3 >= joints.length ? 0.55 : 0), forward = fall ? 0 : by ? 0.6 : i % 2 || i < 1 || i + 2 >= joints.length ? 0.1 + 0.2 * rnd() : 0.5 + 0.4 * rnd(), tall = !fall && (by || rnd() < 0.5), face = fall ? 0 : (i % 2 ? 1 : -1) * (0.1 + 0.4 * rnd()), shade = 0.86 + 0.26 * rnd(); let y = low, step = 0;
    const beds = []; while (y < high - 0.05) { let t = fall ? 0.5 + 0.35 * rnd() : tall && y > low ? mix(1.5, 2.6, rnd()) : mix(...BED, rnd()); if (high - y - t < 0.35) t = high - y; beds.push([y, y + t]); y += t; }
    const feetAt = beds.map(([y0, y1]) => fall ? behind((y0 + y1) / 2) : Math.max(0, reach(mid, (y0 + y1) / 2))), outs = feetAt.map((foot, k) => { const up = k / Math.max(1, beds.length - 1); return foot + forward + (fall ? 0 : 0.62 * (1 - up)) + (rnd() - 0.5) * (fall ? 0.08 : 0.34); });
    beds.forEach(([y0, y1], k) => {
      const out = outs[k], foot = feetAt[k]; if (!fall && land.trail(...[0, 2].map(i => place(mid, out, 0)[i]), 3).d < 1.3) return;
      if (!fall) block(a - 0.35, b + 0.35, y0, y1 - 0.12, Math.min(out - 0.3, foot + 0.12), { sunk: k === beds.length - 1 ? 0.33 : 0, tone: 0.5, snow: false, cuts: 0 });      // dark rock behind the cracks
      const n = Math.max(1, Math.round((b - a) / mix(0.7, tall ? 1.3 : 2.6, rnd()))), cut = [a, ...Array.from({ length: n - 1 }, (_, i) => mix(a, b, (i + 0.7 + 0.6 * rnd()) / n)), b];
      for (let j = 0; j < n; j++) { const o = out + (j || n > 1 ? (rnd() - 0.5) * 0.46 : 0), drop = fall ? 0 : k === beds.length - 1 ? rnd() * 0.05 : rnd() * 0.12; block(cut[j] - (fall && !j ? 0.3 : 0), cut[j + 1] + (fall && j === n - 1 ? 0.3 : 0), y0, y1 - drop, o, { sunk: fall && k === beds.length - 1 ? 0.24 : 0, tone: fall ? 0.55 : shade, snow: !fall, face, bent: fall ? 0.15 : 1, back: fall ? 2.1 : by ? o + 1.6 : 1.25, whole: fall || by, shut: k === beds.length - 1, cuts: fall ? 1 : 1 + Math.floor(3 * rnd()), above: k + 1 < beds.length ? outs[k + 1] : -9, hang: !fall && k > 0 && rnd() < 0.62 }); if (k === beds.length - 1 && !fall) tops.push([cut[j], cut[j + 1], y1 - drop, o]); if (k === 0) feet.push([(cut[j] + cut[j + 1]) / 2, o]);
      }
    });
  }
  // Snow lies from the hill up to the front of the topmost blocks, over the cracks between them, or whoever stands up there looks down into the dark behind the wall.
  tops.sort((p, q) => p[0] - q[0]); for (const way of [-1, 1]) {
    const mine = tops.filter(([a, b]) => way * ((a + b) / 2 - start) > 0), [d0, d1] = [mine[0][0], mine.at(-1)[1]], n = Math.ceil((d1 - d0) / 0.3), of = d => { const t = mine.find(([, b]) => d <= b) ?? mine.at(-1); return [t[2], t[3]]; }, net = [];
    for (let i = 0; i <= n; i++) { const d = mix(d0, d1, i / n), some = [-0.45, -0.15, 0.15, 0.45].map(e => of(d + e)), h = some.reduce((s, v) => s + v[0], 0) / 4 - 0.02, o = Math.min(...some.map(v => v[1])) - 0.6;
      net.push([-2.6, -1.9, Math.min(-1.3, o - 0.4), mix(Math.min(-1.3, o - 0.4), o, 0.5), o, o + 0.02].map((out, k) => { const [x, , z] = place(d, out, 0), l = land.y(x, z), here = smoothstep(0, 1, Math.min(i, n - i) * 0.3) * smoothstep(1, 1.9, land.trail(x, z, 3).d); return [x, GROUND_Y + mix(l - 0.08, k === 0 ? l - 0.05 : k === 1 ? Math.max(l, mix(l, h, 0.5)) + 0.01 : k === 5 ? h - 0.4 : Math.max(l + 0.02, h), here), z]; })); }
    const nor = net.map((row, i) => row.map((p, k) => { const [a, b, c, d] = [net[Math.max(i - 1, 0)][k], net[Math.min(i + 1, n)][k], row[Math.max(k - 1, 0)], row[Math.min(k + 1, 5)]].map(v => new THREE.Vector3(...v)), v = b.sub(a).cross(d.sub(c)).normalize(); return v.multiplyScalar(v.y < 0 ? -1 : 1).toArray(); })), up = new THREE.Vector3(), one = new THREE.Vector3(), two = new THREE.Vector3();
    for (let i = 0; i < n; i++) for (let k = 0; k < 5; k++) for (let [a, b, c] of [[[i, k], [i + 1, k], [i, k + 1]], [[i + 1, k], [i + 1, k + 1], [i, k + 1]]]) { const at = ([r, s]) => net[r][s], N = ([r, s]) => nor[r][s]; one.set(...at(b)).sub(up.set(...at(a))); two.set(...at(c)).sub(up); if (one.cross(two).dot(two.set(...N(a)).add(up.set(...N(b))).add(up.set(...N(c)))) < 0) [b, c] = [c, b]; for (const q of [a, b, c]) { white.pos.push(...at(q)); white.nor.push(...N(q)); white.col.push(...WHITE); } }
  }
  for (const [x, z, k] of [[32.2, -27.5, 0.62], [35.8, -27.5, 0.7], [31.3, -27.1, 0.36], [36.9, -27.1, 0.42], [32.62, -27.75, 0.5], [35.45, -27.8, 0.5]]) lay(x, z, k, { y: TOP, sink: 0.5 });      // beside the lip of the fall
  // Where the wall ends, big stones lead down into the slope.
  for (const [end, way] of [[Math.max(...feet.map(f => f[0])), 1], [Math.min(...feet.map(f => f[0])), -1]]) for (const [e, f, size] of [[0.7, 0.5, 0.95], [0.9, -0.7, 0.8], [1.9, 0.3, 0.55], [1.5, 1.4, 0.5], [2.7, 0.9, 0.32], [0.2, 1.7, 0.36]]) { const [x, , z] = place(end + way * e, f + Math.max(0, reach(end, 0.8)), 0); if (land.trail(x, z, 3).d > 1.3 + size) lay(x, z, size, { sink: 0.42 }); }
  // At its foot lies what has come down: a big one, with smaller ones close beside it.
  for (const [d, o] of feet) { const [x, , z] = place(d, o, 0); if (rnd() < 0.45 || Math.abs(x - FALL) < 2 || land.trail(x, z, 3).d < 2.1) continue; const big = 0.34 + 0.42 * rnd() ** 1.4, put = (e, f, size) => { const [px, , pz] = place(d + e, o + f, 0); if (land.trail(px, pz, 3).d > 1.9) lay(px, pz, size); }; put(0, 0.2 + big * 0.5, big); for (let i = 0, n = 1 + Math.floor(2.4 * rnd()); i < n; i++) { const e = i % 2 ? 1 : -1; put(e * (big + 0.12 + 0.2 * rnd()), 0.35 + big * (0.4 + 0.6 * rnd()), big * (0.3 + 0.25 * rnd())); } }

  const group = new THREE.Group(), bare = { colour: cover.colour, from: { value: 0.76 } }, material = solid(scene, { ...tone, cover: bare, parts: { grey: dark }, off: 0.02 }), winter = [];
  for (const [name, g, m] of [['outdoor-cliff', rock, material], ['outdoor-icicles', ice, solid(scene, { side: THREE.DoubleSide, off: 0.02 })], ['outdoor-caps', white, solid(scene, { off: 0.1 })]]) { const mesh = new THREE.Mesh(shape(g), m); mesh.name = name; mesh.renderOrder = 0.3; group.add(mesh); if (g !== rock) winter.push(mesh); }
  const m = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion(); for (let k = 0; k < 4; k++) { const mine = list.filter(r => r.kind === k), g = stone(k), mesh = new THREE.InstancedMesh(g, solid(scene, soaked), mine.length); mine.forEach((r, i) => mesh.setMatrixAt(i, m.compose(new THREE.Vector3(r.x, r.y, r.z), q.setFromEuler(e.set(r.tip, r.turn, r.tip)), new THREE.Vector3(r.size * 1.15, r.size * r.flat, r.size * 0.95)))); g.setAttribute('wet', new THREE.InstancedBufferAttribute(new Float32Array(mine.map(r => { const s = land.shore(r.x, r.z, 2); return s.d < r.size * 0.3 ? GROUND_Y + s.level + 0.03 : -99; })), 1)); mesh.computeBoundingSphere(); mesh.name = 'outdoor-stones'; mesh.renderOrder = 0.3; group.add(mesh); }
  return { group, list, cover, dress(name) { for (const o of winter) o.visible = name === 'winter'; cover.colour.value.set(...COVER[name].colour); cover.from.value = COVER[name].from; grey.value.set(...COVER[name].stone); dark.value.set(...COVER[name].cliff); } };
}
