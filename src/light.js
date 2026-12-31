// 光線能照到哪裏。烘焙燈光時用，照亮角色時也用。
// Where light can travel. The bake uses it for every surface, and the page
// uses it to light the walker.
import * as L from './layout.js';

// 可以改：LAMP 是燈光的顏色（紅、綠、藍，0 到 1），改完跑 npm run bake。
// FIRE 是火光照在角色身上的顏色。火光照在屋子上的顏色在 src/materials.js 和 src/kitchen/surface.js 的 vec3(1.0, 0.45, 0.17)，三個地方要一起改。
export const LAMP = [1, 0.68, 0.4], FIRE = [1, 0.45, 0.17], RANGE = 8;
// c is the colour, when a lamp has its own.
export const asSource = l => ({ x: l.at[0], y: l.at[1] + L.FLOOR_Y[l.f], z: l.at[2], p: l.p, c: l.c ?? LAMP, s: l.s });
export const sources = L.lamps.map(asSource);
// The small fire in the snow house (src/snow/campfire.js). sees(p): whether no snow is between. p is 0 while there is none.
export const camp = { x: 0, y: 0, z: 0, p: 0, sees: () => false };
export const flame = { x: L.fire.at[0], y: L.fire.at[1], z: L.fire.at[2], p: L.fire.p };

// The dusk outside: a little brighter towards the horizon, and snow below.
export const sky = (dx, dy) => dy < 0 ? [0.12, 0.17, 0.27] : [0.17, 0.26, 0.46].map(v => v * (1.25 - 0.55 * dy));

export function createTracer(occluders) {
  const X = -3, Z = -3, W = 24, D = 18, cells = Array.from({ length: W * D }, () => []);
  const refill = list => { for (const c of cells) c.length = 0; for (const o of list) {
    const c = (v, m) => Math.max(0, Math.min(m - 1, Math.floor(v)));
    for (let i = c(o.lo[0] - X, W); i <= c(o.hi[0] - X, W); i++) for (let j = c(o.lo[2] - Z, D); j <= c(o.hi[2] - Z, D); j++) cells[j * W + i].push(o);
  } };
  refill(occluders);
  const roof = (p, d, max) => {                            // the two sloping sheets
    let best = max;
    for (const s of [-1, 1]) {
      const k = d[1] + s * d[0] * L.PITCH, h = L.EAVE + (9 + (s > 0 ? 9 : -9)) * L.PITCH * s - (p[1] + s * p[0] * L.PITCH);
      const t = h / k; if (!(t > 1e-4 && t < best)) continue;
      const x = p[0] + d[0] * t, z = p[2] + d[2] * t;
      if ((x - 9) * s >= 0 && x > -0.7 && x < 18.7 && z > -0.7 && z < 12.7) best = t;
    }
    return best;
  };
  // Distance to the first thing hit, up to max. hit() also says what it was.
  const cast = (p, d, max, any) => {
    let best = roof(p, d, max), what = best < max ? 'roof' : null, axis = 1;
    if (any && what) return { t: best };
    let i = Math.floor(p[0] - X), j = Math.floor(p[2] - Z), t = 0;
    const si = d[0] > 0 ? 1 : -1, sj = d[2] > 0 ? 1 : -1, di = Math.abs(1 / d[0]), dj = Math.abs(1 / d[2]);
    let ti = d[0] ? ((d[0] > 0 ? i + 1 : i) + X - p[0]) / d[0] : Infinity, tj = d[2] ? ((d[2] > 0 ? j + 1 : j) + Z - p[2]) / d[2] : Infinity;
    for (let n = 0; n < 80 && t <= best; n++) {
      if (i >= 0 && j >= 0 && i < W && j < D) for (const o of cells[j * W + i]) {
        let a = 0, b = best, ax = -1;
        for (let k = 0; k < 3; k++) {
          const q = 1 / d[k], u = (o.lo[k] - p[k]) * q, v = (o.hi[k] - p[k]) * q, lo = u < v ? u : v, hi = u < v ? v : u;
          if (lo > a) { a = lo; ax = k; } if (hi < b) b = hi;
          if (a > b) break;
        }
        if (a <= b && ax >= 0 && a > 1e-4) { if (any) return { t: a }; best = a; what = o; axis = ax; }
      }
      if (ti < tj) { t = ti; ti += di; i += si; } else { t = tj; tj += dj; j += sj; }
    }
    return { t: best, what, axis };
  };
  const inside = p => {
    const i = Math.floor(p[0] - X), j = Math.floor(p[2] - Z);
    return i >= 0 && j >= 0 && i < W && j < D && cells[j * W + i].some(o => p.every((v, k) => v > o.lo[k] && v < o.hi[k]));
  };
  // Light of one lamp arriving at p on a surface facing n (or from all round without n).
  const lamp = (p, n, s) => {
    const d = [s.x - p[0], s.y - p[1], s.z - p[2]], r2 = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
    if (r2 > 144) return 0;
    const r = Math.sqrt(r2), u = d.map(v => v / r || 1e-9), c = n ? u[0] * n[0] + u[1] * n[1] + u[2] * n[2] : 0.5;
    if (c <= 0) return 0;
    const e = s.p * c / (r2 + 0.25) * (1 - r2 / 144);
    if (e < 0.004) return 0;
    return cast(p, u, r - 0.06, true).t < r - 0.06 ? 0 : e;
  };
  return { cast, inside, lamp, refill };
}
