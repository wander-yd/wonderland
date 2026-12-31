// Wander 的臉拆成可以動的形狀：眼皮、眼珠、眉毛、嘴巴。
// Wander's face as shapes that move: lids, irises, brows and mouth, traced from his own pictures (src/wander/face.webp and shut.webp), in points of that picture.
// At rest it looks like face.webp. Only the skin comes from a picture: src/maker/faces/wander/blank.webp, his face without eyes and mouth.
//
//   paint(g, skin, s)       draws the whole face on a canvas of SIZE, or on a smaller one whose context is scaled to it. s: see REST in face.js. skin may be smaller too
//
//   paintOver(g, s)         only brows and eyes, without a face behind them, for the layer above the hair: the rows BAND of the picture, at the scale OVER
//   eyesMoved(a, b, least)   whether brows, eyes or cheeks differ between two faces by more than that
//
// The eye and the brow are written down once, for the left of the picture (his right), and mirrored.
import { clamp, mix } from '../maths.js';

export const SIZE = [1024, 1223], SKIN = 'maker/faces/wander/blank.webp', BAND = [270, 660], OVER = 0.5;
const MID = 512, N = 88;

// Curves as [x, y, ...]; at(curve, share) reads them evenly along x, smoothly between the points.
function curve(flat) {
  const P = []; for (let i = 0; i < flat.length; i += 2) P.push([flat[i], flat[i + 1]]); const n = P.length, k = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); });
  const y = x => { let i = 0; while (i < n - 2 && x > P[i + 1][0]) i++; const [x0, y0] = P[i], [x1, y1] = P[i + 1], h = x1 - x0, t = Math.min(1, Math.max(0, (x - x0) / h)), u = 1 - t; return y0 * u * u * (1 + 2 * t) + k[i] * h * t * u * u + y1 * t * t * (3 - 2 * t) - k[i + 1] * h * t * t * u; };
  return Array.from({ length: N + 1 }, (_, i) => { const x = P[0][0] + (P[n - 1][0] - P[0][0]) * i / N; return [x, y(x)]; });
}
const OPEN = {
  top: curve([110, 545.5, 126, 539.6, 142, 531.7, 158, 522.7, 174, 513.6, 190, 505, 206, 497.6, 222, 491.4, 238, 486.6, 254, 482.7, 270, 480, 286, 478.8, 302, 478.6, 318, 479.7, 334, 481.7, 350, 484.9, 366, 489.9, 382, 496.8, 398, 505.8, 414, 518.5, 429, 534.5]),
  low: curve([110, 545.5, 118, 547, 126, 550.3, 134, 555.2, 142, 560.2, 150, 564.4, 158, 567.6, 166, 566.2, 174, 547.6, 182, 534.8, 190, 528.3, 206, 521.8, 222, 518.4, 238, 515.4, 254, 512.8, 270, 511, 286, 509.3, 302, 508.3, 318, 507.8, 334, 508, 350, 509.5, 366, 513.1, 382, 517.5, 398, 523.2, 414, 529.1, 429, 534.5]),
}, SHUT = {
  top: curve([114, 550, 128, 555.6, 144, 562.4, 160, 569, 176, 575.9, 192, 582.1, 208, 587.4, 224, 591.6, 240, 594.2, 256, 595.7, 272, 596, 288, 595.9, 304, 594.8, 320, 592.7, 336, 589.9, 352, 586, 368, 581.5, 384, 575.8, 400, 569, 416, 561.3, 424.5, 557]),
  low: curve([114, 552.5, 128, 561.3, 144, 572.1, 160, 582.2, 176, 590.2, 192, 597.1, 208, 602.6, 224, 606.5, 240, 608.7, 256, 610.1, 272, 610.2, 288, 609.6, 304, 608.1, 320, 605.8, 336, 602.5, 352, 598, 368, 592.6, 384, 585.8, 400, 577.2, 416, 567.1, 424.5, 560.5]),
};
const FOLD = curve([161, 495.5, 170, 488.4, 184, 479.9, 198, 473.2, 212, 467.9, 226, 463.4, 240, 459.8, 254, 456.8, 268, 454, 282, 451.8, 296, 449.9, 310, 448.5, 324, 447.9, 338, 448.2, 352, 449.5, 366, 452.2, 380, 456.9, 394, 464.6, 408, 477.8, 417, 492]);
const FOLDED = curve([115, 519.5, 128, 525.3, 142, 532, 156, 538.3, 170, 544.3, 184, 549.6, 198, 554, 212, 557.1, 226, 559.3, 240, 560.4, 268, 560.7, 310, 560.1, 324, 559.3, 338, 557.7, 352, 555.2, 366, 551.7, 380, 547.4, 394, 542.1, 408, 535.7, 425, 526.5]);
const UNDER = curve([170, 566, 176, 578, 184, 589.5, 196, 598.5, 208, 604, 220, 608, 232, 611, 244, 613, 256, 614, 268, 614, 280, 613, 292, 610.8, 304, 607.5, 316, 603.5, 328, 599.5, 340, 595.3, 352, 591, 364, 586.7, 376, 582, 386, 578]);
const BROW = {
  top: curve([72, 391.5, 86, 383.9, 100, 377.7, 128, 367.5, 156, 360.2, 184, 355.2, 212, 352.6, 240, 352, 268, 353.8, 296, 356.9, 324, 361.2, 352, 366.9, 380, 373.9, 408, 382.4, 435, 392.5]),
  low: curve([72, 391.5, 86, 389.1, 100, 386.4, 128, 382.4, 156, 379.2, 184, 377.3, 212, 376.4, 240, 376.7, 268, 378.4, 296, 381.8, 324, 387.6, 352, 394, 380, 398.8, 394, 399.7, 408, 398.9, 422, 396.2, 435, 392.5]),
};
const LIPS = {
  top: curve([440, 952.5, 444, 949.3, 450, 946, 456, 943.5, 462, 941.9, 468, 941.6, 480, 942.3, 492, 943.5, 510, 944.6, 528, 944.9, 546, 945.3, 558, 946.5, 570, 949.5, 582, 953.6, 586, 955.2]),
  low: curve([440, 955.5, 444, 955.8, 450, 953.2, 462, 950.7, 474, 948.7, 486, 947.6, 498, 947.9, 510, 948.5, 528, 949.5, 546, 951.3, 558, 954.2, 570, 955.6, 582, 957.8, 586, 957.6]),
};
const LASHES = [[157, 575, 143, 591.5], [202, 592, 192.5, 611], [254, 601, 251, 621.5], [311, 601, 316, 620], [363, 590, 372.5, 605]], SMALL = [[192.5, 597, 180, 605.5], [216, 606.5, 207, 618.5], [251.5, 613.5, 245, 625.5], [281.5, 612.5, 283.5, 623.5]];
const RAYS = [[237.5, 566, 225, 590], [247.5, 566, 237.5, 595], [256.5, 568.5, 252.5, 597.5], [267, 572.5, 267, 596], [278.5, 568.5, 281.5, 597.5], [287.5, 566, 296, 595], [297.5, 566, 309, 590]];

const soft = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const between = (a, b, k) => a.map((p, i) => [mix(p[0], b[i][0], k), mix(p[1], b[i][1], k)]);
const along = (g, list, first = true) => { for (const [x, y] of list) { if (first) g.moveTo(x, y); else g.lineTo(x, y); first = false; } };
const area = (g, top, low, color) => { g.beginPath(); along(g, top); along(g, [...low].reverse(), false); g.closePath(); if (color) { g.fillStyle = color; g.fill(); } };
// A line that is thin at its ends.
function stroke(g, list, wide, color, ends = 0.25) { const w = i => wide / 2 * (ends + (1 - ends) * Math.sin(Math.PI * i / (list.length - 1)) ** 0.7); area(g, list.map(([x, y], i) => [x, y - w(i)]), list.map(([x, y], i) => [x, y + w(i)]), color); }
const spike = (g, [x, y, a, b], wide, color) => { const d = Math.hypot(a - x, b - y), u = (b - y) / d * wide / 2, v = -(a - x) / d * wide / 2; g.beginPath(); g.moveTo(x - u, y - v); g.lineTo(x + u, y + v); g.lineTo(a, b); g.closePath(); g.fillStyle = color; g.fill(); };
const shares = (g, kind, at, stops) => { const f = kind === 'line' ? g.createLinearGradient(...at) : g.createRadialGradient(...at); for (const [k, c] of stops) f.addColorStop(k, c); return f; };

// Eyes shut by laughing: an arch instead of a bow.
const LAUGH = { top: SHUT.top.map(([x], i) => [x, 584 - 44 * Math.sin(Math.PI * i / N) ** 0.85]), low: SHUT.top.map(([x], i) => [x, 586 - 44 * Math.sin(Math.PI * i / N) ** 0.85 + 15 * Math.sin(Math.PI * i / N) ** 0.6]) };
// shut: 0 open, 1 closed, below 0 wider than usual. happy: how much shut eyes laugh. squint: the lower lid comes up. slant: the inner end of the upper lid goes down, or up below 0. iris: its size.
// x, y: where the iris goes, in points of this eye. glint: where the light sits. gx, gy: how far it sways from there. shine: a larger light and a second one.
// over: without the white and the shadow on it.
function eye(g, { shut, squint, x, y, glint, happy, iris, slant, gx, gy, shine }, over) {
  const k = clamp(shut, 0, 1), wide = Math.min(0, shut) * 46, lift = i => wide * Math.sin(Math.PI * i / N) ** 1.4, up = l => l.map(([a, b], i) => [a, b + lift(i) + slant * (1 - k) * 34 * (i / N - 0.42)]), closed = happy > 0 ? { top: between(SHUT.top, LAUGH.top, happy), low: between(SHUT.low, LAUGH.low, happy) } : SHUT;
  const top = up(between(OPEN.top, closed.top, k)), low = up(between(OPEN.low, closed.low, k)), under = UNDER.map(([a, b], i) => [a, b - squint * 15 * Math.sin(Math.PI * i / N)]), middle = top.map(([a, b], i) => [a, (b + low[i][1]) / 2]);
  if (k < 0.985) {
    g.save(); g.beginPath(); along(g, under); g.bezierCurveTo(400, 566, 406, 548, 400, 524); g.lineTo(400, 430); g.lineTo(170, 430); g.closePath(); g.clip();
    g.beginPath(); along(g, middle); g.lineTo(440, 700); g.lineTo(100, 700); g.closePath(); g.clip();
    if (!over) { g.fillStyle = '#f2ece7'; g.fillRect(100, 430, 340, 220); }
    g.save(); g.translate(x, y); g.translate(267.3, 549); g.scale(iris, iris); g.translate(-267.3, -549);
    g.beginPath(); g.arc(267.3, 549, 63.5, 0, 7); g.fillStyle = shares(g, 'line', [0, 485, 0, 613], [[0, '#4e5050'], [0.273, '#505252'], [0.336, '#585856'], [0.4, '#6f6868'], [0.46, '#817573'], [0.523, '#897a75'], [0.6, '#8f807a'], [0.8, '#a5938d'], [0.95, '#bfaca4'], [1, '#bfaca4']]); g.fill();
    for (const r of RAYS) spike(g, r, 3.6, 'rgba(98,83,79,.8)');
    g.save(); g.translate(267, 548); g.scale(0.67, 1); g.beginPath(); g.arc(0, 0, 27, 0, 7); g.fillStyle = shares(g, 'round', [0, 0, 0, 0, 0, 27], [[0, '#352b2f'], [0.86, '#352b2f'], [1, 'rgba(53,43,47,0)']]); g.fill(); g.restore();
    g.beginPath(); g.arc(267.3, 549, 60.4, 0, 7); g.lineWidth = 6.6; g.strokeStyle = '#3d3334'; g.stroke(); g.restore();
    // The lid's shadow, on the white and on the iris: full close to it, then fading.
    if (!over) for (let i = 0; i < 12; i++) { g.beginPath(); along(g, low.map(([a, b]) => [a, b + 17 + i * 1.7])); g.lineTo(440, 430); g.lineTo(100, 430); g.closePath(); g.fillStyle = 'rgba(77,32,35,.0242)'; g.fill(); }
    g.beginPath(); g.ellipse(267.5 + glint + x * 0.7 + gx, 524.5 + y * 0.7 + gy, 9 + shine * 5, 10.2 + shine * 6, 0, 0, 7); g.fillStyle = '#fff'; g.fill();
    if (shine > 0.02) { g.globalAlpha = Math.min(1, shine); g.beginPath(); g.ellipse(267.5 - glint * 4 + x * 0.8 - gx * 0.8, 578 + y * 0.8 - gy, 6 * shine, 6 * shine, 0, 0, 7); g.fill(); g.globalAlpha = 1; }
    g.restore();
    const seen = 1 - soft(k, 0.55, 0.97); g.globalAlpha = seen; stroke(g, under.slice(3), 3.6, '#98776b'); g.globalAlpha = seen; for (const l of SMALL) spike(g, l, 5, '#5f5048'); g.globalAlpha = 1;
  }
  g.globalAlpha = mix(1, 0.55, k); stroke(g, between(FOLD, FOLDED, soft(k, 0, 1)).map(([a, b], i) => [a, b + lift(i) * 0.6]), 4.6, '#95726a', 0.35); g.globalAlpha = 1;
  if (k > 0.5 && happy < 0.9) { g.globalAlpha = soft(k, 0.6, 1) * (1 - happy); for (const l of LASHES) spike(g, l, 7, '#30262a'); g.globalAlpha = 1; }
  area(g, top, low, '#251b1c');
  if (k < 0.6) { g.save(); area(g, top, low); g.clip(); g.globalAlpha = 1 - k / 0.6; g.fillStyle = shares(g, 'line', [0, 538, 0, 556], [[0, 'rgba(60,40,36,0)'], [1, 'rgba(60,40,36,1)']]); g.fillRect(100, 520, 76, 60); g.restore(); }
}

// up: how far the brow goes up. tilt: its inner end goes up, or down below 0. inn: towards the nose. arch: how much it bends.
function brow(g, { up, tilt, inn, arch }) { const bent = l => arch ? l.map(([x, y], i) => [x, y - arch * 16 * Math.sin(Math.PI * i / N)]) : l; g.save(); g.translate(255 + inn * 22, 377 - up * 26); g.rotate(-tilt * 0.17); g.translate(-255, -377); area(g, bent(BROW.top), bent(BROW.low), '#51474b'); g.restore(); }

// open, wide, round (0 a slit, 1 an oval), lift (corners up, or down below 0), teeth. side: one corner higher, above 0 the one at his left. wave: a line that can't decide.
function mouth(g, skin, { open, wide, round, lift, teeth, side, wave }) {
  const q = skin.width / SIZE[0], x = 513 + side * 11, y = 948, tall = 104 * open, plain = 1 - Math.min(1, open * 4), power = mix(0.85, 0.5, round), bend = s => -(lift + (s < 0 ? -side : side)) * (24 * Math.abs(s) ** 1.7 - 7) + wave * 6 * Math.sin(s * 9.4);
  const line = LIPS.top.map(([, a], i) => { const s = i / N * 2 - 1, b = LIPS.low[i][1], full = Math.max(0, 1 - s * s) ** power; return { x: x + 73 * wide * s, y: y + ((a + b) / 2 - y) * plain * (1 - Math.min(0.7, Math.abs(lift) * 0.7)) + bend(s) - tall * mix(0.2, 0.42, round) * full, w: mix((b - a) / 2, 2.6, (1 - plain) * 0.8), deep: tall * full }; });
  const low = line[N / 2].deep * mix(0.8, 0.58, round);
  g.fillStyle = '#f1dccf'; g.fillRect(430, 957, 166, 70); g.drawImage(skin, 430 * q, 957 * q, 166 * q, 66 * q, 430 + 83 * (1 - Math.min(1, wide)), 957 + low + bend(0), 166 * Math.min(1, wide), 66);
  const upper = line.map(p => [p.x, p.y]), under = line.map(p => [p.x, p.y + p.deep]);
  if (open > 0.02) {
    g.save(); area(g, upper, under, '#6d3a3b'); g.clip();
    g.beginPath(); g.ellipse(x, y + tall * 0.95, 46 * wide, tall * 0.42, 0, 0, 7); g.fillStyle = '#b97571'; g.fill();
    if (teeth > 0.02) { g.globalAlpha = Math.min(1, teeth * 1.5); area(g, upper.map(([a, b]) => [a, b - 6]), upper.map(([a, b], i) => [a, b + Math.min(15, tall * 0.55) * teeth * Math.sin(Math.PI * i / N) ** 0.35]), '#f1e7e1'); }
    g.restore(); g.beginPath(); along(g, under); g.lineWidth = 3 * Math.min(1, open * 8); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = '#7d574d'; g.stroke();
  }
  area(g, line.map(p => [p.x, p.y - p.w]), line.map(p => [p.x, p.y + p.w]), '#66473f');
}

// Warm cheeks, and small strokes on them when he is really shy.
function cheeks(g, much) {
  for (const x of [225, 799]) {
    g.save(); g.translate(x, 690); g.scale(1.45, 1); g.fillStyle = shares(g, 'round', [0, 0, 0, 0, 0, 92], [[0, `rgba(232,104,96,${0.4 * much})`], [0.5, `rgba(232,104,96,${0.22 * much})`], [1, 'rgba(232,104,96,0)']]); g.fillRect(-100, -100, 200, 200); g.restore();
    if (much > 0.7) { g.lineWidth = 4.5; g.lineCap = 'round'; g.strokeStyle = `rgba(190,80,76,${Math.min(1, (much - 0.7) * 2)})`; for (const d of [-44, -16, 12, 40]) { g.beginPath(); g.moveTo(x + d + 12, 668); g.lineTo(x + d - 6, 704); g.stroke(); } }
  }
}

// uneven: the brow at his left arches, the other one dips.
function eyes(g, s, over) {
  const gx = (s.glintX ?? 0) * 10, gy = (s.glintY ?? 0) * 10;
  for (const [side, dir] of [['R', 1], ['L', -1]]) {
    g.save(); if (dir < 0) { g.translate(2 * MID, 0); g.scale(-1, 1); }
    eye(g, { shut: s['shut' + side], squint: s.squint, x: dir * s.lookX * 26, y: -s.lookY * 15, glint: dir * 5.5, happy: s.happy, iris: s.iris, slant: s.slant, gx: dir * gx, gy, shine: s.shine }, over);
    brow(g, { up: s['brow' + side], tilt: s.tilt - (dir > 0 ? 0.6 * s.uneven : 0), inn: s.inn, arch: s.arch + (dir < 0 ? s.uneven : 0) }); g.restore();
  }
}
// Eyes with brows and cheeks, and the mouth, are painted apart, and each only when it has moved: a blink leaves the mouth alone, and talking leaves the eyes alone.
const TOP = [270, 782], BOTTOM = [782, 1130], MOUTH = ['open', 'wide', 'round', 'lift', 'teeth', 'side', 'wave'], painted = new WeakMap(), moved = (a, b, keys, least = 0.004) => keys.some(k => Math.abs((a[k] ?? 0) - (b[k] ?? 0)) > least);
export const eyesMoved = (a, b, least) => moved(a, b, Object.keys(b).filter(k => k !== 'over' && !MOUTH.includes(k)), least);
export function paint(g, skin, s) {
  const last = painted.get(g) ?? {}, q = skin.width / SIZE[0], clean = ([y, to]) => g.drawImage(skin, 0, y * q, SIZE[0] * q, (to - y) * q, 0, y, SIZE[0], to - y);
  if (!last.eyes) g.drawImage(skin, 0, 0, ...SIZE);
  if (!last.eyes || eyesMoved(last.eyes, s)) { clean(TOP); if (s.blush > 0.01) cheeks(g, s.blush); eyes(g, s); last.eyes = { ...s }; }
  if (!last.mouth || moved(last.mouth, s, MOUTH)) { clean(BOTTOM); mouth(g, skin, s); last.mouth = { ...s }; }
  painted.set(g, last);
}
export function paintOver(g, s) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, SIZE[0] * OVER, (BAND[1] - BAND[0]) * OVER); g.setTransform(OVER, 0, 0, OVER, 0, -BAND[0] * OVER); eyes(g, s, true);
  // Towards the temples it fades: the face bends away there, and from the side the ends would look long.
  const x = shares(g, 'line', [0, 0, SIZE[0], 0], [[0.1, 'rgba(0,0,0,0)'], [0.2, '#000'], [0.8, '#000'], [0.9, 'rgba(0,0,0,0)']]); g.globalCompositeOperation = 'destination-in'; g.fillStyle = x; g.fillRect(0, BAND[0], SIZE[0], BAND[1] - BAND[0]); g.globalCompositeOperation = 'source-over'; }
