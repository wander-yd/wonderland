// Works out how much of the sky and of the sun reaches every vertex, and writes src/sky/light/.
// "npm run bake" runs it too. "node tools/day.mjs" does only this, "node tools/day.mjs daisy-den" only that look.
// The light at dusk is in the other files. This is what the page adds for another time of day (src/sky/sky.js).
import { writeFileSync } from 'fs';
import { spawn } from 'child_process';
import { cpus } from 'os';
import { buildWorld } from '../src/world.js';
import { buildHouse } from '../src/house.js';
import { createTracer } from '../src/light.js';
import { buildNooks } from '../src/kitchen/kitchen.js';
import { shapesOf } from '../src/room/shapes-of.js';
import { everydayShapes, everydayStops } from '../src/festive/everyday-shapes.js';
import { SUNS, SNOW, pack } from '../src/sky/sun.js';
import { SETS, NO_LIGHT, raysFor, standAt, isFar, fingerprint } from './bake.mjs';

const METHOD = 1;                                                     // raise it when the way of baking changes
export const dayStamp = (groups, occluders) => fingerprint(groups, [METHOD, SUNS, occluders.map(o => [...o.lo, ...o.hi].map(v => Math.round(v * 100)))]);
const RAYS = 128, dirs = raysFor(RAYS), EYES = 2.5;                       // EYES: daylight indoors looks brighter than it is, because eyes get used to it: how much, where it is darkest
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = a => { const l = Math.hypot(...a); return a.map(v => v / l); };
const FEW = [0, 1, 2, 3].map(i => { const u = (i + 0.5) / 4, a = i * 2.4 + 0.5, r = Math.sqrt(u); return [r * Math.cos(a), Math.sqrt(1 - u), r * Math.sin(a)]; });   // for what bounces: a few ways out of the spot that was hit
const suns = Object.values(SUNS).map(s => [[0, 0, 0], [0.05, 0.02, -0.05], [-0.05, -0.02, 0.05], [0.04, -0.03, 0.05], [-0.04, 0.03, -0.05]].map(j => unit(s.map((v, k) => v + j[k]))));      // softened a little

function light(groups, occluders) {
  const T = createTracer(occluders), out = [[], [], []], open = (p, d) => T.cast(p, d, 40, true).t >= 40;
  const sunny = (p, n, k, m) => { let v = 0; for (let i = 0; i < m; i++) { const d = suns[k][i], c = dot(n, d); if (c > 0 && open(p, d)) v += c; } return v / m; };
  for (const [mat, g] of Object.entries(groups)) {
    if (NO_LIGHT.has(mat)) continue;
    for (let i = 0; i < g.pos.length; i += 3) {
      const n = [g.nor[i], g.nor[i + 1], g.nor[i + 2]], p = standAt(g, i, mat, T);
      if (isFar(mat, p)) { out[0].push(1); [0, 1].forEach(k => out[k + 1].push(Math.max(0, dot(n, Object.values(SUNS)[k])))); continue; }
      const e = [0, sunny(p, n, 0, 5), sunny(p, n, 1, 5)], u = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], a = unit([u[1] * n[2] - u[2] * n[1], u[2] * n[0] - u[0] * n[2], u[0] * n[1] - u[1] * n[0]]), b = [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]];
      for (const d of dirs) {
        const w = [0, 1, 2].map(k => (a[k] * d[0] + b[k] * d[1] + n[k] * d[2]) || 1e-9), h = T.cast(p, w, 40);
        if (!h.what) { e[0] += (w[1] < 0 ? SNOW : 1) / RAYS; continue; }
        const q = p.map((v, k) => v + w[k] * h.t * 0.995), m = [0, 0, 0]; if (h.what === 'roof') m[1] = -1; else m[h.axis] = -Math.sign(w[h.axis]);
        const col = h.what === 'roof' ? [0.45, 0.28, 0.14] : h.what.col, k = (col[0] + col[1] + col[2]) / 3 * 2.2 / RAYS;      // 2.2 stands in for later bounces
        const x = h.what === 'roof' ? 1 : h.axis; let sees = 0; for (const f of FEW) { const v = [0, 0, 0]; v[x] = f[1] * m[x]; v[(x + 1) % 3] = f[0] || 1e-9; v[(x + 2) % 3] = f[2] || 1e-9; if (open(q, v)) sees += (v[1] < 0 ? SNOW : 1) / 4; }
        e[0] += k * sees; e[1] += k * sunny(q, m, 0, 1); e[2] += k * sunny(q, m, 1, 1);
      }
      e[0] *= 1 + EYES * Math.max(0, 1 - e[0]) ** 4;
      e.forEach((v, j) => out[j].push(v));
    }
  }
  return `{ sky: '${pack(out[0])}', morning: '${pack(out[1])}', noon: '${pack(out[2])}' }`;
}

// What there is to light: name → [the parts, what stops the light].
export async function jobs(house) {
  const all = { house: [{ house: house.groups }, house.occluders], kitchen: [Object.fromEntries(['fixed', 'small', 'door'].map(k => [k, house.kitchen[k].groups])), [...house.apart, ...house.kitchen.occluders]], festive: [{ festive: house.festive.groups }, house.occluders] };
  { const nooks = buildNooks(); all.nooks = [{ nooks: nooks.groups }, [...house.apart, ...nooks.open(house.kitchen)]]; }
  { const own = everydayShapes(house); all['festive-everyday'] = [{ own: own.groups }, everydayStops(house, own)]; }
  for (const [at, list] of Object.entries(SETS)) for (const { id } of list) { const own = shapesOf(await import(`../src/${at}/${id}.js`)); all[`${at}-${id}`] = [{ own: own.groups }, [...house.occluders, ...own.occluders]]; }
  return all;
}
export const stampOf = ([parts, occluders]) => dayStamp(Object.fromEntries(Object.entries(parts).flatMap(([k, g]) => Object.entries(g).map(([m, v]) => [k + m, v]))), occluders);

if (process.argv[1].endsWith('day.mjs')) {
  const all = await jobs(buildHouse(buildWorld())), one = process.argv[2], t0 = Date.now(), took = () => ((Date.now() - t0) / 1000).toFixed(0) + 's';
  if (one) {
    const [parts, occluders] = all[one], text = Object.entries(parts).map(([k, g]) => `export const ${k} = ${light(g, occluders)};\n`).join('');
    writeFileSync(new URL(`../src/sky/light/${one}.js`, import.meta.url), `// Made by tools/day.mjs. Do not edit.\nexport const stamp = '${stampOf(all[one])}';\n${text}`); console.log('daylight', one, took());
  } else {
    const todo = Object.keys(all), run = async () => { for (let job; job = todo.shift();) await new Promise((ok, no) => spawn(process.execPath, [process.argv[1], job], { stdio: 'inherit' }).on('exit', c => c ? no(new Error(job + ' failed')) : ok())); };
    await Promise.all(Array.from({ length: Math.max(1, Math.min(4, cpus().length)) }, run));
  }
}
