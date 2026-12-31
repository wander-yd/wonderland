// 把平面圖變成看不見的方塊，用來擋住你。
// Turns the layout into plain blocks. No drawing here, so the tests can use it.
import { basinOf } from './bath/tub.js';
import * as L from './layout.js';
import { GROUND_Y, landY, lift, shape } from './land.js';

// A block: x0..x1, z0..z1, y0..top. "top" may differ between its two ends
// (yA at the low-x or low-z end, yB at the other) so walls can meet the roof.
export function buildWorld() {
  const blocks = [], surfaces = [], ramps = [], doors = [];
  const add = (...a) => blocks.push(block(...a));

  for (const w of L.walls) {
    const base = L.FLOOR_Y[w.f], alongX = w.a[1] === w.b[1], out = w.t > 0.2;
    const from = alongX ? w.a[0] : w.a[1], to = alongX ? w.b[0] : w.b[1], fix = alongX ? w.a[1] : w.a[0];
    const top = c => w.f ? L.roofY(alongX ? c : fix) : out ? 3 : 3 - L.SLAB;
    const piece = (kind, p, q, y0, yTop) => {
      if (q - p < 0.001) return;
      const cuts = alongX && w.f && p < 9 && q > 9 && yTop === undefined ? [p, 9, q] : [p, q];
      for (let i = 0; i + 1 < cuts.length; i++) {
        const c = cuts[i], d = cuts[i + 1], h = w.t / 2;
        const yA = yTop ?? top(c), yB = yTop ?? top(d);
        alongX ? add(kind, c, fix - h, d, fix + h, y0, yA, yB, { alongX })
               : add(kind, fix - h, c, fix + h, d, y0, yA, yB, { alongX });
      }
    };
    const holes = [
      ...(w.doors ?? []).map(([c, s, open]) => ({ p: c - s / 2, q: c + s / 2, lo: 0, hi: L.DOOR_H, leaf: !open })),
      ...(w.wins ?? []).map(([c, s, lo, hi]) => ({ p: c - s / 2, q: c + s / 2, lo, hi, glass: true })),
    ].sort((m, n) => m.p - n.p);
    // Outside walls overlap at the corners so no gap shows.
    let at = out ? from - w.t / 2 : from;
    const end = out ? to + w.t / 2 : to;
    for (const o of holes) {
      piece('wall', at, o.p, base);
      if (o.lo) piece('wall', o.p, o.q, base, base + o.lo);
      if (o.glass) piece('glass', o.p, o.q, base + o.lo, base + o.hi);
      piece('wall', o.p, o.q, base + o.hi);
      if (o.leaf) doors.push({ alongX, fix, p: o.p, q: o.q, y: base, h: L.DOOR_H, out, from, to });
      at = o.q;
    }
    piece('wall', at, end, base);
  }

  for (const [x, z, w, d] of L.slabs) {
    add('slab', x, z, x + w, z + d, 3 - L.SLAB, 3);
    surfaces.push({ x0: x, z0: z, x1: x + w, z1: z + d, y: 3 });
  }
  surfaces.push({ x0: 0, z0: 0, x1: 18, z1: 12.3, y: 0 });

  const rail = (x0, z0, x1, z1, y) => add('rail', x0, z0, x1, z1, y, y + 1, y + 1, { cam: false });
  for (const r of L.rails) {
    const y = L.FLOOR_Y[r.f];
    r.a[1] === r.b[1] ? rail(r.a[0], r.a[1] - 0.07, r.b[0], r.a[1] + 0.07, y)
                      : rail(r.a[0] - 0.07, r.a[1], r.a[0] + 0.07, r.b[1], y);
  }

  for (const c of L.ceilings) { const [x, z, a, d] = c.r; add('slab', x, z, x + a, z + d, c.y0, c.y1); }

  const { landing, flights, banisters } = L.stairs, [lx, lz, lw, ld] = landing.r;
  const step = (x0, z0, x1, z1, y) => add('step', x0, z0, x1, z1, 0, y, y, { solid: false, cam: false });
  step(lx, lz, lx + lw, lz + ld, landing.y);
  surfaces.push({ x0: lx, z0: lz, x1: lx + lw, z1: lz + ld, y: landing.y });
  for (const { r: [x, z, w, d], axis, yA, yB, steps: n } of flights) {
    ramps.push({ x0: x, z0: z, x1: x + w, z1: z + d, axis, yA, yB });
    for (let i = 0; i < n; i++) {
      const y = yA + (yB - yA) * (i + 1) / (n + 1);
      axis === 'x' ? step(x + w * i / n, z, x + w * (i + 1) / n, z + d, y)
                   : step(x, z + d * i / n, x + w, z + d * (i + 1) / n, y);
    }
  }
  for (const { a, b, yA, yB } of banisters) {
    const alongX = a[1] === b[1], h = 0.04;
    alongX ? add('banister', a[0], a[1] - h, b[0], a[1] + h, 0, yA, yB, { cam: false, alongX })
           : add('banister', a[0] - h, a[1], a[0] + h, b[1], 0, yA, yB, { cam: false, alongX });
  }

  const [cx, cz, cw, cd] = L.chimney.r;
  add('stone', cx, cz, cx + cw, cz + cd, 0, 9.6, 9.6);
  const [hx, hz, hw, hd] = L.chimney.hearth;
  add('stone', hx, hz, hx + hw, hz + hd, 0, 0.35, 0.35, { solid: false, cam: false });      // as low as a step: a foot goes up on it, and the mantel stops the rest
  surfaces.push({ x0: hx, z0: hz, x1: hx + hw, z1: hz + hd, y: 0.35 });

  for (const [x, z] of L.posts) add('post', x - 0.11, z - 0.11, x + 0.11, z + 0.11, 0, 2.8, 2.8, { cam: false });

  { const f = furnish(L.furniture); blocks.push(...f.blocks); surfaces.push(...f.surfaces); }

  // Outdoors: fence, snowman and trees.
  const { r: [px, pz, pw, pd], gate } = L.outdoors.pets;
  const fence = (x0, z0, x1, z1) => add('fence', x0, z0, x1, z1, -0.12, 0.85, 0.85, { cam: false });
  const south = pz + pd;
  fence(px, pz, px + pw, pz + 0.08);
  fence(px, pz, px + 0.08, south);
  fence(px, south - 0.08, px + gate[0], south);
  fence(px + gate[0] + gate[1], south - 0.08, px + pw, south);
  const [sx, sz] = L.outdoors.snowman;
  add('hidden', sx - 0.5, sz - 0.5, sx + 0.5, sz + 0.5, -0.12, 1.9, 1.9, { cam: false });

  const trees = plantTrees();
  for (const t of trees) { const r = t.h * 0.13, y = lift(t.x, t.z); add('hidden', t.x - r, t.z - r, t.x + r, t.z + r, landY(t.x, t.z), 4 + y, 4 + y, { cam: false }); blocks.at(-1).tree = true; }

  return { blocks, solids: blocks.filter(b => b.solid), camBlocks: blocks.filter(b => b.cam), surfaces, ramps, trees, doors, flats: [], drawn: [] };
}

function block(kind, x0, z0, x1, z1, y0, yA, yB = yA, o = {}) {
  return { kind, x0, z0, x1, z1, y0, y1: Math.max(yA, yB), yA, yB,
    solid: o.solid ?? true, cam: o.cam ?? true, k: o.k, line: o.line, alongX: o.alongX ?? (x1 - x0 >= z1 - z0) };
}

// Something round, as three boxes across each other: how much of its width and its depth each of them has. One square would stop you at its empty corners.
const ROUND = [[1, 0.42], [0.74, 0.74], [0.42, 1]];

// The blocks and floors that furniture adds. round: true for what is round seen from above. prop: true for what the look builds in props(), or a folding screen that goes to and fro in its box, which the check for walls of air (tests/bumps.mjs) cannot see.
// line: which piece of furniture it came from.
export function furnish(list) {
  const blocks = [], surfaces = [], add = (...a) => blocks.push(block(...a));
  for (const p of list) {
    const [x, z, w, d] = p.r, y = L.FLOOR_Y[p.f] + (p.y ?? 0), flat = p.h < 0.3;
    const sides = p.round ? ROUND : [[1, 1]];
    for (const [u, v] of sides) add('item', x + w / 2 * (1 - u), z + d / 2 * (1 - v), x + w / 2 * (1 + u), z + d / 2 * (1 + v), y, y + p.h, y + p.h, { solid: !flat, cam: p.h > 1.7, k: p.k, line: p });
    if (p.k === 'tub') { const i = basinOf(p), e = 0.09; Object.assign(blocks.at(-1), { hollow: { x0: i.x0 + e, x1: i.x1 - e, z0: i.z0 + e, z1: i.z1 - e, y: i.y } }); }      // you can stand in it: where your middle may be, and how high the bottom is
    if (p.k === 'pool') { const b = blocks.at(-1), e = 0.13, cut = q => ({ ...b, ...q }); b.parts = [cut({ y1: y + 0.785, yA: y + 0.785, yB: y + 0.785 }), cut({ x1: x + e }), cut({ x0: x + w - e }), cut({ z1: z + e }), cut({ z0: z + d - e })]; }      // for hands: the cloth lies lower than the edge (src/people/ground.js)
    if (flat) surfaces.push({ x0: x, z0: z, x1: x + w, z1: z + d, y: y + p.h, line: p });
    if (p.back && !p.low) {
      const t = p.k === 'bed' ? 0.1 : 0.22, h = p.k === 'bed' ? 1 : 0.85;
      const b = { n: [x, z, x + w, z + t], s: [x, z + d - t, x + w, z + d],
                  w: [x, z, x + t, z + d], e: [x + w - t, z, x + w, z + d] }[p.back];
      add('item', ...b, y, y + h, y + h, { cam: false, k: p.k, line: p });
    }
  }
  return { blocks, solids: blocks.filter(b => b.solid), camBlocks: blocks.filter(b => b.cam), surfaces, flats: [], drawn: [] };
}

export { GROUND_Y };

export function distToPath(x, z) {
  let best = Infinity;
  const p = L.outdoors.path;
  for (let i = 0; i + 1 < p.length; i++) {
    const [ax, az] = p[i], [bx, bz] = p[i + 1], dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}

function plantTrees() {
  let s = 20261225;                              // the same forest every time
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const [x0, z0, x1, z1] = L.outdoors.bounds, [sx, sz] = L.outdoors.snowman, out = [];
  for (let i = 0; i < 4000 && out.length < 420; i++) {
    const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0);
    const h = 4.5 + rnd() * 5, turn = rnd() * 6.28;
    if (x > -8.5 && x < 23 && z > -5 && z < 19) continue;
    if (distToPath(x, z) < 2.6 || Math.hypot(x - sx, z - sz) < 5) continue;
    if (out.some(t => Math.hypot(t.x - x, t.z - z) < 2.1)) continue;
    out.push({ x, z, h, turn });
  }
  return out;
}

export function roomAt(x, y, z) {
  const f = y > 1.9 ? 1 : 0;
  const hit = L.rooms.find(({ f: g, r: [a, b, w, d] }) => g === f && x >= a && x <= a + w && z >= b && z <= b + d);
  if (hit) return hit;
  const { r: [px, pz, pw, pd] } = L.outdoors.pets;
  if (x > px && x < px + pw && z > pz && z < pz + pd) return { id: 'petyard', f: 0, zh: '戶外寵物區', en: 'Outdoor pet area' };
  return { id: 'forest', f: 0, ...shape.snowy ? { zh: '雪林', en: 'Snowy forest' } : { zh: '秋天的樹林', en: 'Autumn forest' } };
}
