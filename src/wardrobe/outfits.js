// 全部服裝的清單，和六套用程式裁的衣服。
// The new outfits. make(B) cuts one for any body (see bodyOf in tailor.js); heights are given by joint: -1 floor, 0 ankle, 1 knee, 2 top of the leg, 3 waist, 4 ribs, 5 shoulder, 6 neck.
import { createWings } from '../lotus/wings.js';
import { shell, sleeves, trousers, skirt, shoes, collar, sewn, tube, band, lump, join, add, sub, unit, range, TAU } from './tailor.js';
import { shade, light } from './paint.js';
import { refit } from './refit.js';
import { smoothstep, mix } from '../maths.js';

const chest = () => [['chest', 1]], neckline = p => [['chest', 0.6], ['neck', 0.4]];
// Knit stands out in ribs; loose cloth hangs in a few soft waves.
const ribs = (n, d) => u => d * (0.5 + 0.5 * Math.cos(u * TAU * n)), waves = (n, d, from = 0.4) => (u, v) => d * Math.sin(u * TAU * n + 1.3) * smoothstep(from, 1, v);

// Which slot of the closet each part belongs to, so the parts of different outfits can be mixed (see SLOTS in pieces.js).
const as = (slot, ...parts) => parts.flat().map(o => ({ ...o, slot }));

// Ready parts ------------------------------------------------------------------------------------------------------------
const top = B => B.neck + 0.012;
function slippers(B, { color, sole = '#8b7462', fluffy = false }) {
  const { w, f, b } = B.foot, a = B.h(0), lift = B.foot.lift ?? Math.max(0, a - 0.075), s = 0.016 + lift, y = v => s + v * (a - s), W = w + 0.006;
  return [{ cut: shoes(B, { to: y(1) + 0.008, shape: [[0, W, f, b], [s, W + 0.002, f + 0.004, b + 0.004], [y(0.35), W + 0.004, f - 0.004, b + 0.004], [y(0.68), W, f * 0.62, b], [y(1) + 0.008, W * 0.86, f * 0.32, b * 0.82]], bump: fluffy ? (u, v) => 0.0012 * Math.sin(u * TAU * 9) * Math.sin(v * 25) : null }), color, line: 0.0014,
    paper: { w: 256, h: 256 }, draw: p => { p.strip(0.72 - lift * 1.5, 1, sole); p.strip(0, 0.16, light(color, 0.45)); p.line([[0.35, 0.40], [0.5, 0.34], [0.65, 0.40]], 0.002); } }];
}
function boots(B, { color, to = 0.62, sole = '#2a2422', trim }) {
  const { w, f, b } = B.foot, a = B.h(0), lift = B.foot.lift ?? Math.max(0, a - 0.08), s = 0.024 + lift, y = v => s + v * (a - s), up = B.h(to), leg = B.legSize(to), W = w + 0.006;
  return [{ cut: shoes(B, { to: up, rows: 26, shape: [[0, W + 0.004, f + 0.008, b + 0.008], [s, W + 0.004, f + 0.008, b + 0.008], [s + 0.002, W, f + 0.002, b + 0.003], [y(0.4), W, f - 0.012, b + 0.002], [y(0.8), W * 0.93, f * 0.56, b * 0.9], [a + 0.03, W * 0.88, f * 0.38, b * 0.86], [up, Math.max(leg[0], leg[1]) + 0.012, leg[2] + 0.012, leg[3] + 0.012]] }), color, line: 0.0016,
    paper: { w: 256, h: 512 }, draw: p => { const t = up, at = q => (t - q) / t * 0.80; p.strip(at(s), 1, sole); for (let i = 0; i < 6; i++) { const q = mix(up * 0.93, a + 0.02, i / 5); p.line([[0.44, at(q)], [0.56, at(q - 0.018)]], 0.003, light(color, 0.35)); p.line([[0.56, at(q)], [0.44, at(q - 0.018)]], 0.003, light(color, 0.35)); } p.line([[0.43, 0], [0.42, at(a)]], 0.002); p.line([[0.57, 0], [0.58, at(a)]], 0.002); p.bunch(at(a + 0.03), 4, 0.05, 0.007); if (trim) p.strip(0, 0.07, trim); } }];
}
const tights = (B, color, from = 1.9) => ({ cut: trousers(B, { top: B.h(3), hem: B.h(0) - 0.02, size: [[0, 0.0], [2, 0.0], [3, 0.0]], loose: 0.002 }), color, line: 0.0012, under: 0.012, paper: { w: 64, h: 64 }, draw: () => {} });
// Plain cloth right up to the neck, under whatever is open in front.
const shirtFront = (B, color, draw) => ({ cut: shell(B, { top: top(B), hem: B.h(3.2), loose: [[3, 0.002, 0.002, -0.002], [6, 0.003, 0.003, -0.003]] }), color, under: 0.004, line: 0.0012, draw: draw ?? (() => {}) });
const pants = (B, o) => ({ cut: trousers(B, { top: B.h(3) + 0.02, hem: B.h(o.low ?? 0) + (o.hem ?? 0), size: o.size, loose: o.loose ?? 0.008, bump: o.bump }), color: o.color, under: 0.010, paper: { w: 384, h: 1024, long: 0.95 },
  draw: p => { p.strip(0, 0.035, shade(o.color, 0.12)); p.fold(0.42, 0.10, 0.15, -0.5, 0.012); p.fold(0.56, 0.12, 0.13, 0.35, 0.01); p.fold(0.08, 0.16, 0.12, 0.4, 0.012); p.bunch(0.50, 5, 0.09, 0.011); p.hang(0.24, 5, 0.22, 0.008); p.bunch(0.88, 6, 0.08, 0.012); p.line([[0.25, 0], [0.25, 1]], 0.0016); o.draw?.(p); } });
// The turned-down collar of a shirt or coat.
function lapel(B, { color, out = 0.030, drop = 0.045, gap = 0.035, draw, line, up = 0.018 }) {
  const y = top(B), [w, f, b] = B.wide(B.neck);
  return { cut: collar(B, { top: y + up, low: y - drop, rows: 9, from: v => 0.5 + gap * (0.35 + v), to: v => 1.5 - gap * (0.35 + v), shape: [[y - drop, w + out, f + out * 0.95, -b + out * 0.75, 0], [y - drop * 0.2, w + out * 0.66, f + out * 0.6, -b + out * 0.55, 0], [y + up * 0.7, w + 0.009, f + 0.010, -b + 0.010, 0], [y + up, w + 0.004, f + 0.006, -b + 0.005, 0]] }), color, inner: shade(color, 0.12), line: line ?? 0.0014, paper: { w: 256, h: 64 }, draw: draw ?? (() => {}) };
}
const bow = (B, { at: [x, y, z], size = 0.05, color, back = false, weigh = chest, tails = 0.09 }) => { const k = back ? -1 : 1, out = [0, 0, k];
  const wing = s => lump({ c: [x + s * size * 0.62, y, z + k * 0.004], w: size * 0.62, h: size * 0.42, d: size * 0.2, weigh, bump: (u, v) => 0 }), tail = s => band({ path: range(0, 1, 8).map(t => [[x + s * (0.006 + t * size * 0.55), y - t * tails, z + k * 0.004 * (1 - t)], out]), wide: t => size * (0.26 + t * 0.2), weigh, lift: 0.002, thick: 0.002 });
  return [{ cut: join([wing(1), wing(-1), lump({ c: [x, y, z + k * 0.010], w: size * 0.17, h: size * 0.2, d: size * 0.17, weigh })]), color, line: 0.0012, paper: { w: 128, h: 64 }, draw: p => { p.fold(0.42, 0.45, 0.02, 1.2, 0.003); p.fold(0.58, 0.45, 0.02, -1.2, 0.003); } }, { cut: join([tail(1), tail(-1)]), color: shade(color, 0.08), line: 0.0011 }]; };
const buttons = (B, on, list, color, r = 0.0065, weigh = B.top) => ({ cut: join(list.map(([u, y]) => { const [p, o] = on.surf(u, y), x = [o[2], 0, -o[0]]; return lump({ c: add(p, o, 0.004), w: r, h: r, d: r * 0.5, x, z: o, n: 10, m: 7, weigh }); })), color, line: 0.0008 });

// 1. At home: a thick cable-knit jumper, soft trousers, felt slippers.
function knit(B) {
  // 可以改：wool 是毛衣的顏色。其他幾套也一樣，顏色寫在各自函式的開頭。
  const wool = '#efe6d8', low = B.h(2.25);
  const body = shell(B, { top: top(B), hem: low, loose: [[2, 0.022, 0.018, -0.018], [3, 0.030, 0.022, -0.026], [4, 0.024, 0.014, -0.018], [5, 0.014, 0.012, -0.014], [6, 0.008, 0.010, -0.010]], bump: (u, v) => 0.0012 * Math.cos(u * TAU * 28), tuck: 0.012, n: 84 });
  const cable = (p, u, v0, v1) => { for (let i = 0, n = 13; i < n; i++) { const v = mix(v0, v1, i / n), d = (v1 - v0) / n, k = i % 2 ? 1 : -1; p.line([[u - 0.012 * k, v], [u + 0.012 * k, v + d]], 0.0065, shade(wool, 0.17)); p.line([[u - 0.012 * k, v], [u + 0.012 * k, v + d]], 0.0028, light(wool, 0.5)); } for (const s of [-1, 1]) p.line([[u + s * 0.019, v0], [u + s * 0.019, v1]], 0.0022, shade(wool, 0.2)); };
  return [
    ...as('top', { cut: body, color: wool, shade: [0.80, 0.74, 0.74], ink: 0x4a3c36, paper: { w: 1024, h: 768 }, draw: p => { p.rib(0.05, 0.90, 0.016, shade(wool, 0.045)); for (const u of [0.38, 0.5, 0.62, 0.12, 0.88, 0.0]) cable(p, u, 0.14, 0.90); p.fold(0.30, 0.42, 0.10, -0.7, 0.010); p.fold(0.70, 0.42, 0.10, 0.7, 0.010); p.bunch(0.80, 7, 0.09, 0.010); p.strip(0.905, 1, shade(wool, 0.05)); p.rib(0.905, 1, 0.011, shade(wool, 0.2)); p.line([[0, 0.905], [1, 0.905]], 0.002, shade(wool, 0.35)); } },
    { cut: sleeves(B, { to: 1.86, size: [[0, 0.018, 0.006], [0.6, 0.020, 0.008], [1.1, 0.024, 0.008], [1.55, 0.028, 0.008], [1.72, 0.016], [1.86, 0.012]] }), color: wool, shade: [0.80, 0.74, 0.74], ink: 0x4a3c36, paper: { w: 512, h: 1024 }, draw: p => { p.rib(0, 0.86, 0.016, shade(wool, 0.045)); cable(p, 0.25, 0.10, 0.86); p.bunch(0.52, 5, 0.07, 0.010); p.bunch(0.78, 6, 0.06, 0.010); p.strip(0.88, 1, shade(wool, 0.05)); p.rib(0.88, 1, 0.010, shade(wool, 0.2)); p.line([[0, 0.88], [1, 0.88]], 0.002, shade(wool, 0.35)); } },
    roll(B, wool, 0.026)),
    ...as('bottom', pants(B, { color: '#5a5560', size: [[-0.05, 0.020], [0.3, 0.020], [1, 0.022], [2, 0.012]], hem: 0.0, draw: p => { p.strip(0.93, 1, shade('#5a5560', 0.14)); p.rib(0.93, 1, 0.012); } })),
    ...as('shoes', slippers(B, { color: '#b98f74', sole: '#5d483b' })),
  ];
}
// A knitted collar that stands up and folds over.
function roll(B, color, high = 0.03, stand = 0.004) {
  const y = top(B), [w, f, b] = B.wide(B.neck);
  return { cut: collar(B, { top: y + high, low: y - 0.022, rows: 12, shape: [[y - 0.022, w + 0.020, f + 0.020, -b + 0.018, 0], [y, w + 0.013, f + 0.014, -b + 0.013, 0], [y + high * 0.6, w + 0.012 + stand, f + 0.013 + stand, -b + 0.012, 0], [y + high, w + 0.005 + stand, f + 0.008 + stand, -b + 0.006, 0]] }), color, shade: [0.80, 0.74, 0.74], line: 0.0013, ink: 0x4a3c36, paper: { w: 256, h: 64 }, draw: p => p.rib(0, 1, 0.010, shade(color, 0.16)) };
}

// 2. For the snow: a long wool coat, a wrapped scarf, dark trousers, laced boots.
function coat(B) {
  const wool = '#6f665f', warm = '#8f7fa3', hem = B.h(0.82), low = [[0.8, B.wide(B.h(2))[0] + 0.052, 0.150, 0.150], [2, B.wide(B.h(2))[0] + 0.030, B.wide(B.h(2))[1] + 0.028, -B.wide(B.h(2))[2] + 0.024]].map(([t, w, f, b]) => [t, w - B.wide(B.h(t))[0], f - B.wide(B.h(t))[1], -(b + B.wide(B.h(t))[2])]);
  const weigh = p => p[1] > B.waist + 0.02 ? B.top(p) : B.skirt(p), body = shell(B, { top: top(B), hem, rows: 44, n: 64, weigh, loose: [...low, [3, 0.022, 0.022, -0.020], [4, 0.020, 0.016, -0.018], [5, 0.016, 0.016, -0.016], [6, 0.010, 0.014, -0.012]], bump: waves(5, 0.004, 0.55) });
  const y = top(B), long = y - hem, v = h => (y - B.h(h)) / long;
  return [
    ...as('outer', { cut: body, color: wool, inner: '#3c3540', paper: { w: 1024, h: 1024 }, draw: p => { p.line([[0.555, 0.0], [0.555, 1]], 0.0028); p.line([[0.5, v(1.95)], [0.5, 1]], 0.0001); p.fold(0.30, v(4.4), 0.12, -0.6, 0.012); p.fold(0.70, v(4.4), 0.12, 0.6, 0.012); p.hang(v(2.4), 9, 0.36, 0.013); p.bunch(v(3), 6, 0.08, 0.010); for (const s of [-1, 1]) { p.line([[0.5 + s * 0.13, v(2.55)], [0.5 + s * 0.21, v(2.62)], [0.5 + s * 0.215, v(2.42)], [0.5 + s * 0.135, v(2.35)], [0.5 + s * 0.13, v(2.55)]], 0.0024); } p.line([[0, v(2.1)], [0.012, 1]], 0.002); p.line([[0, 0.985], [1, 0.985]], 0.0018, shade(wool, 0.4)); } },
    { cut: sleeves(B, { to: 1.88, size: [[0, 0.018, 0.004], [1, 0.020, 0.004], [1.88, 0.020]] }), color: wool, inner: '#3c3540', paper: { w: 256, h: 768 }, draw: p => { p.bunch(0.55, 5, 0.08, 0.011); p.bunch(0.80, 3, 0.06, 0.009); p.line([[0, 0.90], [1, 0.90]], 0.0024); p.dot(0.12, 0.93, 0.006, '#3a3030'); } },
    { ...lapel(B, { color: shade(wool, 0.12), out: 0.044, drop: 0.075, gap: 0.05 }) },
    buttons(B, body, [4.35, 3.7, 3.05, 2.4].flatMap(t => [[0.465, B.h(t)], [0.60, B.h(t)]]), '#3a3030', 0.0095, weigh)),
    ...as('neck', scarf(B, warm, light(warm, 0.55))),
    ...as('bottom', pants(B, { color: '#3b3740', low: 0.33, size: [[0, 0.003], [0.42, 0.004], [1, 0.012], [2, 0.006]] })),
    ...as('shoes', boots(B, { color: '#54433a', to: 0.42 })),
  ];
}
function scarf(B, color, stripe) {
  const y = top(B), [w, f, b] = B.wide(B.neck), R = 0.021, N = 40, ring = (dy, big, tip, seed) => { const pos = range(0, 1, N + 1).map(t => { const a = t * TAU; return { c: [Math.sin(a) * (w + big), y + dy + Math.cos(a) * -tip + 0.004 * Math.sin(a * 3 + seed), -Math.cos(a) * (-Math.cos(a) > 0 ? f + big : -b + big)], a }; }); return tube({ n: 14, weigh: neckline, rings: pos.map(({ c, a }) => ({ c, x: [Math.sin(a), 0, -Math.cos(a)], z: [0, 1, 0], w: R * 0.92, f: R * (1.05 + 0.12 * Math.sin(a * 5 + seed)), b: R * 1.05 })) }); };
  const on = shell(B, { top: y, hem: B.h(2.6), loose: [[2, 0.045, 0.045, -0.03], [4, 0.03, 0.036, -0.03], [5, 0.024, 0.034, -0.02], [6, 0.03, 0.040, -0.02]] });
  const draw = p => { p.figure(() => { p.g.fillStyle = stripe; for (let i = 0; i < 9; i++) p.g.fillRect(0, (i + 0.35) / 9 * p.h, p.w, p.h * 0.022); }); p.hang(0, 4, 0.1, 0.004); };
  return [{ cut: join([ring(-0.004, 0.022, 0.012, 1), ring(0.026, 0.014, 0.006, 4)]), color, line: 0.0015, paper: { w: 128, h: 1024 }, draw }, { cut: join([sewn(B, on, { path: [[0.545, y - 0.012], [0.555, B.h(4.6)], [0.56, B.h(3.3)]], wide: 0.074, lift: 0.004, thick: 0.004 }), sewn(B, on, { path: [[0.485, y - 0.012], [0.50, B.h(4.8)], [0.51, B.h(4.05)]], wide: 0.070, lift: 0.012, thick: 0.004 })]), color, line: 0.0014, paper: { w: 128, h: 512, long: 0.35, round: 0.075 }, draw: p => { p.strip(0.80, 0.84, stripe); p.strip(0.87, 0.89, stripe); for (let i = 0; i < 12; i++) p.post(i / 12, (i + 0.35) / 12, shade(color, 0.4), 0.95, 1); } }];
}

// 3. For the tatami room: a cotton yukata with butterflies, a wide sash with its bow at the back, white tabi and sandals.
function yukata(B) {
  const base = '#2f3a63', ink = '#dfe3f3', plum = '#c58aa8', sash = '#c9a75f', y = top(B), hem = B.h(0.06), H = B.wide(B.h(2)), weigh = p => p[1] > B.waist + 0.01 ? B.top(p) : B.skirt(p);
  const to = (t, w, f, b) => { const q = B.wide(B.h(t)); return [t, w - q[0], f - q[1], -(b + q[2])]; };
  const body = shell(B, { top: y, hem, rows: 52, n: 64, weigh, bump: waves(3, 0.003, 0.5), from: v => 0.5 + 0.175 * smoothstep(B.h(4.75), B.h(6), mix(y, hem, v)) ** 0.75, to: v => 1.5 - 0.175 * smoothstep(B.h(4.75), B.h(6), mix(y, hem, v)) ** 0.75, loose: [to(0, H[0] + 0.004, H[1] + 0.030, -H[2] + 0.020), to(1, H[0] + 0.010, H[1] + 0.022, -H[2] + 0.014), to(2, H[0] + 0.016, H[1] + 0.016, -H[2] + 0.014), [3, 0.020, 0.016, -0.020], [4, 0.014, 0.010, -0.012], [5, 0.012, 0.010, -0.012], [6, 0.006, 0.008, -0.010]] });
  const long = y - hem, v = h => (y - B.h(h)) / long;
  const wing = (g, c, d) => { g.fillStyle = c; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(s * 0.012, -0.030, s * 0.044, -0.030, s * 0.036, -0.004); g.bezierCurveTo(s * 0.030, 0.006, s * 0.012, 0.004, 0, 0); g.fill(); g.beginPath(); g.moveTo(0, 0.001); g.bezierCurveTo(s * 0.030, 0.004, s * 0.028, 0.026, s * 0.016, 0.026); g.bezierCurveTo(s * 0.008, 0.022, s * 0.002, 0.012, 0, 0.001); g.fill(); g.fillStyle = d; g.beginPath(); g.ellipse(s * 0.026, -0.013, 0.005, 0.004, 0, 0, 7); g.fill(); g.fillStyle = c; } g.fillRect(-0.0012, -0.010, 0.0024, 0.026); };
  const flutter = (p, n, a, b) => p.figure(() => p.scatter(n, a, b, (u, w, r, i) => p.stamp(u, w, g => wing(g, i % 3 ? ink : plum, base), (r() - 0.5) * 1.8, 0.75 + r() * 0.5)));
  const obi = shell(B, { top: B.h(3.72), hem: B.h(2.86), rows: 10, loose: [[2.8, 0.030, 0.026, -0.030], [3.3, 0.032, 0.027, -0.032], [4, 0.024, 0.018, -0.022]], weigh: B.trunk }), back = -(-B.wide(B.h(3.4))[2] + 0.044), oy = B.h(3.45), tr = p => [['spine', 0.7], ['chest', 0.3]];
  const loop = s => lump({ c: [s * 0.075, oy + 0.022, back - 0.006], w: 0.082, h: 0.043, d: 0.020, weigh: tr, x: [Math.cos(0.18 * s), Math.sin(0.18 * s), 0] });
  const fall = s => band({ path: range(0, 1, 8).map(t => [[s * (0.018 + 0.034 * t), oy + 0.01 - 0.17 * t, back - 0.012 - 0.006 * Math.sin(t * 3)], [0, 0, -1]]), wide: 0.066, weigh: tr, lift: 0.003, thick: 0.003 });
  // The neck is open in a narrow V: the robe, the white collar under it, and the skin.
  const open = (u, from, to) => h => u * smoothstep(B.h(to), B.h(from), h) ** 0.75, vee = open(0.175, 6, 4.75), white = open(0.135, 6, 5.1);
  const eri = (side, lift) => sewn(B, body, { path: [[side > 0 ? 0 : 1, y - 0.001], ...[5.98, 5.8, 5.5, 5.2, 4.9, 4.75].map(t => [0.5 - side * (vee(B.h(t)) + 0.012), B.h(t)]), [0.5 + side * 0.055, B.h(3.6)]], wide: 0.040, lift, thick: 0.002, steps: 60 });
  const inner = { cut: shell(B, { top: y + 0.008, hem: B.h(4.6), rows: 16, from: v => 0.5 + white(mix(y, B.h(4.6), v)), to: v => 1.5 - white(mix(y, B.h(4.6), v)), loose: [[4, 0.007, 0.006, -0.008], [6, 0.005, 0.007, -0.008]] }), color: '#f6f2ec', inner: '#e4ddd6', line: 0.0009, under: 0.003 }, neck = { skin: true, cut: shell(B, { top: y - 0.004, hem: B.h(4.7), rows: 12, loose: [[4, 0.001, 0.001, -0.001]] }), line: 0, under: 0.008 };
  const a = B.h(0), lift = B.foot.lift ?? Math.max(0, a - 0.085), sole = 0.022 + lift, { w, f, b } = B.foot;
  return [
    ...as('top', { cut: body, color: base, inner: '#20284a', paper: { w: 1024, h: 1536 }, draw: p => { flutter(p, 34, 0.12, 0.96); p.line([[0.60, v(3)], [0.585, 1]], 0.003, shade(base, 0.55)); p.fold(0.6, v(2.6), 0.5, 0.05, 0.014); p.hang(v(2.6), 6, 0.4, 0.012); p.fold(0.44, v(2.7), 0.22, -0.5, 0.012); p.line([[0, 0.99], [1, 0.99]], 0.002, light(base, 0.25)); } },
    { cut: sleeves(B, { to: 1.66, rows: 26, size: [[0, 0.018, 0.010], [0.5, 0.020, 0.030], [1, 0.022, 0.060], [1.4, 0.024, 0.100], [1.66, 0.024, 0.128]] }), color: base, inner: '#8b6f92', paper: { w: 512, h: 768 }, draw: p => { flutter(p, 9, 0.12, 0.92); p.bunch(0.35, 4, 0.10, 0.012); p.line([[0, 0.985], [1, 0.985]], 0.003, light(base, 0.3)); } },
    neck, inner, { skin: true, cut: sleeves(B, { to: 1.99, size: [[0, -0.012], [2, 0.0]] }), line: 0.0011, ink: 0x4a2f2c },
    { cut: eri(-1, 0.003), color: shade(base, 0.12), inner: shade(base, 0.2), line: 0.0013 }, { cut: eri(1, 0.0075), color: shade(base, 0.12), inner: shade(base, 0.2), line: 0.0013 },
    { cut: obi, color: sash, line: 0.0016, paper: { w: 1024, h: 128 }, draw: p => { p.check([{ step: 0.05, wide: 0.004, tone: '#a27f3c', way: 'round' }]); p.strip(0.44, 0.52, '#7c3f57'); p.strip(0.36, 0.38, '#e9d7a4'); p.strip(0.58, 0.60, '#e9d7a4'); p.fold(0.45, 0.2, 0.06, 1.3, 0.004); p.fold(0.7, 0.8, 0.06, 1.4, 0.004); } },
    { cut: join([fall(1), fall(-1)]), color: shade(sash, 0.1), line: 0.0014 }, { cut: join([loop(1), loop(-1), lump({ c: [0, oy + 0.020, back - 0.016], w: 0.026, h: 0.030, d: 0.018, weigh: tr })]), color: sash, line: 0.0014, paper: { w: 256, h: 128 }, draw: p => { for (let i = 0; i < 5; i++) p.fold(0.98 + i * 0.02, 0.3 + i * 0.08, 0.05, 1.3, 0.003); } }),
    ...as('shoes', { cut: shoes(B, { to: B.h(0.22), shape: [[0, w * 0.9, f - 0.006, b - 0.004], [sole, w * 0.92, f - 0.004, b - 0.004], [mix(sole, a, 0.45), w * 0.92, f * 0.78, b], [a, w * 0.82, f * 0.38, b * 0.88], [B.h(0.22), ...((q) => [q[0] + 0.004, q[2] + 0.004, q[3] + 0.004])(B.legSize(0.22))]] }), color: '#f3efe9', line: 0.0013, under: 0.004 },
    { cut: shoes(B, { to: sole, rows: 5, shape: [[0, w + 0.004, f + 0.006, b + 0.006], [sole - 0.002, w + 0.005, f + 0.007, b + 0.007], [sole, w - 0.004, f, b]] }), color: '#8a5a44', line: 0.0014 }),
  ];
}

// 4. For the night: cotton pyjamas with moons and stars, piping, soft slippers.
function pyjamas(B) {
  const base = '#a9b5d6', pale = '#f4efdc', edge = '#5a6592', y = top(B), hem = B.h(2.2);
  const moon = g => { g.fillStyle = pale; g.beginPath(); g.arc(0, 0, 0.013, 0.5, 5.0); g.quadraticCurveTo(-0.004, 0.0, 0.0114, 0.0062); g.fill(); }, star = g => { g.fillStyle = pale; g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.0042 : 0.010, a = i / 10 * TAU - Math.PI / 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); }, night = (p, n, a = 0.05, b = 0.95) => p.figure(() => p.scatter(n, a, b, (u, v, r, i) => { if (i % 5 === 4) p.dot(u, v, 0.0025, pale); else p.stamp(u, v, i % 3 ? star : moon, (r() - 0.5) * 0.9, 0.8 + r() * 0.4); }));
  const body = shell(B, { top: y, hem, loose: [[2, 0.024, 0.020, -0.020], [3, 0.028, 0.020, -0.026], [4, 0.020, 0.012, -0.016], [5, 0.014, 0.012, -0.014], [6, 0.006, 0.010, -0.010]], bump: waves(6, 0.003, 0.6) }), v = h => (y - B.h(h)) / (y - hem);
  return [
    ...as('top', { cut: body, color: base, inner: '#74809f', paper: { w: 1024, h: 768 }, draw: p => { night(p, 40, 0.08, 0.95); p.post(0.485, 0.515, base); p.line([[0.515, 0], [0.515, 1]], 0.0035, edge); p.line([[0, 0.985], [1, 0.985]], 0.004, edge); p.line([[0.58, v(4.55)], [0.68, v(4.55)], [0.68, v(3.9)], [0.58, v(3.9)], [0.58, v(4.55)]], 0.0016); p.line([[0.58, v(4.55)], [0.68, v(4.55)]], 0.004, edge); p.fold(0.30, v(4.3), 0.10, -0.7, 0.010); p.fold(0.72, v(3.6), 0.10, 0.7, 0.010); p.hang(0.62, 7, 0.14, 0.009); } },
    { cut: sleeves(B, { to: 1.84, size: [[0, 0.016, 0.006], [1, 0.020, 0.008], [1.84, 0.022]] }), color: base, inner: '#74809f', paper: { w: 384, h: 768 }, draw: p => { night(p, 13); p.bunch(0.55, 4, 0.07, 0.010); p.bunch(0.82, 4, 0.05, 0.008); p.line([[0, 0.93], [1, 0.93]], 0.004, edge); } },
    lapel(B, { color: light(base, 0.16), out: 0.034, drop: 0.050, gap: 0.045, draw: p => p.strip(0.90, 1, edge) }),
    buttons(B, body, [4.7, 4.0, 3.3, 2.6].map(t => [0.5, B.h(t)]), '#f7f3ea')),
    ...as('bottom', pants(B, { color: base, size: [[-0.1, 0.022], [1, 0.022], [2, 0.012]], hem: -0.012, draw: p => { night(p, 24, 0.08, 0.94); p.line([[0, 0.965], [1, 0.965]], 0.004, edge); } })),
    ...as('shoes', slippers(B, { color: '#f0ebe2', sole: '#a9a0a6', fluffy: true })),
  ];
}

// 5. For reading: an open cardigan over a blouse with a ribbon, a long pleated plaid skirt, tights and strap shoes.
function reading(B) {
  const wool = '#7d5a5c', blouse = '#f5f1ea', plaid = '#54525f', y = top(B), hem = B.h(0.42), H = B.wide(B.h(2)), up = B.h(3) + 0.03, U = B.wide(up), pleats = 22;
  const body = shell(B, { top: y - 0.004, hem: B.h(2.15), from: v => 0.5 + 0.035 + 0.055 * v, to: v => 1.5 - 0.035 - 0.055 * v, loose: [[2, 0.024, 0.026, -0.022], [3, 0.022, 0.020, -0.020], [4, 0.016, 0.012, -0.014], [5, 0.013, 0.012, -0.013], [6, 0.010, 0.012, -0.012]] });
  const full = shell(B, { top: y - 0.004, hem: B.h(2.15), rows: 4, loose: [[2, 0.024, 0.026, -0.022], [3, 0.022, 0.020, -0.020], [4, 0.016, 0.012, -0.014], [5, 0.013, 0.012, -0.013], [6, 0.010, 0.012, -0.012]] });
  const edge = s => sewn(B, full, { path: range(0, 1, 6).map(t => [0.5 + s * (0.035 + 0.055 * t), mix(y - 0.004, B.h(2.15), t)]), wide: 0.024, lift: 0.001, thick: 0.002 }), a = B.h(0), lift = B.foot.lift ?? Math.max(0, a - 0.078), sole = 0.020 + lift, { w, f, b } = B.foot, q = t => mix(sole, a, t);
  return [
    ...as('top', { cut: shell(B, { top: y, hem: B.h(2.9), loose: [[2.9, 0.006, 0.006, -0.006], [4, 0.008, 0.007, -0.008], [6, 0.004, 0.006, -0.006]] }), color: blouse, shade: [0.80, 0.78, 0.84], under: 0.004, paper: { w: 512, h: 512 }, draw: p => { for (const u of [0.45, 0.47, 0.53, 0.55]) p.line([[u, 0.03], [u, 1]], 0.0014, shade(blouse, 0.25)); for (let i = 0; i < 6; i++) p.dot(0.5, 0.14 + i * 0.15, 0.0035, '#d8cfc4', '#8b7f78'); } },
    { ...lapel(B, { color: blouse, out: 0.030, drop: 0.036, gap: 0.03 }), shade: [0.80, 0.78, 0.84] }),
    ...as('neck', bow(B, { at: [0, y - 0.030, B.wide(y - 0.030)[1] + 0.022], size: 0.046, color: '#8e3b4c' })),
    ...as('bottom', { cut: skirt(B, { top: up, hem, rows: 40, n: pleats * 6, flare: [[0.4, H[0] + 0.064, H[1] + 0.056, -H[2] + 0.070], [1.2, H[0] + 0.036, H[1] + 0.024, -H[2] + 0.036], [2, H[0] + 0.012, H[1] + 0.010, -H[2] + 0.010], [3, U[0] + 0.008, U[1] + 0.008, -U[2] + 0.008], [3.4, U[0] + 0.006, U[1] + 0.006, -U[2] + 0.006]], bump: (u, v) => { const k = (u * pleats) % 1; return (k < 0.78 ? k / 0.78 : (1 - k) / 0.22) * mix(0.002, 0.013, smoothstep(0.05, 0.9, v)); } }), color: plaid, inner: '#2f2d38', paper: { w: 1024, h: 1024 },
      draw: p => { const s = p.w / pleats; p.figure(() => { p.g.fillStyle = '#6f3f4d'; for (let i = 0; i < pleats; i++) { p.g.globalAlpha = 0.75; p.g.fillRect((i + 0.30) * s, 0, s * 0.22, p.h); } for (let i = 0; i < 9; i++) p.g.fillRect(0, (i + 0.4) * p.h / 9, p.w, p.h * 0.024); p.g.globalAlpha = 1; p.g.fillStyle = '#cbb894'; for (let i = 0; i < pleats; i++) p.g.fillRect((i + 0.62) * s, 0, 2, p.h); for (let i = 0; i < 9; i++) p.g.fillRect(0, (i + 0.72) * p.h / 9, p.w, 3); }); for (let i = 0; i < pleats; i++) { p.g.fillStyle = shade(plaid, 0.6); p.g.fillRect((i + 0.80) * s, p.h * 0.06, s * 0.17, p.h); } p.strip(0, 0.045, shade(plaid, 0.4)); } }),
    ...as('outer', { cut: body, color: wool, inner: shade(wool, 0.35), paper: { w: 1024, h: 768 }, draw: p => { p.rib(0, 0.92, 0.012, shade(wool, 0.06)); p.strip(0.92, 1, shade(wool, 0.1)); p.rib(0.92, 1, 0.010); p.fold(0.30, 0.42, 0.09, -0.7, 0.009); p.fold(0.72, 0.45, 0.09, 0.7, 0.009); p.hang(0.6, 6, 0.12, 0.008); } },
    { cut: sleeves(B, { to: 1.90, size: [[0, 0.014, 0.004], [1, 0.016, 0.004], [1.6, 0.019, 0.004], [1.76, 0.012], [1.90, 0.010]] }), color: wool, paper: { w: 384, h: 768 }, draw: p => { p.rib(0, 0.90, 0.012, shade(wool, 0.06)); p.bunch(0.54, 5, 0.07, 0.010); p.bunch(0.82, 4, 0.05, 0.008); p.strip(0.91, 1, shade(wool, 0.1)); p.rib(0.91, 1, 0.009); } },
    { cut: join([edge(1), edge(-1)]), color: shade(wool, 0.12), line: 0.0012 }, buttons(B, full, [4.4, 3.8, 3.2, 2.6].map((t, i) => [0.5 + 0.035 + 0.055 * (y - B.h(t)) / (y - B.h(2.15)), B.h(t)]), '#e2cfa6', 0.0062)),
    ...as('legs', tights(B, '#3a3440')),
    ...as('shoes', { cut: shoes(B, { to: a + 0.012, shape: [[0, w + 0.004, f + 0.004, b + 0.005], [sole, w + 0.004, f + 0.004, b + 0.005], [sole + 0.002, w, f, b], [q(0.45), w, f * 0.80, b], [q(0.72), w * 0.94, f * 0.50, b * 0.95], [a + 0.012, w * 0.86, f * 0.30, b * 0.86]] }), color: '#4c2f31', shade: [0.66, 0.6, 0.66], line: 0.0014, paper: { w: 256, h: 256 }, draw: p => { const at = h => (a + 0.012 - h) / (a + 0.012) * 0.62; p.strip(at(sole), 1, '#2b1f22'); p.post(0.36, 0.64, '#3a3440', at(q(0.95)), at(q(0.58))); p.strip(at(q(0.88)), at(q(0.74)), '#4c2f31'); p.dot(0.30, at(q(0.81)), 0.005, '#d9c08a'); p.dot(0.70, at(q(0.81)), 0.005, '#d9c08a'); } }),
  ];
}

// 6. For the kitchen: a checked shirt with rolled sleeves, a linen apron tied at the back, straight trousers, house shoes.
function apron(B) {
  const shirt = '#d9e0dc', linen = '#8c6f52', y = top(B), hem = B.h(2.3), weigh = p => p[1] > B.waist ? B.top(p) : B.skirt(p), loose = [[1.3, 0.020, 0.040, -0.010], [2, 0.020, 0.030, -0.018], [3, 0.020, 0.020, -0.018], [4, 0.016, 0.014, -0.014], [5, 0.012, 0.011, -0.012], [6, 0.006, 0.009, -0.009]];
  const checks = p => p.figure(() => { p.g.globalAlpha = 0.55; p.check([{ step: 0.032, wide: 0.012, tone: '#8fa9a4' }]); p.g.globalAlpha = 0.8; p.check([{ step: 0.032, wide: 0.0018, tone: '#b4705c', off: 0.02 }]); p.g.globalAlpha = 1; });
  const body = shell(B, { top: y, hem, loose: loose.slice(1), bump: waves(6, 0.002, 0.7) }), bib = B.h(4.45), low = B.h(1.25), over = loose.map(([t, e, g, h]) => [t, e + 0.006, g + 0.007, h - 0.006]), wide = h => h > B.h(3.1) ? mix(0.18, 0.105, smoothstep(B.h(3.1), bib, h)) : mix(0.18, 0.235, smoothstep(B.h(3.1), B.h(2.6), h));
  const cloth = shell(B, { top: bib, hem: low, rows: 34, n: 48, loose: over, weigh, from: v => 0.5 - wide(mix(bib, low, v)), to: v => 0.5 + wide(mix(bib, low, v)) }), on = shell(B, { top: y, hem: low, rows: 4, loose: over }), v = h => (bib - B.h(h)) / (bib - low), back = B.wide(B.h(3))[2] - 0.034;
  return [
    ...as('top', { cut: body, color: shirt, shade: [0.78, 0.78, 0.84], paper: { w: 1024, h: 768 }, draw: p => { checks(p); p.fold(0.28, 0.42, 0.10, -0.7, 0.009); p.fold(0.74, 0.42, 0.10, 0.7, 0.009); p.hang(0.6, 6, 0.12, 0.008); p.line([[0.515, 0], [0.515, 1]], 0.002); } },
    { cut: sleeves(B, { to: 1.34, size: [[0, 0.014, 0.004], [1, 0.018, 0.005], [1.12, 0.020, 0.003], [1.16, 0.026, 0.002], [1.34, 0.022, 0.002]] }), color: shirt, shade: [0.78, 0.78, 0.84], paper: { w: 384, h: 512 }, draw: p => { checks(p); p.bunch(0.60, 4, 0.06, 0.009); p.strip(0.845, 1, light(shirt, 0.3)); p.line([[0, 0.845], [1, 0.845]], 0.0024); p.line([[0, 0.925], [1, 0.925]], 0.0014); } },
    { skin: true, cut: sleeves(B, { to: 1.99, size: [[0, -0.010], [2, 0.0]] }), line: 0.0011, ink: 0x4a2f2c },
    lapel(B, { color: light(shirt, 0.35), out: 0.032, drop: 0.044, gap: 0.035, draw: checks })),
    ...as('outer', { cut: cloth, color: linen, inner: shade(linen, 0.3), paper: { w: 768, h: 1024 }, draw: p => { p.hang(v(2.7), 5, 0.26, 0.010); p.line([[0.5 - 0.10, v(2.55)], [0.5 + 0.10, v(2.55)], [0.5 + 0.10, v(1.95)], [0.5 - 0.10, v(1.95)], [0.5 - 0.10, v(2.55)]], 0.0022); p.line([[0.5, v(2.55)], [0.5, v(1.95)]], 0.0016); p.line([[0.3, 0.012], [0.7, 0.012]], 0.002, light(linen, 0.35)); p.line([[0.2, 0.985], [0.8, 0.985]], 0.002, light(linen, 0.35)); p.stamp(0.5, v(4.0), g => { g.strokeStyle = '#f0e4cf'; g.lineWidth = 0.0028; g.beginPath(); g.arc(0, 0.004, 0.016, 0.15, 3.0); g.closePath(); g.stroke(); for (const x of [-0.007, 0, 0.007]) { g.beginPath(); g.moveTo(x, -0.004); g.quadraticCurveTo(x + 0.004, -0.010, x, -0.016); g.stroke(); } }); } },
    { cut: join([1, -1].map(s => sewn(B, on, { path: [[0.5 + s * 0.095, bib + 0.004], [0.5 + s * 0.105, B.h(5.0)], [0.5 + s * 0.15, B.h(5.45)], [0.5 + s * 0.235, B.h(5.6)], [0.5 + s * 0.32, B.h(5.45)], [0.5 + s * 0.43, B.h(4.6)], [0.5 + s * 0.52, B.h(3.15)]], wide: 0.026, lift: 0.004, thick: 0.001, steps: 50 }))), color: shade(linen, 0.12), line: 0.0012 },
    { cut: join([1, -1].map(s => sewn(B, on, { path: [[0.5 + s * 0.20, B.h(3.02)], [0.5 + s * 0.35, B.h(3.02)], [0.5 + s * 0.5, B.h(3.05)]], wide: 0.024, lift: 0.004, thick: 0.001 }))), color: shade(linen, 0.12), line: 0.0012 },
    ...bow(B, { at: [0, B.h(3.05), back], size: 0.058, color: linen, back: true, weigh: () => [['spine', 0.6], ['hips', 0.4]], tails: 0.15 })),
    ...as('bottom', pants(B, { color: '#4a5364', size: [[-0.1, 0.014], [1, 0.014], [2, 0.008]], hem: -0.004 })),
    ...as('shoes', slippers(B, { color: '#5c6a62', sole: '#cdbfa8' })),
  ];
}

// Small things from Andrew's pictures: a thin headband with two feelers, a plain choker, and the gown's heels with lacing round a bare ankle.
async function butterfly(B) {
  const black = '#2a2730', weigh = () => [['head', 1]], [x0, y0, z0] = B.J('head'), [high, half, wide = half * 1.1] = B.skull, mid = high * 0.42, W = wide + 0.002, H = high - mid + 0.003;
  const arc = a => [[x0 + Math.sin(a) * W, y0 + mid + Math.cos(a) * H, z0 - 0.004 + 0.012 * Math.cos(a)], unit([Math.sin(a) / W, Math.cos(a) / H, 0])], hoop = band({ path: range(-1.72, 1.72, 48).map(arc), wide: t => 0.013 - 0.007 * Math.abs(t * 2 - 1) ** 3, lift: 0.001, thick: 0.004, weigh });
  // Up and to the side, then forward, thinner to the tip.
  const feeler = s => { const [[px, py, pz]] = arc(0.13 * s), at = t => [px + s * (0.012 * t + 0.078 * t * t), py + 0.085 * Math.sin(t * 1.9), pz + 0.020 * t + 0.070 * t * t]; return tube({ n: 8, weigh, rings: range(0, 1, 16).map(t => { const way = unit(sub(at(Math.min(1, t + 0.02)), at(t - 0.02))), z = unit([-way[2], 0, way[0]]), x = [way[1] * z[2] - way[2] * z[1], way[2] * z[0] - way[0] * z[2], way[0] * z[1] - way[1] * z[0]], r = 0.0026 - 0.0018 * t; return { c: at(t), x, z, w: r, f: r, b: r, p: 2 }; }) }); };
  const T = B.throat ?? B.wide(B.neck).map(v => v * 0.75), y = B.neck + 0.030, choker = collar(B, { top: y + 0.0085, low: y - 0.0085, rows: 4, shape: [[y - 0.01, T[0] + 0.003, T[1] + 0.003, -T[2] + 0.003, 0], [y + 0.01, T[0] + 0.0025, T[1] + 0.0025, -T[2] + 0.0025, 0]], weigh: () => [['neck', 0.8], ['chest', 0.2]] });
  const a = B.J('footL'), kn = B.J('lowerLegL'), up = B.h(0.36), low = a[1] + 0.004, { w, f, b } = B.foot;
  const lace = (side, path, wide = 0.0085) => band({ path: path.map(([u, y]) => { const k = (y - a[1]) / (kn[1] - a[1]), [o, i, g, h] = B.legSize(Math.max(0, k)), s = Math.sin(u), c = Math.cos(u); return [[(mix(a[0], kn[0], k) + s * ((s > 0 ? o : i) + 0.002)) * side, y, mix(a[2], kn[2], k) + c * ((c > 0 ? g : h) + 0.002)], unit([s * side, 0, c])]; }), wide, lift: 0.001, thick: 0.0015, weigh: B.footWeigh(side) });
  const laces = join([1, -1].flatMap(s => [lace(s, range(0, TAU, 33).map(u => [u, up]), 0.011), ...[0, Math.PI].flatMap(turn => [1, -1].map(d => lace(s, range(-1, 1, 25).map(t => [turn + d * t * 1.45, mix(low, up, (t + 1) / 2)]))))]));
  const skin = { skin: true, line: 0.0011, ink: 0x4a2f2c, under: 0.003, cut: shoes(B, { to: B.h(0.45), shape: [[0.004, w * 0.80, f - 0.014, b - 0.010], [a[1] * 0.45, w * 0.80, f * 0.70, b - 0.008], [a[1], w * 0.72, f * 0.34, b * 0.80], ...[0.12, 0.45].map(t => { const l = B.legSize(t); return [B.h(t), Math.max(l[0], l[1]) - 0.001, l[2] - 0.001, l[3] - 0.001]; })] }) };
  const pumps = await refit({ who: 'lotus', art: 'lotus/', bones: 'lotus/six/her-gown', pieces: ['lotus/six/gown'], pick: p => (p.name === 'satin' || p.name === 'silver') && (b => /^(foot|toe)/.test(b)), slot: () => 'shoes' }, B);
  return [...as('head', { cut: hoop, color: black, line: 0.0008 }, { cut: join([feeler(1), feeler(-1)]), color: black, line: 0 }), ...as('neck', { cut: choker, color: black, line: 0.0009 }), ...as('shoes', skin, { cut: laces, color: black, line: 0 }), ...pumps];
}

// Modelled outfits, altered to fit whoever wears them ----------------------------------------------------------------------
// slot(part, bone, y, set, x): where each loose piece of a part goes, by the bone most of it hangs on and where its middle is.
const low = (bone, y, hips = 0.88) => /^(foot|toe)/.test(bone) ? 'shoes' : /^(upperLeg|lowerLeg|skirt)/.test(bone) || bone === 'hips' && y < hips ? 'bottom' : null;
const side = (slot, x) => slot + (x > 0 ? 'L' : 'R');
const HEAD = new Set(['face', 'ear', 'hair', 'inner', 'slit', 'flow', 'skin']), arms = /^(hand|lowerArm|upperArm)/, body = b => !/^(head|hair|ahoge)/.test(b);
const jacket = B => refit({ who: 'wander', art: 'wander/', bones: 'wander/wander', pieces: ['wander/wander'], pick: p => !HEAD.has(p.name) && (p.name === 'neck' ? { skin: true, test: (b, x, y) => y < 1.415 } : p.name === 'flat' ? (b, x, y) => body(b) && y < 1.446 : true),
  slot: (n, b, y) => n === 'gloss' ? 'neck' : n === 'neck' || n === 'shirt' ? 'top' : n === 'leg' || n === 'plain' ? 'bottom' : low(b, y) ?? 'outer' }, B);
const uniform = B => refit({ who: 'lotus', art: 'lotus/', bones: 'lotus/six/her', pieces: ['lotus/six/uniform'], pick: p => p.name === 'skin' ? { skin: true, test: b => !arms.test(b) } : true,
  slot: (n, b, y) => n === 'skin' ? 'skin' : n === 'bow' ? 'neck' : n === 'sock' || /^lowerLeg/.test(b) || n !== 'skirt' && y > 0.35 && y < 0.68 ? 'legs' : n === 'skirt' ? 'bottom' : low(b, y, 0.986) ?? 'top' }, B);
// Metachan has wings already, and one pair of them is enough. The gloves cover the hands of whoever wears them, see `gloves` below.
const gown = B => refit({ who: 'lotus', art: 'lotus/', bones: 'lotus/six/her-gown', pieces: ['lotus/six/gown'], carry: B.winged ? undefined : /^(wing|tail)[LR]$/, pick: p => p.name === 'wing' ? !B.winged : p.name === 'satin' ? b => !/^hand/.test(b) : !B.winged || p.name !== 'stroke' || (b => !/^(wing|tail)/.test(b)),
  slot: (n, b, y, set, x) => /^(wing|tail)/.test(b) ? 'back' : b === 'head' ? 'head' : /^(hand|lowerArm)/.test(b) ? side('hand', x) : /^lowerLeg/.test(b) ? 'shoes' : ['silver', 'drape', 'under'].includes(n) && b === 'hips' ? 'bottom' : low(b, y, 1.027) ?? 'top' }, B);
const dress = B => refit({ who: 'metachan', art: 'metachan/', bones: 'metachan/base', pieces: ['metachan/dress'], drape: 0.03, pick: p => p.name === 'skin' ? 'skin' : true,
  slot: (n, b, y) => n === 'skin' || /^lowerLeg/.test(b) ? 'shoes' : n === 'skirt' ? 'bottom' : low(b, y, 1.0) ?? 'top' }, B);
// Off the shoulder on Daisy; everyone else wears a black top and leggings under it.
const hoodie = async B => [...as('top', { cut: shell(B, { top: top(B) - 0.004, hem: B.h(2.2), loose: [[2, 0.003, 0.003, -0.003], [6, 0.003, 0.004, -0.003]] }), color: '#2b2530', under: 0.006, line: 0.0012 }, roll(B, '#2b2530', 0.016, 0)), ...as('legs', tights(B, '#2b2530')), ...await refit({ who: 'daisy', art: 'daisy-home/', bones: 'daisy-home/base', pieces: ['daisy-home/hoodie', 'daisy-home/legwear', 'daisy-home/boots'], sleeve: ['sleeve', 'rib'], pick: p => p.name === 'lace' ? (b, x, y) => y < 0.5 : true,
  slot: (n, b, y, set, x) => set === 1 ? side('leg', x) : set === 2 ? 'shoes' : 'outer' }, B)];

// The closet, in the order of the menu. slots: the names of its pieces, by slot. also: other slots that a piece fills. room: how far hair keeps off beyond the body. moves: what makes bones of its own move, given { bones, at }: { update(dt, folded, calm) }. gloves: their colour, drawn over the wearer's own hands.
// 服裝清單，順序就是選單上的順序。zh 是名字，slots 是這套有哪些單件。改名字時，src/words/en.js 裏的中文要一起改。
export const OUTFITS = {
  jacket: { zh: '機能外套', slots: { neck: '耳罩耳機', outer: '機能外套', top: '條紋背心', bottom: '工裝褲', shoes: '厚底球鞋' }, shape: { outer: { hem: 1.86, arm: true }, top: { hem: 1.79 }, bottom: { hem: 0.08, legs: true } }, room: 0.030, make: jacket },
  hoodie: { zh: '長版連帽外套', slots: { outer: '長版連帽外套', top: '黑色內搭', legs: '黑色褲襪', legL: '綁帶與護膝', legR: '綁帶、護膝與網襪', shoes: '厚底短靴' }, shape: { outer: { hem: 0.11, arm: true }, top: { hem: 2.2 }, legs: { hem: -0.28, legs: true } }, room: 0.030, make: hoodie },
  uniform: { zh: '校服', slots: { neck: '藍色蝴蝶結', top: '西裝外套與襯衫', bottom: '百褶裙', legs: '及膝襪', shoes: '樂福鞋' }, shape: { top: { hem: 2.17, arm: true }, bottom: { hem: 1.52 }, legs: { sock: 1 } }, room: 0, make: uniform },
  gown: { zh: '燕尾蝶禮服', slots: { head: '觸角髮箍', top: '蝴蝶馬甲', bottom: '燕尾長裙', shoes: '蝴蝶高跟鞋', handL: '黑色長手套', handR: '黑色長手套', back: '蝴蝶翅膀' }, shape: { top: { hem: 2.71 }, bottom: { hem: -0.8 } }, room: 0.010, gloves: '#2c2a30', moves: fig => fig.bones.wingL && createWings(fig), make: gown },
  dress: { zh: '白裙與短披肩', slots: { top: '白色短披肩', bottom: '白色長裙', shoes: '金邊涼鞋' }, shape: { top: { hem: 2.14 }, bottom: { hem: 0.06 } }, room: 0.036, make: dress },
  knit: { zh: '居家毛衣', slots: { top: '粗針毛衣', bottom: '居家長褲', shoes: '毛氈拖鞋' }, shape: { top: { hem: 2.24, arm: true }, bottom: { hem: 0, legs: true } }, room: 0.016, make: knit },
  coat: { zh: '冬日大衣', slots: { neck: '紫色圍巾', outer: '羊毛大衣', bottom: '窄管褲', shoes: '綁帶長靴' }, shape: { outer: { hem: 0.82, arm: true }, bottom: { hem: 0.33, legs: true } }, room: 0.026, make: coat },
  yukata: { zh: '蝶紋浴衣', slots: { top: '蝶紋浴衣', shoes: '足袋與草履' }, also: { top: ['bottom'] }, shape: { top: { hem: 0.06, arm: true } }, room: 0.012, make: yukata },
  pyjamas: { zh: '星月睡衣', slots: { top: '星月睡衣', bottom: '星月睡褲', shoes: '毛毛拖鞋' }, shape: { top: { hem: 2.2, arm: true }, bottom: { hem: -0.17, legs: true } }, room: 0.014, make: pyjamas },
  reading: { zh: '開襟衫與長裙', slots: { neck: '酒紅領結', outer: '開襟衫', top: '白襯衫', bottom: '格紋長裙', legs: '深色褲襪', shoes: '瑪莉珍鞋' }, shape: { outer: { hem: 2.13, arm: true }, top: { hem: 2.9 }, bottom: { hem: 0.42 }, legs: { hem: -0.28, legs: true } }, room: 0.018, make: reading },
  apron: { zh: '廚房圍裙', slots: { outer: '亞麻圍裙', top: '格子襯衫', bottom: '牛仔褲', shoes: '室內鞋' }, shape: { outer: { hem: 1.25 }, top: { hem: 2.3, arm: true }, bottom: { hem: -0.06, legs: true } }, room: 0.018, make: apron },
  // Not a whole outfit: single pieces only.
  butterfly: { zh: '蝴蝶配件', single: true, slots: { head: '觸角細髮箍', neck: '黑色頸圈', shoes: '綁帶蝴蝶高跟鞋' }, make: butterfly },
};
