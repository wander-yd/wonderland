// 屋外的地面：有高低，分成一塊一塊來畫，背後的就不用畫。
// The ground outside: heights from land.js, snow or autumn on top, and its light, worked out when the page opens instead of being baked.
// It is one net of squares, CELL wide; near the water each square is parted into FINE x FINE smaller ones, so that a brook 2 m wide has round banks.
// What feet, prints, plants and the camera read is the very same net, by the same triangles as it is drawn. Otherwise feet hover or sink.
//
//   ground.firm(x, z)   what feet stand on, in the house's own heights       ground.top(x, z)   the snow or the leaves on it
//   ground.dress(name)  'winter' or 'autumn': only the colours and the picture change, no new shader
import * as THREE from 'three';
import { GROUND_Y } from '../land.js';
import { createMaterial } from '../materials.js';
import { EAVE, PITCH, lamps } from '../layout.js';
import { RANGE, LAMP } from '../light.js';
import { SUNS, FULL } from '../sky/sun.js';
import { DUSK_SKY } from '../sky/times.js';
import { noise } from '../paint.js';
import { mix, clamp, smoothstep } from '../maths.js';
import { TOP } from './map.js';
import { shaded } from './outside.js';

// 可以改：CELL 是地面一格多寬（公尺），FINE 是水邊每格再分幾份，PIECE 是幾格畫成一塊。越細越圓滑，也越吃力。
const CELL = 0.55, FINE = 3, PIECE = 24, NEAR = 1.7;                     // NEAR: metres from the water that get the finer squares
const X0 = -14 - 31 * CELL, Z0 = -13 - 61 * CELL, NX = 146, NZ = 189;     // the squares lie on those of the old ground, so its light fits
const STEP = 6, LIE = 0.08;                                    // the wide squares beyond the net: how wide, how high they lie on the land
const dot = (n, d) => n[0] * d[0] + n[1] * d[1] + n[2] * d[2];

// Colours, not lit yet. What each place looks like in each season is decided here, once for every corner.
// 可以改：每個季節地面的顏色，[紅, 綠, 藍]，0 到 1。
const LOOK = {
  winter: { picture: 'snow', top: [0.74, 0.79, 0.86], path: [0.34, 0.315, 0.305], rock: [0.50, 0.53, 0.59], shore: [0.30, 0.33, 0.38], bed: [0.17, 0.20, 0.23] },
  autumn: { picture: 'meadow', moss: [0.115, 0.165, 0.050], straw: [0.27, 0.25, 0.095], rust: [0.36, 0.25, 0.075], path: [0.30, 0.235, 0.155], rock: [0.20, 0.185, 0.16], shore: [0.10, 0.075, 0.045], bed: [0.21, 0.19, 0.15] },
};
const blend = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];

// How much soft snow lies on the firm ground, metres. The same rule as snowY in house.js, for all paths and with thin snow at the water.
// Without snow it is short grass: feet stand on it, not in it.
export function coverOf(season = 'winter') {
  const out = lamps.filter(l => l.k === 'lantern' && l.out);                 // the snow is trodden round the lanterns that stand in it
  return (x, z, wet, path) => {
    if (wet < 0) return 0; const away = Math.max(-x, x - 18, -z, z - 12, 0), yard = x > -6.8 && x < 0 && z > 3.4 && z < 9.2;
    const wave = 0.5 + 0.25 * Math.sin(x * 0.9 + Math.sin(z * 0.7)) + 0.25 * Math.sin(z * 1.1 + x * 0.35);
    return -0.03 + clamp((path - 0.8) / 0.9) * clamp((away - 0.5) / 1.2) * (season === 'winter' ? 0.09 + 0.13 * wave : 0.02 + 0.03 * wave) * (yard ? 0.5 : 1) * smoothstep(0, 0.7, wet) * out.reduce((k, l) => Math.min(k, smoothstep(0.35, 1.1, Math.hypot(l.at[0] - x, l.at[2] - z))), 1);
  };
}

// season: only its colours are worked out. old: the ground's mesh in the house, for the warm light that falls out of the windows. trees: [{ x, z, h }]
export function createGround({ land, trees, leafy = [], sharp, old = null, season = 'winter', lanterns = null }) {
  // The leaves that have come down lie under the trees they come from, nowhere else.
  const under = new Map(), spot = (x, z) => Math.floor(x / 6) + ',' + Math.floor(z / 6); if (season === 'autumn') for (const t of leafy) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const k = spot(t.x + i * 6, t.z + j * 6); (under.get(k) ?? under.set(k, []).get(k)).push(t); }
  const fallen = (x, z) => (under.get(spot(x, z)) ?? []).reduce((a, t) => Math.max(a, 1 - smoothstep(t.h * 0.10, t.h * 0.42, Math.hypot(t.x - x, t.z - z))), 0);
  const cover = coverOf(season), W = NX + 1, F = FINE * NX + 1, count = W * (NZ + 1), firm = new Float32Array(count), soft = new Float32Array(count), wet = new Float32Array(count), path = new Float32Array(count), split = new Uint8Array(NX * NZ);
  const X = i => X0 + i * CELL, Z = j => Z0 + j * CELL, own = new Map();            // own: height, snow, water and path at the finer corners, by their number
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) { const k = j * W + i, x = X(i), z = Z(j), a = land.at(x, z); wet[k] = a.wet; path[k] = a.path; firm[k] = GROUND_Y + a.y; soft[k] = cover(x, z, a.wet, a.path); }
  // At its rim the net runs into the wide squares beyond it, without a step and without a line in the light. The bed of the brook rises there too, or one would see the sky through the gap.
  const rim = (x, z) => smoothstep(0, 4, Math.min(x - X0, X(NX) - x, z - Z0, Z(NZ) - z)), far = [[X0, X(NX)], [Z0, Z(NZ)]].map(([a, b]) => { const out = [a, b]; for (let v = a - STEP; v > -116; v -= STEP) out.unshift(v); for (let v = a + STEP; v < b - 1; v += STEP) out.push(v); for (let v = b + STEP; v < 136; v += STEP) out.push(v); return out.sort((p, q) => p - q); }), farAt = (i, j) => GROUND_Y + land.raw(far[0][i], far[1][j]) + LIE;
  const farY = (x, z) => { const [i, j] = [x, z].map((v, k) => { let n = 0; while (n < far[k].length - 2 && far[k][n + 1] <= v) n++; return n; }), s = (x - far[0][i]) / (far[0][i + 1] - far[0][i]), t = (z - far[1][j]) / (far[1][j + 1] - far[1][j]); return between(farAt(i, j), farAt(i, j + 1), farAt(i + 1, j + 1), farAt(i + 1, j), s, t); };
  const between = (a, b, c, d, s, t) => s < t ? a + (b - a) * t + (c - b) * s : a + (d - a) * s + (c - d) * t;      // between the corners of a square, as it is drawn: two triangles that share the line from its first to its last corner. a: 0,0  b: 0,1  c: 1,1  d: 1,0
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) { const k = j * W + i, v = rim(X(i), Z(j)); if (v < 1) { const top = mix(farY(X(i), Z(j)) , firm[k] + soft[k], v); soft[k] *= v; firm[k] = top - soft[k]; wet[k] = Math.max(wet[k], 1.5 * (1 - v * v)); } }
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const k = j * W + i, d = [wet[k], wet[k + 1], wet[k + W], wet[k + W + 1]]; if (Math.min(rim(X(i), Z(j)), rim(X(i + 1), Z(j + 1))) === 1 && Math.min(...d) < NEAR && Math.max(...d) > -1.5) split[j * NX + i] = 1; }
  const parted = (i, j) => i >= 0 && j >= 0 && i < NX && j < NZ && split[j * NX + i] === 1;
  const coarse = (list, u, v) => { const i = clamp(Math.floor(u), 0, NX - 1), j = clamp(Math.floor(v), 0, NZ - 1), k = j * W + i; return between(list[k], list[k + W], list[k + W + 1], list[k + 1], clamp(u - i), clamp(v - j)); };
  // A finer corner. On an edge towards a whole square it lies on that square's edge, so that no gap opens.
  function corner(p, q) {
    const n = q * F + p, had = own.get(n); if (had) return had; const i = Math.floor(p / FINE), j = Math.floor(q / FINE), a = p % FINE, b = q % FINE, x = X0 + p * CELL / FINE, z = Z0 + q * CELL / FINE;
    const seam = !(parted(i, j) && (a || parted(i - 1, j)) && (b || parted(i, j - 1)) && (a || b || parted(i - 1, j - 1))), l = seam || !a && !b ? null : land.at(x, z);
    const made = l ? [GROUND_Y + l.y, cover(x, z, l.wet, l.path), l.wet, l.path] : [firm, soft, wet, path].map(list => coarse(list, p / FINE, q / FINE)); own.set(n, made); return made;
  }
  const read = (x, z, both) => {
    const u = clamp((x - X0) / CELL, 0, NX - 1e-6), v = clamp((z - Z0) / CELL, 0, NZ - 1e-6), i = Math.floor(u), j = Math.floor(v), get = both ? c => c[0] + c[1] : c => c[0];
    if (!split[j * NX + i]) return coarse(firm, u, v) + (both ? coarse(soft, u, v) : 0);
    const p = Math.floor(u * FINE), q = Math.floor(v * FINE); return between(get(corner(p, q)), get(corner(p, q + 1)), get(corner(p + 1, q + 1)), get(corner(p + 1, q)), u * FINE - p, v * FINE - q);
  };

  // Light. Trees take some of the sky; what they take of the sun is in a picture of its own (shade.js). One pass over the trees, not over every pair.
  const crown = new Float32Array(count).fill(1);
  const around = (x0, x1, z0, z1, f) => { for (let j = Math.max(0, Math.floor((z0 - Z0) / CELL)); j <= Math.min(NZ, Math.ceil((z1 - Z0) / CELL)); j++) for (let i = Math.max(0, Math.floor((x0 - X0) / CELL)); i <= Math.min(NX, Math.ceil((x1 - X0) / CELL)); i++) f(j * W + i, X(i), Z(j)); };
  for (const t of trees) {
    const r = t.h * 0.2; around(t.x - 2.5 * r, t.x + 2.5 * r, t.z - 2.5 * r, t.z + 2.5 * r, (k, x, z) => { crown[k] *= 1 - 0.5 * Math.exp(-((x - t.x) ** 2 + (z - t.z) ** 2) / r / r); });
  }
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) { const k = j * W + i, v = rim(X(i), Z(j)); if (v < 1) crown[k] = mix(1, crown[k], v); }
  // Whether the house stands between a place and the sun.
  const hidden = (x, y, z, d) => { for (let t = 0.4; t < 26; t += 0.6) { const a = x + d[0] * t, b = y + d[1] * t, c = z + d[2] * t; if (a > 0 && a < 18 && c > 0 && c < 12 && b < EAVE + (9 - Math.abs(a - 9)) * PITCH) return true; } return false; };
  // A whole square beside parted ones takes their corners along the edge they share, or the two sides differ in colour there (a line) and the sky shines through between them (dots). Its shape stays the same two triangles.
  function knit(i, j, add, idx) {
    const [p, q] = [i * FINE, j * FINE], line = (fine, x, z, dx, dz) => Array.from({ length: fine ? FINE + 1 : 2 }, (_, k) => add(x + dx * k * (fine ? 1 : FINE), z + dz * k * (fine ? 1 : FINE))), half = (first, second, tip) => { for (let k = 0; k + 2 < first.length; k++) idx.push(first[k], first[k + 1], tip); const last = first.at(-2); for (let k = 0; k + 1 < second.length; k++) idx.push(last, second[k], second[k + 1]); };
    const a = add(p, q), c = add(p + FINE, q + FINE); half(line(parted(i - 1, j), p, q, 0, 1), line(parted(i, j + 1), p, q + FINE, 1, 0), c); half(line(parted(i + 1, j), p + FINE, q + FINE, 0, -1), line(parted(i, j - 1), p + FINE, q, -1, 0), a);
  }
  const lamp = oldLight(old, lanterns), S = Object.values(SUNS), light = [], day = [];

  // How high the snow lies at a corner of the finest net, read from the finer corners (small) or from the wide ones.
  const nor = [0, 1, 0], high = (small, a, b) => { const i = clamp(a, 0, F - 1), j = clamp(b, 0, FINE * NZ); if (small) { const c = corner(i, j); return c[0] + c[1]; } const k = Math.round(j / FINE) * W + Math.round(i / FINE); return firm[k] + soft[k]; };
  // Pieces, each with what it needs of the net.
  const group = new THREE.Group(), looks = { [season]: [] }, pieces = [];
  for (let J = 0; J < NZ; J += PIECE) for (let I = 0; I < NX; I += PIECE) {
    const pos = [], uv = [], idx = [], col = { [season]: [] }, li = [], less = [], da = [], seen = new Map();
    const add = (p, q) => {                                             // a corner by its number in the finest net
      const n = q * F + p; let at = seen.get(n); if (at !== undefined) return at; at = pos.length / 3; seen.set(n, at);
      const u = p / FINE, v = q / FINE, x = X0 + u * CELL, z = Z0 + v * CELL, small = parted(Math.floor(u), Math.floor(v)) || parted(Math.ceil(u) - 1, Math.ceil(v) - 1), e = small ? 1 : FINE;
      const y = high(small, p, q), sx = -(high(small, p + e, q) - high(small, p - e, q)) / (2 * e * CELL / FINE), sz = -(high(small, p, q + e) - high(small, p, q - e)) / (2 * e * CELL / FINE), l = Math.hypot(sx, 1, sz); nor[0] = sx / l; nor[1] = 1 / l; nor[2] = sz / l;
      pos.push(x, y, z); uv.push(x + 0.35 * Math.max(0, y - 0.6), z - Math.max(0, y - 0.6));      // where the hill falls towards the south the picture runs down it instead of being drawn out
     
      const mine = small && corner(p, q), w = mine ? mine[2] : coarse(wet, u, v), way = mine ? mine[3] : coarse(path, u, v), deep = w < 0 ? Math.min(1, -w / 0.8) : 0, sky = (0.65 + 0.35 * nor[1]) * coarse(crown, u, v) * (1 - 0.3 * deep), was = lamp(x, z);
      for (let c = 0; c < 4; c++) li.push(65535 * Math.sqrt(clamp((c < 3 ? was[c] * sky : was[3]) / RANGE)));
      if (lanterns) for (let c = 0; c < 4; c++) less.push(65535 * Math.sqrt(clamp((c < 3 ? Math.max(0, was[c] - was[4] * LAMP[c]) * sky : was[3]) / RANGE)));
      da.push(65535 * Math.sqrt(clamp(sky / FULL))); for (let k = 0; k < 2; k++) { const c = dot(nor, S[k]); da.push(c <= 0 || x > -24 && x < 42 && z > -26 && z < 34 && hidden(x, y, z, S[k]) ? 0 : 65535 * Math.sqrt(clamp(c / FULL))); } da.push(0);
      for (const name in col) col[name].push(...paint(name, x, z, nor[1], w, way)); return at;
    };
    for (let j = J; j < Math.min(NZ, J + PIECE); j++) for (let i = I; i < Math.min(NX, I + PIECE); i++) {
      if (!parted(i, j) && (parted(i - 1, j) || parted(i + 1, j) || parted(i, j - 1) || parted(i, j + 1))) { knit(i, j, add, idx); continue; }
      const cut = parted(i, j) ? 1 : FINE; for (let q = j * FINE; q < (j + 1) * FINE; q += cut) for (let p = i * FINE; p < (i + 1) * FINE; p += cut) { const a = add(p, q), b = add(p, q + cut), c = add(p + cut, q + cut), d = add(p + cut, q); idx.push(a, b, c, a, c, d); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    g.setAttribute('light', new THREE.BufferAttribute(new Uint16Array(li), 4, true)); g.setAttribute('day', new THREE.BufferAttribute(new Uint16Array(da), 4, true));
    for (const name in col) looks[name].push(new THREE.Float32BufferAttribute(col[name], 3)); g.setAttribute('color', looks[season].at(-1));
    const m = new THREE.Mesh(g); m.name = 'outdoor-ground'; m.renderOrder = 0.4; if (lanterns && pos.some((x, i) => i % 3 === 0 && lanterns.near(x, pos[i + 2]))) { m.userData.light = [g.attributes.light, new THREE.BufferAttribute(new Uint16Array(less), 4, true)]; } pieces.push(m); group.add(m);
  }
  function paint(name, x, z, up, w, path) {
    const L = LOOK[name]; let c;
    if (name === 'winter') c = blend(L.path, L.top, smoothstep(0.6, 1.1, path)); else { const n = noise(x / 40 + 9, z / 40 + 9, 9, 9, 3), m = noise(x / 23 + 9, z / 23 + 9, 11, 11, 5); c = blend(blend(blend(L.moss, L.straw, 0.8 * smoothstep(0.42, 0.72, n)), L.rust, 0.55 * fallen(x, z) * (0.6 + 0.8 * m)), L.path, 1 - smoothstep(0.55, 1.2, path + 0.5 * (n - 0.5))); }
    c = blend(c, L.rock, 1 - smoothstep(0.62, 0.8, up)); if (w < 0.55) c = blend(c, L.shore, (name === 'winter' ? 0.12 : 0.8) * (1 - smoothstep(0.02, 0.5, w))); return w < 0 ? blend(c, L.bed, smoothstep(0, 0.25, -w) * (0.35 + 0.65 * smoothstep(0.5, 0.85, up))) : c;      // where the water falls the bed is rock
  }
  // Beyond the net: wide squares into the haze. They begin exactly at its rim.
  {
    const pos = [], uv = [], idx = [], c = { [season]: [] }, li = [], da = [], [xs, zs] = far, n = xs.length;
    for (let j = 0; j < zs.length; j++) for (let i = 0; i < n; i++) { const x = xs[i], z = zs[j], y = farAt(i, j); pos.push(x, y, z); uv.push(x + 0.35 * Math.max(0, y - 0.6), z - Math.max(0, y - 0.6)); for (const name in c) c[name].push(...paint(name, x, z, 1, 9, 9)); for (let k = 0; k < 4; k++) li.push(65535 * Math.sqrt(k < 3 ? DUSK_SKY[k] * 0.93 / RANGE : 0)); da.push(...[1, S[0][1], S[1][1]].map(v => 65535 * Math.sqrt(v / FULL)), 0); }
    for (let j = 0; j + 1 < zs.length; j++) for (let i = 0; i + 1 < n; i++) { if (xs[i] > X0 - 0.1 && xs[i + 1] < X(NX) + 0.1 && zs[j] > Z0 - 0.1 && zs[j + 1] < Z(NZ) + 0.1) continue; const a = j * n + i, b = a + n; idx.push(a, b, b + 1, a, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.setAttribute('light', new THREE.BufferAttribute(new Uint16Array(li), 4, true)); g.setAttribute('day', new THREE.BufferAttribute(new Uint16Array(da), 4, true)); for (const name in c) looks[name].push(new THREE.Float32BufferAttribute(c[name], 3)); g.setAttribute('color', looks[season].at(-1)); const m = new THREE.Mesh(g); m.name = 'outdoor-far'; m.renderOrder = 0.45; pieces.push(m); group.add(m);
  }
  const materials = {}; let worn = season;
  return {
    // The pieces round the lanterns: with their light in the corners, or without it and worked out for every point (lanterns.js).
    lanterns(on) { const name = worn + (on ? '-lanterns' : ''); for (const p of pieces) if (p.userData.light) { p.geometry.setAttribute('light', p.userData.light[on ? 1 : 0]); p.material = materials[name] ??= lanterns.ground(shaded(createMaterial(LOOK[worn].picture, RANGE, sharp))); } },
    group, firm: (x, z) => read(x, z, false), top: (x, z) => read(x, z, true), soft: (x, z) => Math.max(0, read(x, z, true) - read(x, z, false)), wet: (x, z) => coarse(wet, clamp((x - X0) / CELL, 0, NX - 1e-6), clamp((z - Z0) / CELL, 0, NZ - 1e-6)),
    lift(v) { for (const name in materials) materials[name].color.setScalar(v); },                          // brighter as a whole
    dress(name) { worn = name; const m = materials[name] ??= shaded(createMaterial(LOOK[name].picture, RANGE, sharp)); pieces.forEach((p, i) => { p.material = m; p.geometry.setAttribute('color', looks[name][i]); }); },
    net: { X0, Z0, NX, NZ, CELL, firm, soft, wet, path, crown },               // for plants that read it in a shader
    get triangles() { return pieces.reduce((a, p) => a + p.geometry.index.count / 3, 0); },
  };
}

// The light that lay on the old ground at any place: lamps behind windows, and the shadow of the house at dusk. Beyond it, the open sky.
// The fifth number: how much of it the lanterns in the snow give (lanterns.js).
function oldLight(mesh, lanterns) {
  const open = [...DUSK_SKY.map(v => v * 0.93), 0, 0], out = [0, 0, 0, 0, 0]; if (!mesh) return () => open;
  const p = mesh.geometry.attributes.position, l = mesh.geometry.attributes.light, xs = [], zs = []; let base = 0; while (!(p.getX(base) === -110 && p.getZ(base) === -110)) base++;
  for (let i = base; p.getZ(i) === -110; i++) xs.push(p.getX(i)); for (let i = base; i < p.count; i += xs.length) zs.push(p.getZ(i));
  const val = (i, j, c) => { const k = base + j * xs.length + i; if (c === 4) return lanterns?.taken(xs[i], p.getY(k), zs[j]) ?? 0; return (c < 3 ? l.getComponent(k, c) : l.getW(k)) ** 2 * RANGE; }, find = (list, v) => { let i = 0; while (i < list.length - 2 && list[i + 1] <= v) i++; return i; };
  return (x, z) => { if (x < -13.9 || x > 27.9 || z < -12.9 || z > 21.9) return open; const i = find(xs, x), j = find(zs, z), s = (x - xs[i]) / (xs[i + 1] - xs[i]), t = (z - zs[j]) / (zs[j + 1] - zs[j]); for (let c = 0; c < 5; c++) out[c] = mix(mix(val(i, j, c), val(i + 1, j, c), s), mix(val(i, j + 1, c), val(i + 1, j + 1, c), s), t); return out; };
}
