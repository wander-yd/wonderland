// 過水和上坡：木橋、石板橋、踏腳石、獨木橋和石階。
// Ways over the water and up the slope. Where they are stands in map.js; how long and how high each one is comes from the ground and the water there, so they follow when the map changes.
// They lie at any angle, so what one stands on is a box with a shape in it: { x0, x1, z0, z1, y, on(x, z), kind }. kind: 'wood' or 'stone', for the sound of a step.
//
//   const ways = createCrossings({ land, ground, scene });
//   ways.put(world)       what one stands on and bumps into            ways.near(x, z)   whether a crossing is here, so that no stone lies in it
//   ways.kind(x, y, z)    what is under a foot at this place, or null
import * as THREE from 'three';
import { GROUND_Y } from '../land.js';
import { solid } from './outside.js';
import { near } from './land.js';
import { CROSSINGS, STEPS, WIDE, PLACES, SKYBED } from './map.js';
import { clamp, mix } from '../maths.js';

// 可以改：顏色 [紅, 綠, 藍]，0 到 1。TOPS 最後一組是整座橋和石階在那個季節變暗多少。WOOD 是木板，BARK 是獨木橋的樹皮，STONE 是石板和石階。SNOW、MOSS 是扶手上面積的東西。
const WOOD = [0.20, 0.125, 0.07], BARK = [0.13, 0.095, 0.07], STONE = [0.25, 0.245, 0.25], TOPS = { winter: [[0.80, 0.86, 0.93], 0.9, [1, 1, 1]], autumn: [[0.10, 0.125, 0.035], 2, [0.66, 0.60, 0.52]] };
// 可以改：RISE 是一級石階最高多少，RAIL 是扶手多高，ARCH 是木橋中間拱起多少，公尺。
const RISE = 0.15, RAIL = 0.86, ARCH = 0.13;

export function createCrossings({ land, ground, scene }) {
  let s = 99; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296, off = v => (rnd() - 0.5) * 2 * v;
  const decks = [], blocks = [], plain = { pos: [], col: [] }, capped = { pos: [], col: [] }, white = { pos: [], col: [] };                   // plain: what is walked on and stays clear; capped: what wears snow or moss on top
  const firm = (x, z) => ground.firm(x, z), at = (line, d) => { let i = 1; while (i < line.length - 1 && line[i][2] < d) i++; const [ax, az, as] = line[i - 1], [bx, bz, bs] = line[i], t = clamp((d - as) / (bs - as || 1)), l = Math.hypot(bx - ax, bz - az) || 1; return [mix(ax, bx, t), mix(az, bz, t), (bx - ax) / l, (bz - az) / l]; };
  // A flat body with any outline: ring [[x, z], ...], from its top down to `thick` below it. y: a height, or one for each corner.
  function slab(into, ring, y, thick, colour, round = 0) {
    const n = ring.length, k = 0.85 + 0.3 * rnd(), c = colour.map(v => v * k), h = i => Array.isArray(y) ? y[i] : y, mx = ring.reduce((a, p) => a + p[0], 0) / n, mz = ring.reduce((a, p) => a + p[1], 0) / n, my = ring.reduce((a, _, i) => a + h(i), 0) / n;
    const area = ring.reduce((a, p, i) => { const q = ring[(i + 1) % n]; return a + p[0] * q[1] - q[0] * p[1]; }, 0), order = area < 0 ? ring.map((_, i) => i) : ring.map((_, i) => n - 1 - i);      // the same way round, whatever it was given as
    const tri = (dark, ...p) => { for (const q of p) { into.pos.push(...q); into.col.push(...c.map(v => v * dark)); } }, top = i => [mix(ring[i][0], mx, round), h(i), mix(ring[i][1], mz, round)], rim = i => [ring[i][0], h(i) - (round ? 0.035 : 0), ring[i][1]], low = i => [ring[i][0], h(i) - thick, ring[i][1]];
    order.forEach((i, m) => { const j = order[(m + 1) % n]; tri(1, [mx, my, mz], top(i), top(j)); if (round) { tri(0.94, top(i), rim(i), rim(j)); tri(0.94, top(i), rim(j), top(j)); } tri(0.8, rim(i), low(i), low(j)); tri(0.8, rim(i), low(j), rim(j)); });
  }
  const oblong = (x, z, dx, dz, long, wide, rough = 0) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const u = a * (long / 2 + off(rough)), v = b * (wide / 2 + off(rough)); return [x + dx * u - dz * v, z + dz * u + dx * v]; });
  const bar = (a, b, thick, colour, into = capped) => { const l = Math.hypot(b[0] - a[0], b[2] - a[2]), dx = (b[0] - a[0]) / l, dz = (b[2] - a[2]) / l, w = thick / 2; slab(into, [[a[0] + dz * w, a[2] - dx * w], [b[0] + dz * w, b[2] - dx * w], [b[0] - dz * w, b[2] + dx * w], [a[0] - dz * w, a[2] + dx * w]], [a[1], b[1], b[1], a[1]], thick, colour); };
  // What one stands on: a turned oblong, or a round one.
  function deck(x, z, dx, dz, long, wide, y, kind) { const r = (Math.abs(dx) * long + Math.abs(dz) * wide) / 2, q = (Math.abs(dz) * long + Math.abs(dx) * wide) / 2; decks.push({ x0: x - r, x1: x + r, z0: z - q, z1: z + q, y, kind, on: (a, b) => Math.abs((a - x) * dx + (b - z) * dz) <= long / 2 && Math.abs((b - z) * dx - (a - x) * dz) <= wide / 2 }); }
  const disc = (x, z, r, y) => decks.push({ x0: x - r, x1: x + r, z0: z - r, z1: z + r, y, kind: 'stone', on: (a, b) => Math.hypot(a - x, b - z) <= r });
  const stop = (x, z, half, y0, y1) => blocks.push({ kind: 'hidden', x0: x - half, x1: x + half, z0: z - half, z1: z + half, y0, y1, yA: y1, yB: y1, solid: true, cam: false, alongX: true });

  // From bank to bank: where the path comes to the water and leaves it, and a little further on both sides.
  function span({ path, at: [x, z] }, more) {
    const line = land.ways[path], n = near(line, x, z), wet = d => { const [a, b] = at(line, d); return !!land.water(a, b); }; let a = n.s, b = n.s; while (wet(a) && a > 0) a -= 0.05; while (wet(b) && b < line.long) b += 0.05;
    const [ax, az] = at(line, a - more), [bx, bz] = at(line, b + more), long = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / long, dz = (bz - az) / long, water = GROUND_Y + land.water(x, z).level;
    return { ax, az, bx, bz, long, dx, dz, water, yA: firm(ax, az), yB: firm(bx, bz), go: (u, v = 0) => [mix(ax, bx, u / long) - dz * v, mix(az, bz, u / long) + dx * v] };
  }
  // Whoever stands in the water bumps into the bridge instead of walking through it.
  const under = (q, wide, high) => { for (let u = 0.5; u < q.long - 0.4; u += 0.4) for (let v = -wide / 2 + 0.2; v < wide / 2 - 0.1; v += 0.4) stop(...q.go(u, v), 0.2, high(u) - 0.3, high(u) - 0.04); };
  // Snow that has stayed lying: a low heap with an uneven rim, [x, z, how long, how wide, which way, height of what it lies on]. Only in winter.
  function heap(x, z, dx, dz, long, wide, y, tall = 0.05) {
    const n = 18, [f1, f2, f3] = [rnd() * 6, rnd() * 6, rnd() * 6], jag = Array.from({ length: n }, (_, i) => { const a = i / n * 2 * Math.PI; return 0.9 + 0.12 * Math.sin(2 * a + f1) + 0.09 * Math.sin(3 * a + f2) + 0.05 * Math.sin(5 * a + f3); }), ring = Array.from({ length: n }, (_, i) => { const a = i / n * 2 * Math.PI, c = Math.cos(a), e = Math.sin(a), u = Math.sign(c) * Math.abs(c) ** 0.85 * long / 2 * jag[i], v = Math.sign(e) * Math.abs(e) ** 0.85 * wide / 2 * jag[i]; return [x + dx * u - dz * v, z + dz * u + dx * v]; }), at = typeof y === 'function' ? y : () => y, low = ring, half = low.map(([a, b]) => [mix(a, x, 0.18), mix(b, z, 0.18)]), high = low.map(([a, b]) => [mix(a, x, 0.5), mix(b, z, 0.5)]), tri = (...p) => { for (const v of p) { white.pos.push(...v); white.col.push(0.80, 0.86, 0.93); } };
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, P = ([a, b], h) => [a, at(a, b) + h, b], [a, b, c, d, e, f] = [P(low[i], -0.012), P(low[j], -0.012), P(high[i], tall * 0.92), P(high[j], tall * 0.92), P(half[i], tall * 0.6), P(half[j], tall * 0.6)]; tri(a, e, b); tri(b, e, f); tri(e, c, f); tri(f, c, d); tri(c, [x, at(x, z) + tall, z], d); }
  }
  // A fallen trunk. q: from where to where, as span() gives it. top: how high its upper side is, u metres from its start. It gets thinner towards its end, the stumps of branches stand off it, and its ends lie in the snow.
  function trunk(q, top, { r = 0.25, root = true, snowy = true } = {}) {
    const sides = 11, m = Math.max(5, Math.round(q.long / 0.45)), thick = u => r * (1.12 - 0.3 * u / q.long), waves = Array.from({ length: m + 1 }, () => Array.from({ length: sides }, () => 0.93 + 0.13 * rnd())), tri = (dark, colour, ...p) => { for (const v of p) { plain.pos.push(...v); plain.col.push(...colour.map(c => c * dark)); } };
    const ring = k => { const u = k / m * q.long, w = thick(u), y = top(u); return Array.from({ length: sides }, (_, i) => { const a = i / sides * 2 * Math.PI, b = waves[k][i], [x, z] = q.go(u, w * b * Math.sin(a)); return [x, y - w + w * Math.min(0.94, Math.cos(a) * b), z]; }); }, rings = Array.from({ length: m + 1 }, (_, k) => ring(k));
    for (let k = 0; k < m; k++) for (let i = 0; i < sides; i++) { const j = (i + 1) % sides, d = 0.72 + 0.5 * rnd(), c = i === 0 || i === sides - 1 ? BARK.map((v, n) => mix(v, WOOD[n], 0.5)) : BARK, [a, b] = [rings[k], rings[k + 1]]; tri(d, c, a[i], a[j], b[j]); tri(d, c, a[i], b[j], b[i]); }
    for (const [k, u] of [[0, 0], [m, q.long]]) { const e = rings[k], w = thick(u), [x, z] = q.go(u), p = [x, top(u) - w, z], half = e.map(v => v.map((c, n) => mix(c, p[n], 0.45))); for (let i = 0; i < sides; i++) { const j = (i + 1) % sides, order = (...t) => k ? t : [t[0], t[2], t[1]]; tri(1.9, WOOD, ...order(p, half[i], half[j])); tri(1.4, WOOD, ...order(half[i], e[i], e[j])); tri(1.4, WOOD, ...order(half[i], e[j], half[j])); } }      // the cut ends show their rings
    for (let i = 0; i < 3; i++) { const u = q.long * (0.24 + 0.24 * i + 0.08 * rnd()), v = i % 2 ? 1 : -1, w = thick(u), l = 0.22 + 0.2 * rnd(), [ax, az] = q.go(u, v * w * 0.7), [bx, bz] = q.go(u + 0.12, v * (w + l)); bar([ax, top(u) - w * 0.7, az], [bx, top(u) - w * 0.4 + 0.1, bz], 0.06, BARK, plain); }
    if (root) for (const u of [0.05, q.long - 0.05]) heap(...q.go(u), q.dx, q.dz, 0.75, 1.15, (x, z) => ground.top(x, z), Math.max(0.04, Math.min(0.16, top(u) - ground.top(...q.go(u)) - 0.1)));
    if (snowy) for (const u of [0.22, 0.55, 0.8]) { const v = (rnd() < 0.5 ? -1 : 1) * 0.1, d = u * q.long; heap(...q.go(d, v), q.dx, q.dz, 0.5 + 0.4 * rnd(), 0.2, top(d) - 0.022, 0.035); }
    const n = Math.ceil(q.long / 0.35); for (let i = 0; i < n; i++) { const u = (i + 0.5) / n * q.long; deck(...q.go(u), q.dx, q.dz, q.long / n + 0.01, 0.46, top(u), 'wood'); }
  }
  const KINDS = {
    wood(c) {
      const q = span(c, 0.75), wide = 1.85, n = Math.round(q.long / 0.2), one = q.long / n, high = u => mix(q.yA, q.yB, u / q.long) + 0.05 + ARCH * Math.sin(Math.PI * u / q.long);
      for (let i = 0; i < n; i++) { const u = (i + 0.5) * one, [x, z] = q.go(u), y = high(u); slab(plain, oblong(x, z, q.dx, q.dz, one - 0.018, wide + off(0.05)), y, 0.055, WOOD); deck(x, z, q.dx, q.dz, one + 0.01, wide, y, 'wood'); }
      for (const v of [-0.62, 0.62]) for (let i = 0; i < 6; i++) { const [a, b] = [i, i + 1].map(k => { const u = k / 6 * q.long, [x, z] = q.go(u, v); return [x, high(u) - 0.05, z]; }); bar(a, b, 0.15, WOOD.map(v => v * 0.7), plain); }
      const posts = Math.max(2, Math.round((q.long - 0.5) / 1.1)), edge = wide / 2 - 0.05;
      for (const v of [-edge, edge]) {
        const place = k => { const u = 0.25 + k / posts * (q.long - 0.5), [x, z] = q.go(u, v); return [x, high(u), z]; };
        for (let k = 0; k <= posts; k++) { const p = place(k); slab(capped, oblong(p[0], p[2], q.dx, q.dz, 0.09, 0.09), p[1] + RAIL + 0.06, RAIL + 0.35, WOOD.map(c => c * 0.8)); if (k) { const o = place(k - 1); for (const [h, t] of [[RAIL, 0.075], [RAIL * 0.52, 0.05]]) bar([o[0], o[1] + h, o[2]], [p[0], p[1] + h, p[2]], t, WOOD); } }
        for (let u = 0.25; u <= q.long - 0.2; u += 0.14) { const [x, z] = q.go(u, v); stop(x, z, 0.05, high(u) - 0.2, high(u) + RAIL); }
      }
      for (let i = 0; i < 5; i++) { const u = q.long * (i + 0.3 + 0.4 * rnd()) / 5, v = (i % 2 ? 1 : -1) * 0.78; heap(...q.go(u, v), q.dx, q.dz, 0.7 + 0.5 * rnd(), 0.17, high(u), 0.05); }
      under(q, wide, high); return q;
    },
    slab(c) {
      const q = span(c, 0.55), wide = 1.6, n = 3, high = u => mix(q.yA, q.yB, u / q.long) + 0.05;
      for (let i = 0; i < n; i++) for (const v of [-1, 1]) { const u = (i + 0.5) / n * q.long, [x, z] = q.go(u, v * wide / 4); slab(plain, oblong(x, z, q.dx, q.dz, q.long / n - 0.04, wide / 2 - 0.04, 0.05), high(u) + off(0.006), 0.2, STONE, 0.07); }
      for (const u of [q.long / 3, q.long * 2 / 3]) { const [x, z] = q.go(u); slab(plain, oblong(x, z, q.dx, q.dz, 0.4, wide * 0.8, 0.05), high(u) - 0.18, 0.6, STONE.map(c => c * 0.7)); }
      for (const [u, v] of [[0.12, 0.7], [0.3, -0.71], [0.55, 0.73], [0.86, -0.7]]) heap(...q.go(u * q.long, v), q.dx, q.dz, 0.7 + 0.5 * rnd(), 0.2, high(u * q.long) + 0.002, 0.045);
      for (let i = 0; i < 3 * n; i++) { const u = (i + 0.5) / 3 / n * q.long; deck(...q.go(u), q.dx, q.dz, q.long / 3 / n + 0.01, wide, high(u), 'stone'); }
      under(q, wide, high); return q;
    },
    log(c) { const q = span(c, 0.85), lift = 0.17; trunk(q, u => mix(q.yA, q.yB, u / q.long) + lift); for (let u = 0.9; u < q.long - 0.8; u += 0.3) { const y = mix(q.yA, q.yB, u / q.long) + lift; stop(...q.go(u), 0.15, y - 0.45, y - 0.04); } return { ...q, slim: true }; },
    // Stones to step on, close together on a path, or with a gap to jump beside it (jump: true).
    stones(c) {
      let q; if (c.jump) { const n = near(land.brook, ...c.at), [x, z, dx, dz] = at(land.brook, n.s), h = WIDE + 0.5; q = { long: 2 * h, dx: -dz, dz: dx, water: GROUND_Y + land.water(x, z).level, go: (u, v = 0) => [x - dz * (u - h) - dx * v, z + dx * (u - h) - dz * v] }; } else q = span(c, 0);
      const n = c.jump ? 3 : Math.max(3, Math.round(q.long / 0.6)), gap = c.jump ? 0.92 : q.long / n;
      // No two alike: one longer, one broader, one a little higher, a hand to the left or right of the line, with some snow left at its rim.
      for (let i = 0; i < n; i++) {
        const way = i % 2 ? 1 : -1, r = (c.jump ? 0.33 : gap / 2 - 0.01) * (0.98 + 0.12 * rnd()), [x, z] = q.go(q.long / 2 + (i - (n - 1) / 2) * gap + off(0.02), way * (0.05 + 0.07 * rnd())), y = q.water + 0.11 + off(0.03), m = 7 + Math.floor(rnd() * 3), turn = rnd() * 6.283, long = 1 + 0.16 * rnd(), angle = rnd() * 3.14, [ca, sa] = [Math.cos(angle), Math.sin(angle)], light = 0.9 + 0.25 * rnd(), grey = STONE.map(v => v * light);
        const ring = Array.from({ length: m }, (_, k) => { const a = turn + (k + 0.55 * (rnd() - 0.5)) / m * 2 * Math.PI, w = r * (0.95 + 0.14 * rnd()), u = w * Math.cos(a) * long, v = w * Math.sin(a) / long ** 0.5; return [x + u * ca - v * sa, z + u * sa + v * ca]; }), wider = k => ring.map(([a, b]) => [x + (a - x) * k, z + (b - z) * k]);
        slab(plain, wider(1.0), y, 0.075, grey, 0.10); slab(plain, wider(1.07), y - 0.065, 0.55, grey.map(v => v * 0.5));      // dry above, dark and wet below
        for (let k = 0, many = [1, 2, 0, 1, 2][i % 5]; k < many; k++) { const s = turn + k * 2.6 + rnd(); heap(x + Math.cos(s) * r * 0.7, z + Math.sin(s) * r * 0.7, -Math.sin(s), Math.cos(s), r * (0.7 + 0.7 * rnd()), r * (0.25 + 0.2 * rnd()), y - 0.012, 0.035); }
        disc(x, z, c.jump ? r : r + 0.09, y); stop(x, z, r * 0.7, y - 0.6, y - 0.03);
      }
      return q;
    },
  };
  const spans = CROSSINGS.map(c => KINDS[c.kind](c));

  // Steps. Each one lies level with the ground at its upper end and stands out of it at its lower end.
  const stairs = STEPS.map(({ path, from, to }) => {
    const line = land.ways[path]; let a = near(line, ...from).s, b = near(line, ...to).s; const y = d => { const [x, z] = at(line, d); return firm(x, z); }, up = y(b) > y(a) ? 1 : -1; if (up < 0) [a, b] = [b, a];
    const way = Math.sign(b - a), low = y(a), n = Math.ceil((y(b) - low) / RISE), rise = (y(b) - low) / n; let d = a, last = a, count = 0;
    for (let k = 1; k <= n; k++) {
      while ((b - d) * way > 0 && y(d) < low + k * rise - 1e-3) d += way * 0.02; const deep = Math.min(0.95, Math.abs(d - last) + 0.05), [x, z, dx, dz] = at(line, d - way * deep / 2), top = low + k * rise + 0.012, wide = 1.45; last = d; if (deep < 0.1) continue; count++;
      slab(plain, oblong(x, z, dx, dz, deep + 0.05, wide, 0.03), top + off(0.004), 0.34, STONE, 0.05); for (const v of [-1, 1]) if (rnd() < 0.7) { const w = 0.18 + 0.3 * rnd(), e = wide / 2 - w * 0.45; heap(x - dz * v * e, z + dx * v * e, dx, dz, deep * 0.95, w, top, 0.045); };
      deck(x, z, dx, dz, deep + 0.02, wide, top, 'stone');
    }
    return { a: Math.min(a, b), b: Math.max(a, b), line, count };
  });

  // Trunks beside the paths, to balance on; and half trunks to sit on, on two short pieces of wood.
  const lying = PLACES.logs.map(({ a: [ax, az], b: [bx, bz], high }) => { const long = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / long, dz = (bz - az) / long, q = { long, dx, dz, go: (u, v = 0) => [ax + dx * u - dz * v, az + dz * u + dx * v] }; trunk(q, u => { const [x, z] = q.go(u); return firm(x, z) + 0.36 + mix(high[0], high[1], u / long); }, { r: 0.27 }); return q; });
  const benches = PLACES.seats.map(([x, z, t]) => {
    const fx = Math.sin(t), fz = Math.cos(t), dx = fz, dz = -fx, y = firm(x, z) + 0.45, long = 1.7; for (const u of [-0.55, 0.55]) slab(plain, oblong(x + dx * u, z + dz * u, dx, dz, 0.2, 0.34, 0.01), y - 0.12, 0.6, BARK);
    slab(plain, oblong(x, z, dx, dz, long, 0.4, 0.02), y, 0.05, WOOD.map(c => c * 1.25), 0.05); slab(plain, oblong(x, z, dx, dz, long - 0.02, 0.33, 0.01), y - 0.05, 0.1, BARK); heap(x + dx * 0.66 - fx * 0.05, z + dz * 0.66 - fz * 0.05, dx, dz, 0.42, 0.26, y, 0.06); heap(x - dx * 0.7, z - dz * 0.7, dx, dz, 0.3, 0.3, y, 0.05);
    for (const u of [-0.65, -0.33, 0, 0.33, 0.65]) stop(x + dx * u, z + dz * u, 0.17, y - 0.5, y); return { x, z };
  });
  // The bed of planks to look at the stars from: six boards on two beams, a woollen blanket and a pillow.
  const [bx, bz, bt] = PLACES.sky; let drawn = null; {
    const dx = Math.sin(bt), dz = Math.cos(bt), y = GROUND_Y + land.y(bx, bz) + SKYBED, top = y - 0.06, go = (u, v) => [bx + dx * u - dz * v, bz + dz * u + dx * v];
    const n0 = plain.pos.length; for (const u of [-0.7, 0.7]) slab(plain, oblong(...go(u, 0), -dz, dx, 1.5, 0.16, 0.01), top - 0.05, 0.7, BARK);
    for (let i = 0; i < 6; i++) slab(plain, oblong(...go(0, (i - 2.5) * 0.28), dx, dz, 2.24, 0.265, 0.008), top + off(0.004), 0.05, WOOD.map(c => c * 1.25), 0.03);
    const n1 = plain.pos.length; slab(plain, oblong(...go(0.02, 0), dx, dz, 1.98, 1.24, 0.012), y - 0.012, 0.05, [0.13, 0.165, 0.20], 0.06); slab(plain, oblong(...go(0.72, 0), dx, dz, 0.46, 1.3, 0.012), y + 0.008, 0.06, [0.30, 0.27, 0.22], 0.08);
    slab(plain, oblong(...go(-0.84, 0), dx, dz, 0.34, 1.0, 0.012), y + 0.045, 0.08, [0.44, 0.40, 0.33], 0.16);
    // For whoever lies on it (src/people/under.js): what is hard and what is soft.
    const part = (from, to) => ({ pos: Float32Array.from(plain.pos.slice(from, to)), idx: Uint32Array.from({ length: (to - from) / 3 }, (_, i) => i) }); drawn = { groups: { timber: part(n0, n1), wool: part(n1, plain.pos.length) }, without: null };
    heap(...go(-1.06, 0.35), -dz, dx, 0.7, 0.11, top, 0.05); heap(...go(0.3, -0.73), dx, dz, 0.9, 0.12, top, 0.05); for (const u of [-0.85, -0.42, 0, 0.42, 0.85]) for (const v of [-0.55, -0.18, 0.18, 0.55]) stop(...go(u, v), 0.24, y - 0.5, y);
  }
  const group = new THREE.Group(), tint = { value: new THREE.Vector3(1, 1, 1) }, tone = { head: 'uniform vec3 tint;', move: 'c *= tint;', parts: { tint }, off: 0.5, grain: ['stone', '0.6 * step(color.r, color.b * 1.1)'] }, cover = { colour: { value: new THREE.Vector3() }, from: { value: 2 } }; let heaps; group.name = 'outdoor-crossings';
  for (const [name, { pos, col }, material] of [['outdoor-crossings', plain, solid(scene, tone)], ['outdoor-rails', capped, solid(scene, { ...tone, cover })], ['outdoor-heaps', white, solid(scene, { off: 0.5 })]]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, material); m.name = name; if (name === 'outdoor-heaps') heaps = m; m.renderOrder = 0.3; group.add(m); }
  return {
    group, decks, blocks, stairs, dress(name) { cover.colour.value.set(...TOPS[name][0]); cover.from.value = TOPS[name][1]; tint.value.set(...TOPS[name][2]); heaps.visible = name === 'winter'; },
    put(world) { world.surfaces.push(...decks); world.solids.push(...blocks); (world.drawn ??= []).push(drawn); },
    near: (x, z, more = 0.5) => [Math.hypot(bx - x, bz - z) < 1.7 + more, ...benches.map(b => Math.hypot(b.x - x, b.z - z) < 0.9 + more), ...lying.map(q => { const [ax, az] = q.go(0), u = (x - ax) * q.dx + (z - az) * q.dz, v = (z - az) * q.dx - (x - ax) * q.dz; return u > -0.2 && u < q.long + 0.2 && Math.abs(v) < 0.4 + more; })].some(Boolean) || spans.some(q => { const [ax, az] = q.go(0), u = (x - ax) * q.dx + (z - az) * q.dz, v = (z - az) * q.dx - (x - ax) * q.dz; return u > -more && u < q.long + more && Math.abs(v) < (q.slim ? 0.35 : 0.95) + more; }) || stairs.some(q => { const n = near(q.line, x, z, 1.6); return n.d < 1.1 + more * 0.5 && n.s > q.a - 0.3 && n.s < q.b + 0.3; }),
    kind(x, y, z) { let best = null; for (const d of decks) if (x > d.x0 && x < d.x1 && z > d.z0 && z < d.z1 && Math.abs(d.y - y) < 0.12 && d.on(x, z) && (!best || d.y > best.y)) best = d; return best?.kind ?? null; },
  };
}
