// 廚房的櫃門、抽屜和焗爐門，還有裏面放的東西。
// The cupboards, drawers and the oven of the kitchen: their fronts, how each one opens, and what is inside.
// Two lists of shapes (kitchen.js): a front is a moving piece of `fixed`, lit where it hangs shut. The hollow behind it, its back and what it carries are in `nooks`,
// built and lit with everything open, and drawn only while something is. What opens is kept in s.opens, for src/kitchen/opening.js:
//   { id, kind: 'door' | 'drawer' | 'oven', turn, shift, hand, held, lo, hi, wide: { lo, hi }, way, line }     turn, shift: from shut to open. hand, held: the handle, shut and open.
//   wide: the room it takes when open. way: out of the cupboard. line: the foot of its front, shut, the hinge first
// No three.js here, so the bake can use it.
import { turner } from './kit.js';
import { WOOD, BODY, OAK, DARK, CREAM, WHITE, IRON, BRASS, COPPER, STEEL, BLUE, GREEN, RED, SAND, W, E, M, C, T, I } from './colours.js';
import { saucer, bowl, mug, jar } from './crockery.js';

// 可以改：SWING 是櫃門開多大（弧度），OUT 是抽屜拉出多少公尺，DOWN 是焗爐門放下多少（弧度）。改完跑 npm run bake。
const SWING = 1.6, OUT = 0.36, DOWN = 1.42;
const THICK = 0.02, POST = 0.016, TAU = Math.PI * 2;                 // of a front; of the wood round an opening

// The same move for both lists.
export const both = (K, move, fn) => K.reduceRight((inner, k) => () => k.with(move, inner), fn)();

// A framed front with a sunken panel, width w and height h, standing on z = 0 and facing +z.
function front({ box }, w, h, col = WOOD) {
  const f = Math.min(0.065, h * 0.28), o = { b: 0.003 }, g = 0.002;
  box(g, 0, 0, f, h, 0.02, W, col, o); box(w - f, 0, 0, w - g, h, 0.02, W, col, o); box(f, 0, 0, w - f, f, 0.0195, W, col, o); box(f, h - f, 0, w - f, h, 0.0195, W, col, o);
  box(f - 0.003, f - 0.003, 0, w - f + 0.003, h - f + 0.003, 0.009, W, col, { b: 0.001 });
}
const pull = (k, x, y, w = 0.1) => { k.rod([[x - w / 2, y, 0.018], [x - w / 2, y, 0.043], [x + w / 2, y, 0.043], [x + w / 2, y, 0.018]], 0.0055, M, BRASS, { smooth: 3 }); };
const knob = (k, x, y) => k.with({ at: [x, y, 0.02], rx: Math.PI / 2 }, () => k.turn(0, 0, 0, [[0.012, 0], [0.006, 0.006], [0.006, 0.014], [0.015, 0.019], [0.016, 0.025], [0.01, 0.031], [0, 0.032]], M, BRASS, 12));

// The board round the openings: everything of the rectangle [x0, y0, x1, y1] that is not one of the holes, facing +z.
function plate(k, [x0, y0, x1, y1], holes, z, mat, col) {
  const cuts = i => [...new Set([[x0, y0][i], [x1, y1][i], ...holes.flatMap(h => [h[i], h[i + 2]])])].sort((a, b) => a - b), X = cuts(0), Y = cuts(1);
  for (let j = 0; j + 1 < Y.length; j++) for (let i = 0; i + 1 < X.length; i++) {
    const [a, b, c, d] = [X[i], Y[j], X[i + 1], Y[j + 1]]; if (holes.some(h => a >= h[0] - 1e-6 && c <= h[2] + 1e-6 && b >= h[1] - 1e-6 && d <= h[3] + 1e-6)) continue;
    k.s.face([a, b, z], [c, b, z], [c, d, z], [a, d, z], mat, col, { cell: 0.2 });
  }
}
// A plain box with sharp edges, for what is seen only when something is open: a tenth of the corners of k.box.
const crate = (k, x0, y0, z0, x1, y1, z1, mat, col, cell = 0.25) => k.s.box(x0, y0, z0, x1, y1, z1, mat, col, { cell, shade: false });
// The inside of a box, seen from its open side at z1, and the boards that keep the light out.
function hollow(k, [x0, y0, x1, y1], z0, z1, mat, col, cell = 0.14) {
  const f = (...p) => k.s.face(...p, mat, col, { cell }), t = 0.012;
  f([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]); f([x0, y0, z1], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1]); f([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]); f([x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0]); f([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]);
  for (const b of [[x0 - t, y0 - t, z0 - t, x1 + t, y1 + t, z0 - 0.002], [x0 - t, y0 - t, z0, x0 - 0.002, y1 + t, z1], [x1 + 0.002, y0 - t, z0, x1 + t, y1 + t, z1], [x0 - t, y0 - t, z0, x1 + t, y0 - 0.002, z1], [x0 - t, y1 + 0.002, z0, x1 + t, y1 + t, z1]]) k.shadow(...b, col);
}

// Notes what opens. o: turn or shift in the directions of this piece; corners of the front, shut, and the same open.
const boxOf = list => ({ lo: [0, 1, 2].map(i => Math.min(...list.map(p => p[i]))), hi: [0, 1, 2].map(i => Math.max(...list.map(p => p[i]))) });
const opens = ({ s }, id, kind, { turn = [0, 0, 0], shift = [0, 0, 0], hand, held, corners, away, line }) => s.opens.push({ id, kind, turn, shift, hand, held, line, way: [0, 0, 1], ...boxOf(corners), wide: boxOf(away) });

// A door from x to x + w, hinged at its left, or at its right.
function door([k, n], id, x, y, z, w, h, right) {
  const hx = right ? x + w : x, side = right ? 1 : -1, at = [hx, y, z + THICK], a = side * SWING, p = turner({ at, ry: a }).p, kx = right ? 0.034 : w - 0.034, ky = h - 0.05;
  k.s.moving(id, at, () => k.with({ at: [x, y, z] }, () => { front(k, w, h); knob(k, kx, ky); }));
  // the back of it, standing open: a slab that also covers the edges, a rail along the top and the bottom, two hinges
  n.s.moving('in:' + id, at, () => n.with({ at, ry: a }, () => {
    const q = right ? -w : 0, e = 0.0006, o = { b: 0.002, cell: 0.2 }; n.box(q + 0.002 - e, -e, -THICK - e, q + w - 0.002 + e, h + e, -0.002, W, WOOD, { ...o, skip: 'Z' });
    for (const v of [0.05, h - 0.09]) crate(n, q + 0.05, v, -THICK - 0.012, q + w - 0.05, v + 0.04, -THICK, W, WOOD); for (const v of [0.09, h - 0.13]) crate(n, right ? -0.05 : 0.004, v, -THICK - 0.004, right ? -0.004 : 0.05, v + 0.03, -THICK, M, BRASS);
  }));
  const four = [0, w].flatMap(u => [0, h].flatMap(v => [-THICK, 0].map(d => [right ? -u : u, v, d]))), near = [right ? kx - w : kx, ky, 0.03];
  opens(k, id, 'door', { turn: [0, a, 0], hand: near.map((v, i) => v + at[i]), held: p(near), corners: four.map(q => q.map((v, i) => v + at[i])), away: [...four, near].map(p), line: [at, [right ? x : x + w, y, at[2]]] });
}
// A drawer: its front slides out with a box behind it. fill(n, w, d): what lies in it, on a floor w wide and d deep, z from -d to 0.
function drawer([k, n], id, x, y, z, w, h, deep, wide, fill) {
  const at = [x, y, z], out = z + OUT, L = deep - 0.09, tall = Math.min(0.13, h - 0.05), X = POST + 0.008, o = { b: 0.002, cell: 0.2 };
  k.s.moving(id, at, () => k.with({ at }, () => { front(k, w, h); pull(k, w / 2, h / 2 + (h > 0.16 ? 0.01 : 0), wide); }));
  n.s.moving('in:' + id, at, () => n.with({ at: [x, y, out] }, () => {
    const e = 0.0006; n.box(0.002 - e, -e, -e, w - 0.002 + e, h + e, THICK - 0.002, W, WOOD, { ...o, skip: 'Z' });
    crate(n, X, 0.012, -L, w - X, 0.02, 0, W, OAK, 0.12); for (const a of [X, w - X - 0.01]) crate(n, a, 0.012, -L, a + 0.01, 0.02 + tall, 0, W, OAK, 0.12); crate(n, X + 0.01, 0.012, -L, w - X - 0.01, 0.02 + tall, -L + 0.01, W, OAK);
    n.with({ at: [w / 2, 0.0205, -0.006] }, () => fill(n, w - 2 * X - 0.024, L - 0.02, tall));
  }));
  const hand = [x + w / 2, y + h / 2, z + 0.05], four = [0, w].flatMap(u => [0, h].flatMap(v => [0, THICK].map(d => [x + u, y + v, z + d])));
  opens(k, id, 'drawer', { shift: [0, 0, OUT], hand, held: hand.map((v, i) => i === 2 ? v + OUT : v), corners: four, away: [...four, ...four.map(([a, b, c]) => [a, b, c + OUT + 0.036])], line: [[x, y, z + THICK], [x + w, y, z + THICK]] });
}

// One run of cupboards along a wall: x from 0, back at z = 0, front at z = deep. units: [kind, width, what is inside, from the bottom up for drawers, first the doors and then the small drawers for a pair].
export function run(K, name, deep, units, high) {
  const [k, n] = K, top = high - 0.05, len = units.reduce((v, u) => v + u[1], 0), z = deep - 0.022, back = 0.03;
  k.box(0.01, 0, 0.02, len - 0.01, 0.09, deep - 0.075, W, 0x3f2c20, { b: 0.001 });
  let x = 0;
  units.forEach(([kind, w, inside], u) => {
    const lo = 0.115, h = top - lo - 0.012, y1 = kind === 'sink' ? 0.69 : top, holes = [], id = i => `${name}:${u}:${i}`, X = x;
    k.box(x, 0.09, 0, x + w, y1, z, W, BODY, { b: 0.002, cell: 0.2, skip: 'Z' }); k.shadow(x, 0.005, 0.005, x + w, y1 - 0.005, deep - 0.03, BODY); k.s.occluders.at(-1).hollow = true;
    const hole = (a, b, c, d) => { const q = [a + POST, b + 0.01, c - POST, d - 0.01]; holes.push(q); hollow(n, q, back, z, W, OAK); return q; };
    const slide = (i, a, y, q, f, wide, fill) => { hole(a, y, a + q, y + f); drawer(K, id(i), a, y, z, q, f, deep, wide, INSIDE[fill]); };
    if (kind === 'drawers') [0.38, 0.35, 0.27].reduce((y, q, i) => { slide(i, X + 0.008, y, w - 0.016, h * q - 0.006, 0.13, inside[2 - i]); return y + h * q; }, lo);
    else {
      const m = kind === 'door' ? 1 : 2, over = kind === 'sink' ? 0.17 : 0.155, q = (w - 0.016) / m, f = h - over - 0.006, gap = m > 1 ? 0.002 : 0;
      const [a, b, c, d] = hole(X + 0.008, lo, X + w - 0.008, lo + f), mid = (b + d) / 2 + 0.02, wide = (c - a) / m;
      crate(n, a, mid - 0.018, back, c, mid, z - 0.09, W, OAK, 0.13); n.shadow(a, mid - 0.016, back, c, mid - 0.002, z - 0.1, OAK);
      for (let i = 0; i < m; i++) {
        door(K, id(i), X + 0.008 + q * i, lo, z, q - gap, f, m > 1 ? i > 0 : true);
        n.with({ at: [a + wide * (i + 0.5), b, z - 0.03] }, () => INSIDE[inside[i]](n, wide - 0.05, z - back - 0.05, mid - b - 0.03)); n.with({ at: [a + wide * (i + 0.5), mid, z - 0.1] }, () => (UPPER[inside[i]] ?? INSIDE[inside[i]])(n, wide - 0.05, z - back - 0.12, d - mid - 0.02));
        if (kind !== 'sink') slide(m + i, X + 0.008 + q * i, lo + h - over + 0.003, q - gap, over - 0.003, 0.1, inside[m + i]);
      }
      // a post between two doors, set back so that they shut on it: also there while they are shut, or one would look through the gap
      if (m > 1) crate(k, (a + c) / 2 - 0.012, b, z - 0.02, (a + c) / 2 + 0.012, d, z - 0.001, W, BODY);
    }
    plate(k, [x, 0.09, x + w, y1], holes, z, W, BODY); x += w;
  });
}

// The oven of the stove, w wide: a wide door with a warm window, and beside it the narrow one of the fire box, which stays shut.
export const BAKE = { at: [0.26, 0.6, 0.3], p: 0.16, c: [1, 0.62, 0.3], f: 0 };       // the light inside
export function oven([k, n], w, high, D, black) {
  const wide = [0.03, 0.5], y0 = 0.13, y1 = 0.7, hole = [wide[0] + 0.03, y0 + 0.03, wide[1] - 0.03, y1 - 0.05], at = [0, y0, D];
  const leaf = (a, b, glass) => {
    k.box(a, y0, D, b, y1, D + 0.022, E, black, { b: 0.01, seg: 2 }); k.box(a + 0.03, 0.16, D + 0.02, b - 0.03, 0.67, D + 0.027, E, 0x343233, { b: 0.006 });
    if (glass) { k.box(a + 0.08, 0.3, D + 0.024, b - 0.08, 0.56, D + 0.032, M, BRASS, { b: 0.004 }); k.box(a + 0.092, 0.312, D + 0.03, b - 0.092, 0.548, D + 0.034, E, 0x7a3a14, { b: 0.002 }); }
    const y = 0.63; k.rod([[a + 0.03, y, D + 0.06], [b - 0.03, y, D + 0.06]], 0.009, M, BRASS, { n: 10 }); for (const x of [a + 0.05, b - 0.05]) k.rod([[x, y, D + 0.02], [x, y, D + 0.06]], 0.007, M, BRASS);
  };
  plate(k, [0.012, 0.078, w - 0.012, high - 0.008], [hole], D, E, black); leaf(0.515, w - 0.03, false); k.s.moving('oven', at, () => leaf(...wide, true));
  const p = turner({ at, rx: DOWN }).p, tall = y1 - y0;
  n.s.moving('in:oven', at, () => n.with({ at, rx: DOWN }, () => { const e = 0.0006; n.box(wide[0] - e, -e, -e, wide[1] + e, tall + e, 0.02, E, black, { b: 0.01, seg: 2, skip: 'Z', cell: 0.1 }); n.box(wide[0] + 0.05, 0.06, -0.012, wide[1] - 0.05, tall - 0.08, 0, E, 0x5a2620, { b: 0.006, cell: 0.1, skip: 'Z' }); }));
  hollow(n, hole, 0.06, D, E, 0x55504c, 0.1); const [a, b, c] = hole;
  for (const y of [0.32, 0.5]) { for (const z of [0.09, D - 0.03]) n.rod([[a + 0.004, y, z], [c - 0.004, y, z]], 0.004, M, STEEL, { n: 6 }); for (let i = 0; i < 9; i++) n.rod([[a + 0.02 + (c - a - 0.04) * i / 8, y, 0.09], [a + 0.02 + (c - a - 0.04) * i / 8, y, D - 0.03]], 0.0025, M, STEEL, { n: 5 }); }
  n.box(a + 0.03, 0.325, 0.12, c - 0.03, 0.337, D - 0.06, M, 0x6a6560, { b: 0.003 }); for (let i = 0; i < 6; i++) { const x = a + 0.1 + (i % 3) * 0.09, z = 0.24 + (i > 2 ? 0.17 : 0); n.turn(x, 0.336, z, [[0.036, 0], [0.04, 0.012], [0.034, 0.028], [0.016, 0.036], [0, 0.034]], C, 0xc98a4a, 14); n.turn(x, 0.366, z, [[0.022, 0], [0.02, 0.006], [0, 0.008]], C, 0x8a5226, 10); }
  n.ball(BAKE.at[0], b + 0.44, 0.075, 0.014, 'glow', 0xffc070);
  const hand = [(wide[0] + wide[1]) / 2, 0.63 - y0, 0.06], four = wide.flatMap(u => [0, tall].flatMap(v => [0, 0.034].map(d => [u, v, d])));
  opens(k, 'oven', 'oven', { turn: [DOWN, 0, 0], hand: hand.map((v, i) => v + at[i]), held: p(hand), corners: four.map(q => q.map((v, i) => v + at[i])), away: [...four, hand].map(p), line: wide.map(x => [x, y0, D + 0.03]) });
}

// ------------------------------------------------------------------ what is inside
// Each one fills a floor of width w and depth d, with x from -w/2 to w/2 and z from -d at the back to 0 in front, and stays below h.
const pan = (k, x, y, z, r, h, col, turn = 0, mat = M) => k.with({ at: [x, y, z], ry: turn }, () => { k.turn(0, 0, 0, [[r * 0.86, 0], [r, 0.012], [r, h], [r * 0.96, h], [r * 0.94, 0.014], [0, 0.01]], mat, col, 24); for (const a of [-1, 1]) k.rod([[a * r * 0.98, h * 0.72, -0.034], [a * (r + 0.024), h * 0.78, -0.03], [a * (r + 0.024), h * 0.78, 0.03], [a * r * 0.98, h * 0.72, 0.034]], 0.0055, M, BRASS, { n: 6, smooth: 3 }); });
const cloth = (k, x, y, z, w, d, h, col) => { k.box(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, T, col, { b: h * 0.45, cell: 0.2 }); };
const rowOf = (w, size) => { const n = Math.max(1, Math.floor(w / size)); return Array.from({ length: n }, (_, i) => (i + 0.5) / n * w - w / 2); };
const bottle = (k, x, y, z, r, h, col, cap) => { k.contact(x, y, z, r * 1.6); k.turn(x, y, z, [[r, 0], [r, h * 0.58], [r * 0.4, h * 0.78], [r * 0.4, h * 0.95]], E, col, 14); k.turn(x, y + h * 0.93, z, [[r * 0.48, 0], [r * 0.48, h * 0.07], [0, h * 0.072]], M, cap, 10); };

// 可以改：每種櫃子裏放的東西。加一種就在這裏加一行，再在 kitchen.js 的 cupboards 裏用它的名字。
const INSIDE = {
  cutlery(k, w, d) {                                                   // forks, knives and spoons, each in their own part of the tray
    const parts = rowOf(w, 0.1); for (const x of parts.slice(1)) crate(k, x - w / parts.length / 2 - 0.003, 0, -d, x - w / parts.length / 2 + 0.003, 0.04, 0, W, OAK);
    parts.forEach((x, i) => { for (let j = 0; j < 4; j++) { const a = x + (j - 1.5) * 0.016, y = 0.006 + (j % 2) * 0.005, z = -0.06 - (j % 3) * 0.012, l = 0.13; k.rod([[a, y, z], [a, y + 0.002, z - l]], 0.0035, M, STEEL, { n: 4 });
      if (i % 3 === 0) k.with({ at: [a, y + 0.003, z - l - 0.02], rx: 0.1 }, () => { crate(k, -0.008, -0.001, -0.004, 0.008, 0.002, 0.012, M, STEEL); for (const e of [-0.006, 0, 0.006]) k.rod([[e, 0, -0.002], [e, 0.001, -0.036]], 0.0014, M, STEEL, { n: 3 }); }); else if (i % 3 === 1) crate(k, a - 0.007, y, z - l - 0.09, a + 0.007, y + 0.003, z - l + 0.004, M, STEEL); else k.ball(a, y + 0.002, z - l - 0.018, 0.014, M, STEEL, 0.3, 5); } });
  },
  spoons(k, w, d) {                                                    // wooden spoons, a whisk and a rolling pin
    const y = 0.012; for (let i = 0; i < 4; i++) { const x = -w / 2 + 0.04 + i * 0.036, z = -0.05 - (i % 2) * 0.03; k.rod([[x, y, z], [x + 0.006, y, z - 0.2]], 0.006, W, i % 2 ? OAK : 0x7a5438, { n: 6 }); k.ball(x + 0.007, y + 0.003, z - 0.225, 0.022, W, i % 2 ? OAK : 0x7a5438, 0.4); }
    const x = w / 2 - 0.05, r = 0.024; if (w > 0.26) k.with({ at: [x, r, -d / 2], rx: Math.PI / 2 }, () => k.turn(0, -0.17, 0, [[0, 0], [0.011, 0.004], [0.011, 0.05], [r, 0.054], [r, 0.286], [0.011, 0.29], [0.011, 0.336], [0, 0.34]], W, OAK, 14));
    k.with({ at: [w * 0.1 + 0.02, 0.022, -0.05], rx: -Math.PI / 2 }, () => { k.rod([[0, 0, 0], [0, 0.1, 0]], 0.007, W, DARK); for (let i = 0; i < 5; i++) k.with({ ry: i * Math.PI / 5 }, () => k.rod([[0, 0.1, 0], [0.02, 0.17, 0], [0, 0.225, 0], [-0.02, 0.17, 0], [0, 0.1, 0]], 0.0012, M, STEEL, { n: 4, smooth: 3 })); });
  },
  cloths(k, w, d, h) { const cols = [RED, CREAM, BLUE, GREEN]; rowOf(w, 0.14).forEach((x, i, all) => { const s = w / all.length - 0.02; for (let j = 0; j < 3 && (j + 1) * 0.024 < h; j++) cloth(k, x, j * 0.0235, -d * 0.36 - (j % 2) * 0.004, s, d * 0.62, 0.023, cols[(i + j) % 4]); }); },
  towels(k, w, d, h) { const cols = [SAND, CREAM, 0x8fa3ad]; rowOf(w, 0.26).forEach((x, i, all) => { const s = w / all.length - 0.02; for (let j = 0; j < 5 && (j + 1) * 0.044 < h + 0.02; j++) cloth(k, x, j * 0.043, -d * 0.4, s, d * 0.7, 0.0425, cols[(i + j) % 3]); }); },
  tins(k, w, d) { const cols = [BLUE, 0xb3382c, 0x77853f, 0xcf9a2c]; rowOf(w, 0.125).forEach((x, i) => { for (let j = 0; j < 3; j++) { const z = -0.075 - j * 0.12; if (z - 0.05 < -d) continue; k.turn(x, 0, z, [[0.045, 0], [0.047, 0.004], [0.047, 0.1], [0.05, 0.102], [0.05, 0.118], [0, 0.12]], E, cols[(i + j * 2) % 4], 12); } }); },
  pots(k, w, d) { pan(k, -w / 4, 0, -0.15, 0.1, 0.09, COPPER, 0.3); if (w > 0.4) pan(k, w / 4 - 0.02, 0, -0.16, 0.115, 0.1, STEEL, -0.2); },
  plates(k, w, d, h) { k.contact(0, 0, -d / 2, 0.14); for (let i = 0; i < 8; i++) saucer(k, 0, i * 0.009, -d * 0.45, Math.min(0.125, w / 2), i % 3 ? WHITE : CREAM, i === 7 ? BLUE : undefined); for (let i = 0; i < 5 && h > 0.14; i++) saucer(k, 0, 0.075 + i * 0.008, -d * 0.45, 0.09, 0x8fa3ad); },
  glasses(k, w, d, h) { for (const [i, x] of rowOf(w, 0.1).entries()) for (let j = 0; j < 2; j++) { const z = -0.06 - j * 0.12 - (i % 2) * 0.012; if (z - 0.04 < -d || i === 1 && j === 0) continue; const t = Math.min(j ? 0.13 : 0.085, h - 0.02); k.turn(x, 0, z, [[0.027, 0], [0.034, t], [0.031, t], [0.025, 0.008], [0, 0.007]], E, i % 2 ? 0xc9d6d4 : 0xbfcfd2, 12); } },
  jars(k, w, d, h) { const cols = [0x8a2436, 0xc97a24, 0x77853f, 0x5b2748, 0xe5d7b6]; rowOf(w, 0.115).forEach((x, i) => { for (let j = 0; j < 2; j++) jar(k, x, 0, -0.07 - j * 0.14, 0.043, Math.min(h - 0.03, 0.13 + 0.03 * ((i + j) % 2)), cols[(i + j * 2) % 5], true); }); },
  sacks(k, w, d, h) { const t = Math.min(0.24, h - 0.02); for (const [x, c] of [[-w / 4, 0xe2d6bc], [w / 4, 0xc9b48e]]) { k.contact(x, 0, -d * 0.4, w * 0.24); const a = Math.min(0.075, w * 0.2), z = -d * 0.4; k.box(x - a, 0, z - 0.05, x + a, t * 0.8, z + 0.05, C, c, { b: 0.008, seg: 2 }); crate(k, x - a + 0.004, t * 0.8 - 0.004, z - 0.018, x + a - 0.004, t * 0.93, z + 0.018, C, c); crate(k, x - a * 0.6, t * 0.25, z + 0.046, x + a * 0.6, t * 0.55, z + 0.0515, C, 0x7a4a30); } },
  bowls(k, w, d, h) { const r = Math.min(0.13, w / 2 - 0.01); k.contact(0, 0, -d * 0.45, r); [0xb06a4a, CREAM, 0x7f93a0].forEach((c, i) => bowl(k, 0, i * 0.03, -d * 0.45, r - i * 0.012, 0.1, c)); },
  mixer(k, w, d, h) { const z = -d * 0.5; k.contact(0, 0, z, 0.13, 0.17); k.box(-0.07, 0, z - 0.12, 0.07, 0.03, z + 0.13, E, RED, { b: 0.014, seg: 3 }); k.box(-0.045, 0.02, z - 0.12, 0.045, 0.21, z - 0.04, E, RED, { b: 0.02, seg: 3 }); k.box(-0.05, 0.17, z - 0.13, 0.05, 0.25, z + 0.12, E, RED, { b: 0.034, seg: 3 }); k.turn(0, 0.03, z + 0.05, [[0.04, 0], [0.075, 0.03], [0.085, 0.1], [0.08, 0.1], [0.07, 0.03], [0, 0.01]], M, STEEL, 22); k.rod([[0, 0.17, z + 0.05], [0, 0.09, z + 0.05]], 0.008, M, STEEL); k.turn(0, 0.205, z + 0.115, [[0, 0], [0.02, 0.001], [0.02, 0.012], [0, 0.013]], M, STEEL, 12); },
  boxes(k, w, d, h) { const cols = [0xd8b45a, 0x5b7a86, 0xb5543c, 0x7d8f4e, 0xe0d2b4]; let x = -w / 2 + 0.004; for (let i = 0; x + 0.05 < w / 2; i++) { const t = 0.045 + (i * 7 % 4) * 0.008, tall = Math.min(h - 0.02, 0.17 + (i * 5 % 3) * 0.03); crate(k, x, 0, -d * 0.75, x + t, tall, -0.04 - (i % 3) * 0.012, C, cols[i % 5]); crate(k, x + 0.006, tall * 0.5, -0.05 - (i % 3) * 0.012, x + t - 0.006, tall * 0.8, -0.0385 - (i % 3) * 0.012, C, CREAM); x += t + 0.006; } },
  pans(k, w, d, h) { const r = Math.min(0.14, w / 2 - 0.03); k.contact(-0.02, 0, -d * 0.45, r); [[0, 0.09, BLUE, E], [0.05, 0.08, COPPER, M], [0.095, 0.065, STEEL, M]].forEach(([y, t, c, mat], i) => pan(k, 0, y, -d * 0.45, r - 0.02 - i * 0.012, t, c, 0.25 - i * 0.2, mat)); },
  bucket(k, w, d, h) { const z = -d * 0.45, t = Math.min(0.2, h - 0.06), r = 0.1; k.contact(0, 0, z, 0.13); k.turn(0, 0, z, [[r * 0.8, 0], [r, t], [r * 1.05, t + 0.004], [r * 0.95, t], [r * 0.76, 0.012], [0, 0.01]], M, STEEL, 22); k.rod([[-r, t - 0.01, z], [-r * 0.8, t - 0.05, z + 0.08], [0, t - 0.07, z + 0.104], [r * 0.8, t - 0.05, z + 0.08], [r, t - 0.01, z]], 0.003, M, IRON, { n: 5 }); cloth(k, 0.03, t - 0.012, z, 0.12, 0.1, 0.03, 0x8fa06a); },
  bottles(k, w, d, h) { const t = Math.min(0.24, h - 0.02); rowOf(w, 0.1).forEach((x, i) => bottle(k, x, 0, -0.08 - (i % 2) * 0.07, 0.034, t * (0.8 + 0.2 * (i % 2)), [0x6a4a2a, 0x8fa06a, 0xd9cdb8, BLUE][i % 4], i % 2 ? BRASS : WHITE)); },
};
// 可以改：櫃子上面那一層放別的東西時，寫在這裏；沒有寫的，上下一樣。
const UPPER = {
  bucket: (k, w, d, h) => INSIDE.bottles(k, w, d, h), plates: (k, w, d) => { for (const [i, x] of rowOf(w, 0.12).entries()) mug(k, x, 0, -0.07 - (i % 2) * 0.03, [0xb06a4a, CREAM, 0x7f93a0][i % 3], 2.2 + i * 0.4); },
  pans: (k, w, d, h) => INSIDE.pots(k, Math.min(w, 0.4), d, h), mixer: (k, w, d, h) => INSIDE.tins(k, w, d, h), sacks: (k, w, d, h) => INSIDE.jars(k, w, d, h), bowls: (k, w, d, h) => INSIDE.glasses(k, w, d, h),
};
