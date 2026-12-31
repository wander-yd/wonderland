// 蔬菜的形狀：紅蘿蔔和蘑菇，隨便哪裏都切得開。
// A vegetable is a solid that can be cut across anywhere along x. Nothing is really cut: a piece is built from the outline at its two ends,
// so the cut face always fits what is left. No three.js here, so that a program can check it.
// Metres. x runs along the board to the right, y up from the board, z towards you.
import { clamp, mix } from '../maths.js';
const TAU = Math.PI * 2;

// 可以改：a 粗的一頭在哪裏，b 尖的一頭在哪裏，r 最粗的地方的半徑（公尺）。
export function carrot({ a = -0.125, b = 0.065, r = 0.0225 } = {}) {
  const radius = x => {
    const s = clamp((x - a) / (b - a)); let R = r * (1 - 0.40 * s ** 1.15) * (1 + 0.012 * Math.sin(23 * s + 1) + 0.007 * Math.sin(51 * s));
    if (s < 0.06) R *= Math.sqrt(1 - 0.72 * ((0.06 - s) / 0.06) ** 2); if (s > 0.92) R *= Math.sqrt(Math.max(0.05, 1 - ((s - 0.92) / 0.08) ** 2)); return R;
  };
  const around = (x, t) => 1 + 0.014 * Math.sin(3 * t + 40 * x) + 0.009 * Math.sin(5 * t - 65 * x);
  // cy: how high its middle is, so that it lies on the board everywhere.
  const middle = x => { const R = radius(x); let low = 0; for (let i = 0; i < 24; i++) { const t = i / 24 * TAU; low = Math.min(low, R * Math.cos(t) * around(x, t)); } return -low; };
  return { kind: 'carrot', a, b, radius, middle, outline(x, n) { const R = radius(x), y = middle(x), out = new Float64Array(n * 2); for (let i = 0; i < n; i++) { const t = i / n * TAU, w = R * around(x, t); out[i * 2] = Math.max(0, y + w * Math.cos(t)); out[i * 2 + 1] = w * Math.sin(t); } return out; } };
}

// One mushroom lying on its side, its stalk towards you. at: its middle, r: half the width of the cap, h: from the end of the stalk to the top of the cap.
// It has its own directions: v along its axis from the end of the stalk, w across it. own(x, y, z) turns a place on the board into them.
export function mushroom({ at = 0, r = 0.026, h = 0.044, stalk = 0.0086 } = {}) {
  const under = 0.0165, rim = 0.0225, edge = 0.0009;                // where the cap begins, where it is widest, and how round the end of the stalk is. The stalk must not get wider towards its end: seen from the cap a part would be hidden, and outline() would miss it
  const profile = v => v < 0 || v > h ? 0 : v < under ? stalk - edge * (1 - v / under) ** 8 : v < rim ? stalk + (r - stalk) * Math.sqrt(1 - ((rim - v) / (rim - under)) ** 2) : r * Math.sqrt(Math.max(0, 1 - ((v - rim) / (h - rim)) ** 2.15));
  // It rests on the rim of the cap and on the end of the stalk, so its axis rises away from you.
  const lowest = (t, stem) => { let l = 1; for (let i = 0; i <= 160; i++) { const v = h * i / 160; if (v < under === stem) l = Math.min(l, v * Math.sin(t) - profile(v) * Math.cos(t)); } return l; };
  let flat = 0, steep = 1.2; for (let i = 0; i < 24; i++) { const t = (flat + steep) / 2; if (lowest(t, false) < lowest(t, true)) flat = t; else steep = t; } const lean = steep, c = Math.cos(lean), s = Math.sin(lean), low = Math.min(lowest(lean, true), lowest(lean, false));
  const z0 = 0.5 * Math.max(h * c, rim * c + r * s) - 0.5 * stalk * s, mid = [rim * s - low, z0 - rim * c];
  const own = (x, y, z) => [x, (y + low) * s - (z - z0) * c, (y + low) * c + (z - z0) * s];
  return { kind: 'mushroom', a: at - r, b: at + r, at, r, h, stalk, under, rim, profile, own, lean, points: 84, marks: [0, 0.35, 0.58, 0.75, 0.86, 0.895, 0.93, 0.96, 0.98, 0.992, 0.9995, 1.0005, 1.03].flatMap(k => k ? [at - stalk * k, at + stalk * k] : [at]), radius: () => r, middle: () => mid[0], across: () => mid[1],
    // From the middle of the cap outward in every direction until it ends. The two corners at the end of the stalk are met exactly, otherwise its edge looks chewed.
    outline(x, n) {
      const d = Math.abs(x - at), out = new Float64Array(n * 2), none = d >= r;
      for (let i = 0; i < n; i++) { const t = i / n * TAU, y = Math.cos(t), z = Math.sin(t), dv = y * s - z * c, dw = y * c + z * s; let lo = 0, hi = none ? 0 : 0.045; for (let k = 0; k < 15; k++) { const m = (lo + hi) / 2, v = rim + m * dv, w = m * dw; if (v >= 0 && v <= h && Math.hypot(d, w) <= profile(v)) lo = m; else hi = m; } out[i * 2] = Math.max(0, mid[0] + lo * y); out[i * 2 + 1] = mid[1] + lo * z; }
      const wide = profile(0); if (d < wide) for (const w of [-1, 1].map(k => k * Math.sqrt(wide * wide - d * d))) { const y = -rim * s + w * c, z = rim * c + w * s, i = (Math.round(Math.atan2(z, y) / TAU * n) + n) % n; out[i * 2] = Math.max(0, mid[0] + y); out[i * 2 + 1] = mid[1] + z; }
      return out;
    } };
}

// The piece between xa and xb as plain numbers for a mesh. from: the point its numbers are measured from (a slice turns about its lower right edge).
// endA, endB: 1 for a fresh cut, 0 for skin. marks of the vegetable: where its outline changes quickly, there it gets more points. rest: where each point was in the whole vegetable, for the painting.
export function piece(veg, xa, xb, { rings = 1, n = 40, endA = 1, endB = 1, from = [0, 0, 0] } = {}) {
  const step = k => endA && endB ? k : !endA && !endB || rings > 20 ? 0.5 - 0.5 * Math.cos(Math.PI * k) : endB ? k * k : 1 - (1 - k) ** 2, X = Array.from({ length: rings + 1 }, (_, k) => mix(xa, xb, step(k / rings))); for (const x of veg.marks ?? []) if (x > xa + 1e-5 && x < xb - 1e-5) X.push(x); X.sort((p, q) => p - q); rings = X.length - 1; const O = X.map(x => veg.outline(x, n)), across = veg.across ? veg.across() : 0;   // close together where it is round
  const count = (rings + 1) * (n + 1) + 2 * (n + 2), pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), rest = new Float32Array(count * 3), face = new Float32Array(count), round = new Float32Array(count * 2), idx = [];
  let v = 0; const put = (x, y, z, nx, ny, nz, cut, k) => { pos.set([x - from[0], y - from[1], z - from[2]], v * 3); nor.set([nx, ny, nz], v * 3); rest.set(veg.own ? veg.own(x, y, z) : [x, y, z], v * 3); face[v] = cut; round.set([veg.middle(X[k]), veg.radius(X[k])], v * 2); return v++; };
  for (let k = 0; k <= rings; k++) for (let i = 0; i <= n; i++) {
    const j = i % n, p = (j + n - 1) % n, q = (j + 1) % n, o = O[k], l = O[Math.max(0, k - 1)], m = O[Math.min(rings, k + 1)], dx = X[Math.min(rings, k + 1)] - X[Math.max(0, k - 1)] || 1e-6;
    const ty = o[q * 2] - o[p * 2], tz = o[q * 2 + 1] - o[p * 2 + 1], sy = (m[j * 2] - l[j * 2]) / dx, sz = (m[j * 2 + 1] - l[j * 2 + 1]) / dx;
    // round the outline (0, ty, tz) and along it (1, sy, sz): outward is their product
    let nx = ty * sz - tz * sy, ny = tz, nz = -ty; const len = Math.hypot(nx, ny, nz); if (len < 1e-7) { put(X[k], o[j * 2], o[j * 2 + 1], k ? 1 : -1, 0, 0, 0, k); continue; } put(X[k], o[j * 2], o[j * 2 + 1], nx / len, ny / len, nz / len, 0, k);
  }
  for (let k = 0; k < rings; k++) for (let i = 0; i < n; i++) { const a = k * (n + 1) + i, b = a + n + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  for (const [k, side, cut] of [[0, -1, endA], [rings, 1, endB]]) {
    const o = O[k], c = put(X[k], veg.middle(X[k]), across, side, 0, 0, cut, k); for (let i = 0; i <= n; i++) put(X[k], o[(i % n) * 2], o[(i % n) * 2 + 1], side, 0, 0, cut, k);
    for (let i = 0; i < n; i++) if (side < 0) idx.push(c, c + 2 + i, c + 1 + i); else idx.push(c, c + 1 + i, c + 2 + i);
  }
  return { pos, nor, rest, face, round, idx };
}

// 可以改：一份有幾個、多大、放在哪裏。
export const SETS = { carrot: () => [carrot()], mushroom: () => [0.004, -0.0505].map((at, i) => mushroom({ at, r: [0.0262, 0.0270][i], h: [0.0440, 0.0452][i] })) };
