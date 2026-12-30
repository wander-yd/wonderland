// Works out how much light reaches every vertex and writes src/light-data.js.
// Run "npm run bake" after changing the layout, the furniture or the lamps.
// "node tools/bake.mjs kitchen" or "daisy/den" does just that part, once the house itself is up to date.
import { writeFileSync } from 'fs';
import { createHash } from 'crypto';
import { buildWorld } from '../src/world.js';
import { buildHouse } from '../src/house.js';
import { createTracer, sources, asSource, flame, sky, LAMP, RANGE } from '../src/light.js';
import { dusk, tint } from '../src/lamps/mix.js';
import { roofY, switches } from '../src/layout.js';
import { spawn } from 'child_process';
import { cpus } from 'os';
import { fridge, swingPoint, swingWay, buildNooks, bake as warm } from '../src/kitchen/kitchen.js';
import { styles as lotus } from '../src/room/styles.js';
import { styles as daisy } from '../src/daisy/styles.js';
import { styles as metachan } from '../src/meta/styles.js';
import { styles as game } from '../src/game/styles.js';
import { styles as bedroom } from '../src/bedroom/styles.js';
import { shapesOf } from '../src/room/shapes-of.js';
import { everydayShapes, everydayStops } from '../src/festive/everyday-shapes.js';

// Every room that can change: the folder under src, and its looks.
const NAMES = switches.map(q => q.s);
export const SETS = { room: lotus, daisy, meta: metachan, game, bedroom };
export const NO_LIGHT = new Set(['glass', 'glow', 'contact']);
const pack = a => Buffer.from(a.buffer ?? a, a.byteOffset ?? 0, a.byteLength ?? a.length).toString('base64');
const METHOD = 5;                                                     // raise it when the way of baking changes, so that everything counts as out of date
export function fingerprint(groups, lamps = []) {
  const h = createHash('sha1');
  for (const [k, g] of Object.entries(groups)) h.update(k + JSON.stringify(g.pos.map(v => Math.round(v * 100))));
  return h.update(JSON.stringify([METHOD, lamps, flame])).digest('hex').slice(0, 12);
}

// The house's own light also depends on what the kitchen puts in its way.
export const houseStamp = (house, lamps) => fingerprint(house.groups, [...lamps, house.occluders.map(o => [...o.lo, ...o.hi].map(v => Math.round(v * 100)))]);
export const kitchenStamp = ({ kitchen: k }, lamps) => fingerprint(Object.fromEntries(['fixed', 'small', 'cold', 'door'].flatMap(n => Object.entries(k[n].groups).map(([m, g]) => [n + m, g]))), lamps);

// The inside of the cupboards, with all of them open and the light in the oven on.
export const nooksStamp = (house, nooks) => fingerprint(nooks.groups, [...sources, warm, kitchenStamp(house, sources)]);
export const everydayStamp = (house, own) => fingerprint(own.groups, [...sources, everydayStops(house, own).map(o => [...o.lo, ...o.hi].map(v => Math.round(v * 100)))]);

export const raysFor = n => [...Array(n)].map((_, i) => { const u = (i + 0.5) / n, a = i * 2.39996, r = Math.sqrt(u); return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - u)]; });      // evenly over all directions
const RAYS = 40, dirs = raysFor(RAYS);
const JIT = [[0, 0, 0], [0.1, 0.05, 0.1], [-0.1, 0.05, -0.1], [0.1, -0.05, -0.1]];
// Where light arrives at vertex i of a shape: a little off the surface, and clear of whatever stands against it. T: the tracer.
export function standAt(g, i, mat, T) {
  // Cloth that will hang somewhere else than where it is built says where (g.drawn).
  const n = [g.nor[i], g.nor[i + 1], g.nor[i + 2]], at = g.drawn?.get(i / 3) ?? [g.pos[i], g.pos[i + 1], g.pos[i + 2]], p0 = at.map((v, k) => v + n[k] * 0.02), to = g.drawn?.has(i / 3) ? n.map(v => v * 0.1) : at.map((v, k) => g.mid[i + k] - v), l = Math.hypot(...to) || 1;
  let p = p0;
  for (let k = 0; k < 14 && k * 0.03 <= l; k++) { p = p0.map((v, q) => v + to[q] / l * (k * 0.03 + Math.min(0.015, l / 3))); if (!T.inside(p)) break; }
  // On a floor's edge light would come up through it from below.
  if (p[0] > 0 && p[0] < 18 && p[2] > 0 && p[2] < 12) for (const y of [0, 3]) if (p[1] > y - (n[1] < 0 ? 0.12 : 0.001) && p[1] < y + 0.02) p[1] = y + 0.02;
  if (mat === 'plaster' && p[1] > 3) p[1] = Math.min(p[1], roofY(p[0]) - 0.02);      // and the sky in through the top of a wall
  return p;
}
// The snow a long way off sees only the sky.
export const isFar = (mat, p) => mat === 'snow' && (p[0] < -16 || p[0] > 34 || p[2] < -16 || p[2] > 30);
// Four bytes for every vertex. With split, the names of some switches, also what is left with all of those off (dark),
// and what each one adds: { all, dark, parts: { name: { index, data } } }, three bytes for every vertex.
function bake(groups, occluders, lamps, split = []) {
  const T = createTracer(occluders), out = [], S = split.length, dark = [], parts = split.map(() => ({ index: [], data: [] })), byte = v => Math.round(255 * Math.min(1, Math.sqrt(Math.max(0, v) / RANGE))); let vertex = -1;
  const place = new Map(lamps.map(s => [s, 1 + split.indexOf(s.s)]));
  const lit = (p, n, soft) => {                    // [lamps, fire]; lamps: red, green and blue of all that is not in split, then of each that is
    const a = Array(3 * (S + 1)).fill(0); for (const s of lamps) { const v = soft ? JIT.reduce((v, j) => v + T.lamp(p, n, { x: s.x + j[0], y: s.y + j[1], z: s.z + j[2], p: s.p / 4 }), 0) : T.lamp(p, n, s); if (v) for (let k = 0, q = place.get(s) * 3; k < 3; k++) a[q + k] += v * s.c[k]; }
    return [a, T.lamp(p, n, flame)];
  };
  for (const [mat, g] of Object.entries(groups)) {
    if (NO_LIGHT.has(mat)) continue;
    for (let i = 0; i < g.pos.length; i += 3) {
      const n = [g.nor[i], g.nor[i + 1], g.nor[i + 2]], p = standAt(g, i, mat, T);
      const far = isFar(mat, p);
      vertex++; const direct = far ? [Array(3 * (S + 1)).fill(0), 0] : lit(p, n, true), e = [...direct[0]]; let fire = direct[1];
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
        for (let k = 0; k < 3; k++) e[k] += W * col[k] * 0.05 * LAMP[k];
        for (let k = 0; k < e.length; k++) e[k] += W * col[k % 3] * r[0][k];     // 0.05 stands in for later bounces
        fire += W * 0.35 * r[1];
      }
      if (far) sky(0, 0.6).forEach((v, k) => { e[k] += v; });
      for (let k = 0; k < 3; k++) { let v = e[k]; for (let j = 1; j <= S; j++) v += e[j * 3 + k]; out.push(byte(v)); } out.push(byte(fire));
      if (!S) continue;
      for (let k = 0; k < 3; k++) dark.push(byte(e[k]));
      // What a lamp hardly adds is left out, unless many such lamps together would be missed.
      const each = parts.map((_, j) => e.slice(j * 3 + 3, j * 3 + 6).map(byte)), missed = few => [0, 1, 2].some(k => out[vertex * 4 + k] - Math.sqrt(each.reduce((v, l) => v + (Math.max(...l) > few ? l[k] ** 2 : 0), dark[vertex * 3 + k] ** 2)) > 5), few = missed(7) ? 2 : 7;
      parts.forEach((q, j) => { if (Math.max(...each[j]) > few) { q.index.push(vertex); q.data.push(...each[j]); } });
    }
  }
  const all = Uint8Array.from(out); return S ? { all, dark, parts: Object.fromEntries(split.map((s, i) => [s, parts[i]])) } : all;
}
// Short enough to send: only the steps from one vertex to the next, and each colour on its own, which packs far better.
// Green and blue are kept as the step from what lamplight usually has, so most are near 0 (tint in src/lamps/mix.js).
const plane = a => { const n = a.length / 3, o = new Uint8Array(a.length); for (let i = 0; i < n; i++) { const [r, g, b] = a.slice(i * 3, i * 3 + 3); o[i] = r; o[i + n] = g - tint(r, 0); o[i + 2 * n] = b - tint(g, 1); } return o; };
const steps = list => { const o = []; let was = -1; for (const v of list) { let d = v - was - 1; was = v; while (d > 254) { o.push(255); d -= 255; } o.push(d); } return Uint8Array.from(o); };
const apart = ({ dark, parts }) => `{ dark: '${pack(plane(dark))}', parts: {\n${Object.entries(parts).filter(([, q]) => q.index.length).map(([s, q]) => `  '${s}': ['${pack(steps(q.index))}', '${pack(plane(q.data))}'],\n`).join('')}} }`;

if (process.argv[1].endsWith('bake.mjs')) {
  const house = buildHouse(buildWorld()), write = (name, text) => writeFileSync(new URL('../src/' + name, import.meta.url), '// Made by tools/bake.mjs. Do not edit.\n' + text);
  const stamp = houseStamp(house, sources), kept = await import('../src/light-data.js').catch(() => ({})), fresh = kept.stamp === stamp, t0 = Date.now(), took = () => ((Date.now() - t0) / 1000).toFixed(0) + 's';
  const old = (await import('../src/kitchen/light.js').catch(() => ({}))).stamp, one = process.argv[2]?.match(/\/|kitchen|nooks/) && fresh ? process.argv[2] : null;
  if (one === 'kitchen') {
    // The kitchen, with the fridge shut; and the door and the inside once more with it open and its lamp on.
    const { kitchen } = house, shut = [...house.apart, ...kitchen.occluders], open = [...house.apart, ...kitchen.opened], cool = [...sources, asSource(fridge.lamp)];
    const turned = Object.fromEntries(Object.entries(kitchen.door.groups).map(([m, g]) => { const each = (list, f) => { const o = []; for (let i = 0; i < list.length; i += 3) o.push(...f([list[i], list[i + 1], list[i + 2]])); return o; }; return [m, { ...g, pos: each(g.pos, swingPoint), mid: each(g.mid, swingPoint), nor: each(g.nor, swingWay) }]; }));
    const parts = { fixed: bake(kitchen.fixed.groups, shut, sources, NAMES), small: bake(kitchen.small.groups, shut, sources, NAMES), cold: bake(kitchen.cold.groups, open, cool, NAMES), door: bake(kitchen.door.groups, shut, sources, NAMES), doorOpen: bake(turned, open, cool, NAMES) };
    write('kitchen/light.js', `export const stamp = '${kitchenStamp(house, sources)}';\n` + Object.entries(parts).map(([n, { all: a }]) => `export const ${n} = { count: ${a.length / 4}, data: '${pack(a)}' };\n`).join(''));
    write('lamps/kitchen-light.js', `export const stamp = '${kitchenStamp(house, sources)}';\n` + Object.entries(parts).map(([n, a]) => `export const ${n} = ${apart(a)};\n`).join(''));
    console.log('kitchen', Object.entries(parts).map(([n, a]) => n + ' ' + a.all.length / 4).join(', '), took());
  } else if (one === 'nooks') {
    const nooks = buildNooks(), both = bake(nooks.groups, [...house.apart, ...nooks.open(house.kitchen)], [...sources, asSource(warm)], NAMES);
    write('kitchen/nooks-light.js', `export const stamp = '${nooksStamp(house, nooks)}';\nexport default { count: ${both.all.length / 4}, data: '${pack(both.all)}' };\n`);
    write('lamps/nooks-light.js', `export default ${apart(both)};\n`); console.log('nooks', both.all.length / 4, took());
  } else if (one === 'festive/light') {                                     // what is hung up at Christmas
    const both = bake(house.festive.groups, house.occluders, sources, NAMES), lit = both.all;
    write('festive/light.js', `export const stamp = '${fingerprint(house.festive.groups, sources)}';\nexport default { count: ${lit.length / 4}, data: '${pack(lit)}' };\n`);
    write('lamps/festive-light.js', `export default ${apart(both)};\n`); console.log('festive', lit.length / 4, took());
  } else if (one === 'festive/everyday') {                                  // what stands in the shared rooms every day, and what that changes in the house
    const base = new Uint8Array(Buffer.from(kept.default, 'base64')), own = everydayShapes(house), stops = everydayStops(house, own), hers = bake(own.groups, stops, sources, NAMES), all = bake(house.groups, stops, sources, NAMES);
    const away = new Uint8Array(base.length / 4); let at = 0; for (const [mat, g] of Object.entries(house.groups)) { if (NO_LIGHT.has(mat)) continue; for (const { parts } of house.swaps) for (const p of parts) if (p.mat === mat) away.fill(1, at + p.points[0], at + p.points[1]); at += g.pos.length / 3; }
    const index = []; for (let v = 0; v < away.length; v++) if (!away[v] && [0, 1, 2, 3].some(k => Math.abs(all.all[v * 4 + k] - base[v * 4 + k]) > 1)) index.push(v);
    const place = new Map(index.map((v, i) => [v, i])), some = (list, n, of = index) => of.flatMap(v => [...list.slice(v * n, v * n + n)]);
    const lamps = { dark: some(all.dark, 3), parts: Object.fromEntries(Object.entries(all.parts).map(([s, { index: vs, data }]) => { const q = { index: [], data: [] }; vs.forEach((v, i) => { if (place.has(v)) { q.index.push(place.get(v)); q.data.push(...data.slice(i * 3, i * 3 + 3)); } }); return [s, q]; })) };
    write('festive/everyday-light.js', `export const stamp = '${everydayStamp(house, own)}';\nexport const own = { count: ${hers.all.length / 4}, data: '${pack(hers.all)}' };\nexport const rest = { index: '${pack(Uint32Array.from(index))}', data: '${pack(Uint8Array.from(some(all.all, 4)))}' };\n`);
    write('lamps/everyday-light.js', `export const own = ${apart(hers)};\nexport const rest = ${apart(lamps)};\n`); console.log('everyday', hers.all.length / 4, 'own vertices,', index.length, 'of the house relit', took());
  } else if (one) {                                                         // node tools/bake.mjs daisy/den: just that look
    const [at, id] = one.split('/'), base = new Uint8Array(Buffer.from(kept.default, 'base64'));
    const look = await import(`../src/${at}/${id}.js`), own = shapesOf(look), lamps = [...sources, ...look.lamps.map(l => asSource({ f: 1, ...l, s: 'look' }))], all = [...house.occluders, ...own.occluders];
    const differs = now => { const index = [], data = []; for (let i = 0; i < now.length; i += 4) if ([0, 1, 2, 3].some(k => Math.abs(now[i + k] - base[i + k]) > 1)) { index.push(i / 4); data.push(...now.slice(i, i + 4)); } return { index, data, text: `{ index: '${pack(Uint32Array.from(index))}', data: '${pack(Uint8Array.from(data))}' }` }; };
    const both = bake(house.groups, all, lamps, ['look']), rest = differs(both.all), { index } = rest, hers = bake(own.groups, all, lamps, ['look']), mine = hers.all;
    // Once more with the lamps of this look off. The fire stays as it is.
    const off = ({ all, dark }) => { const left = Float32Array.from(dark, v => v * v); for (let v = 0; v < all.length / 4; v++) dusk(left, v * 3, k => all[v * 4 + k] ** 2); return all.map((v, i) => i % 4 === 3 ? v : Math.min(255, Math.round(Math.sqrt(left[Math.floor(i / 4) * 3 + i % 4])))); };
    write(`${at}/${id}-light.js`, `export const stamp = '${fingerprint(own.groups, look.lamps)}';\nexport const own = { count: ${mine.length / 4}, data: '${pack(mine)}' };\nexport const rest = ${rest.text};\n`);
    write(`${at}/${id}-off.js`, `export const own = { count: ${mine.length / 4}, data: '${pack(off(hers))}' };\nexport const rest = ${differs(off(both)).text};\n`);
    console.log(one, mine.length / 4, 'own vertices,', index.length, 'of the house relit', took());
  } else {                                                           // the house, then every look, several at a time
    if (!fresh) { const both = bake(house.groups, house.occluders, sources, NAMES), base = both.all; write('lamps/house-light.js', `export const stamp = '${stamp}';\nexport default ${apart(both)};\n`); write('light-data.js', `export const stamp = '${stamp}', count = ${base.length / 4};\nexport default '${pack(base)}';\n`); console.log('house', base.length / 4, 'vertices', took()); }
    const todo = Object.entries(SETS).flatMap(([at, list]) => list.map(s => `${at}/${s.id}`)); if (old !== kitchenStamp(house, sources)) todo.unshift('kitchen');
    todo.push('nooks');
    todo.push('festive/light', 'festive/everyday');
    const run = async () => { for (let job; job = todo.shift();) await new Promise((ok, no) => spawn(process.execPath, [process.argv[1], job], { stdio: 'inherit' }).on('exit', c => c ? no(new Error(job + ' failed')) : ok())); };
    await Promise.all(Array.from({ length: Math.max(1, Math.min(4, cpus().length)) }, run));
  }
}
