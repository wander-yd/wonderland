// 廚房裏的每一樣東西，小到茶匙。
// The kitchen, down to the teaspoons. Four lists of shapes:
//   fixed  cupboards, worktops, stove, sink, fridge body, shelves, floor and stools
//   small  the loose things; low settings can leave them out
//   cold   the inside of the fridge, only drawn while it is open
//   door   the fridge door, in its closed place
// No three.js here, so tools/bake.mjs can light exactly the same shapes.
import * as L from '../layout.js';
import { Shapes } from '../shapes.js';
import { createKit, turner } from './kit.js';

const WOOD = 0x8a5f40, BODY = 0x6b4730, OAK = 0xa8825e, DARK = 0x5a4332, STONE = 0xebe4d8, GLAZE = 0xe6dcc6, CREAM = 0xe9dfcb, WHITE = 0xf3efe6, IRON = 0x35302d, BRASS = 0xc79a4e, COPPER = 0xd08c62, STEEL = 0xa9aaa8,
  BLUE = 0x4e6680, GREEN = 0x6f7f5a, RED = 0x9c3a2c, SAND = 0xd9cdb8;
const W = 'k-wood', E = 'k-enamel', M = 'k-metal', C = 'k-clay', T = 'k-cloth', I = 'k-iron';
const TAU = Math.PI * 2, SOUTH = 0, WEST = -Math.PI / 2, EAST = Math.PI / 2, NORTH = Math.PI;

const spot = k => L.furniture.find(f => f.k === k).r;
const [FX, FZ, FW, FD] = spot('fridge'), LEAF = 0.07, SHELL = FD - LEAF, TOP = 1.78;
export const fridge = { hinge: [FX, 0, FZ + SHELL], open: -1.43, front: [FX + FW / 2, FZ + FD], lamp: { f: 0, at: [FX + FW / 2, 1.6, FZ + SHELL - 0.12], p: 0.42, c: [1, 0.9, 0.74] } };
// The door as solid blocks: shut it is part of the fridge, open it stands out into the room.
export const openLeaf = { x0: FX - 0.08, z0: FZ + SHELL, x1: FX + 0.16, z1: FZ + SHELL + FW, y0: 0, y1: TOP };

export function buildKitchen() {
  const lists = Object.fromEntries(['fixed', 'small', 'cold', 'door'].map(n => [n, new Shapes()])), k = Object.fromEntries(Object.entries(lists).map(([n, s]) => [n, createKit(s)]));
  room(k.fixed); cupboards(k.fixed); sink(k.fixed); stove(k.fixed); shelves(k.fixed); rack(k.fixed); stools(k.fixed);
  fridgeBody(k.fixed); inside(k.cold); leaf(k.door);
  onCounter(k.small); onStove(k.small); onShelves(k.small); onRack(k.small); onIsland(k.small);
  const { fixed, small, cold, door } = lists;
  return { ...lists, occluders: [...fixed.occluders, ...door.occluders], opened: [...fixed.occluders, ...cold.occluders, ...door.occluders.map(swung)] };
}
const swing = turner({ ry: fridge.open });
export const swingPoint = p => swing.n(p.map((v, i) => v - fridge.hinge[i])).map((v, i) => v + fridge.hinge[i]);
export const swingWay = swing.n;
const swung = o => { const a = swingPoint(o.lo), b = swingPoint(o.hi); return { ...o, lo: a.map((v, i) => Math.min(v, b[i])), hi: a.map((v, i) => Math.max(v, b[i])) }; };

// ------------------------------------------------------------------ the room
function room({ s, box }) {
  const [x, z, w, d] = L.rooms.find(r => r.id === 'kitchen').r;
  s.face([x, 0.006, z + d], [x + w, 0.006, z + d], [x + w, 0.006, z], [x, 0.006, z], 'k-floor', 0xcdab8e, { cell: 0.14 });
  // glazed tiles between the worktop and the shelves, low under the windows
  const north = (a, b, y) => box(a, 0.9, 0.11, b, y, 0.128, 'k-glaze', GLAZE, { b: 0.003, cell: 0.12 }), east = (a, b, y) => box(17.872, 0.9, a, 17.89, y, b, 'k-glaze', GLAZE, { b: 0.003, cell: 0.12 });
  north(12.92, 13.465, 1.42); north(13.465, 16.135, 1.028); north(16.135, 17.885, 1.42); east(0.12, 0.865, 1.42); east(0.865, 2.97, 1.028);
}

// A framed front with a sunken panel, width w and height h, standing on z = 0 and facing +z.
function front({ box }, w, h, col = WOOD) {
  const f = Math.min(0.065, h * 0.28), o = { b: 0.003 }, g = 0.002;
  box(g, 0, 0, f, h, 0.02, W, col, o); box(w - f, 0, 0, w - g, h, 0.02, W, col, o); box(f, 0, 0, w - f, f, 0.0195, W, col, o); box(f, h - f, 0, w - f, h, 0.0195, W, col, o);
  box(f - 0.003, f - 0.003, 0, w - f + 0.003, h - f + 0.003, 0.009, W, col, { b: 0.001 });
}
const pull = (k, x, y, w = 0.1) => { k.rod([[x - w / 2, y, 0.018], [x - w / 2, y, 0.043], [x + w / 2, y, 0.043], [x + w / 2, y, 0.018]], 0.0055, M, BRASS, { smooth: 3 }); };
const knob = (k, x, y) => k.with({ at: [x, y, 0.02], rx: Math.PI / 2 }, () => k.turn(0, 0, 0, [[0.012, 0], [0.006, 0.006], [0.006, 0.014], [0.015, 0.019], [0.016, 0.025], [0.01, 0.031], [0, 0.032]], M, BRASS, 12));

// One run of cupboards along a wall: x from 0, back at z = 0, front at z = deep.
function run(k, deep, units, high) {
  const top = high - 0.05, len = units.reduce((n, u) => n + u[1], 0);
  k.box(0.01, 0, 0.02, len - 0.01, 0.09, deep - 0.075, W, 0x3f2c20, { b: 0.001 });
  let x = 0;
  for (const [kind, w] of units) {
    const at = (dx, y, fn) => k.with({ at: [x + dx, y, deep - 0.022] }, fn), lo = 0.115, h = top - lo - 0.012, y1 = kind === 'sink' ? 0.69 : top;
    k.box(x, 0.09, 0, x + w, y1, deep - 0.022, W, BODY, { b: 0.002, cell: 0.2 }); k.shadow(x, 0.005, 0.005, x + w, y1 - 0.005, deep - 0.03, BODY);
    if (kind === 'drawers') { const hs = [0.38, 0.35, 0.27]; let y = lo; for (const q of hs) { const f = h * q - 0.006; at(0.008, y, () => { front(k, w - 0.016, f); pull(k, (w - 0.016) / 2, f / 2 + 0.01, 0.13); }); y += h * q; } }
    if (kind === 'door' || kind === 'pair' || kind === 'sink') {
      const n = kind === 'door' ? 1 : 2, over = kind === 'sink' ? 0.17 : 0.155, q = (w - 0.016) / n, f = h - over - 0.006;
      for (let i = 0; i < n; i++) {
        at(0.008 + q * i, lo, () => { front(k, q - (n > 1 ? 0.002 : 0), f); knob(k, n > 1 ? (i ? 0.032 : q - 0.034) : q - 0.034, f - 0.05); });
        if (kind !== 'sink') at(0.008 + q * i, lo + h - over + 0.003, () => { front(k, q - (n > 1 ? 0.002 : 0), over - 0.003); pull(k, q / 2, over / 2); });
      }
    }
    x += w;
  }
}
const [NX, NZ, NW, ND] = L.furniture.find(f => f.k === 'counter' && f.part === 'north').r, [EX, EZ, EW, ED] = L.furniture.find(f => f.part === 'east').r, [IX, IZ, IW, ID] = L.furniture.find(f => f.part === 'island').r;
const H = 0.92, IH = 1, SX = [14.4, 15.2], RZ = [1.45, 2.25];       // worktop heights, the sink and the stove
function cupboards(k) {
  const slab = (x0, z0, x1, z1, y, col = STONE) => k.box(x0, y - 0.045, z0, x1, y, z1, 'k-marble', col, { b: 0.008, seg: 3, cell: 0.1 }), a = SX[0] - 0.05 - NX;
  k.with({ at: [NX, 0, NZ], ry: SOUTH }, () => run(k, ND, [['drawers', 0.55], ['pair', a - 0.55], ['sink', 0.9], ['pair', 0.9], ['door', EX - NX - a - 1.8]], H));
  k.with({ at: [17.88, 0, EZ], ry: WEST }, () => run(k, EW, [['door', RZ[0] - EZ]], H));
  k.with({ at: [17.88, 0, RZ[1]], ry: WEST }, () => run(k, EW, [['drawers', EZ + ED - RZ[1]]], H));
  k.box(EX + 0.03, 0.09, NZ, 17.88, H - 0.05, EZ, W, BODY); k.shadow(EX, 0, NZ, 17.88, H - 0.05, EZ, BODY);
  slab(NX - 0.02, NZ, SX[0], NZ + ND + 0.02, H); slab(SX[0], NZ, SX[1], NZ + 0.13, H); slab(SX[1], NZ, 17.88, NZ + ND + 0.02, H); slab(EX - 0.02, NZ + ND + 0.02, 17.88, RZ[0], H); slab(EX - 0.02, RZ[1], 17.88, EZ + ED + 0.02, H);
  for (const x of [SX[0] - 0.05, SX[1] + 0.002]) k.box(x, 0.115, NZ + ND - 0.022, x + 0.048, H - 0.05, NZ + ND - 0.002, W, WOOD);
  // the island: cupboards on the cook's side, boarding where the stools are
  k.with({ at: [IX + IW, 0, IZ + ID - 0.24], ry: NORTH }, () => run(k, ID - 0.24, [['drawers', 0.7], ['pair', 1], ['pair', 1], ['drawers', 0.7]], IH));
  const back = IZ + ID - 0.24; for (let i = 0; i < 28; i++) k.box(IX + IW * i / 28 + 0.002, 0.1, back, IX + IW * (i + 1) / 28 - 0.002, IH - 0.05, back + 0.014, W, i % 3 ? WOOD : 0x82583b, { b: 0.004 });
  k.box(IX, 0, back, IX + IW, 0.1, back + 0.022, W, BODY); for (const x of [IX - 0.012, IX + IW]) for (let i = 0; i < 5; i++) k.box(x, 0.09, IZ + 0.02 + 0.128 * i, x + 0.012, IH - 0.05, IZ + 0.146 + 0.128 * i, W, WOOD, { b: 0.004 });
  for (const x of [IX + 0.03, IX + IW / 2 - 0.035, IX + IW - 0.1]) { k.box(x, 0, IZ + ID - 0.09, x + 0.07, IH - 0.05, IZ + ID - 0.02, W, WOOD, { b: 0.008, seg: 2 }); k.box(x + 0.012, IH - 0.13, back, x + 0.058, IH - 0.05, IZ + ID - 0.09, W, WOOD); }
  slab(IX - 0.03, IZ - 0.03, IX + IW + 0.03, IZ + ID + 0.03, IH, 0xd9cebd); k.shadow(IX - 0.02, IH - 0.04, IZ - 0.02, IX + IW + 0.02, IH - 0.006, IZ + ID + 0.02, 0xd9cfbf);
}

// The tap of the kitchen, for src/bath/taps.js: where the water comes out, the bottom of the sink, and the handle for warm water.
export const tap = (([a, b]) => { const m = (a + b) / 2; return { mouth: [m, H + 0.21, NZ + 0.275], drain: [m, 0.722, (NZ + 0.13 + NZ + ND + 0.045) / 2], hand: [m + 0.11, H + 0.06, NZ + 0.07], half: 0.2 }; })(SX);
function sink(k) {
  const [a, b] = SX, z0 = NZ + 0.13, z1 = NZ + ND + 0.045, y = H + 0.006, o = { b: 0.012, seg: 3, cell: 0.1 }, t = 0.03;
  k.box(a, 0.7, z1 - t - 0.01, b, y, z1, E, WHITE, o); k.box(a, 0.7, z0, b, y, z0 + t, E, WHITE, o); k.box(a, 0.7, z0, a + t, y, z1, E, WHITE, o); k.box(b - t, 0.7, z0, b, y, z1, E, WHITE, o); k.box(a, 0.69, z0, b, 0.72, z1, E, WHITE, o);
  k.shadow(a, 0.7, z1 - t, b, y - 0.01, z1 - 0.005, WHITE); k.shadow(a, 0.68, z0, b, 0.7, z1, WHITE);
  const m = (a + b) / 2, r = NZ + 0.07; k.turn(m, 0.72, (z0 + z1) / 2, [[0.045, 0], [0.04, 0.003], [0, 0.002]], M, BRASS, 16);
  k.rod([[m, H, r], [m, H + 0.2, r], [m, H + 0.3, r + 0.05], [m, H + 0.31, r + 0.14], [m, H + 0.25, r + 0.2], [m, H + 0.21, r + 0.205]], 0.011, M, BRASS, { n: 12, smooth: 5 }); k.turn(m, H, r, [[0.028, 0], [0.028, 0.012], [0.017, 0.02], [0.015, 0.06], [0.012, 0.065]], M, BRASS, 16);
  for (const e of [-0.11, 0.11]) {
    k.turn(m + e, H, r, [[0.022, 0], [0.022, 0.008], [0.012, 0.015], [0.012, 0.045]], M, BRASS, 14);
    k.s.moving(`${e < 0 ? 'cold' : 'warm'}:kitchen`, [m + e, H, r], () => { k.turn(m + e, H, r, [[0.012, 0.045], [0.016, 0.05], [0.014, 0.062], [0, 0.064]], M, BRASS, 14); k.rod([[m + e - 0.03, H + 0.055, r], [m + e + 0.03, H + 0.055, r]], 0.006, M, BRASS); k.ball(m + e, H + 0.067, r, 0.008, C, WHITE, 0.6); });
  }
}

function stove(k) {                                       // an enamelled iron range with brass rails
  const w = RZ[1] - RZ[0], D = EW + 0.03, black = 0x2b2a2b;
  k.with({ at: [17.88, 0, RZ[0]], ry: WEST }, () => {
    k.box(0.004, 0.07, 0, w - 0.004, H - 0.02, D, E, black, { b: 0.012, seg: 2, cell: 0.15 }); k.shadow(0.01, 0.02, 0.01, w - 0.01, H - 0.03, D - 0.01, black);
    for (const x of [0.06, w - 0.06]) for (const z of [0.08, D - 0.06]) k.turn(x, 0, z, [[0.022, 0], [0.014, 0.05], [0.024, 0.075]], M, BRASS, 12);
    k.box(-0.002, H - 0.03, 0, w + 0.002, H + 0.004, D + 0.012, I, IRON, { b: 0.008, seg: 2, cell: 0.1 }); k.box(0.005, H, 0.0, w - 0.005, H + 0.1, 0.03, E, black, { b: 0.008 });
    // ovens: a wide one and a narrow one, each with a frame, a warm window and a rail
    for (const [a, b, glass] of [[0.03, 0.5, true], [0.515, w - 0.03, false]]) {
      k.box(a, 0.13, D, b, 0.7, D + 0.022, E, black, { b: 0.01, seg: 2 }); k.box(a + 0.03, 0.16, D + 0.02, b - 0.03, 0.67, D + 0.027, E, 0x343233, { b: 0.006 });
      if (glass) { k.box(a + 0.08, 0.3, D + 0.024, b - 0.08, 0.56, D + 0.032, M, BRASS, { b: 0.004 }); k.box(a + 0.092, 0.312, D + 0.03, b - 0.092, 0.548, D + 0.034, E, 0x7a3a14, { b: 0.002 }); }
      const y = 0.63; k.rod([[a + 0.03, y, D + 0.06], [b - 0.03, y, D + 0.06]], 0.009, M, BRASS, { n: 10 }); for (const x of [a + 0.05, b - 0.05]) k.rod([[x, y, D + 0.02], [x, y, D + 0.06]], 0.007, M, BRASS);
    }
    for (let i = 0; i < 6; i++) k.with({ at: [0.1 + i * (w - 0.2) / 5, 0.79, D], rx: Math.PI / 2 }, () => { k.turn(0, 0, 0, [[0.026, 0], [0.026, 0.006], [0.019, 0.01], [0.017, 0.03], [0, 0.032]], M, BRASS, 16); k.box(-0.0025, 0.03, -0.016, 0.0025, 0.035, 0.016, E, black, { b: 0.001 }); });
    // four burners under iron grates
    for (const x of [0.21, w - 0.21]) for (const z of [0.18, 0.46]) {
      k.turn(x, H + 0.004, z, [[0.055, 0], [0.052, 0.012], [0.036, 0.014], [0.036, 0.02], [0, 0.022]], I, 0x24211f, 18);
      for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + TAU / 8, c = Math.cos(a), q = Math.sin(a); k.rod([[x + c * 0.03, H + 0.035, z + q * 0.03], [x + c * 0.14, H + 0.035, z + q * 0.14], [x + c * 0.155, H + 0.006, z + q * 0.155]], 0.006, I, IRON, { n: 6, smooth: 2 }); }
    }
    for (const x of [0.21, w - 0.21]) for (const [p, q] of [[-0.13, 0.06], [0.13, 0.06]]) k.rod([[x + p, H + 0.033, q], [x + p, H + 0.033, 0.6]], 0.006, I, IRON, { n: 6 });
    // the hood keeps its place and gets a proper shape
    const lo = 1.72, z1 = 0.56; k.box(-0.02, lo, 0, w + 0.02, lo + 0.07, z1, I, IRON, { b: 0.006, seg: 2, cell: 0.12 }); k.rod([[-0.01, lo + 0.035, z1 + 0.012], [w + 0.01, lo + 0.035, z1 + 0.012]], 0.008, M, BRASS, { n: 10 });
    const g = k.s, a = [[-0.01, 0], [w + 0.01, 0], [w + 0.01, z1 - 0.01], [-0.01, z1 - 0.01]], b = [[0.2, 0], [w - 0.2, 0], [w - 0.2, 0.32], [0.2, 0.32]]; g.hexa([...a.map(([x, z]) => [x, lo + 0.07, z]), ...b.map(([x, z]) => [x, lo + 0.36, z])], I, IRON, { cell: 0.12 });
    k.box(0.21, lo + 0.35, 0, w - 0.21, 2.8, 0.31, I, IRON, { b: 0.006 }); k.box(0.2, lo + 0.36, 0, w - 0.2, lo + 0.385, 0.325, M, BRASS, { b: 0.003 });
    k.shadow(0, lo + 0.005, 0.01, w, lo + 0.2, z1 - 0.1, IRON);
    // a tea towel over the oven rail
    const tw = 0.24, ty = 0.642, tz = D + 0.06, drop = 0.33; k.sheet((u, v) => { const back = v < 0.42, q = back ? (0.42 - v) / 0.42 * 0.24 : (v - 0.42) / 0.58 * drop, fold = 0.006 * Math.sin(u * 17) * Math.min(1, q * 9); return [0.14 + tw * u, ty - q + (q < 0.012 ? 0.002 : 0), tz + (back ? -0.013 : 0.013) + (back ? -fold * 0.3 : fold + q * 0.02)]; }, tw, 0.57, 22, 24, T, (u, v) => (v > 0.84 && v < 0.88) || (v > 0.9 && v < 0.915) || u < 0.05 || u > 0.95 ? 0xa03c30 : 0xe8dfcc);
  });
}

const HOOK = (k, x, y, z) => k.rod([[x, y, z], [x, y - 0.02, z], [x, y - 0.034, z + 0.012], [x, y - 0.022, z + 0.024]], 0.0028, M, BRASS, { n: 6, smooth: 3 });
const SHELF = [[12.98, 13.44], [16.2, 17.06]], ROWS = [1.46, 1.84];
function shelves(k) {
  for (const [a, b] of SHELF) for (const y of ROWS) {
    k.box(a, y, 0.12, b, y + 0.032, 0.37, W, 0x7d583e, { b: 0.006, seg: 2, cell: 0.12 }); k.shadow(a, y + 0.002, 0.12, b, y + 0.03, 0.365, 0x7d583e);
    for (const x of [a + 0.06, b - 0.06]) { k.rod([[x, y - 0.16, 0.128], [x, y - 0.006, 0.128]], 0.007, I, IRON); k.rod([[x, y - 0.006, 0.128], [x, y - 0.006, 0.34]], 0.007, I, IRON); k.rod([[x, y - 0.14, 0.13], [x, y - 0.1, 0.22], [x, y - 0.012, 0.31]], 0.006, I, IRON); }
  }
}
// A plate rack on the west wall, the old Nordic way, with pans hanging below.
const RACK = { at: [12.07, 0, 3.12], ry: EAST }, RW = 1.36, RY = [1.3, 1.62];
function rack(k) {
  k.with(RACK, () => {
    for (const x of [0, RW - 0.028]) { k.box(x, 1.18, 0, x + 0.028, 2.02, 0.15, W, WOOD, { b: 0.006, seg: 2 }); }
    k.box(-0.03, 2.02, 0, RW + 0.03, 2.05, 0.18, W, WOOD, { b: 0.008, seg: 2, cell: 0.15 }); k.box(0.02, 1.95, 0.004, RW - 0.02, 2.02, 0.03, W, WOOD);
    for (const y of RY) { k.box(0.02, y - 0.022, 0, RW - 0.02, y, 0.14, W, WOOD, { b: 0.004, cell: 0.12 }); k.box(0.02, y, 0.122, RW - 0.02, y + 0.02, 0.138, W, WOOD, { b: 0.004 }); k.box(0.02, y + 0.13, 0.128, RW - 0.02, y + 0.15, 0.142, W, WOOD, { b: 0.004 }); }
    for (let i = 0; i < 9; i++) k.box(0.028 + i * (RW - 0.056) / 9, 1.18, 0, 0.026 + (i + 1) * (RW - 0.056) / 9, 1.96, 0.008, W, i % 2 ? 0x7c543a : 0x84593c, { b: 0.003 });
    k.shadow(0.01, 1.28, 0, RW - 0.01, 1.3, 0.14, WOOD); k.shadow(0, 2.02, 0, RW, 2.05, 0.17, WOOD);
    k.rod([[0.05, 1.12, 0.05], [RW - 0.05, 1.12, 0.05]], 0.008, M, BRASS, { n: 10 }); for (const x of [0.08, RW / 2, RW - 0.08]) k.rod([[x, 1.12, 0], [x, 1.12, 0.05]], 0.006, M, BRASS);
  });
}

function stools(k) {
  for (const { r: [x, z, w, d], h } of L.furniture.filter(f => f.k === 'stool')) {
    const cx = x + w / 2, cz = z + d / 2, legs = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => q => { const r = 0.105 + 0.055 * (1 - q); return [cx + a * r, q * (h - 0.05), cz + b * r]; });
    for (const f of legs) k.rod([f(0), f(1)], 0.016, W, DARK, { n: 10 });
    legs.forEach((f, i) => { const g = legs[(i + 1) % 4], q = i % 2 ? 0.42 : 0.32; k.rod([f(q), g(q)], 0.01, W, DARK); });
    k.turn(cx, h - 0.055, cz, [[0, 0], [0.15, 0.002], [0.176, 0.014], [0.182, 0.028], [0.176, 0.041], [0.15, 0.044], [0, 0.036]], W, OAK, 28);
    k.turn(cx, h - 0.014, cz, [[0.15, 0], [0.168, 0.008], [0.166, 0.02], [0.14, 0.029], [0, 0.024]], T, [0x9a4a3c, 0xcbbb9d, 0x9a4a3c, 0xcbbb9d][Math.round((x - 13.5) / 0.9)], 28);
    k.contact(cx, 0.008, cz, 0.3);
    k.shadow(cx - 0.14, h - 0.05, cz - 0.14, cx + 0.14, h - 0.01, cz + 0.14, OAK);
  }
}

// ------------------------------------------------------------------ the fridge
const FRONT = 0xdfe0cb, FRAME = { at: [FX, 0, FZ] }, w0 = 0.05, w1 = FW - 0.05, y0 = 0.14, y1 = TOP - 0.06, back = 0.05;
function fridgeBody(k) {
  k.with(FRAME, () => {
    k.box(0, 0.05, 0, FW, TOP, SHELL + 0.05, E, FRONT, { b: 0.05, seg: 5, cell: 0.15, skip: 'Z' });
    for (const x of [0.06, FW - 0.06]) for (const z of [0.08, SHELL - 0.06]) k.turn(x, 0, z, [[0.02, 0], [0.02, 0.06]], I, IRON, 10);
    // the rim around the opening, and the white walls inside
    const z = SHELL - 0.002, rim = (a, b, c, d) => k.s.face([a, b, z], [c, b, z], [c, d, z], [a, d, z], E, WHITE, { cell: 0.12 }); rim(0.004, 0.056, FW - 0.004, y0); rim(0.004, y1, FW - 0.004, TOP - 0.006); rim(0.004, y0, w0, y1); rim(w1, y0, FW - 0.004, y1);
    for (const [a, b, c, d, e, f] of [[0, 0.05, 0, FW, TOP, back], [0, 0.05, 0, w0, TOP, SHELL], [w1, 0.05, 0, FW, TOP, SHELL], [0, 0.05, 0, FW, y0, SHELL], [0, y1, 0, FW, TOP, SHELL]]) k.shadow(a + 0.004, b + 0.004, c + 0.004, d - 0.004, e - 0.004, f - 0.004, WHITE);
  });
}
const LEVELS = [0.47, 0.79, 1.08, 1.37];
function inside(k) {
  k.with(FRAME, () => {
    const o = { cell: 0.08 }, z = SHELL - 0.002, f = (...p) => k.s.face(...p, E, 0xf4f3ee, o);
    f([w0, y0, back], [w1, y0, back], [w1, y1, back], [w0, y1, back]); f([w0, y0, z], [w0, y0, back], [w0, y1, back], [w0, y1, z]); f([w1, y0, back], [w1, y0, z], [w1, y1, z], [w1, y1, back]); f([w0, y0, z], [w1, y0, z], [w1, y0, back], [w0, y0, back]); f([w0, y1, back], [w1, y1, back], [w1, y1, z], [w0, y1, z]);
    k.box(FW / 2 - 0.06, y1 - 0.02, z - 0.16, FW / 2 + 0.06, y1 - 0.001, z - 0.08, 'glow', 0xfff0d0);
    for (const y of LEVELS) { k.box(w0, y - 0.008, back + 0.01, w1, y, z - 0.05, E, 0xc6d3d2, { b: 0.002, cell: 0.08 }); k.box(w0, y - 0.012, z - 0.058, w1, y + 0.004, z - 0.044, M, STEEL, { b: 0.003 }); k.shadow(w0, y - 0.007, back, w1, y - 0.002, z - 0.05, 0xdfe4e0); }
    const m = (a, b) => [w0 + (w1 - w0) * a, z - 0.07 - (z - back - 0.12) * b];      // a place on a shelf: across, and how far back
    // vegetables in the drawer
    k.box(w0 + 0.01, y0 + 0.01, z - 0.066, w1 - 0.01, y0 + 0.21, z - 0.054, E, 0xcfdcd8, { b: 0.006, seg: 2 }); k.rod([[FW / 2 - 0.06, y0 + 0.17, z - 0.05], [FW / 2 - 0.06, y0 + 0.17, z - 0.035], [FW / 2 + 0.06, y0 + 0.17, z - 0.035], [FW / 2 + 0.06, y0 + 0.17, z - 0.05]], 0.005, M, STEEL);
    { const y = y0 + 0.21; for (let i = 0; i < 5; i++) { const [x, q] = m(0.1 + i * 0.07, 0.32 + (i % 2) * 0.1); k.with({ at: [x, y + 0.005, q], rx: -1.25, rz: 0.1 * (i - 2) }, () => { k.turn(0, -0.09, 0, [[0, 0], [0.008, 0.03], [0.017, 0.13], [0.015, 0.15], [0, 0.155]], C, 0xd07a2e, 10); for (let j = 0; j < 4; j++) k.rod([[0, 0.06, 0], [0.012 * Math.cos(j * 1.6), 0.1, 0.012 * Math.sin(j * 1.6)], [0.03 * Math.cos(j * 1.6), 0.13, 0.03 * Math.sin(j * 1.6)]], 0.003, C, 0x58783f, { n: 5, smooth: 2 }); }); }
      const [x, q] = m(0.68, 0.4); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = i < 4 ? 0.03 : 0.058; k.ball(x + Math.cos(a) * r, y + 0.02 + (i < 4 ? 0.03 : 0), q + Math.sin(a) * r, 0.05, C, i % 2 ? 0x7f9a52 : 0x94ab63, 0.8); } }
    { const y = LEVELS[0]; const [ex, ez] = m(0.24, 0.3); k.box(ex - 0.12, y, ez - 0.07, ex + 0.12, y + 0.035, ez + 0.07, C, 0xa9a596, { b: 0.008, seg: 2 }); for (let i = 0; i < 10; i++) k.ball(ex - 0.092 + (i % 5) * 0.046, y + 0.045, ez - 0.033 + (i > 4 ? 0.066 : 0), 0.021, C, i % 3 ? 0xd9b48c : 0xeadfca, 1.25);
      const [px, pz] = m(0.74, 0.4); k.turn(px, y, pz, [[0.085, 0], [0.095, 0.02], [0.095, 0.1], [0.1, 0.105], [0.1, 0.112], [0.02, 0.13], [0.012, 0.132], [0.016, 0.15], [0, 0.155]], E, BLUE, 24); for (const e of [-1, 1]) k.rod([[px + e * 0.093, y + 0.08, pz - 0.025], [px + e * 0.125, y + 0.085, pz], [px + e * 0.093, y + 0.08, pz + 0.025]], 0.006, E, BLUE); }
    { const y = LEVELS[1], [bx, bz] = m(0.2, 0.25); k.box(bx - 0.055, y, bz - 0.04, bx + 0.055, y + 0.062, bz + 0.04, C, 0x9a5c30, { b: 0.004 }); k.box(bx - 0.057, y - 0.001, bz - 0.042, bx + 0.01, y + 0.064, bz + 0.042, C, 0xb3382c, { b: 0.004 });    // brown cheese, half unwrapped
      const [cx, cz] = m(0.53, 0.3); k.with({ at: [cx, y, cz], ry: 0.5 }, () => { k.turn(0, 0, 0, [[0.085, 0], [0.085, 0.004], [0, 0.005]], C, WHITE, 20); k.s.hexa([[-0.06, 0.006, -0.04], [0.06, 0.006, -0.012], [0.06, 0.006, 0.012], [-0.06, 0.006, 0.04], [-0.06, 0.066, -0.04], [0.06, 0.066, -0.012], [0.06, 0.066, 0.012], [-0.06, 0.066, 0.04]], C, 0xe4bd5c, { shade: false }); });
      const [sx, sz] = m(0.82, 0.35); k.box(sx - 0.06, y, sz - 0.1, sx + 0.06, y + 0.008, sz + 0.1, W, OAK, { b: 0.003 }); for (let i = 0; i < 4; i++) k.box(sx - 0.045, y + 0.008 + i * 0.004, sz - 0.08 + i * 0.03, sx + 0.045, y + 0.022 + i * 0.004, sz - 0.03 + i * 0.03, C, i % 2 ? 0xe08a63 : 0xd9774f, { b: 0.006, seg: 2 }); }
    { const y = LEVELS[2]; const jar = (a, b, r, h, col, lid) => { const [x, q] = m(a, b); k.turn(x, y, q, [[r * 0.92, 0], [r, 0.008], [r, h * 0.78], [r * 0.78, h * 0.86]], E, col, 18); k.turn(x, y + h * 0.84, q, [[r * 0.85, 0], [r * 0.85, h * 0.14], [0, h * 0.15]], C, lid, 18); k.box(x - r * 0.6, y + h * 0.25, q + r * 0.82, x + r * 0.6, y + h * 0.6, q + r * 1.01, C, CREAM, { b: 0.002 }); };
      jar(0.12, 0.25, 0.036, 0.1, 0x8a2436, 0xb8442f); jar(0.28, 0.3, 0.036, 0.1, 0xc97a24, 0xd8cdb4); jar(0.19, 0.62, 0.042, 0.14, 0x77853f, 0xb8442f); jar(0.4, 0.6, 0.042, 0.14, 0x5b2748, 0xd8cdb4);
      const [x, q] = m(0.72, 0.36); k.turn(x, y, q, [[0.04, 0], [0.05, 0.006], [0.1, 0.055], [0.094, 0.055], [0.045, 0.012], [0, 0.01]], C, 0x7c93a3, 24); for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.017 * Math.sqrt(i); k.ball(x + Math.cos(a) * r, y + 0.05 + 0.012 * (1 - r / 0.07), q + Math.sin(a) * r, 0.013, C, i % 4 ? 0x8d2230 : 0x39406b, 1, 6); } }
    { const y = LEVELS[3], milk = (a, b, h, col) => { const [x, q] = m(a, b); k.turn(x, y, q, [[0.038, 0], [0.041, 0.006], [0.041, h * 0.55], [0.018, h * 0.8], [0.018, h * 0.92], [0.022, h * 0.93], [0.022, h], [0, h + 0.001]], E, col, 20); }; milk(0.14, 0.3, 0.24, 0xf6f2e8); milk(0.3, 0.34, 0.24, 0xf6f2e8);
      const [x, q] = m(0.7, 0.35); k.turn(x, y, q, [[0.1, 0], [0.105, 0.006], [0.105, 0.01], [0, 0.011]], C, WHITE, 24); k.turn(x, y + 0.011, q, [[0.088, 0], [0.09, 0.07], [0.082, 0.082], [0, 0.084]], C, 0xf2e6d2, 26); for (let i = 0; i < 7; i++) { const a = i * TAU / 7; k.ball(x + Math.cos(a) * 0.062, y + 0.105, q + Math.sin(a) * 0.062, 0.013, C, 0xa3262b); } }
  });
}
function leaf(k) {
  k.with({ at: fridge.hinge }, () => {
    const a = 0.0, b = 0.066, h0 = 0.06, h1 = TOP - 0.005; k.box(0.002, h0, a + 0.004, FW - 0.002, h1, b, E, FRONT, { b: 0.032, seg: 5, cell: 0.13 }); k.shadow(0.01, h0, a + 0.012, FW - 0.01, h1, b - 0.012, FRONT);
    // handle, hinges, and a few magnets
    const x = FW - 0.07; k.rod([[x, 0.98, b - 0.004], [x, 1, b + 0.03], [x, 1.1, b + 0.042], [x, 1.26, b + 0.042], [x, 1.36, b + 0.03], [x, 1.38, b - 0.004]], 0.011, M, BRASS, { n: 12, smooth: 5 }); for (const y of [0.99, 1.37]) k.with({ at: [x, y, b - 0.001], rx: Math.PI / 2 }, () => k.turn(0, 0, 0, [[0.021, 0], [0.018, 0.006], [0, 0.008]], M, BRASS, 16));
    for (const y of [0.3, 1.52]) k.box(0.004, y, b - 0.012, 0.06, y + 0.03, b + 0.006, M, BRASS, { b: 0.004, seg: 2 });
    k.box(FW / 2 - 0.05, 1.585, b - 0.001, FW / 2 + 0.05, 1.605, b + 0.004, M, BRASS, { b: 0.003 });
    k.with({ at: [0.25, 1.32, b + 0.001], rz: 0.06 }, () => { k.box(-0.055, -0.075, 0, 0.055, 0.075, 0.0015, C, 0xf0e6cf, { b: 0.0005 }); for (let i = 0; i < 5; i++) k.box(-0.04, 0.03 - i * 0.02, 0.0012, 0.04 - (i * 13 % 4) * 0.012, 0.034 - i * 0.02, 0.0022, C, 0x8a7a66, { b: 0.0004 }); k.ball(0, 0.062, 0.004, 0.009, E, RED, 1); });
    k.with({ at: [0.4, 1.2, b + 0.004], rx: Math.PI / 2 }, () => { for (let i = 0; i < 6; i++) k.with({ ry: i * TAU / 6 }, () => k.box(-0.0025, -0.002, 0, 0.0025, 0.002, 0.026, E, BLUE, { b: 0.001 })); });
    // inside: a white panel with three racks
    k.box(0.05, h0 + 0.08, a - 0.016, FW - 0.05, h1 - 0.07, a + 0.008, E, 0xf4f3ee, { b: 0.01, seg: 2, cell: 0.1 });
    for (const y of [0.24, 0.72, 1.18]) {
      k.box(0.06, y, a - 0.09, FW - 0.06, y + 0.012, a - 0.012, E, 0xdfe6e2, { b: 0.004, cell: 0.1 }); for (const q of [0.05, 0.085]) k.rod([[0.062, y + q, a - 0.015], [0.062, y + q, a - 0.088], [FW - 0.062, y + q, a - 0.088], [FW - 0.062, y + q, a - 0.015]], 0.004, M, STEEL, { n: 6, smooth: 1 });
      const bottle = (x, r, h, col, cap) => { k.turn(x, y + 0.012, a - 0.052, [[r, 0], [r, h * 0.58], [r * 0.4, h * 0.78], [r * 0.4, h * 0.95]], E, col, 16); k.turn(x, y + 0.012 + h * 0.93, a - 0.052, [[r * 0.48, 0], [r * 0.48, h * 0.07], [0, h * 0.072]], M, cap, 12); };
      if (y < 0.3) { bottle(0.13, 0.032, 0.32, 0x3c5a34, BRASS); bottle(0.22, 0.032, 0.32, 0x5a3018, BRASS); bottle(0.31, 0.032, 0.3, 0xe5dcc4, RED); k.box(0.38, y + 0.012, a - 0.085, 0.45, y + 0.22, a - 0.02, C, 0xf0ece0, { b: 0.003 }); k.box(0.379, y + 0.07, a - 0.086, 0.451, y + 0.14, a - 0.019, C, BLUE, { b: 0.003 }); }
      else if (y < 1) { bottle(0.12, 0.026, 0.2, 0xa8321f, WHITE); bottle(0.19, 0.026, 0.19, 0xcf9a2c, WHITE); for (let i = 0; i < 3; i++) k.turn(0.28 + i * 0.085, y + 0.012, a - 0.052, [[0.03, 0], [0.032, 0.006], [0.032, 0.07], [0.028, 0.078], [0.028, 0.092], [0, 0.093]], C, [0xc0713a, 0x7d8f4e, 0x7a2b3a][i], 16); }
      else { k.box(0.1, y + 0.012, a - 0.085, 0.22, y + 0.06, a - 0.025, C, 0xe8cf86, { b: 0.006, seg: 2 }); for (let i = 0; i < 3; i++) k.ball(0.3 + i * 0.075, y + 0.045, a - 0.052, 0.032, C, 0xdcb53a, 0.85); bottle(0.53, 0.026, 0.17, 0xd9cdb8, RED); }
    }
  });
}

// ------------------------------------------------------------------ loose things
// They stop no light, so nothing stays dark where they stood when a low setting leaves them out.
// k.contact draws the soft shadow under each one instead.
const saucer = (k, x, y, z, r, col, trim, flat = false) => { if (flat) k.contact(x, y, z, r * 1.05); k.turn(x, y, z, [[r * 0.55, 0], [r * 0.6, 0.004], [r, 0.02], [r * 0.995, 0.024], [r * 0.6, 0.009], [0, 0.007]], C, col, 26); if (trim !== undefined) k.turn(x, y, z, [[r * 1.001, 0.0195], [r * 1.004, 0.0225], [r * 0.95, 0.0232]], C, trim, 26); };
const bowl = (k, x, y, z, r, h, col, mat = C) => k.turn(x, y, z, [[r * 0.45, 0], [r * 0.5, h * 0.08], [r * 0.86, h * 0.5], [r, h], [r * 0.95, h], [r * 0.8, h * 0.5], [r * 0.42, h * 0.16], [0, h * 0.13]], mat, col, 26);
const mug = (k, x, y, z, col, turn = 0, flat = true, r = 0.038, h = 0.085) => k.with({ at: [x, y, z], ry: turn }, () => { if (flat) k.contact(0, 0, 0, r * 1.7); k.turn(0, 0, 0, [[r * 0.88, 0], [r, 0.008], [r, h], [r * 0.9, h], [r * 0.88, 0.012], [0, 0.01]], C, col, 20); k.rod([[r * 0.96, h * 0.82, 0], [r + 0.022, h * 0.78, 0], [r + 0.024, h * 0.4, 0], [r * 0.96, h * 0.24, 0]], 0.005, C, col, { n: 8 }); });
const jar = (k, x, y, z, r, h, col, fill) => { k.contact(x, y, z, r * 1.6); k.turn(x, y, z, [[r * 0.93, 0], [r, 0.008], [r, h * 0.8], [r * 0.86, h * 0.87]], fill ? E : C, col, 20); k.turn(x, y + h * 0.86, z, [[r * 0.93, 0], [r * 0.95, h * 0.1], [r * 0.7, h * 0.13], [0, h * 0.135]], fill ? W : C, fill ? OAK : col, 20); k.ball(x, y + h * 1.03, z, r * 0.2, fill ? W : C, fill ? DARK : col); };
const sprig = (k, x, y, z, r, col, n = 26, tall = 1) => { for (let i = 0; i < n; i++) { const a = i * 2.4, q = r * Math.sqrt((i + 0.5) / n), up = r * tall * (1.5 - 0.9 * i / n) * (0.8 + 0.3 * k.s.rnd()), tip = [x + Math.cos(a) * q * 1.15, y + up, z + Math.sin(a) * q * 1.15]; k.rod([[x + Math.cos(a) * q * 0.25, y - 0.01, z + Math.sin(a) * q * 0.25], [x + Math.cos(a) * q * 0.7, y + up * 0.6, z + Math.sin(a) * q * 0.7], tip], 0.0016, C, col, { n: 4, smooth: 1 }); for (let j = 0; j < 3; j++) { const t = 0.5 + j * 0.25; k.s.puff(...tip.map((v, m) => [x, y, z][m] + (v - [x, y, z][m]) * t - [0.011, 0.005, 0.011][m] + (m === 1 ? 0 : (k.s.rnd() - 0.5) * 0.02)), ...tip.map((v, m) => [x, y, z][m] + (v - [x, y, z][m]) * t + [0.011, 0.007, 0.011][m]), 'leaf', j % 2 ? col : 0x6d8a50, 2, 4); } } };

function onCounter(k) {
  const y = H;
  // left of the sink: board with bread, knife block; right: soap, dish rack, then jars in the corner
  k.with({ at: [13.72, y, 0.42], ry: 0.14 }, () => { k.contact(0, 0, 0, 0.26, 0.17); k.contact(-0.03, 0.02, -0.01, 0.15, 0.1); k.box(-0.2, 0, -0.12, 0.2, 0.02, 0.12, W, OAK, { b: 0.007, seg: 2, cell: 0.08 }); loaf(k, -0.03, 0.02, -0.01, 0.12); knife(k, 0.02, 0.021, 0.085, 1.5); });
  k.with({ at: [13.12, y, 0.27], ry: 0.35 }, () => { k.contact(0, 0, 0, 0.09); k.with({ rx: -0.22 }, () => { k.box(-0.05, 0.01, -0.04, 0.05, 0.2, 0.05, W, DARK, { b: 0.006, seg: 2 }); for (let i = 0; i < 5; i++) k.box(-0.036 + (i % 3) * 0.03, 0.195, i > 2 ? -0.022 : 0.015, -0.018 + (i % 3) * 0.03, 0.285 - (i % 2) * 0.015, i > 2 ? -0.01 : 0.027, W, 0x3a2a20, { b: 0.004 }); }); });
  k.contact(14.3, y, 0.27, 0.05); k.turn(14.3, y, 0.27, [[0.028, 0], [0.03, 0.005], [0.03, 0.11], [0.012, 0.13], [0.012, 0.145]], E, 0x6a4a2a, 16); k.rod([[14.3, y + 0.14, 0.27], [14.3, y + 0.175, 0.27], [14.3, y + 0.178, 0.3]], 0.004, M, BRASS); k.box(14.18, y, 0.24, 14.255, y + 0.022, 0.3, T, 0x8fa06a, { b: 0.006 });
  k.with({ at: [15.52, y, 0.45] }, () => { for (const z of [-0.14, 0.14]) for (const h of [0.02, 0.09]) k.rod([[-0.2, h, z], [0.2, h, z]], 0.004, M, STEEL, { n: 6 }); for (const x of [-0.2, 0.2]) k.rod([[x, 0.005, -0.14], [x, 0.09, -0.14], [x, 0.09, 0.14], [x, 0.005, 0.14]], 0.004, M, STEEL, { n: 6, smooth: 1 }); for (let i = 0; i < 9; i++) k.rod([[-0.17 + i * 0.042, 0.02, -0.14], [-0.17 + i * 0.042, 0.02, 0.14]], 0.003, M, STEEL, { n: 5 }); for (let i = 0; i < 4; i++) k.with({ at: [-0.14 + i * 0.055, 0.135, 0], rz: -Math.PI / 2 + 0.16 }, () => saucer(k, 0, 0, 0, 0.115, WHITE, BLUE)); mug(k, 0.13, 0.03, 0.05, SAND, 1); });
  const row = [[16.35, 0.056, 0.2, 0xe9dfc8, true], [16.49, 0.052, 0.17, 0x9b6a3c, true], [16.62, 0.048, 0.14, 0x5c3a26, true]]; for (const [x, r, h, c, f] of row) { jar(k, x, y, 0.25, r, h, c, f); }
  // stand mixer's place is taken by a pot of wooden spoons and a big stone jar
  k.contact(17.55, y, 0.42, 0.13); k.turn(17.55, y, 0.42, [[0.07, 0], [0.082, 0.02], [0.082, 0.14], [0.074, 0.15], [0.07, 0.15], [0.07, 0.03], [0, 0.03]], C, 0x7c8b91, 24);
  for (let i = 0; i < 6; i++) { const a = i * 1.05, tip = [17.55 + Math.cos(a) * 0.085, y + 0.3 + (i % 3) * 0.02, 0.42 + Math.sin(a) * 0.085]; k.rod([[17.55 - Math.cos(a) * 0.03, y + 0.04, 0.42 - Math.sin(a) * 0.03], tip], 0.006, W, i % 2 ? OAK : 0x7a5438, { n: 7 }); k.ball(...tip, 0.024, W, i % 2 ? OAK : 0x7a5438, 1.35); }
  jar(k, 17.62, y, 0.68, 0.075, 0.2, 0xb9a88c); k.turn(17.62, y + 0.1, 0.68, [[0.0755, 0], [0.0765, 0.004], [0.0765, 0.026], [0.0755, 0.03]], C, BLUE, 20);
  // south of the stove: oil, salt, pepper mill
  for (const z of [2.4, 2.52, 2.6]) k.contact(17.73, y, z, 0.055); k.contact(17.68, y, 2.8, 0.08); k.turn(17.72, y, 2.4, [[0.032, 0], [0.034, 0.006], [0.034, 0.13], [0.013, 0.19], [0.013, 0.23], [0.016, 0.235], [0.012, 0.25], [0, 0.252]], E, 0x6d7430, 18); for (const [z, c] of [[2.52, DARK], [2.6, OAK]]) k.turn(17.74, y, z, [[0.026, 0], [0.026, 0.012], [0.017, 0.05], [0.022, 0.085], [0.018, 0.1], [0.022, 0.12], [0.012, 0.138], [0, 0.14]], W, c, 18);
  sprig(k, 17.68, y + 0.11, 2.8, 0.075, 0x5d7c42, 26, 1.3); k.turn(17.68, y, 2.8, [[0.045, 0], [0.062, 0.1], [0.066, 0.1], [0.066, 0.118], [0.058, 0.118], [0.055, 0.1], [0, 0.1]], C, 0xa9623f, 22);
  // the runner in front of the sink
  const [x0, x1, z0, z1] = [13.85, 15.75, 1.02, 1.62]; k.sheet((u, v) => [x0 + (x1 - x0) * u, 0.016 + 0.0015 * Math.sin(u * 19) * Math.sin(v * 7), z0 + (z1 - z0) * (1 - v)].map((q, i) => i === 2 ? z0 + (z1 - z0) * v : q), x1 - x0, z1 - z0, 95, 20, T, u => { const e = Math.min(u, 1 - u) * 1.9; return e < 0.06 ? 0xcfc0a2 : e < 0.1 ? RED : e < 0.13 ? 0xcfc0a2 : e < 0.19 ? 0x4b4a48 : e < 0.22 ? 0xcfc0a2 : e < 0.26 ? RED : (Math.floor(e * 9) % 2 ? 0xbfae8f : 0xcfc0a2); });
  for (let i = 0; i < 40; i++) for (const [x, d] of [[x0, -1], [x1, 1]]) { const z = z0 + 0.01 + (z1 - z0 - 0.02) * i / 39; k.rod([[x, 0.014, z], [x + d * 0.045, 0.009, z + (i % 3 - 1) * 0.004]], 0.0028, T, 0xcfc0a2, { n: 4 }); }
}
function loaf(k, x, y, z, r) { k.with({ at: [x, y, z] }, () => { k.s.puff(-r, -0.02, -r * 0.58, r, r * 0.78, r * 0.58, C, 0xb98a58, 2.6, 14); for (let i = -1; i < 2; i++) k.with({ at: [i * r * 0.5, r * 0.735 - Math.abs(i) * 0.012, 0], ry: 0.5, rz: -i * 0.2 }, () => k.s.puff(-0.008, -0.006, -r * 0.4, 0.008, 0.006, r * 0.4, C, 0xecd3a8, 2, 8)); }); }
function knife(k, x, y, z, turn) { k.with({ at: [x, y, z], ry: turn }, () => { k.box(-0.011, 0, -0.17, 0.011, 0.002, 0.02, M, 0xc4c6c4, { b: 0.0008 }); k.box(-0.011, 0, 0.02, 0.011, 0.015, 0.12, W, 0x3a2a20, { b: 0.005, seg: 2 }); }); }

function onStove(k) {
  const w = RZ[1] - RZ[0]; k.with({ at: [17.88, H + 0.042, RZ[0]], ry: WEST }, () => {
    // the red pot, now with a lid and handles, and a copper kettle
    const x = 0.21, z = 0.44; k.turn(x, 0, z, [[0.1, 0], [0.12, 0.012], [0.125, 0.12], [0.13, 0.124]], E, 0xa3392b, 32); k.turn(x, 0.122, z, [[0.13, 0], [0.128, 0.008], [0.09, 0.028], [0.02, 0.038], [0, 0.038]], E, 0xa3392b, 32); k.turn(x, 0.158, z, [[0.008, 0], [0.008, 0.012], [0.02, 0.018], [0.018, 0.028], [0, 0.03]], M, BRASS, 16); for (const e of [-1, 1]) k.rod([[x + e * 0.122, 0.09, z - 0.035], [x + e * 0.158, 0.096, z - 0.025], [x + e * 0.158, 0.096, z + 0.025], [x + e * 0.122, 0.09, z + 0.035]], 0.008, E, 0xa3392b, { n: 8 });
   
    const a = w - 0.21, b = 0.2; k.turn(a, 0, b, [[0.085, 0], [0.102, 0.012], [0.105, 0.05], [0.085, 0.105], [0.05, 0.132], [0.05, 0.138], [0.02, 0.15], [0, 0.151]], M, COPPER, 32); k.ball(a, 0.16, b, 0.011, W, DARK); k.rod([[a - 0.085, 0.06, b + 0.02], [a - 0.13, 0.1, b + 0.03], [a - 0.15, 0.135, b + 0.035]], 0.013, M, COPPER, { n: 10 }); k.rod([[a - 0.06, 0.115, b], [a - 0.055, 0.19, b], [a, 0.225, b], [a + 0.055, 0.19, b], [a + 0.06, 0.115, b]], 0.006, M, BRASS);
  });
}

function onShelves(k) {
  const [[a, b], [c, d]] = SHELF, [lo, hi] = ROWS.map(y => y + 0.032), z = 0.24;
  jar(k, a + 0.08, lo, z, 0.052, 0.17, 0xe5d7b6, true); jar(k, a + 0.2, lo, z, 0.05, 0.14, 0xa4683a, true); jar(k, a + 0.33, lo, z, 0.055, 0.2, 0x7f8c6a);
  for (let i = 0; i < 4; i++) bowl(k, a + 0.11, hi + i * 0.022, z, 0.085, 0.062, [CREAM, 0x7f93a0, CREAM, 0xb06a4a][i]); bowl(k, a + 0.31, hi, z, 0.1, 0.09, 0x6f8070); k.with({ at: [a + 0.31, hi + 0.05, z], ry: 0.4 }, () => { for (let i = 0; i < 4; i++) k.ball(Math.cos(i * 1.7) * 0.045, 0.02, Math.sin(i * 1.7) * 0.045, 0.033, C, 0xdcb53a, 0.85); });
  // right-hand shelves: plates, cups, a teapot; cookbooks above
  for (let i = 0; i < 7; i++) saucer(k, c + 0.15, lo + i * 0.009, z, 0.115, i % 2 ? WHITE : CREAM, i === 6 ? BLUE : undefined); for (let i = 0; i < 4; i++) saucer(k, c + 0.15, lo + 0.066 + i * 0.008, z, 0.08, 0x8fa3ad);
  { const x = c + 0.42, r = 0.075; k.turn(x, lo, z, [[r * 0.6, 0], [r * 0.7, 0.008], [r * 0.94, 0.03], [r, 0.052], [r * 0.95, 0.08], [r * 0.76, 0.102], [r * 0.5, 0.115], [r * 0.5, 0.119], [r * 0.2, 0.13], [0, 0.131]], C, BLUE, 26); k.ball(x, lo + 0.14, z, 0.012, C, BLUE); k.rod([[x + r * 0.85, lo + 0.05, z + 0.01], [x + r + 0.035, lo + 0.075, z + 0.015], [x + r + 0.055, lo + 0.115, z + 0.02]], 0.011, C, BLUE); k.rod([[x - r * 0.8, lo + 0.095, z], [x - r - 0.035, lo + 0.095, z], [x - r - 0.03, lo + 0.045, z], [x - r * 0.93, lo + 0.035, z]], 0.007, C, BLUE); }
  mug(k, c + 0.61, lo, z - 0.02, CREAM, -0.6); mug(k, c + 0.61, lo + 0.086, z - 0.02, 0xb06a4a, -0.9); mug(k, c + 0.75, lo, z + 0.01, 0x7f8c6a, -0.5);
  { let x = c + 0.04; const books = [[0.034, 0.23, 0x7a2e22], [0.028, 0.21, 0xc8b48c], [0.042, 0.245, 0x2e4637], [0.026, 0.2, 0x8a6a34], [0.034, 0.225, 0x2b3c55]]; for (const [w, h, col] of books) { k.box(x, hi, 0.14, x + w, hi + h, 0.31, C, col, { b: 0.004, seg: 2 }); k.box(x + 0.003, hi + 0.005, 0.138, x + w - 0.003, hi + h + 0.0008, 0.3, C, 0xe6dcc2, { b: 0.001 }); for (const q of [0.78, 0.84]) k.box(x + 0.003, hi + h * q, 0.308, x + w - 0.003, hi + h * q + 0.005, 0.3112, M, BRASS, { b: 0.0005 }); x += w + 0.002; }
    k.turn(c + 0.36, hi, z, [[0.05, 0], [0.07, 0.03], [0.066, 0.08], [0.038, 0.125], [0.046, 0.16], [0.042, 0.16], [0.034, 0.125], [0, 0.1]], M, COPPER, 26); k.rod([[c + 0.4, hi + 0.14, z], [c + 0.46, hi + 0.13, z], [c + 0.46, hi + 0.06, z], [c + 0.425, hi + 0.045, z]], 0.006, M, COPPER);
    jar(k, c + 0.57, hi, z, 0.052, 0.15, 0xc8a05c, true); jar(k, c + 0.7, hi, z, 0.046, 0.12, 0x7a4a2c, true); k.turn(c + 0.8, hi, z, [[0.034, 0], [0.042, 0.075], [0.036, 0.075], [0, 0.07]], C, 0xa9623f, 18); sprig(k, c + 0.8, hi + 0.075, z, 0.055, 0x54733f, 18, 1.1); }
  for (let i = 0; i < 4; i++) { const x = c + 0.17 + i * 0.17; HOOK(k, x, ROWS[0], 0.24); k.with({ at: [x, ROWS[0] - 0.036, 0.252], rz: 1.35, ry: Math.PI / 2 }, () => mug(k, -0.065, -0.042, 0, [CREAM, 0x7f93a0, 0xb06a4a, 0x7f8c6a][i], 0, false)); }
}

function onRack(k) {
  k.with(RACK, () => {
    RY.forEach((y, j) => { const n = j ? 6 : 5, r = j ? 0.1 : 0.125; for (let i = 0; i < n; i++) { const x = 0.14 + (RW - 0.28) * i / (n - 1), col = j ? [WHITE, 0x8fa3ad][i % 2] : CREAM; k.with({ at: [x, y + r + 0.002, 0.052], rx: Math.PI / 2 - 0.2 }, () => { saucer(k, 0, 0, 0, r, col, j ? 0x8a3a2e : BLUE); for (let q = 0; q < (j ? 6 : 10); q++) { const a = q * TAU / (j ? 6 : 10), t = r * (j ? 0.3 : 0.78); k.ball(Math.cos(a) * t, j ? 0.0095 : 0.0165, Math.sin(a) * t, r * 0.055, C, j ? 0x8a3a2e : BLUE, 0.3, 6); } if (!j) k.ball(0, 0.009, 0, r * 0.12, C, 0x8a3a2e, 0.2); }); } });
    // pans and tools on the rail
    const pan = (x, r, deep, mat, col, inner) => { HOOK(k, x, 1.115, 0.052); k.with({ at: [x, 1.09, 0.07] }, () => { k.rod([[0, 0, 0], [0, -0.09, 0.002], [0, -0.17, 0.004]], 0.008, I, IRON, { n: 8 }); k.with({ at: [0, -0.17 - r, -0.03], rx: -Math.PI / 2 + Math.PI }, () => { k.turn(0, 0, 0, [[0, 0], [r * 0.86, 0], [r * 0.92, 0.006], [r, deep], [r * 0.97, deep]], mat, col, 30); k.turn(0, 0, 0, [[r * 0.97, deep], [r * 0.88, 0.012], [0, 0.009]], mat, inner ?? col, 30); }); }); };
    pan(0.2, 0.125, 0.045, I, 0x2d2a28); pan(0.5, 0.105, 0.07, M, COPPER, 0xc9c2b4); pan(0.76, 0.08, 0.06, M, COPPER, 0xc9c2b4);
    const tool = (x, fn) => { HOOK(k, x, 1.115, 0.052); k.with({ at: [x, 1.085, 0.072] }, fn); };
    tool(0.95, () => { k.rod([[0, 0, 0], [0, -0.24, 0]], 0.0045, M, STEEL, { n: 7 }); k.with({ at: [0, -0.27, 0.02], rx: Math.PI / 2 }, () => bowl(k, 0, -0.03, 0, 0.042, 0.032, STEEL, M)); });
    tool(1.06, () => { k.rod([[0, 0, 0], [0, -0.2, 0]], 0.0045, M, STEEL, { n: 7 }); k.box(-0.035, -0.31, -0.002, 0.035, -0.2, 0.002, M, STEEL, { b: 0.0015 }); });
    tool(1.18, () => { k.rod([[0, 0, 0], [0, -0.11, 0]], 0.009, W, OAK, { n: 8 }); for (let i = 0; i < 6; i++) { const a = i * TAU / 12, c = Math.cos(a) * 0.032, q = Math.sin(a) * 0.032; k.rod([[0, -0.11, 0], [c, -0.2, q], [c * 0.7, -0.26, q * 0.7], [0, -0.275, 0], [-c * 0.7, -0.26, -q * 0.7], [-c, -0.2, -q], [0, -0.11, 0]], 0.0014, M, STEEL, { n: 4, smooth: 3 }); } });
  });
}

function onIsland(k) {
  const y = IH, [bx, bz] = [14.78, 3.8];
  // the fruit bowl, turned from wood
  k.contact(bx, y, bz, 0.2); bowl(k, bx, y, bz, 0.19, 0.095, 0xa8794a, W); for (const [a, b, h, c] of [[-0.075, -0.04, 0.075, 0xa93226], [0.065, -0.055, 0.075, 0xb5442c], [0.0, 0.07, 0.075, 0x9aa03c], [0.09, 0.045, 0.08, 0xa93226], [-0.09, 0.05, 0.08, 0xc0563a], [0.0, 0.0, 0.125, 0xa93226]]) { k.s.puff(bx + a - 0.04, y + h - 0.036, bz + b - 0.04, bx + a + 0.04, y + h + 0.036, bz + b + 0.04, C, c, 2.3, 12); k.rod([[bx + a, y + h + 0.03, bz + b], [bx + a + 0.006, y + h + 0.05, bz + b]], 0.002, W, DARK, { n: 5 }); }
  // the plant keeps its place
  k.contact(16.4, y, 3.85, 0.12); k.turn(16.4, y, 3.85, [[0.06, 0], [0.066, 0.006], [0.085, 0.12], [0.092, 0.122], [0.092, 0.14], [0.082, 0.14], [0.078, 0.12], [0, 0.118]], C, SAND, 26); sprig(k, 16.4, y + 0.13, 3.85, 0.13, 0x4d6f3a, 46, 1.25);
  // waffles, jam and coffee: a small breakfast
  k.with({ at: [15.55, y, 3.9], ry: -0.25 }, () => {
    k.box(-0.21, 0, -0.13, 0.21, 0.016, 0.13, W, 0x7d583e, { b: 0.006, seg: 2, cell: 0.08 }); saucer(k, -0.07, 0.016, 0, 0.115, WHITE, BLUE, true); k.contact(0, 0, 0, 0.29, 0.19);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + j * 0.3, px = -0.07 + Math.cos(a) * 0.043, pz = Math.sin(a) * 0.043; k.with({ at: [px, 0.026 + j * 0.013, pz], ry: -a }, () => { k.s.puff(-0.04, 0, -0.034, 0.04, 0.014, 0.034, C, j % 2 ? 0xc98a45 : 0xd49a55, 3, 10); if (j === 2) for (let q = -1; q < 2; q++) { k.box(-0.03, 0.0125, q * 0.018 - 0.002, 0.032, 0.0155, q * 0.018 + 0.002, C, 0xb3743a, { b: 0.0008 }); k.box(q * 0.02 - 0.002, 0.0125, -0.026, q * 0.02 + 0.002, 0.0155, 0.026, C, 0xb3743a, { b: 0.0008 }); } }); }
    k.turn(0.12, 0.016, -0.05, [[0.032, 0], [0.035, 0.006], [0.035, 0.05], [0.03, 0.056], [0.027, 0.056], [0.027, 0.045], [0, 0.046]], E, 0x8a2436, 20); mug(k, 0.13, 0.016, 0.055, BLUE, 0.6); k.turn(0.13, 0.016, 0.055, [[0.034, 0.068], [0, 0.0681]], E, 0x2f1c12, 18);
  });
  k.with({ at: [15.95, y, 3.72], ry: 0.5 }, () => mug(k, 0, 0, 0, CREAM, 0)); k.turn(15.95, y, 3.72, [[0.034, 0.066], [0, 0.0661]], E, 0x2f1c12, 18);
  // a linen cloth, a board and a rolling pin at the west end
  k.with({ at: [13.85, y, 3.8], ry: -0.12 }, () => { k.sheet((u, v) => [-0.2 + 0.4 * u + 0.006 * Math.sin(v * 9), 0.004 + 0.003 * (1 + Math.sin(u * 14 + v * 5)), -0.15 + 0.3 * v + 0.005 * Math.sin(u * 8)], 0.4, 0.3, 26, 20, T, (u, v) => Math.min(u, 1 - u, v, 1 - v) > 0.06 && Math.min(u, 1 - u, v, 1 - v) < 0.1 ? BLUE : 0xe4dac4); k.with({ at: [0.02, 0.036, 0.0], rz: Math.PI / 2, ry: 0.35 }, () => k.turn(0, -0.2, 0, [[0, 0], [0.012, 0.004], [0.013, 0.05], [0.009, 0.062], [0.026, 0.064], [0.027, 0.2], [0.026, 0.336], [0.009, 0.338], [0.013, 0.35], [0.012, 0.396], [0, 0.4]], W, OAK, 20)); });
}
