// 遊戲室的佈置：桌遊室。
// One way the game room can look: a room for board games. A round table with a game laid out, a wall of boxes, and chess by the window.
import { gameKit, lights, corner, down, no } from './kit.js';
export { floor } from './kit.js';
export const id = 'tabletop', zh = '桌遊室';
const TABLE = [2.55, 2.55], R = 0.68, OFF = 0.86, CHAIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]], CHESS = [0.46, 2.4];
export const blocks = down([
  { r: [TABLE[0] - 0.62, TABLE[1] - 0.62, 1.24, 1.24], h: 0.75, round: true }, ...CHAIRS.map(([a, b]) => ({ r: [TABLE[0] + a * OFF - 0.21, TABLE[1] + b * OFF - 0.21, 0.42, 0.42], h: 0.46 })),
  { r: [4.68, 0.15, 0.34, 2.75], h: 2.2 }, { r: [1.72, 0.14, 1.56, 0.4], h: 0.82 }, { r: [CHESS[0] - 0.3, CHESS[1] - 0.3, 0.6, 0.6], h: 0.62 }, ...[-1, 1].map(e => ({ r: [CHESS[0] - 0.22, CHESS[1] + e * 0.62 - 0.22, 0.44, 0.44], h: 0.44 })),
  { r: [0.2, 4.5, 0.5, 0.5], h: 0.5 }, { r: [1.35, 1.35, 2.4, 2.4], h: 0.02, k: 'rug' },
]);
export const seats = down([
  ...CHAIRS.map(([a, b]) => ({ at: [TABLE[0] + a * OFF, TABLE[1] + b * OFF], h: 0.48, facing: Math.atan2(-a, -b), look: [TABLE[0] - a * 0.2, 0.85, TABLE[1] - b * 0.2], pose: 'sit', zh: '桌遊桌' })),
  ...[-1, 1].map(e => ({ at: [CHESS[0], CHESS[1] + e * 0.62], h: 0.45, facing: e < 0 ? 0 : Math.PI, look: [CHESS[0], 0.75, CHESS[1] - e * 0.1], pose: 'sit', zh: '棋桌' })),
]);
const W = [1, 0.7, 0.4], line = (a, b, n, sag) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return [a[0] + (b[0] - a[0]) * t, a[1] - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; });
export const strings = [...line([0.2, 2.58, 0.2], [0.2, 2.58, 2.6], 16, 0.12), ...line([0.2, 2.58, 2.6], [0.2, 2.58, 5.1], 16, 0.12)];
export const lamps = down([
  { at: [TABLE[0], 1.78, TABLE[1]], p: 3.4, c: W, k: 'pendant' }, { at: [0.45, 1.25, 4.75], p: 1.5, c: W, k: 'none' }, { at: [4.2, 2.35, 0.9], p: 0.8, c: W, k: 'none' }, { at: [4.2, 2.35, 2.2], p: 0.8, c: W, k: 'none' }, { at: [1.95, 1.2, 0.4], p: 0.7, c: W, k: 'none' }, { at: [4.5, 2.3, 4.1], p: 0.6, c: W, k: 'none', near: true },
]);
export const fill = [0.24, 0.18, 0.12];
const BOX = [0xa8443a, 0x2f5d6e, 0xc9973f, 0x4c7050, 0x6b4a78, 0xd9c7a0, 0x38445f, 0xb8683a];

export function build(s) {
  const k = gameKit(s), { box, puff, paint, ceiling, ground, legs, stand } = k, dk = 0x4f3524, md = 0x6e4b32;
  paint(0x5f7a63); ceiling(0x8a6a4c, 0x5a4030);
  // panelling up to the window sills
  const rail = (a, b, c, d) => { box(a, 0, b, c, 0.8, d, 'timber', dk, no); box(a - 0.004, 0.8, b - 0.004, c + 0.02, 0.845, d + 0.02, 'timber', md, no); };
  rail(0.13, 0.126, 5.02, 0.145); rail(0.126, 0.13, 0.145, 5.1); rail(5.0, 0.13, 5.022, 2.99); for (let x = 0.5; x < 4.9; x += 0.44) box(x, 0.02, 0.145, x + 0.05, 0.8, 0.156, 'timber', md, no); for (let z = 0.5; z < 5.0; z += 0.44) box(0.145, 0.02, z, 0.156, 0.8, z + 0.05, 'timber', md, no);
  // round rug, round table with a green field, four chairs
  const [x, z] = TABLE; for (const [r, y, c] of [[1.2, 0.02, 0x7a3a30], [1.1, 0.021, 0xcdb384], [1.05, 0.022, 0x7a3a30], [0.6, 0.023, 0x8a4a3a]]) s.lathe(x, z, [[r, 0.012], [r, y], [r * 0.6, y], [0.001, y]], 'wool', c, 48);
  s.lathe(x, z, [[0.34, 0.024], [0.33, 0.06], [0.08, 0.12], [0.07, 0.35], [0.1, 0.5], [0.08, 0.6], [0.3, 0.7]], 'timber', dk, 28); s.lathe(x, z, [[R - 0.04, 0.69], [R, 0.7], [R, 0.745], [R - 0.02, 0.755], [R - 0.1, 0.755], [R - 0.105, 0.748]], 'oak', 0x83583a, 48); s.lathe(x, z, [[R - 0.1, 0.748], [0.3, 0.748], [0.001, 0.748]], 'felt', 0x3f6b57, 48); s.occluders.push({ lo: [x - 0.5, 0.68, z - 0.5], hi: [x + 0.5, 0.745, z + 0.5], col: [0.1, 0.15, 0.1] });
  CHAIRS.forEach(([a, b], i) => { const c = stand(x + a * OFF, z + b * OFF, [0, -1, 2, 1][i]); for (const u of [-0.19, 0.15]) for (const d of [-0.19, 0.15]) c.box(u, 0.012, d, u + 0.04, 0.43, d + 0.04, 'timber', dk, no); c.box(-0.205, 0.41, -0.205, 0.205, 0.45, 0.205, 'oak', md, no); c.puff(-0.19, 0.43, -0.18, 0.19, 0.49, 0.2, 'wool', [0xa8443a, 0x2f5d6e, 0xc9973f, 0x6b4a78][i], 5, 12); for (const u of [-0.19, 0.15]) c.box(u, 0.45, -0.205, u + 0.04, 0.96, -0.17, 'timber', dk, no); for (const y of [0.62, 0.84]) c.box(-0.17, y, -0.2, 0.17, y + 0.09, -0.175, 'timber', md, no); });
  // the wall of games
  { const c = stand(5.0, 1.525, -1), w = 2.74 / 3; c.box(-1.37, 0, 0, 1.37, 2.2, 0.03, 'timber', dk); for (let i = 0; i < 4; i++) c.box(-1.37 + i * w - (i === 3 ? 0.03 : 0), 0, 0, -1.34 + i * w - (i === 3 ? 0.03 : 0), 2.2, 0.32, 'timber', md); for (let j = 0; j < 7; j++) c.box(-1.37, j * 0.362, 0, 1.37, j * 0.362 + 0.028, 0.33, 'timber', md, no);
    for (let j = 0; j < 6; j++) for (let i = 0; i < 3; i++) { const u0 = -1.33 + i * w, y0 = j * 0.362 + 0.028; let u = u0, flat = (i + j) % 3 === 1;
      if (flat) { let y = y0; for (let n = 0; n < 4; n++) { const h = 0.05 + s.rnd() * 0.03, l = 0.36 + s.rnd() * 0.1, o = s.rnd() * 0.05; c.box(u0 + 0.02 + o, y, 0.05, u0 + 0.02 + o + l, y + h, 0.3 - s.rnd() * 0.03, 'plain', BOX[Math.floor(s.rnd() * 8)], no); y += h; } u += 0.53; }
      while (u < u0 + w - 0.12) { const t = 0.045 + s.rnd() * 0.045, h = 0.23 + s.rnd() * 0.08, col = BOX[Math.floor(s.rnd() * 8)], d = 0.27 + s.rnd() * 0.035; c.box(u, y0, 0.04, u + t, y0 + h, d, 'plain', col, no); c.box(u + 0.008, y0 + h * 0.55, d, u + t - 0.008, y0 + h * 0.8, d + 0.002, 'plain', col === 0xd9c7a0 ? 0x8a3f34 : 0xe9dcc0, no); u += t + 0.004; } } }
  // sideboard under the north window
  { const c = stand(2.5, 0.16, 0); c.box(-0.76, 0.1, 0, 0.76, 0.78, 0.36, 'timber', dk); c.box(-0.78, 0.78, -0.01, 0.78, 0.82, 0.38, 'oak', md, no); for (let i = 0; i < 3; i++) { const u = -0.74 + i * 0.5; for (let j = 0; j < 2; j++) { c.box(u, 0.14 + j * 0.32, 0.36, u + 0.48, 0.44 + j * 0.32, 0.372, 'timber', md, no); c.box(u + 0.21, 0.28 + j * 0.32, 0.372, u + 0.27, 0.3 + j * 0.32, 0.386, 'plain', 0xc79a4e, no); } } for (const u of [-0.74, 0.7]) c.box(u, 0, 0.02, u + 0.04, 0.1, 0.34, 'timber', dk, no); }
  // chess by the west window, with two padded stools
  { const [a, b] = CHESS; legs(a - 0.27, b - 0.27, a + 0.27, b + 0.27, 0.012, 0.56, 0.045, dk); box(a - 0.3, 0.57, b - 0.3, a + 0.3, 0.62, b + 0.3, 'oak', md); for (const e of [-1, 1]) { legs(a - 0.19, b + e * 0.62 - 0.19, a + 0.19, b + e * 0.62 + 0.19, 0.012, 0.36, 0.04, dk); puff(a - 0.22, 0.35, b + e * 0.62 - 0.22, a + 0.22, 0.46, b + e * 0.62 + 0.22, 'wool', 0xa8443a, 5, 14); } }
  // small table with the lamp, in the corner
  legs(0.22, 4.52, 0.68, 4.98, 0.012, 0.44, 0.04, dk); box(0.2, 0.45, 4.5, 0.7, 0.5, 5.0, 'oak', md);
}

export function props(T, k) {
  const { G, mat, tex, add, box, cyl, ball, cup, pot } = k, L = lights(T, k), br = mat(0xc79a4e), [X, Z] = TABLE, Y = 0.749, C = [0xe6e0d6, 0xd84f7a, 0x5a8fd0, 0xe0a33c].map(c => mat(c));
  // the game on the table: an island of six-sided tiles with forest, field, water, snow and stone
  const land = [0x3f7a4a, 0xd9b650, 0x4f94b5, 0xeef2f4, 0x8d8a86, 0x9ac06a].map(c => mat(c)), r = 0.058, spots = []; for (let q = -2; q <= 2; q++) for (let p = -2; p <= 2; p++) if (Math.abs(p + q) <= 2) spots.push([(p + q / 2) * r * 1.76, q * r * 1.53]);
  spots.forEach(([a, b], i) => { const t = (i * 7 + (i >> 1)) % 6; add(new T.CylinderGeometry(r, r, 0.012, 6), land[t], X + a, Y + 0.006, Z + b); if (t === 0) for (const e of [-1, 1]) add(new T.ConeGeometry(0.012, 0.036, 8), land[0], X + a + e * 0.018, Y + 0.028, Z + b + e * 0.01); if (t === 4) add(new T.ConeGeometry(0.022, 0.034, 5), land[4], X + a, Y + 0.027, Z + b); });
  const man = (x, y, z, m, s = 1) => { cyl(x, y, z, 0.013 * s, 0.006 * s, 0.03 * s, m); ball(x, y + 0.036 * s, z, 0.009 * s, 0.009 * s, 0.009 * s, m); }, hut = (x, z, m) => { box(x, Y + 0.012, z, 0.018, 0.013, 0.022, m); const q = add(new T.CylinderGeometry(0.0001, 0.015, 0.012, 4), m, x, Y + 0.031, z); q.rotation.y = Math.PI / 4; };
  [[1, 0], [6, 1], [11, 2], [15, 3], [9, 1], [4, 2]].forEach(([i, c]) => man(X + spots[i][0] + 0.02, Y + 0.012, Z + spots[i][1] - 0.015, C[c])); [[3, 0], [8, 3], [13, 1], [17, 2]].forEach(([i, c]) => hut(X + spots[i][0] - 0.02, Z + spots[i][1] + 0.015, C[c]));
  // cards in front of every chair, a pile, dice and cups
  const card = document.createElement('canvas'); card.width = 128; card.height = 180; { const g = card.getContext('2d'); g.fillStyle = '#efe4cc'; g.fillRect(0, 0, 128, 180); g.fillStyle = '#35506a'; g.fillRect(9, 9, 110, 162); g.drawImage(k.butterfly(110, null, '#e0c27a'), 9, 34); } const back = mat(0xffffff, { map: tex(card) }), paper = mat(0xefe4cc), lay = (x, y, z, turn) => { const q = add(new T.BoxGeometry(0.056, 0.0018, 0.08), [paper, paper, back, paper, paper, paper], x, y, z); q.rotation.y = turn; };
  CHAIRS.forEach(([a, b], i) => { for (let n = -1; n <= 1; n++) lay(X + a * 0.44 + (b ? n * 0.068 : n * -0.006 * a), Y + 0.002 + n * 0.0008, Z + b * 0.44 + (a ? n * 0.068 : n * -0.006 * b), (a ? Math.PI / 2 : 0) + n * 0.12); man(X + a * 0.36 + b * 0.16, Y, Z + b * 0.36 + a * 0.16, C[i], 1.25); }); for (let i = 0; i < 9; i++) lay(X + 0.3, Y + 0.002 + i * 0.002, Z + 0.32, 0.8 + i * 0.012);
  const die = document.createElement('canvas'); die.width = die.height = 64; { const g = die.getContext('2d'); g.fillStyle = '#f6efe0'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#a8342e'; for (const [x, y] of [[18, 18], [46, 46], [32, 32], [46, 18], [18, 46]]) { g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); } } const pips = mat(0xffffff, { map: tex(die) }); for (const [a, b, t] of [[-0.3, 0.3, 0.4], [-0.33, 0.25, 1.1]]) add(new T.BoxGeometry(0.022, 0.022, 0.022), pips, X + a, Y + 0.011, Z + b).rotation.y = t;
  cup(X + 0.36, Y, Z - 0.36, mat(0xcfd8d0)); cup(X - 0.38, Y, Z - 0.34, mat(0xb4604a));
  // chess, a few moves in
  { const [x, z] = CHESS, c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); for (let i = 0; i < 64; i++) { g.fillStyle = ((i >> 3) + i) % 2 ? '#5a3a26' : '#e2c99a'; g.fillRect((i % 8) * 32, (i >> 3) * 32, 32, 32); } const e = mat(0x3a2517), u = 0.054; add(new T.BoxGeometry(0.47, 0.022, 0.47), [e, e, mat(0xffffff, { map: tex(c) }), e, e, e], x, 0.631, z);
    const light = mat(0xf0e4c8), dark = mat(0x2a1c18), high = [0.055, 0.05, 0.062, 0.078, 0.084, 0.062, 0.05, 0.055]; const piece = (i, j, h, m) => { const px = x + (i - 3.5) * u, pz = z + (j - 3.5) * u; cyl(px, 0.642, pz, 0.018, 0.013, 0.01, m); cyl(px, 0.652, pz, 0.011, 0.006, h - 0.018, m); ball(px, 0.642 + h, pz, 0.011, h > 0.07 ? 0.016 : 0.011, 0.011, m); };
    for (let i = 0; i < 8; i++) { if (i !== 6) piece(i, 0, high[i], dark); if (i !== 1) piece(i, 7, high[i], light); piece(i, i === 4 ? 3 : 1, 0.036, dark); piece(i, i === 4 ? 4 : i === 3 ? 5 : 6, 0.036, light); } piece(5, 2, 0.05, dark); piece(2, 5, 0.05, light); }
  // on the sideboard: tea, a tower of blocks, an hourglass, a lamp
  pot(2.35, 0.82, 0.36, mat(0x7d8f86), 1.15); cup(2.56, 0.82, 0.4, mat(0x7d8f86)); cup(2.67, 0.82, 0.33, mat(0x7d8f86)); { const w = [mat(0xd9b27c), mat(0xc99a62)]; for (let j = 0; j < 12; j++) for (let i = -1; i <= 1; i++) { if ((j * 3 + i + 1) % 7 === 5) continue; const q = add(new T.BoxGeometry(0.024, 0.0145, 0.074), w[(i + j) & 1], 2.98 + (j % 2 ? 0 : i * 0.025), 0.828 + j * 0.0152, 0.34 + (j % 2 ? i * 0.025 : 0)); q.rotation.y = j % 2 ? Math.PI / 2 : 0; } }
  const lampAt = (x, y, z, s) => { cyl(x, y, z, 0.07 * s, 0.05 * s, 0.03 * s, br); cyl(x, y + 0.03 * s, z, 0.01, 0.01, 0.24 * s, br); add(new T.CylinderGeometry(0.08 * s, 0.14 * s, 0.18 * s, 32, 1, true), new T.MeshBasicMaterial({ color: new T.Color(1.7, 1.1, 0.55), side: T.DoubleSide }), x, y + 0.34 * s, z); L.halo(x, y + 0.32 * s, z + 0.02, 0.9 * s, 0.9 * s, 0, [0.2, 0.12, 0.05]); }; lampAt(1.92, 0.82, 0.36, 0.85); lampAt(0.45, 0.5, 4.75, 1.25);
  // dartboard in the north-west corner, and a framed butterfly by the lamp
  { const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'), ring = (r0, r1, a, b) => { for (let i = 0; i < 20; i++) { g.fillStyle = i % 2 ? a : b; g.beginPath(); const p = (i - 0.5) * Math.PI / 10, q = p + Math.PI / 10; g.arc(256, 256, r1, p, q); g.arc(256, 256, r0, q, p, true); g.fill(); } }; g.fillStyle = '#17130f'; g.beginPath(); g.arc(256, 256, 255, 0, 7); g.fill(); ring(20, 200, '#e2cfa4', '#26201b'); ring(108, 122, '#a8342e', '#3a6a48'); ring(188, 202, '#a8342e', '#3a6a48'); for (const [r, k] of [[22, '#3a6a48'], [10, '#a8342e']]) { g.fillStyle = k; g.beginPath(); g.arc(256, 256, r, 0, 7); g.fill(); }
    g.fillStyle = '#e8dcc0'; g.font = 'bold 30px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5].forEach((n, i) => { const a = i * Math.PI / 10 - Math.PI / 2; g.fillText(n, 256 + Math.cos(a) * 228, 256 + Math.sin(a) * 228); });
    const w = cyl(0.85, 1.58, 0.145, 0.3, 0.3, 0.03, mat(0x3a2517)); w.rotation.x = Math.PI / 2; w.position.y = 1.62; add(new T.CircleGeometry(0.24, 48), mat(0xffffff, { map: tex(c) }), 0.85, 1.62, 0.163); for (const [a, b] of [[0.03, 0.05], [-0.08, 0.1], [0.05, -0.07]]) { const q = cyl(0.85 + a, 1.62 + b, 0.2, 0.004, 0.004, 0.09, br); q.rotation.x = Math.PI / 2 - 0.12; q.position.y = 1.62 + b; box(0.85 + a, 1.6 + b, 0.25, 0.002, 0.03, 0.03, mat(0xa8342e)); } }
  { const g = corner(T, G, 0.128, 4.25, 1), f = new T.Mesh(new T.BoxGeometry(0.5, 0.5, 0.025), mat(0x3a2517)), p = new T.Mesh(new T.PlaneGeometry(0.43, 0.43), mat(0xffffff, { map: tex(k.butterfly(384, '#e9dfc8')) })); f.position.set(0, 1.65, 0.014); p.position.set(0, 1.65, 0.028); g.add(f, p); }
  L.done();
}
