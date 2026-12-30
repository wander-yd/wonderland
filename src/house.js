// 屋子的樣子：牆、木樑、煙囪、家具和燈，全部用簡單的形狀拼出來。
// The house as shapes: walls, timber, chimney, furniture and lamps.
import * as L from './layout.js';
import { Shapes, rgb } from './shapes.js';
import { C } from './colours.js';
import { distToPath } from './world.js';
import { landY, shape } from './land.js';
import { buildKitchen } from './kitchen/kitchen.js';
import { cords } from './veil.js';
import { recordShapes } from './hearing/record-player.js';
import { chainOf } from './lamps/chain.js';
import { tubShapes } from './bath/tub.js';
import { toiletShapes } from './bath/toilet.js';
import { basinShapes } from './bath/basin.js';
import { instead } from './festive/everyday.js';

export function buildHouse(world) {
  const s = new Shapes(), glows = [], strings = [], festive = new Shapes();   // festive and strings: only hung up at Christmas, see src/festive
  walls(s, world); floors(s); roof(s); timber(s, world); chimney(s); stairs(s, world, strings);
  // swaps: what does not stand here every day (src/festive/everyday.js). points and corners: where it is in each material's lists, from and to; blocks: where among the occluders.
  const swaps = [], sizes = () => Object.fromEntries(Object.entries(s.groups).map(([m, g]) => [m, [g.pos.length / 3, g.idx.length]]));
  for (const f of L.furniture) if (!f.kitchen) {
    const it = instead(f), was = it && sizes(), from = s.occluders.length, first = s.parts.length; furnitureShapes(s, f); if (!it) continue; if (it.gone === true) for (const p of s.parts.slice(first)) p.line = f; const parts = [];
    for (const [mat, [points, corners]] of Object.entries(sizes())) { const [p, c] = was[mat] ?? [0, 0]; if (points > p && (it.gone === true || it.gone.includes(mat))) parts.push({ mat, points: [p, points], corners: [c, corners] }); }
    swaps.push({ line: f, ...it, parts, blocks: it.gone === true ? [from, s.occluders.length] : [from, from] });
  }
  const kitchen = buildKitchen();
  decor(s); garland(festive, strings); lampShapes(s, glows, L.lamps); ground(s);
  // apart: what the house stops light with on its own; the kitchen adds its shut or open fridge
  return { groups: s.groups, occluders: [...s.occluders, ...kitchen.occluders], apart: s.occluders, parts: s.parts, kitchen, glows, strings, festive, swaps, marks: s.marks, hung: s.hung, moves: s.moves, land: s.land };      // land: the first corner of the ground among the snow
}

function walls(s, world) {
  for (const b of world.blocks) {
    if (b.kind === 'glass') pane(s, b);
    if (b.kind === 'wall') s.slope(b.x0, b.z0, b.x1, b.z1, b.y0, b.y0, b.yA, b.yB, b.alongX, Array(6).fill(null), C.plaster);   // only stops light
  }
  for (const w of L.walls) wall(s, w);
  for (const d of world.doors) door(s, world, d);
}

// One wall as a single sheet per side with its openings left out, so no seams show.
function wall(s, w) {
  const X = w.a[1] === w.b[1], out = w.t > 0.2, h = w.t / 2, base = L.FLOOR_Y[w.f], fix = X ? w.a[1] : w.a[0];
  const from = (X ? w.a[0] : w.a[1]) - (out ? h : 0), to = (X ? w.b[0] : w.b[1]) + (out ? h : 0);
  const top = c => w.f ? L.roofY(X ? c : fix) : out ? 3 : 3 - L.SLAB, at = (c, y, f) => X ? [c, y, f] : [f, y, c];
  const holes = [...(w.doors ?? []).map(([c, d]) => [c - d / 2, c + d / 2, base, base + L.DOOR_H]), ...(w.wins ?? []).map(([c, d, lo, hi]) => [c - d / 2, c + d / 2, base + lo, base + hi])];
  const split = list => { const k = [...new Set(list.map(v => +v.toFixed(4)))].sort((a, b) => a - b), o = [k[0]]; for (let i = 1; i < k.length; i++) { const n = Math.ceil((k[i] - k[i - 1]) / 0.26); for (let j = 1; j <= n; j++) o.push(k[i - 1] + (k[i] - k[i - 1]) * j / n); } return o; };
  const cs = split([from, to, ...(w.f && X && from < 9 && to > 9 ? [9] : []), ...holes.flatMap(q => [q[0], q[1]])]), high = Math.max(base + L.DOOR_H, ...holes.map(q => q[3]));
  const ys = split([base, high, ...holes.flatMap(q => [q[2], q[3]])]), more = Math.max(1, Math.ceil((Math.max(...cs.map(top)) - high) / 0.3)), rows = ys.length + more;
  const y = (j, c) => j < ys.length ? Math.min(ys[j], top(c)) : ys.at(-1) >= top(c) ? top(c) : ys.at(-1) + (top(c) - ys.at(-1)) * (j - ys.length + 1) / more, mid = c => (cs[c] + cs[c + 1]) / 2;
  for (const e of [-1, 1]) {
    const outer = out && (e < 0) === (fix < 6), g = s.group(outer ? 'siding' : 'plaster'), n0 = g.pos.length / 3, tint = rgb(outer ? C.siding : C.plaster), m = (from + to) / 2;
    for (let j = 0; j < rows; j++) for (const c of cs) {
      const p = at(c, y(j, c), fix + e * h), near = holes.find(q => c >= q[0] - 0.01 && c <= q[1] + 0.01);
      g.pos.push(...p); g.nor.push(...(X ? [0, 0, e] : [e, 0, 0])); g.uv.push(c, p[1]); g.col.push(...tint); g.mid.push(...at(c + Math.sign(m - c) * 0.3, p[1] + (j < 2 ? 0.3 : -0.3) * (near && j && p[1] < top(c) - 0.01 ? 0 : 1), fix + e * h));
    }
    for (let j = 0; j + 1 < rows; j++) for (let i = 0; i + 1 < cs.length; i++) {
      const c = mid(i), v = (y(j, c) + y(j + 1, c)) / 2; if (holes.some(q => c > q[0] && c < q[1] && v > q[2] && v < q[3])) continue;
      const a = n0 + j * cs.length + i, b = a + 1, d = a + cs.length, f = d + 1; (e > 0) === X ? g.idx.push(a, b, f, a, f, d) : g.idx.push(a, f, b, a, d, f);
    }
  }
  // the inner sides of the openings, and any free ends
  const mat = out ? 'timber' : 'plaster', tint = out ? C.beam : C.plaster, side = (c, y0, y1, d) => { const q = [at(c, y0, fix - h), at(c, y0, fix + h), at(c, y1, fix + h), at(c, y1, fix - h)]; s.face(...((d > 0) === X ? q.reverse() : q), mat, tint); };
  for (const [p, q, lo, hi] of holes) {
    side(p, lo, hi, 1); side(q, lo, hi, -1);
    const flat = (v, up) => { const k = [at(p, v, fix - h), at(p, v, fix + h), at(q, v, fix + h), at(q, v, fix - h)]; s.face(...(up === X ? k : k.reverse()), mat, tint); };
    flat(hi, false); if (lo > base) flat(lo, true);
  }
  side(from, base, top(from), -1); side(to, base, top(to), 1);
}

// A frame helper: a bar on a wall, given along the wall and up.
const bar = (s, X, fix, p, q, y0, y1, h, mat, col, o = { shade: false }) =>
  X ? s.box(p, y0, fix - h, q, y1, fix + h, mat, col, o) : s.box(fix - h, y0, p, fix + h, y1, q, mat, col, o);

function pane(s, b) {
  const X = b.alongX, p = X ? b.x0 : b.z0, q = X ? b.x1 : b.z1, fix = X ? (b.z0 + b.z1) / 2 : (b.x0 + b.x1) / 2, y0 = b.y0, y1 = b.y1;
  const h = 0.05, w = 0.06, wide = q - p > 0.7, t = X ? (b.z1 - b.z0) / 2 : (b.x1 - b.x0) / 2;
  bar(s, X, fix, p, q, y0, y0 + w, h, 'timber', C.beam); bar(s, X, fix, p, q, y1 - w, y1, h, 'timber', C.beam);
  bar(s, X, fix, p, p + w, y0, y1, h, 'timber', C.beam); bar(s, X, fix, q - w, q, y0, y1, h, 'timber', C.beam);
  if (wide) {
    const n = Math.max(2, Math.round((q - p) / 0.9));
    for (let i = 1; i < n; i++) { const c = p + (q - p) * i / n; bar(s, X, fix, c - 0.025, c + 0.025, y0, y1, 0.035, 'timber', C.beam); }
    if (y1 - y0 > 1) bar(s, X, fix, p, q, y0 + (y1 - y0) * 0.66 - 0.02, y0 + (y1 - y0) * 0.66 + 0.02, 0.035, 'timber', C.beam);
  }
  // casing on both faces, and a sill
  for (const e of [-1, 1]) {
    const f = fix + e * (t + 0.015);
    bar(s, X, f, p - 0.1, q + 0.1, y1 - 0.002, y1 + 0.12, 0.02, 'timber', C.beam); bar(s, X, f, p - 0.13, q + 0.13, y0 - 0.07, y0 + 0.002, 0.05, 'timber', C.beam);
    bar(s, X, f, p - 0.1, p + 0.002, y0, y1, 0.02, 'timber', C.beam); bar(s, X, f, q - 0.002, q + 0.1, y0, y1, 0.02, 'timber', C.beam);
  }
  const g = [[p, y0], [q, y0], [q, y1], [p, y1]].map(([a, y]) => X ? [a, y, fix] : [fix, y, a]);
  s.face(...g, 'glass', 0xffffff, { cell: 9 });
}

function door(s, world, d) {
  const X = d.alongX, t = d.out ? 0.12 : 0.07, { p, q, y } = d, h = d.h, w = q - p;
  for (const e of [-1, 1]) {
    const f = d.fix + e * (t + 0.012);
    bar(s, X, f, p - 0.1, p + 0.002, y, y + h + 0.1, 0.018, 'timber', C.beam); bar(s, X, f, q - 0.002, q + 0.1, y, y + h + 0.1, 0.018, 'timber', C.beam);
    bar(s, X, f, p + 0.002, q - 0.002, y + h - 0.002, y + h + 0.1, 0.018, 'timber', C.beam);
  }
  // The leaf stands open, folded back against the wall where there is room for it.
  const free = (a, b, e) => {
    const lo = d.fix + e * t, hi = d.fix + e * (t + 0.12), r = X ? [a, Math.min(lo, hi), b, Math.max(lo, hi)] : [Math.min(lo, hi), a, Math.max(lo, hi), b];
    const hit = world.blocks.some(o => o.kind !== 'slab' && o.kind !== 'hidden' && o.y1 > y + 0.1 && o.y0 < y + h && o.x0 < r[2] - 0.01 && o.x1 > r[0] + 0.01 && o.z0 < r[3] - 0.01 && o.z1 > r[1] + 0.01);
    const m = [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2], edge = m[0] < 0 || m[1] < 0 || m[0] > 18 || m[1] > 12;
    const gap = world.doors.some(o => o !== d && o.alongX === X && Math.abs(o.fix - d.fix) < 0.01 && o.y === y && o.p < b && o.q > a) ||
      world.blocks.some(o => o.kind === 'glass' && o.alongX === X && Math.abs((X ? o.z0 + o.z1 : o.x0 + o.x1) / 2 - d.fix) < 0.05 && o.y1 > y && o.y0 < y + h && (X ? o.x0 : o.z0) < b && (X ? o.x1 : o.z1) > a);
    return !hit && !gap && !(edge && !d.out);
  };
  const inner = d.fix < 6 ? 1 : -1;
  for (const e of d.out ? [inner, -inner] : [1, -1]) for (const [a, b] of [[p - w - 0.02, p - 0.02], [q + 0.02, q + w + 0.02]]) {
    if (a < d.from || b > d.to || !free(a, b, e)) continue;
    const f = d.fix + e * (t + 0.065);
    bar(s, X, f, a, b, y + 0.02, y + h - 0.02, 0.022, 'timber', C.dark);
    for (const [u, v] of [[0.15, 0.95], [1.1, 1.9]]) bar(s, X, f + e * 0.022, a + 0.12, b - 0.12, y + u, y + v, 0.008, 'timber', C.beam);
    const k = a < p ? a + 0.07 : b - 0.07, n = f + e * 0.05;
    bar(s, X, n, k - 0.02, k + 0.02, y + 0.98, y + 1.02, 0.03, 'plain', C.brass);
    return;
  }
}

const TILED = new Set(['toilet', 'lobby', 'bath', 'ensuite']);
function floors(s) {
  for (const r of L.rooms) {
    if (r.open || r.id === 'kitchen') continue;
    const y = L.FLOOR_Y[r.f] + 0.006, [x, z, w, d] = r.r, tile = TILED.has(r.id);
    s.face([x, y, z + d], [x + w, y, z + d], [x + w, y, z], [x, y, z], tile ? 'tile' : 'floor', tile ? 0xb9c1bd : C.floor, { turn: w < d, cell: 0.24 });
  }
  s.box(-0.12, -0.4, -0.12, 18.12, 0, 12.12, 'stone', C.stone);
  for (const [x, z, w, d] of L.slabs) s.box(x, 3 - L.SLAB, z, x + w, 3, z + d, ['floor', 'ceiling', ...Array(4).fill('timber')], [C.floor, C.ceiling, ...Array(4).fill(C.beam)]);
  for (const { r: [x, z, w, d], y0, y1 } of L.ceilings) { s.box(x, y0, z, x + w - 0.01, y1, z + d, [null, 'ceiling', null, null, null, null], C.ceiling); s.box(x - 0.1, y1 - 0.02, z - 0.1, x + w + 0.03, y1 + 0.05, z + d - 0.13, 'timber', C.beam); }
  for (const [x, z, w, d] of L.outdoors.porches) s.box(x, -0.3, z, x + w, -0.02, z + d, 'stone', C.stone);
  const [ex, ez] = [6.2, 11.35]; s.box(ex - 0.45, 0, ez - 0.28, ex + 0.45, 0.022, ez + 0.28, 'wool', 0x6e5a48);
}

const roofAt = x => L.EAVE + (9 - Math.abs(x - 9)) * L.PITCH;
function roof(s) {
  const over = 0.7, z0 = -over, z1 = 12 + over;
  for (const [x0, x1] of [[-over, 9], [9, 18 + over]]) {
    const a = roofAt(x0), b = roofAt(x1), eave = x0 < 0 ? 5 : 3, ridge = x0 < 0 ? 3 : 5;
    const m = Array(6).fill('timber'); m[1] = 'ceiling'; m[ridge] = null; m[eave] = 'timber';
    s.slope(x0, z0, x1, z1, a, b, a + 0.16, b + 0.16, true, m, [C.beam, C.ceiling, C.beam, C.beam, C.beam, C.beam], { shade: false });
    // a thick, soft layer of snow
    const n = Array(6).fill('snow'); n[ridge] = null; n[1] = null;
    s.slope(x0 + (x0 < 0 ? -0.05 : 0), z0 - 0.05, x1 + (x0 < 0 ? 0 : 0.05), z1 + 0.05, a + 0.13, b + 0.13, a + 0.42, b + 0.46, true, n, C.snow, { shade: false, cell: 0.8 });
    for (let z = 0.9; z < 12; z += 1.7) s.slope(Math.max(0.12, x0), z - 0.09, Math.min(17.88, x1), z + 0.09, roofAt(Math.max(0.12, x0)) - 0.2, roofAt(Math.min(17.88, x1)) - 0.2, roofAt(Math.max(0.12, x0)) - 0.005, roofAt(Math.min(17.88, x1)) - 0.005, true, 'timber', C.beam, { shade: false });
  }
  s.box(8.87, roofAt(9) - 0.34, 0.12, 9.13, roofAt(9) - 0.02, 11.88, 'timber', C.beam, { shade: false });
}

function timber(s, world) {
  const o = { shade: false };
  // Beams below the upper floor, between the rooms' walls.
  for (const [x0, x1, z0, z1] of [[0.12, 5.03, 0.12, 5.23], [0.12, 5.1, 5.37, 8.03], [0.12, 5.03, 8.17, 11.88], [5.1, 6.4, 3.1, 9.9], [12.07, 17.88, 0.12, 11.88]])
    for (let z = z0 + 0.55; z < z1 - 0.2; z += 1.15) s.box(x0, 2.67, z - 0.07, x1, 2.8, z + 0.07, 'timber', C.beam, o);
  // Edge beams around the opening.
  s.box(6.4, 2.62, 3, 6.6, 3.02, 12, 'timber', C.beam, o); s.box(6.4, 2.62, 2.93, 8.5, 3.02, 3.12, 'timber', C.beam, o);
  s.box(11.9, 2.62, 3, 12.1, 3.02, 12, 'timber', C.beam, o); s.box(8.5, 2.78, 1.02, 12, 3.02, 1.18, 'timber', C.beam, o);
  for (const b of world.blocks) if (b.kind === 'post') {
    s.box(b.x0, 0, b.z0, b.x1, 2.66, b.z1, 'timber', C.beam, o);
    s.box(b.x0 - 0.04, 0, b.z0 - 0.04, b.x1 + 0.04, 0.16, b.z1 + 0.04, 'timber', C.dark, o);
  }
  // Skirting log and corner posts outside.
  for (const [x, z] of [[-0.2, -0.2], [18, -0.2], [-0.2, 12], [18, 12]]) s.box(x, -0.1, z, x + 0.2, 5.55, z + 0.2, 'timber', C.beam, o);
  s.box(-0.17, 2.75, 12.1, 18.17, 3, 12.2, 'timber', C.beam, o); s.box(-0.17, 2.75, -0.2, 18.17, 3, -0.1, 'timber', C.beam, o);
  // A small roof over the front door.
  s.slope(5, 12.1, 7.4, 13.4, 2.85, 2.5, 2.95, 2.6, false, 'timber', C.beam); s.slope(4.95, 12.12, 7.45, 13.45, 2.95, 2.6, 3.12, 2.8, false, 'snow', C.snow, o);
  for (const x of [5.1, 7.16]) s.box(x, -0.1, 13.1, x + 0.14, 2.55, 13.24, 'timber', C.beam, o);
}

// A round log from a to b, a little uneven, with its cut ends lighter.
function log(s, a, b, r, bark, cut) {
  const n = 14, d = b.map((v, i) => v - a[i]), l = Math.hypot(...d), u = d.map(v => v / l), up = [0, 1, 0], e = [u[1] * up[2] - u[2] * up[1], u[2] * up[0] - u[0] * up[2], u[0] * up[1] - u[1] * up[0]], el = Math.hypot(...e), E = e.map(v => v / el), F = [u[1] * E[2] - u[2] * E[1], u[2] * E[0] - u[0] * E[2], u[0] * E[1] - u[1] * E[0]];
  const at = (t, i, k = 1) => { const w = i / n * Math.PI * 2, q = r * k * (1 + 0.09 * Math.sin(i * 2.4 + a[0] * 90) + 0.04 * Math.sin(t * 9 + i)); return a.map((v, j) => v + d[j] * t + (E[j] * Math.cos(w) + F[j] * Math.sin(w)) * q); }, no = { shade: false };
  for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) s.face(at(j / 3, i + 1), at((j + 1) / 3, i + 1), at((j + 1) / 3, i), at(j / 3, i), 'timber', bark, no); s.face(a, at(0, i + 1), at(0, i), a, 'plain', cut, no); s.face(b, at(1, i), at(1, i + 1), b, 'plain', cut, no); }
}
function chimney(s) {
  const [x, z, w, d] = L.chimney.r, X = x + w, Z = z + d, a = z + 0.5, b = Z - 0.5, top = 1.18, back = X - 0.55;
  const S = 'stone', e = 0.003;                    // sides: top, bottom, north, east, south, west
  s.box(x, top - e, z, X, 9.6, Z, [S, null, S, S, S, S], C.stone); s.face([back, top, a], [X, top, a], [X, top, b], [back, top, b], S, 0x5a4d44);
  s.box(x, 0, z, back + e, top + e, Z, [null, null, S, null, S, S], C.stone);
  s.box(back - e, 0, z, X, top + e, a, [null, null, S, S, S, null], C.stone); s.box(back - e, 0, b, X, top + e, Z, [null, null, S, S, S, null], C.stone);
  s.box(back, 0, a, X, 0.35, b, S, C.stone);
  s.box(back + 0.005, 0.35, a, back + 0.02, top, b, 'stone', 0x4a3f38, { shade: false });
  // The logs that burn, on two iron dogs. Their flames and embers are in src/hearth/hearth.js.
  { const [fx, fy, fz] = L.fire.logs, iron = 0x15120f, y = fy + 0.005, no = { shade: false }; for (const e of [-0.24, 0.24]) { s.box(fx - 0.17, y + 0.03, fz + e - 0.012, fx + 0.17, y + 0.05, fz + e + 0.012, 'plain', iron, no); s.box(fx + 0.15, y - 0.002, fz + e - 0.014, fx + 0.178, y + 0.13, fz + e + 0.014, 'plain', iron, no); s.box(fx - 0.17, y - 0.002, fz + e - 0.012, fx - 0.146, y + 0.05, fz + e + 0.012, 'plain', iron, no); }
    for (const [dx, up, half, r, skew] of [[-0.075, 0.105, 0.36, 0.055, 0.02], [0.06, 0.1, 0.33, 0.05, -0.03], [-0.01, 0.19, 0.3, 0.046, 0.05]]) log(s, [fx + dx - skew, y + up, fz - half], [fx + dx + skew, y + up + skew * 0.3, fz + half], r, 0x241a14, 0x37291e); s.puff(fx - 0.2, fy - 0.03, fz - 0.4, fx + 0.17, fy + 0.022, fz + 0.4, 'plain', 0x3a332d, 2.4, 12); }      // charred, on a bed of ash
  const [hx, hz, hw, hd] = L.chimney.hearth; s.box(hx, 0, hz, hx + hw, 0.35, hz + hd, 'stone', 0xc4b8a8);
  s.box(X - 0.02, 1.42, z + 0.12, X + 0.3, 1.56, Z - 0.12, 'timber', C.beam); s.box(X, 1.3, z + 0.3, X + 0.2, 1.42, z + 0.46, 'timber', C.beam); s.box(X, 1.3, Z - 0.46, X + 0.2, 1.42, Z - 0.3, 'timber', C.beam);
  s.box(x - 0.08, 9.6, z - 0.08, X + 0.08, 9.75, Z + 0.08, 'stone', C.stone); s.box(x - 0.04, 9.75, z - 0.04, X + 0.04, 9.92, Z + 0.04, 'snow', C.snow);
  // the picture above the mantel
  frame(s, X + 0.02, 1.95, 6.98, 8.42, 2.95);
}
function frame(s, x, y0, z0, z1, y1) {
  s.box(x - 0.015, y0 - 0.05, z0 - 0.05, x + 0.02, y1 + 0.05, z1 + 0.05, 'timber', C.dark, { shade: false });
  s.face([x + 0.024, y0, z1], [x + 0.024, y0, z0], [x + 0.024, y1, z0], [x + 0.024, y1, z1], 'picture', 0xffffff, { uv: [[0, 0], [1, 0], [1, 1], [0, 1]] });
}

function stairs(s, world, strings) {
  stairDoors(s);
  for (const b of world.blocks) {
    if (b.kind === 'step') {
      s.box(b.x0, 0, b.z0, b.x1, b.yA - 0.04, b.z1, 'timber', C.rail); s.box(b.x0 - 0.015, b.yA - 0.04, b.z0 - 0.015, b.x1 + 0.015, b.yA, b.z1 + 0.015, 'oak', C.oak, { shade: false });
    } else if (b.kind === 'rail' || b.kind === 'fence') rail(s, b, b.kind === 'rail' ? strings : null);
    else if (b.kind === 'banister') banister(s, b, strings);
  }
}
// Cupboard doors in the open side of the upper flight, tops cut along the slope.
function stairDoors(s) {
  const { r: [x, z, w, d], yA, yB } = L.stairs.flights[1], Z = z + d + 0.045, n = 4, no = { shade: false };
  const top = v => yA + (yB - yA) * (v - x) / w - 0.42;
  for (let i = 0; i < n; i++) {
    const a = x + 0.1 + (w - 0.16) * i / n, b = a + (w - 0.16) / n - 0.03;
    s.slope(a, Z, b, Z + 0.025, 0.1, 0.1, top(a), top(b), true, 'timber', 0x8d6243, no);
    s.slope(a + 0.07, Z + 0.025, b - 0.07, Z + 0.034, 0.18, 0.18, top(a + 0.07) - 0.09, top(b - 0.07) - 0.09, true, 'timber', C.rail, no);
    s.box(b - 0.06, 0.78, Z + 0.025, b - 0.035, 0.9, Z + 0.05, 'plain', C.brass, no);
  }
}
function rail(s, b, strings) {
  const X = b.x1 - b.x0 >= b.z1 - b.z0, p = X ? b.x0 : b.z0, q = X ? b.x1 : b.z1, fix = X ? (b.z0 + b.z1) / 2 : (b.x0 + b.x1) / 2;
  const n = Math.max(1, Math.round((q - p) / (strings ? 0.17 : 0.24))), wide = Math.max(1, Math.round((q - p) / 1.8)), o = { shade: false, cell: 0.8 };
  bar(s, X, fix, p, q, b.y1 - 0.08, b.y1, 0.055, 'timber', C.rail, o); bar(s, X, fix, p, q, b.y0 + 0.1, b.y0 + 0.16, 0.03, 'timber', C.rail, o);
  for (let i = 0; i <= n; i++) { const c = p + (q - p) * i / n; bar(s, X, fix, c - 0.018, c + 0.018, b.y0 + 0.16, b.y1 - 0.08, 0.018, 'timber', C.rail, o); }
  for (let i = 0; i <= wide; i++) { const c = Math.min(q - 0.06, Math.max(p + 0.06, p + (q - p) * i / wide)); bar(s, X, fix, c - 0.055, c + 0.055, b.y0, b.y1 + 0.05, 0.055, 'timber', C.beam, o); }
  if (!strings) bar(s, X, fix, p, q, b.y1, b.y1 + 0.05, 0.06, 'snow', C.snow, o);
  else for (let c = p + 0.1; c < q; c += 0.2) strings.push(X ? [c, b.y1 - 0.12 - 0.05 * Math.abs(Math.sin(c * 3)), fix + 0.06] : [fix + 0.06, b.y1 - 0.12 - 0.05 * Math.abs(Math.sin(c * 3)), c]);
}
function banister(s, b, strings) {
  const X = b.alongX, p = X ? b.x0 : b.z0, q = X ? b.x1 : b.z1, fix = X ? (b.z0 + b.z1) / 2 : (b.x0 + b.x1) / 2, at = c => b.yA + (b.yB - b.yA) * (c - p) / (q - p);
  const o = { shade: false }, h = 0.05;
  X ? s.slope(p, fix - h, q, fix + h, b.yA - 0.08, b.yB - 0.08, b.yA, b.yB, true, 'timber', C.rail, o) : s.slope(fix - h, p, fix + h, q, b.yA - 0.08, b.yB - 0.08, b.yA, b.yB, false, 'timber', C.rail, o);
  for (let c = p + 0.08; c < q; c += 0.15) bar(s, X, fix, c - 0.018, c + 0.018, at(c) - 0.95, at(c) - 0.07, 0.018, 'timber', C.rail, o);
  for (const c of [p + 0.05, q - 0.05]) bar(s, X, fix, c - 0.06, c + 0.06, Math.max(0, at(c) - 1), at(c) + 0.12, 0.06, 'timber', C.beam, o);
  for (let c = p + 0.05; c < q; c += 0.12) strings.push(X ? [c, at(c) - 0.13, fix + 0.06] : [fix - 0.06, at(c) - 0.13, c]);
}

// ---------------------------------------------------------------- furniture
function legs(s, x, y, z, w, d, h, t, col = C.dark, o = { shade: false }) {
  for (const a of [x + 0.02, x + w - t - 0.02]) for (const b of [z + 0.02, z + d - t - 0.02]) s.box(a, y, b, a + t, y + h, b + t, 'timber', col, o);
}
export function furnitureShapes(s, f) {
  const [x, z, w, d] = f.r, y = L.FLOOR_Y[f.f] + (f.y ?? 0), X = x + w, Z = z + d, h = f.h, no = { shade: false };
  const runner = (mat, col) => s.box(x + 0.7, y + h, z - 0.01, X - 0.7, y + h + 0.008, Z + 0.01, mat, col, no);
  const side = { n: [x, z, X, z + 0.22], s: [x, Z - 0.22, X, Z], w: [x, z, x + 0.22, Z], e: [X - 0.22, z, X, Z] };
  ({
    rug: () => {
      s.box(x, y, z, X, y + h, Z, 'wool', f.edge ?? 0xb9a88f, no);
      s.face([x, y + h + 0.004, Z], [X, y + h + 0.004, Z], [X, y + h + 0.004, z], [x, y + h + 0.004, z], f.art ?? 'rug', f.art || w > 3 ? 0xffffff : 0xe8c8b0, { uv: [[0, 0], [1, 0], [1, 1], [0, 1]], cell: 0.24 });
    },
    sofa: () => {
      const mat = f.wool ? 'plaid' : w * d < 1.55 && f.f === 0 ? 'plaid' : 'linen', col = mat === 'plaid' ? 0xffffff : C.linen, long = f.back === 'n' || f.back === 's';
      legs(s, x + 0.03, y, z + 0.03, w - 0.06, d - 0.06, 0.12, 0.06);
      s.box(x + 0.02, y + 0.1, z + 0.02, X - 0.02, y + 0.28, Z - 0.02, mat, col);
      const [a, b, c, e] = side[f.back]; s.puff(a, y + 0.12, b, c, y + 0.88, e, mat, col, 7);
      const arm = 0.17, A = long ? [[x, z, x + arm, Z], [X - arm, z, X, Z]] : [[x, z, X, z + arm], [x, Z - arm, X, Z]];
      for (const [p, q, r, t] of A) s.puff(p, y + 0.12, q, r, y + 0.6, t, mat, col, 7);
      const L0 = long ? x + arm : z + arm, L1 = long ? X - arm : Z - arm, n = Math.max(1, Math.round((L1 - L0) / 0.8));
      const c0 = long ? (f.back === 'n' ? z + 0.2 : z) : (f.back === 'w' ? x + 0.2 : x), c1 = long ? (f.back === 'n' ? Z : Z - 0.2) : (f.back === 'w' ? X : X - 0.2);
      for (let i = 0; i < n; i++) {
        const p = L0 + (L1 - L0) * i / n, q = L0 + (L1 - L0) * (i + 1) / n;
        long ? s.puff(p, y + 0.25, c0, q, y + 0.47, c1, mat, col, 7) : s.puff(c0, y + 0.25, p, c1, y + 0.47, q, mat, col, 7);
      }
      const near = f.back === 'n' || f.back === 'w' ? c0 : c1, dir = near === c0 ? 1 : -1, pal = [0x9c4434, 0xe6dcc6, 0x6f7f5a, 0xb5733f];
      for (let i = 0; i < (n > 1 ? n + 1 : 1); i++) {
        const c = L0 + 0.22 + (L1 - L0 - 0.44) * (n > 1 ? i / n : 0.5), m0 = near, m1 = near + dir * 0.17, lo = Math.min(m0, m1), hi = Math.max(m0, m1);
        long ? s.puff(c - 0.2, y + 0.45, lo, c + 0.2, y + 0.82, hi, i % 3 === 1 ? 'plaid' : 'wool', i % 3 === 1 ? 0xffffff : pal[(i + (f.f ? 2 : 0)) % 4], 3.4)
             : s.puff(lo, y + 0.45, c - 0.2, hi, y + 0.82, c + 0.2, i % 3 === 1 ? 'plaid' : 'wool', i % 3 === 1 ? 0xffffff : pal[i % 4], 3.4);
      }
    },
    table: () => {
      const t = h > 0.7 ? 0.09 : 0.06; legs(s, x + 0.05, y, z + 0.05, w - 0.1, d - 0.1, h - 0.05, t, C.oak); s.box(x, y + h - 0.06, z, X, y + h, Z, 'oak', C.oak);
      if (h < 0.5 && w * d > 0.6) s.box(x + 0.08, y + 0.12, z + 0.08, X - 0.08, y + 0.15, Z - 0.08, 'oak', C.oak, no);
      if (f.runner) { runner('plaid', 0xffffff); vase(s, (x + X) / 2, y + h, (z + Z) / 2); for (const e of [-0.45, 0.45]) candle(s, (x + X) / 2 + e, y + h, (z + Z) / 2, 0.13, 'dining-candles'); }
      if (h > 0.7 && !f.runner) { s.box(x + 0.3, y + h, z + 0.18, x + 0.62, y + h + 0.03, z + 0.42, 'plain', 0x7a5a48, no); s.box(x + 0.32, y + h + 0.03, z + 0.2, x + 0.6, y + h + 0.055, z + 0.4, 'plain', 0xd9cba8, no); }
    },
    runner: () => runner('wool', f.cloth),
    pine: () => spruce(s, x + w / 2, y + 0.01, z + d / 2, h),
    bench: () => { legs(s, x, y, z, w, d, h - 0.05, 0.07); s.box(x, y + h - 0.06, z, X, y + h, Z, 'oak', C.oak); for (let i = 0; i < 4; i++) s.box(x - 0.03, y + 1.6, z + 0.12 + i * 0.28, x + 0.06, y + 1.64, z + 0.16 + i * 0.28, 'timber', C.dark, no); s.box(x - 0.04, y + 1.55, z + 0.02, x - 0.01, y + 1.7, Z - 0.02, 'timber', C.beam, no); },
    pool: () => {
      legs(s, x + 0.08, y, z + 0.08, w - 0.16, d - 0.16, 0.6, 0.15); s.box(x + 0.05, y + 0.55, z + 0.05, X - 0.05, y + 0.76, Z - 0.05, 'timber', C.dark);
      s.box(x + 0.1, y + 0.74, z + 0.1, X - 0.1, y + 0.785, Z - 0.1, 'felt', 0x2f7a55, no);
      for (const [a, b, c, e] of [[x, z, X, z + 0.13], [x, Z - 0.13, X, Z], [x, z, x + 0.13, Z], [X - 0.13, z, X, Z]]) s.box(a, y + 0.72, b, c, y + h, e, 'timber', 0x6e4427, no);
      [[0, 0, 0xf4efe2], [0.1, -0.7, 0xc9382c], [-0.12, -0.74, 0xd9a52e], [0, -0.82, 0x2f4f8f], [0.24, -0.3, 0x1f1f1f], [-0.3, 0.35, 0xc96a2c]].forEach(([a, b, c]) => { const px = x + w / 2 + a, pz = z + d / 2 + b; s.puff(px - 0.03, y + 0.785, pz - 0.03, px + 0.03, y + 0.845, pz + 0.03, 'plain', c, 2, 10); });
    },
    shelf: () => shelf(s, f, x, y, z, X, Z, h),
    petbed: () => { s.puff(x, y, z, X, y + 0.24, Z, 'wool', 0x9a7a5c, 5, 12); s.puff(x + 0.15, y + 0.08, z + 0.13, X - 0.15, y + 0.27, Z - 0.13, 'wool', C.cream, 5, 12); s.lathe(x - 0.35, z + 0.4, [[0.11, y], [0.13, y + 0.07], [0.1, y + 0.07], [0.09, y + 0.03]], 'plain', 0x8f5a44); },
    chair: () => { legs(s, x, y, z, w, d, h - 0.03, 0.04, C.dark); s.box(x, y + h - 0.04, z, X, y + h, Z, 'oak', C.oak, no); const b = f.face === 's' ? z : Z - 0.035; for (const a of [x + 0.02, X - 0.06]) s.box(a, y + h, b, a + 0.04, y + 0.95, b + 0.035, 'timber', C.dark, no); for (let i = 1; i < 4; i++) s.box(x + w * i / 4 - 0.012, y + h, b + 0.008, x + w * i / 4 + 0.012, y + 0.86, b + 0.026, 'timber', C.dark, no); s.box(x + 0.01, y + 0.86, b - 0.004, X - 0.01, y + 0.97, b + 0.038, 'timber', C.dark, no); },
    windowseat: () => { s.box(x, y, z, X, y + h - 0.1, Z, 'timber', C.rail); s.puff(x, y + h - 0.12, z, X, y + h + 0.03, Z, 'wool', C.cream, 8, 14); const n = Math.max(2, Math.round(w / 0.9)); for (let i = 0; i < n; i++) { const c = x + 0.25 + (w - 0.5) * i / (n - 1); s.puff(c - 0.2, y + h, Z - 0.17, c + 0.2, y + h + 0.36, Z, !f.pillows && i % 2 ? 'plaid' : 'wool', f.pillows ? f.pillows[i % 2] : i % 2 ? 0xffffff : 0x8c4a38, 3.4); } },
    record: () => recordShapes(s, C),
    wc: () => toiletShapes(s, f, y, { white: C.white, brass: C.brass, wood: C.oak }),
    basin: () => {
      basinShapes(s, f, y, { white: C.white, brass: C.brass, wood: C.rail, dark: C.dark, stone: 0xe9e2d6 });
      if (f.f) { s.box(x + 0.1, y + 1.2, z - 0.012, X - 0.1, y + 1.95, z + 0.012, 'timber', C.beam, no); s.box(x + 0.15, y + 1.25, z + 0.012, X - 0.15, y + 1.9, z + 0.02, 'plain', 0x9fb4bd, no); }      // the mirror
    },
    crates: () => { const n = Math.round(h / 0.5), m = Math.max(1, Math.round(Math.max(w, d) / 0.6)); for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { if (j === n - 1 && i === m - 1) continue; const a = i / m, b = (i + 1) / m - 0.03; w > d ? s.box(x + w * a, y + j * 0.5, z, x + w * b, y + j * 0.5 + 0.46, Z, 'oak', [0xa57c50, 0x8f6a45, 0xb48a5c][(i + j) % 3]) : s.box(x, y + j * 0.5, z + d * a, X, y + j * 0.5 + 0.46, z + d * b, 'oak', [0xa57c50, 0x8f6a45, 0xb48a5c][(i + j) % 3]); } },
    bed: () => {
      s.box(x, y + 0.08, z, X, y + 0.3, Z, 'timber', C.rail); s.box(x - 0.03, y, z - 0.02, X + 0.03, y + 1.05, z + 0.07, 'timber', C.beam);
      s.puff(x + 0.02, y + 0.24, z + 0.07, X - 0.02, y + 0.54, Z - 0.02, 'linen', C.white, 9, 14); s.cover(y + 0.54, () => { s.puff(x - 0.03, y + 0.3, z + 0.62, X + 0.03, y + 0.62, Z + 0.02, 'wool', C.cream, 8, 16);
      s.puff(x - 0.04, y + 0.31, Z - 0.75, X + 0.04, y + 0.65, Z - 0.1, w > 1.6 ? 'plaid' : 'wool', w > 1.6 ? 0xffffff : 0xc9b79c, 9, 14); });
      const n = w > 1.6 ? 2 : 1; for (let i = 0; i < n; i++) { const c = x + w * (i + 0.5) / n; s.puff(c - 0.34, y + 0.5, z + 0.1, c + 0.34, y + 0.72, z + 0.5, 'linen', C.white, 3.6, 10); }
    },
    wardrobe: () => { s.box(x, y, z, X, y + h, Z, 'timber', C.rail); const n = f.face === 'n'; for (let i = 0; i < 2; i++) { const a = (n ? x : z) + 0.05 + ((n ? w : d) - 0.1) * i / 2, b = a + ((n ? w : d) - 0.1) / 2 - 0.03; n ? s.box(a, y + 0.1, z - 0.015, b, y + h - 0.08, z, 'timber', C.oak, no) : s.box(X, y + 0.1, a, X + 0.015, y + h - 0.08, b, 'timber', C.oak, no); const k = i ? a + 0.04 : b - 0.06; n ? s.box(k, y + 0.95, z - 0.035, k + 0.02, y + 1.1, z - 0.015, 'plain', C.brass, no) : s.box(X + 0.015, y + 0.95, k, X + 0.035, y + 1.1, k + 0.02, 'plain', C.brass, no); } },
    tub: () => tubShapes(s, f, y, C.white, C.brass),
    tatami: () => { s.box(x, y, z, X, y + h - 0.005, Z, 'timber', C.rail); const n = 2; for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const a = x + w * i / n + 0.01, b = z + d * j / 2 + 0.01, c = a + w / n - 0.02, e = b + d / 2 - 0.02; s.box(a, y + 0.05, b, c, y + h, e, 'tatami', 0xc9c08a, no); for (const q of [b, e - 0.04]) s.box(a, y + h, q, c, y + h + 0.003, q + 0.04, 'plain', 0x3f4a3c, no); } },
  })[f.k]();
}
function shelf(s, f, x, y, z, X, Z, h) {
  const along = X - x > Z - z, no = { shade: false }, t = 0.03, n = Math.max(2, Math.round(h / 0.37)), step = (h - t) / n;
  const p0 = along ? x : z, p1 = along ? X : Z, two = f.face === 'ns', m = Math.max(1, Math.round((p1 - p0) / 1.1));
  const mid = along ? (z + Z) / 2 : 0;
  // a solid core stops light, with books set into it
  const inset = 0.05;
  along ? s.box(x + 0.01, y, z + (f.face === 's' ? 0 : inset), X - 0.01, y + h - 0.01, Z - inset, 'timber', C.dark) : s.box(x + (f.face === 'w' ? inset : 0), y, z + 0.01, X - (f.face === 'e' ? inset : 0), y + h - 0.01, Z - 0.01, 'timber', C.dark);
  for (let i = 0; i <= n; i++) s.box(x, y + i * step, z, X, y + i * step + t, Z, 'timber', C.rail, no);
  for (let i = 0; i <= m; i++) { const c = p0 + (p1 - p0 - t) * i / m; along ? s.box(c, y, z, c + t, y + h, Z, 'timber', C.rail, no) : s.box(x, y, c, X, y + h, c + t, 'timber', C.rail, no); }
  for (const e of two ? ['n', 's'] : [f.face]) for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) {
    const a = p0 + (p1 - p0) * i / m + t, b = p0 + (p1 - p0) * (i + 1) / m - 0.005, y0 = y + j * step + t, y1 = y0 + step - t - 0.03, u = s.rnd(), l = (b - a) / 1.6, uv = [[u, 0], [u + l, 0], [u + l, 1], [u, 1]];
    const q = { s: () => [[a, y0, Z - inset + 0.02], [b, y0, Z - inset + 0.02], [b, y1, Z - inset + 0.02], [a, y1, Z - inset + 0.02]], n: () => [[b, y0, z + inset - 0.02], [a, y0, z + inset - 0.02], [a, y1, z + inset - 0.02], [b, y1, z + inset - 0.02]],
      e: () => [[X - inset + 0.02, y0, b], [X - inset + 0.02, y0, a], [X - inset + 0.02, y1, a], [X - inset + 0.02, y1, b]], w: () => [[x + inset - 0.02, y0, a], [x + inset - 0.02, y0, b], [x + inset - 0.02, y1, b], [x + inset - 0.02, y1, a]] }[e]();
    s.face(...q, 'books', 0xffffff, { uv });
  }
}

const vase = (s, x, y, z) => { s.lathe(x, z, [[0.05, y], [0.08, y + 0.08], [0.05, y + 0.17], [0.06, y + 0.2]], 'plain', 0xd9cdb8); bush(s, x, y + 0.3, z, 0.17, 0x5e7a4c); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.13; s.puff(x + Math.cos(a) * r - 0.025, y + 0.3 + (i % 3) * 0.06, z + Math.sin(a) * r - 0.025, x + Math.cos(a) * r + 0.025, y + 0.35 + (i % 3) * 0.06, z + Math.sin(a) * r + 0.025, 'plain', C.white, 2, 5); } };
const bush = (s, x, y, z, r, col) => { for (let i = 0; i < 6; i++) { const a = i * 2.4, q = r * 0.5, cx = x + Math.cos(a) * q, cz = z + Math.sin(a) * q, cy = y + (i % 3 - 1) * r * 0.35; s.puff(cx - q, cy - q, cz - q, cx + q, cy + q, cz + q, 'leaf', col, 2, 6); } };
const candle = (s, x, y, z, h = 0.13, on) => { s.lathe(x, z, [[0.035, y], [0.035, y + h], [0, y + h]], 'plain', 0xf3e6c8, 8); s.puff(x - 0.011, y + h + 0.005, z - 0.011, x + 0.011, y + h + 0.06, z + 0.011, 'glow', 0xffc060, 2, 5); if (on) { const to = s.group('glow').pos.length / 3; s.marks.push({ s: on, mat: 'glow', from: s.parts.at(-1)[0].from, to }); } };      // on: what switches it, in layout.js
const spruce = (s, x, y, z, h) => { s.lathe(x, z, [[0.13, y], [0.16, y + 0.24], [0.13, y + 0.24]], 'oak', C.oak); const b = y + 0.26; for (let i = 0; i < 5; i++) { const r = (h * 0.27) * (1 - i / 5.6), a = b + (h - 0.3) * i / 5.6; s.lathe(x, z, [[r, a], [r * 0.45, a + h * 0.13], [0, a + h * 0.24]], 'leaf', C.pine, 9); s.lathe(x, z, [[0, a + 0.02], [r, a]], 'leaf', 0x2a4028, 9); } };

function garland(s, strings) {
  for (let i = 0; i < 17; i++) { const z = 6.85 + i * 0.106; s.puff(7.42, 1.5, z - 0.08, 7.58, 1.63 + (i % 2) * 0.03, z + 0.08, 'leaf', C.pine, 2, 6); strings.push([7.6, 1.55 + (i % 3) * 0.03, z]); }
}
// Switches on the wall for lamps that hang out of reach.
function plates(s) {
  const no = { shade: false };
  for (const [x, y, z, side] of [...L.switches.flatMap(q => q.plates ?? []), ...Object.values(L.roomPlates)]) {
    const [dx, dz] = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] }[side], X = !dx, w = 0.042;
    for (const [half, tall, deep, hex] of [[w, 0.062, 0.02, C.brass], [0.014, 0.024, 0.032, C.cream]]) { const c = X ? z : x, d = X ? dz : dx, a = Math.min(c - d * 0.002, c + d * deep), b = Math.max(c - d * 0.002, c + d * deep); X ? s.box(x - half, y - tall, a, x + half, y + tall, b, 'plain', hex, no) : s.box(a, y - tall, z - half, b, y + tall, z + half, 'plain', hex, no); }
  }
}
function decor(s) {
  const no = { shade: false }; plates(s);
  // candles on the mantel
  for (const z of [6.95, 7.06, 8.34, 8.45]) candle(s, 7.38, 1.56, z, 0.12 + (z * 100 % 3) * 0.03, 'mantel-candles');
  candle(s, 9.2, 0.4, 7.7, 0.1, 'tea-candles'); candle(s, 9.08, 0.4, 7.85, 0.07, 'tea-candles'); s.box(9.05, 0.4, 7.3, 9.33, 0.43, 7.5, 'plain', 0x7a4a3c, no); s.box(9.07, 0.43, 7.31, 9.31, 0.455, 7.48, 'plain', 0xd8c9a4, no);
  s.lathe(9.2, 8.05, [[0.06, 0.4], [0.08, 0.5], [0.07, 0.5]], 'plain', 0xb98a5c); bush(s, 9.2, 0.55, 8.05, 0.1, C.green);
  // logs beside the hearth
  for (let i = 0; i < 6; i++) { const y = 0.065 + (i > 2 ? 0.115 : 0) + (i > 4 ? 0.115 : 0), z = 9.06 + (i % 3) * 0.135 + (i > 2 ? 0.067 : 0) - (i > 4 ? 0.2 : 0), o = (i * 37 % 5 - 2) * 0.008; log(s, [6.71 + o, y, z], [7.15 + o, y, z + 0.006], 0.058, 0x7a563a, 0xc9a274); }
  // curtains beside the big windows
  const cloth = (x0, x1, z, y0, y1) => { const n = Math.round((x1 - x0) / 0.09); for (let i = 0; i < n; i++) s.box(x0 + (x1 - x0) * i / n, y0, z - 0.03 - (i % 2) * 0.035, x0 + (x1 - x0) * (i + 1) / n, y1, z, 'wool', i % 2 ? 0xb7a184 : 0xa99275, { shade: false, cell: 0.6 }); };
  for (const [a, b] of [[7.45, 7.68], [11.52, 11.85], [13.0, 13.38], [16.62, 17]]) cloth(a, b, 11.87, 0.04, 2.6);
  for (const [a, b] of [[12.95, 13.28], [16.72, 17.05]]) cloth(a, b, 11.87, 3.04, 5.55);
}

export function lampShapes(s, glows, list) {
  const no = { shade: false }, bulb = (x, y, z, r) => s.puff(x - r, y - r, z - r, x + r, y + r, z + r, 'glow', 0xffd08a, 2, 7);
  for (const l of list) {
    if (l.k === 'none') continue; const was = ['glow', 'shade'].map(m => [m, (s.groups[m]?.pos.length ?? 0) / 3]), done = () => { for (const [mat, from] of was) { const to = (s.groups[mat]?.pos.length ?? 0) / 3; if (to > from) s.marks.push({ s: l.s, mat, from, to }); } if (cords(l)) for (const mat in s.groups) { const to = s.groups[mat].pos.length / 3, from = all[mat] ?? 0; if (to > from) s.hung.push({ mat, from, to }); } }, all = Object.fromEntries(Object.entries(s.groups).map(([m, g]) => [m, g.pos.length / 3]));
    const [x, h, z] = l.at, b = L.FLOOR_Y[l.f], y = b + h, top = l.k === 'chandelier' || l.f ? roofAt(x) : (z > 10 && x > 6.4 && x < 7.4 ? 2.66 : 2.8);
    const cord = (from = y + 0.1) => s.box(x - 0.008, from, z - 0.008, x + 0.008, top, z + 0.008, 'plain', C.iron, no);
    const shade = (r0, r1, dy, hgt, col = 0xf2d6a2) => s.lathe(x, z, [[r0, y + dy], [r1, y + dy + hgt]], 'shade', col, 14);
    let size = 0.5 + l.p * 0.18;
    if (l.k === 'pendant') { s.lathe(x, z, [[0.17, y + 0.02], [0.12, y + 0.11], [0.03, y + 0.17]], 'metal', C.iron, 14); bulb(x, y + 0.02, z, 0.05); cord(y + 0.17); }
    if (l.k === 'pool') { cord(y + 0.12); s.box(x - 0.02, y + 0.12, z - 0.8, x + 0.02, y + 0.16, z + 0.8, 'plain', C.brass, no); for (const e of [-0.6, 0, 0.6]) { s.lathe(x, z + e, [[0.2, y - 0.02], [0.1, y + 0.08], [0.02, y + 0.12]], 'shade', 0x8fae7c, 14); bulb(x, y - 0.01, z + e, 0.045); } }
    if (l.k === 'chandelier') {
      const n = 10; cord(y + 0.05); size = 1.3;
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, a2 = (i + 1) / n * Math.PI * 2, p = [x + Math.cos(a) * 0.62, z + Math.sin(a) * 0.62], q = [x + Math.cos(a2) * 0.62, z + Math.sin(a2) * 0.62]; const u = [Math.cos(a) * 0.05, Math.sin(a) * 0.05], v = [Math.cos(a2) * 0.05, Math.sin(a2) * 0.05];
        const c = [[p[0] - u[0], p[1] - u[1]], [p[0] + u[0], p[1] + u[1]], [q[0] + v[0], q[1] + v[1]], [q[0] - v[0], q[1] - v[1]]]; s.hexa([...c.map(([m, k]) => [m, y - 0.1, k]), ...c.map(([m, k]) => [m, y, k])], 'timber', C.dark); candle(s, p[0], y, p[1], 0.12); glows.push([p[0], y + 0.16, p[1], 0.45, l.s]); }
      s.box(x - 0.6, y - 0.06, z - 0.03, x + 0.6, y - 0.02, z + 0.03, 'timber', C.dark, no); s.box(x - 0.03, y - 0.06, z - 0.6, x + 0.03, y - 0.02, z + 0.6, 'timber', C.dark, no); done();
      continue;
    }
    if (l.k === 'floor') { s.lathe(x, z, [[0.15, b + 0.02], [0.13, b + 0.05], [0.018, b + 0.07], [0.018, y - 0.05]], 'metal', C.brass); shade(0.22, 0.14, -0.1, 0.28); }
    if (l.k === 'table') { const f = b + (l.stand ? 0.55 : h - 0.36); if (l.stand) { legs(s, x - 0.22, b, z - 0.2, 0.44, 0.4, 0.5, 0.05); s.box(x - 0.23, b + 0.5, z - 0.21, x + 0.23, b + 0.55, z + 0.19, 'oak', C.oak, no); } s.lathe(x, z, [[0.06, f], [0.075, f + 0.08], [0.02, f + 0.17], [0.015, y - 0.05]], 'plain', 0x9c6b4a); shade(0.16, 0.1, -0.08, 0.2); }
    if (l.k === 'paper') { s.puff(x - 0.17, y - 0.2, z - 0.17, x + 0.17, y + 0.2, z + 0.17, 'shade', 0xfff0d0, 3, 9); if (h > 1.5) cord(y + 0.2); }
    if (l.k === 'sconce') { const v = { n: [0, -1], w: [-1, 0], e: [1, 0] }[l.wall]; s.box(x + v[0] * 0.05 - 0.04, y - 0.16, z + v[1] * 0.05 - 0.04, x + v[0] * 0.05 + 0.04, y + 0.12, z + v[1] * 0.05 + 0.04, 'plain', C.iron, no); lantern(s, x, y - 0.1, z, 0.055, 0.2); }
    if (l.k === 'lantern') lantern(s, x, y - 0.24, z, 0.1, 0.34);
    if (l.k === 'floor' || l.k === 'table') { const [cx, cy, cz] = chainOf(l), up = y - (l.k === 'floor' ? 0.1 : 0.08); s.box(cx - 0.002, cy, cz - 0.002, cx + 0.002, up + 0.03, cz + 0.002, 'plain', C.brass, no); s.puff(cx - 0.009, cy - 0.011, cz - 0.009, cx + 0.009, cy + 0.011, cz + 0.009, 'plain', C.brass, 2, 5); }
    if (l.k === 'candle') size = 0.4;
    glows.push([x, y, z, size, l.s]); done();
  }
  if (list !== L.lamps) return;
  for (const z of [6.95, 7.06, 8.34, 8.45]) glows.push([7.38, 1.75, z, 0.3, 'mantel-candles']);
  glows.push([14.5, 0.93, 7.05, 0.3, 'dining-candles'], [15.4, 0.93, 7.05, 0.3, 'dining-candles']);
}
function lantern(s, x, y, z, r, h) {
  const no = { shade: false }; s.box(x - r, y - 0.02, z - r, x + r, y, z + r, 'plain', C.iron, no); s.box(x - r, y + h, z - r, x + r, y + h + 0.02, z + r, 'plain', C.iron, no); s.lathe(x, z, [[r, y + h + 0.02], [0.01, y + h + 0.02 + r]], 'metal', C.iron, 4);
  for (const a of [-1, 1]) for (const b of [-1, 1]) s.box(x + a * r - 0.006, y, z + b * r - 0.006, x + a * r + 0.006, y + h, z + b * r + 0.006, 'plain', C.iron, no);
  candle(s, x, y, z, h * 0.45);
}

// Snow around the house: a fine grid nearby, coarse far away. It rises a little
// off the path, so feet sink in.
export function snowY(x, z) {
  const path = distToPath(x, z), near = Math.max(-x, x - 18, -z, z - 12, 0), yard = x > -6.8 && x < 0 && z > 3.4 && z < 9.2;
  const wave = 0.5 + 0.25 * Math.sin(x * 0.9 + Math.sin(z * 0.7)) + 0.25 * Math.sin(z * 1.1 + x * 0.35);
  const off = Math.min(1, Math.max(0, (path - 0.8) / 0.9)) * Math.min(1, Math.max(0, near - 0.5) / 1.2);
  return landY(x, z) - 0.03 + off * (0.09 + 0.13 * wave) * (yard ? 0.5 : 1);
}
const far = (x, z) => x < -14 || x > 28 || z < -13 || z > 22, line = (a, b, f0, f1) => { const o = []; for (let v = a; v < f0; v += 6) o.push(v); for (let v = f0; v < f1; v += 0.55) o.push(v); for (let v = f1; v <= b; v += 6) o.push(v); return o; };
const GX = line(-110, 130, -14, 28), GZ = line(-110, 130, -13, 22);
let heights;
const grid = () => heights ??= GZ.map(z => GX.map(x => far(x, z) ? landY(x, z) + 0.05 : snowY(x, z)));
// The three corners of the ground round a spot, counted from the first, and how much each of them counts: [[corner, share], ...]. For what lies on the snow and takes its light (src/snow/light.js).
export function landAt(x, z) {
  const i = Math.max(0, GX.findLastIndex(v => v <= x)), j = Math.max(0, GZ.findLastIndex(v => v <= z)), s = (x - GX[i]) / (GX[i + 1] - GX[i]), t = (z - GZ[j]) / (GZ[j + 1] - GZ[j]), a = j * GX.length + i, b = a + GX.length;
  return s < t ? [[a, 1 - t], [b, t - s], [b + 1, s]] : [[a, 1 - s], [b + 1, t], [a + 1, s - t]];
}
// How high the snow is as it is drawn, between its corners too.
export function snowTop(x, z) {
  if (shape.top) return shape.top(x, z);
  const H = grid(), i = Math.max(0, GX.findLastIndex(v => v <= x)), j = Math.max(0, GZ.findLastIndex(v => v <= z)), s = (x - GX[i]) / (GX[i + 1] - GX[i]), t = (z - GZ[j]) / (GZ[j + 1] - GZ[j]);
  const a = H[j][i], b = H[j + 1][i], c = H[j + 1][i + 1], d = H[j][i + 1]; return s < t ? a + (b - a) * t + (c - b) * s : a + (d - a) * s + (c - d) * t;
}
function ground(s) {
  const X = GX, Z = GZ, H = grid(), g = s.group('snow'), base = s.land = g.pos.length / 3;
  Z.forEach((z, j) => X.forEach((x, i) => {
    const l = Math.max(0, i - 1), r = Math.min(X.length - 1, i + 1), u = Math.max(0, j - 1), d = Math.min(Z.length - 1, j + 1), y = H[j][i];
    const n = [-(H[j][r] - H[j][l]) / (X[r] - X[l]), 1, -(H[d][i] - H[u][i]) / (Z[d] - Z[u])], k = Math.hypot(...n), path = far(x, z) ? 1 : Math.min(1, Math.max(0, (distToPath(x, z) - 0.6) / 0.5));
    g.pos.push(x, y, z); g.nor.push(...n.map(v => v / k)); g.uv.push(x, z); g.mid.push(x, y + 0.05, z); g.col.push(...[0.74, 0.79, 0.86].map(v => v * (0.62 + 0.38 * path)));
  }));
  const w = X.length;
  for (let j = 0; j + 1 < Z.length; j++) for (let i = 0; i + 1 < w; i++) { const a = base + j * w + i, b = a + w; g.idx.push(a, b, b + 1, a, b + 1, a + 1); }
}
