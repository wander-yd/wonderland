// Works out how much light reaches every vertex and writes src/light-data.js.
// Run "npm run bake" after changing the layout, the furniture or the lamps.
import { writeFileSync } from 'fs';
import { createHash } from 'crypto';
import { buildWorld } from '../src/world.js';
import { buildHouse } from '../src/house.js';
import { createTracer, sources, flame, sky, LAMP, FIRE, RANGE } from '../src/light.js';

export const NO_LIGHT = new Set(['glass', 'glow']);
export function fingerprint(groups) {
  const h = createHash('sha1');
  for (const [k, g] of Object.entries(groups)) h.update(k + JSON.stringify(g.pos.map(v => Math.round(v * 100))));
  return h.update(JSON.stringify([sources, flame])).digest('hex').slice(0, 12);
}

if (process.argv[1].endsWith('bake.mjs')) {
  const house = buildHouse(buildWorld()), T = createTracer(house.occluders), t0 = Date.now(), out = [];
  const RAYS = 40, dirs = [...Array(RAYS)].map((_, i) => { const u = (i + 0.5) / RAYS, a = i * 2.39996, r = Math.sqrt(u); return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - u)]; });
  const JIT = [[0, 0, 0], [0.1, 0.05, 0.1], [-0.1, 0.05, -0.1], [0.1, -0.05, -0.1]];
  const lit = (p, n, soft) => {                    // [lamps, fire]
    let a = 0; for (const s of sources) a += soft ? JIT.reduce((v, j) => v + T.lamp(p, n, { x: s.x + j[0], y: s.y + j[1], z: s.z + j[2], p: s.p / 4 }), 0) : T.lamp(p, n, s);
    return [a, T.lamp(p, n, flame)];
  };
  let count = 0;
  for (const [mat, g] of Object.entries(house.groups)) {
    if (NO_LIGHT.has(mat)) continue;
    for (let i = 0; i < g.pos.length; i += 3) {
      const n = [g.nor[i], g.nor[i + 1], g.nor[i + 2]], p0 = [0, 1, 2].map(k => g.pos[i + k] + n[k] * 0.02), to = [0, 1, 2].map(k => g.mid[i + k] - g.pos[i + k]), l = Math.hypot(...to) || 1;
      let p = p0;
      for (let k = 0; k < 14 && k * 0.03 <= l; k++) { p = p0.map((v, q) => v + to[q] / l * (k * 0.03 + Math.min(0.015, l / 3))); if (!T.inside(p)) break; }
      const far = mat === 'snow' && (p[0] < -16 || p[0] > 34 || p[2] < -16 || p[2] > 30);
      const direct = far ? [0, 0] : lit(p, n, true), e = LAMP.map(c => c * direct[0]); let fire = direct[1];
      // what bounces off everything else, and the sky
      const u = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], a = [u[1] * n[2] - u[2] * n[1], u[2] * n[0] - u[0] * n[2], u[0] * n[1] - u[1] * n[0]], al = Math.hypot(...a), ta = a.map(v => v / al), b = [n[1] * ta[2] - n[2] * ta[1], n[2] * ta[0] - n[0] * ta[2], n[0] * ta[1] - n[1] * ta[0]];
      for (const d of far ? [] : dirs) {
        const w = [0, 1, 2].map(k => (ta[k] * d[0] + b[k] * d[1] + n[k] * d[2]) || 1e-9), h = T.cast(p, w, 40), W = 1 / RAYS;
        if (!h.what) {
          const tg = w[1] < 0 ? (-0.1 - p[1]) / w[1] : 99, s = sky(w[0], w[1]);
          s.forEach((v, k) => { e[k] += v * W; });
          void tg; continue;
        }
        const q = p.map((v, k) => v + w[k] * h.t * 0.995), m = h.what === 'roof' ? [0, -1, 0] : [0, 0, 0]; if (h.what !== 'roof') m[h.axis] = -Math.sign(w[h.axis]);
        const col = h.what === 'roof' ? [0.45, 0.28, 0.14] : h.what.col, r = lit(q, m, false);
        for (let k = 0; k < 3; k++) e[k] += W * col[k] * (r[0] * LAMP[k] + 0.05 * LAMP[k]);     // 0.05 stands in for later bounces
        fire += W * 0.35 * r[1];
      }
      if (far) sky(0, 0.6).forEach((v, k) => { e[k] += v; });
      for (const v of [...e, fire]) out.push(Math.round(255 * Math.min(1, Math.sqrt(Math.max(0, v) / RANGE))));
      count++;
    }
    console.log(mat, g.pos.length / 3, ((Date.now() - t0) / 1000).toFixed(1) + 's');
  }
  writeFileSync(new URL('../src/light-data.js', import.meta.url), `// Made by tools/bake.mjs. Do not edit.\nexport const stamp = '${fingerprint(house.groups)}', count = ${count};\nexport default '${Buffer.from(out).toString('base64')}';\n`);
  console.log(count, 'vertices,', house.occluders.length, 'boxes');
}
