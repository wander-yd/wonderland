// 遊戲室的佈置：電子遊樂場。
// One way the game room can look: a small arcade. Four cabinets, two pinball tables, air hockey and a claw machine, in the dark with neon.
import { gameKit, lights, screens, corner, down, no } from './kit.js';
import { moths, sledge, lilies, lanterns, press, ready, over } from './games.js';
import { cabinet, pinball, clawMachine, ROUND } from './machines.js';
export { floor } from './kit.js';
export const id = 'arcade', zh = '電子遊樂場';
const CABS = [0.5, 1.16, 1.82, 2.48], PINS = [0.52, 1.18], STOOLS = [0.5, 1.82], SX = 3.86, HOCKEY = [2.45, 3.0], CLAW = [0.14, 4.55];
export const blocks = down([
  // what is worked with the hands is as high as it is drawn, with the part above it further back: hands keep out of these (src/people/guard.js)
  { r: [4.21, 0.18, 0.82, 2.62], h: 0.93 }, { r: [4.57, 0.18, 0.46, 2.62], h: 1.84 }, ...PINS.map(x => ({ r: [x - 0.28, 0.14, 0.56, 1.34], h: 0.92 })), { r: [0.2, 0.14, 1.32, 0.3], h: 1.86 }, { r: [1.9, 1.95, 1.1, 2.1], h: 0.82 },
  { r: [0.14, 4.1, 0.88, 0.9], h: 0.74 }, { r: [0.14, 4.1, 0.82, 0.9], h: 1.96 }, { r: [0.14, 2.05, 0.46, 1.2], h: 0.45 }, { r: [0.14, 3.42, 0.34, 0.5], h: 1.5 },
  ...STOOLS.map(z => ({ r: [SX - 0.17, z - 0.17, 0.34, 0.34], h: 0.6 })),
]);
export const seats = down([
  ...STOOLS.map(z => ({ at: [SX, z], h: 0.61, facing: Math.PI / 2, look: [4.6, 1.24, z], pose: 'sit', zh: '機台前' })),
  ...[2.35, 2.95].map(z => ({ at: [0.4, z], h: 0.47, facing: Math.PI / 2, look: [3.6, 1.0, z], pose: 'sit', zh: '長凳' })),
]);
const PINK = [1, 0.28, 0.66], BLUE = [0.36, 0.62, 1], LILAC = [0.74, 0.5, 1];
export const lamps = down([
  { at: [3.8, 1.5, 0.85], p: 1.3, c: LILAC, k: 'none' }, { at: [3.8, 1.5, 2.15], p: 1.3, c: PINK, k: 'none' }, { at: [HOCKEY[0], 2.2, HOCKEY[1]], p: 3, c: [0.55, 0.78, 1], k: 'none' },
  { at: [0.85, 2.2, 1.1], p: 1.2, c: PINK, k: 'none' }, { at: [1.3, 1.5, 4.5], p: 1.1, c: [1, 0.78, 0.6], k: 'none' }, { at: [2.4, 1.95, 4.85], p: 1.3, c: PINK, k: 'none' }, { at: [4.5, 2.4, 4.1], p: 1.1, c: BLUE, k: 'none' },
]);
export const fill = [0.24, 0.2, 0.34];               // light from all round, for the small things in props()
const ART = [0x7b2ea8, 0x1f7fa6, 0x1d8a63, 0xb0353a];

export function build(s) {
  const k = gameKit(s), { box, paint, ceiling, ground, panel, stand } = k, ink = 0x1d1b28, steel = 0x8d8f9c;
  paint(0x4a3f7a, 0.7); paint(0x2e2752, 0, 0.7); ceiling(0x2b2742, 0x35304f); ground(0x3a3260, 'felt', 0x2a2438); panel(0x2b2548);
  // the carpet: small bright shapes scattered over it
  for (let i = 0; i < 170; i++) {
    const x = 0.25 + s.rnd() * 4.7, z = 0.25 + s.rnd() * 4.8, a = s.rnd() * 6.28, l = 0.035 + s.rnd() * 0.05, w = i % 3 ? 0.012 : l * 0.8, c = [0xe0489c, 0x3fb8d8, 0xe0b040, 0x8a5fe0, 0x4fc88a][i % 5], cx = Math.cos(a), sx = Math.sin(a);
    s.face(...[[-l, w], [l, w], [l, -w], [-l, -w]].map(([p, q]) => [x + p * cx + q * sx, 0.0135, z - p * sx + q * cx]), 'felt', c);
  }
  // four upright cabinets along the east wall
  CABS.forEach((z, i) => {
    const c = stand(5.01, z, -1), art = ART[i], W = 0.3;
    c.box(-W + 0.02, 0.06, 0.03, W - 0.02, 0.78, 0.6, 'plain', ink); c.box(-W + 0.04, 0, 0.08, W - 0.04, 0.06, 0.56, 'plain', 0x0f0e14, no);
    c.wedge(-W + 0.02, W - 0.02, [[0.3, 0.78], [0.76, 0.78], [0.76, 0.88], [0.42, 0.99]], 'plain', 0x2a2738);          // the panel with the stick
    c.wedge(-W + 0.02, W - 0.02, [[0.05, 0.78], [0.44, 0.97], [0.3, 1.53], [0.05, 1.53]], 'plain', 0x121118);
    c.box(-W + 0.02, 1.53, 0.05, W - 0.02, 1.8, 0.56, 'plain', ink);
    for (const u of [-W, W - 0.022]) {                                                                          // the sides, in the game's colour
      c.wedge(u, u + 0.022, [[0.02, 0.02], [0.62, 0.02], [0.62, 0.76], [0.02, 0.76]], 'plain', art); c.wedge(u, u + 0.022, [[0.02, 0.76], [0.78, 0.76], [0.78, 0.92], [0.02, 1.04]], 'plain', art);
      c.wedge(u, u + 0.022, [[0.02, 1.02], [0.5, 0.96], [0.42, 1.52], [0.02, 1.52]], 'plain', art); c.wedge(u, u + 0.022, [[0.02, 1.5], [0.6, 1.53], [0.6, 1.82], [0.02, 1.82]], 'plain', art);
    }
    c.box(-0.13, 0.24, 0.6, 0.13, 0.56, 0.615, 'plain', 0x3a3848, no); for (const u of [-0.065, 0.065]) c.box(u - 0.02, 0.42, 0.615, u + 0.02, 0.48, 0.625, 'plain', 0xd8483f, no);
  });
  // two pinball tables
  PINS.forEach((x, i) => {
    const c = stand(x, 0.14, 0), art = [0x8c2f6e, 0x23578f][i], W = 0.28;
    c.wedge(-W, W, [[0.12, 0.72], [1.3, 0.62], [1.3, 0.88], [0.12, 1.0]], 'plain', art); for (const u of [-W - 0.006, W - 0.024]) c.wedge(u, u + 0.03, [[0.115, 0.96], [1.32, 0.84], [1.32, 0.915], [0.12, 1.035]], 'plain', steel); c.wedge(-W, W, [[1.28, 0.62], [1.32, 0.62], [1.32, 0.915], [1.28, 0.92]], 'plain', steel);
    for (const u of [-W + 0.01, W - 0.05]) for (const d of [0.2, 1.24]) c.box(u, 0, d, u + 0.04, 0.75, d + 0.04, 'plain', steel, no); c.box(-W - 0.01, 1.03, 0.02, W + 0.01, 1.84, 0.24, 'plain', 0x1a1824);
  });
  // air hockey
  { const [x, z] = HOCKEY, X = 0.53, Z = 1.03; box(x - X + 0.08, 0.1, z - Z + 0.1, x + X - 0.08, 0.66, z + Z - 0.1, 'plain', 0x24204a); for (const a of [-0.36, 0.26]) for (const b of [-0.86, 0.76]) box(x + a, 0, z + b, x + a + 0.1, 0.12, z + b + 0.1, 'plain', ink, no);
    box(x - X + 0.05, 0.62, z - Z + 0.05, x + X - 0.05, 0.755, z + Z - 0.05, 'plain', 0xdfe8f5); for (const [a, b, c, d] of [[-X, -Z, X, -Z + 0.07], [-X, Z - 0.07, X, Z], [-X, -Z, -X + 0.07, Z], [X - 0.07, -Z, X, Z]]) box(x + a, 0.62, z + b, x + c, 0.82, z + d, 'plain', 0x3a2f78, no);
    for (const e of [-1, 1]) box(x - 0.17, 0.72, z + e * 0.985 - 0.035, x + 0.17, 0.79, z + e * 0.985 + 0.035, 'plain', 0x0f0e14, no); }
  // the claw machine in the corner
  { const c = stand(CLAW[0], CLAW[1], 1), P = 0xe06a9c; c.box(-0.43, 0.04, 0, 0.43, 0.72, 0.84, 'plain', P); c.box(-0.4, 0, 0.03, 0.4, 0.04, 0.8, 'plain', ink, no); c.box(-0.43, 1.68, 0, 0.43, 1.94, 0.84, 'plain', P); c.box(-0.43, 0.72, 0, 0.43, 1.68, 0.03, 'plain', 0xf2c6d8, no);
    for (const u of [-0.43, 0.395]) for (const d of [0.02, 0.805]) c.box(u, 0.72, d, u + 0.035, 1.68, d + 0.035, 'plain', 0xf4e6ee, no); c.box(-0.32, 0.14, 0.84, -0.04, 0.44, 0.85, 'plain', 0x241a24, no); c.wedge(-0.2, 0.36, [[0.82, 0.7], [0.96, 0.66], [0.96, 0.72], [0.82, 0.8]], 'plain', 0x4a3a58); }
  // bench, change machine and two stools
  { const c = stand(0.14, 2.65, 1); c.box(-0.6, 0.1, 0.02, 0.6, 0.36, 0.42, 'plain', ink); c.puff(-0.6, 0.34, 0, 0.6, 0.48, 0.46, 'wool', 0x7a3a9a, 8, 16); }
  { const c = stand(0.14, 3.67, 1); c.box(-0.24, 0, 0, 0.24, 1.48, 0.32, 'plain', 0xc8963a); c.box(-0.19, 0.5, 0.32, 0.19, 0.66, 0.33, 'plain', ink, no); c.box(-0.19, 1.06, 0.32, 0.19, 1.4, 0.33, 'plain', 0x2a2438, no); c.box(0.06, 0.8, 0.32, 0.16, 0.94, 0.335, 'plain', steel, no); }
  for (const z of STOOLS) { s.lathe(SX, z, [[0.16, 0.013], [0.15, 0.035], [0.025, 0.05], [0.022, 0.52]], 'plain', steel, 20); s.lathe(SX, z, [[0.155, 0.52], [0.17, 0.55], [0.165, 0.6], [0.14, 0.615], [0, 0.617]], 'wool', 0xa8326e, 24); }
}

const sign = (T, tex, w, h, draw, lit = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); return new T.MeshBasicMaterial({ map: tex(c), transparent: true, blending: lit ? T.AdditiveBlending : T.NormalBlending, depthWrite: false }); };
const tube = (g, col, path, w = 7) => { g.lineCap = g.lineJoin = 'round'; for (const [a, b, c] of [[w * 1.1, 34, col], [w, 12, col], [w * 0.4, 0, '#fff']]) { g.lineWidth = a; g.shadowBlur = b; g.shadowColor = col; g.strokeStyle = c; path(g); } g.shadowBlur = 0; };

// The small things, made when the page opens. Returns what plays on the screens.
export function props(T, k) {
  const { G, mat, tex, cyl, ball } = k, L = lights(T, k), pink = [2.6, 0.35, 1.5], cyan = [0.35, 1.9, 2.6], gold = [2.6, 1.6, 0.4], mint = [0.5, 2.4, 1.2], soft = c => c.map(v => v * 0.11), played = [null, null, null, null];
  const put = (g, geo, m, x, y, z, rx = 0) => { const q = new T.Mesh(geo, m); q.position.set(x, y, z); q.rotation.x = rx; g.add(q); return q; }, show = screens(T, k, { w: 256, h: 256, across: 4, count: 4, draw: (g, i, t) => { const p = played[i], game = [moths, sledge, lilies, lanterns][i]; if (p === null) { game(g, 256, 256, t + i * 3); press(g, 256, 256, t); } else if (p < 1.2) ready(g, 256, 256, p); else if (p > ROUND - 1) over(g, 256, 256, p); else game(g, 256, 256, (p - 1.2) * 1.3 + i * 3); } });
  // cabinets: screen, name, stick and buttons, light along the edges
  const name = document.createElement('canvas'); name.width = 1024; name.height = 256; const n = name.getContext('2d'), rows = [['MOONLIT MOTHS', '#2a0f55', '#ff8ad4'], ['SNOW LINE', '#103a66', '#a8ecff'], ['LILY HOP', '#0b4a3c', '#ffe08a'], ['LANTERN NIGHT', '#5a1420', '#ffc46b']];
  rows.forEach(([s, a, b], i) => { const x = i % 2 * 512, y = (i >> 1) * 128, q = n.createLinearGradient(x, y, x + 512, y + 128); q.addColorStop(0, a); q.addColorStop(1, b); n.fillStyle = q; n.fillRect(x, y, 512, 128); n.font = 'italic 900 56px "Arial Black", Arial, sans-serif'; n.textAlign = 'center'; n.textBaseline = 'middle'; n.lineWidth = 12; n.strokeStyle = 'rgba(20,8,30,.75)'; n.strokeText(s, x + 256, y + 66, 480); n.fillStyle = '#fff'; n.fillText(s, x + 256, y + 66, 480); });
  const named = new T.MeshBasicMaterial({ map: tex(name), color: new T.Color(1.35, 1.35, 1.35) }), knob = [0xe23b4e, 0xf2c84b, 0x46c46f, 0x4a8df0].map(c => mat(c)), dark = mat(0x23212c), white = mat(0xfaf6f0), steel = mat(0xd5d8e2);
  CABS.forEach((z, i) => {
    const g = corner(T, G, 5.01, z, -1), glow = [pink, cyan, mint, gold][i], m = g.matrix, s = show.piece(i, 0.5, 0.5); s.position.set(0, 1.252, 0.383); s.rotation.x = -0.245; g.add(s);
    const p = new T.PlaneGeometry(0.55, 0.23), uv = p.attributes.uv; for (let j = 0; j < 4; j++) uv.setXY(j, (i % 2 + uv.getX(j)) / 2, 1 - ((i >> 1) + 1 - uv.getY(j)) / 2); put(g, p, named, 0, 1.665, 0.563);
    for (const u of [-0.289, 0.289]) { L.bar(u, 0.4, 0.623, 0.012, 0.7, 0.008, glow, m); L.bar(u, 1.675, 0.603, 0.012, 0.27, 0.008, glow, m); }
    L.halo(0, 1.25, 0.44, 0.95, 0.95, 0, soft(glow), m); L.halo(0, 0.4, 0.64, 1.0, 1.0, 0, soft(glow).map(v => v * 0.6), m);
    cabinet(T, k, { id: 'cabinet-' + i, i, place: (u, y, d) => [5.01 - d, y, z + u], stick: [null, knob[i], dark], play: (i, t) => { played[i] = t; } }); put(g, new T.CylinderGeometry(0.035, 0.035, 0.008, 18), dark, -0.15, 0.934, 0.592, 0.3);
    for (let j = 0; j < 6; j++) put(g, new T.CylinderGeometry(0.016, 0.016, 0.018, 14), knob[(i + j) % 4], 0.0 + (j % 3) * 0.06, 0.95 - (j > 2 ? 0.02 : 0), 0.555 + (j > 2 ? 0.062 : 0), 0.3);
  });
  // the side you see on the way in: lanterns rising into the night
  { const c = document.createElement('canvas'); c.width = 400; c.height = 920; const q = c.getContext('2d'), px = (d, y) => [(0.8 - d) * 500, 920 - y * 500]; q.beginPath(); for (const p of [[0.03, 0.04], [0.61, 0.04], [0.61, 0.77], [0.77, 0.77], [0.77, 0.91], [0.5, 0.98], [0.42, 1.52], [0.59, 1.54], [0.59, 1.81], [0.03, 1.81]]) q.lineTo(...px(...p)); q.closePath(); q.clip();
    const sky = q.createLinearGradient(0, 0, 0, 920); sky.addColorStop(0, '#2a0d2e'); sky.addColorStop(0.55, '#7a1c3a'); sky.addColorStop(1, '#e0703a'); q.fillStyle = sky; q.fillRect(0, 0, 400, 920); q.fillStyle = '#3a1024'; for (let i = 0; i < 9; i++) { const x = i * 50, h = 60 + (i * 37) % 70; q.beginPath(); q.moveTo(x - 45, 920); q.lineTo(x, 920 - h); q.lineTo(x + 45, 920); q.fill(); }
    for (let i = 0; i < 17; i++) { const y = 850 - i * 48, r = 40 - i * 1.5, x = 130 + ((i * 89) % 230); q.globalAlpha = 0.3; q.fillStyle = '#ffb347'; q.beginPath(); q.arc(x, y, r * 1.5, 0, 7); q.fill(); q.globalAlpha = 1; q.fillStyle = i % 2 ? '#ffcf5e' : '#ff9a4a'; q.beginPath(); q.roundRect(x - r * 0.6, y - r * 0.8, r * 1.2, r * 1.6, r * 0.4); q.fill(); q.fillStyle = '#b8402a'; q.fillRect(x - r * 0.4, y - r * 0.9, r * 0.8, r * 0.16); q.fillRect(x - r * 0.4, y + r * 0.74, r * 0.8, r * 0.16); }
    const g = corner(T, G, 5.01, CABS[3], -1), p = put(g, new T.PlaneGeometry(0.8, 1.84), new T.MeshBasicMaterial({ map: tex(c), transparent: true, color: 0xb0a8b8 }), 0.3025, 0.92, 0.4); p.rotation.y = Math.PI / 2; }
  // pinball: the field under glass and the picture behind it
  PINS.forEach((x, i) => {
    const g = corner(T, G, x, 0.14, 0), c = document.createElement('canvas'); c.width = 256; c.height = 640; const q = c.getContext('2d'), [a, b, hot] = [['#3a0f45', '#d8468c', '#ffd36b'], ['#0d2350', '#3f9fd8', '#ff9ec8']][i], bg = q.createLinearGradient(0, 0, 0, 640); bg.addColorStop(0, b); bg.addColorStop(1, a); q.fillStyle = bg; q.fillRect(0, 0, 256, 640);
    q.strokeStyle = hot; q.lineWidth = 6; q.beginPath(); q.arc(128, 120, 98, Math.PI, 0); q.lineTo(226, 600); q.stroke(); for (const [u, v, r] of [[80, 150, 26], [165, 140, 26], [122, 215, 26]]) { q.fillStyle = '#fff'; q.beginPath(); q.arc(u, v, r + 6, 0, 7); q.fill(); q.fillStyle = hot; q.beginPath(); q.arc(u, v, r, 0, 7); q.fill(); q.fillStyle = a; q.beginPath(); q.arc(u, v, r * 0.45, 0, 7); q.fill(); }
    q.drawImage(k.butterfly(200, null, '#1b1030'), 22, 290, 200, 200); for (let j = 0; j < 7; j++) { q.fillStyle = j % 2 ? hot : '#fff'; q.beginPath(); q.moveTo(40 + j * 26, 520); q.lineTo(50 + j * 26, 500); q.lineTo(60 + j * 26, 520); q.fill(); } q.strokeStyle = '#fff'; q.lineWidth = 13; q.lineCap = 'round'; q.beginPath(); q.moveTo(62, 580); q.lineTo(112, 606); q.moveTo(194, 580); q.lineTo(144, 606); q.stroke();
    put(g, new T.PlaneGeometry(0.5, 1.05), new T.MeshBasicMaterial({ map: tex(c), color: 0xd8d8d8 }), 0, 0.957, 0.75, -Math.PI / 2 + 0.102);
    const f = document.createElement('canvas'); f.width = 384; f.height = 512; const h = f.getContext('2d'), sky = h.createLinearGradient(0, 0, 0, 512); sky.addColorStop(0, a); sky.addColorStop(1, b); h.fillStyle = sky; h.fillRect(0, 0, 384, 512); h.fillStyle = hot; h.beginPath(); h.arc(192, 230, 120, 0, 7); h.fill(); if (i) { h.fillStyle = '#fff'; for (let j = 0; j < 6; j++) { h.save(); h.translate(192, 230); h.rotate(j * Math.PI / 3); h.fillRect(-7, -100, 14, 100); h.fillRect(-26, -78, 52, 11); h.restore(); } } else h.drawImage(k.butterfly(300, null, '#2a1038'), 42, 82, 300, 300); h.fillStyle = '#fff'; h.font = '900 54px "Arial Black", Arial, sans-serif'; h.textAlign = 'center'; h.fillText(['PAPILIO', 'FIRST SNOW'][i], 192, 60, 350); h.fillStyle = '#160a1c'; h.fillRect(40, 400, 304, 70); h.fillStyle = '#ff8a3c'; h.font = 'bold 50px ui-monospace, monospace'; h.fillText(['0128400', '0093750'][i], 192, 453);
    put(g, new T.PlaneGeometry(0.52, 0.74), new T.MeshBasicMaterial({ map: tex(f), color: new T.Color(1.2, 1.2, 1.2) }), 0, 1.435, 0.243); L.halo(0, 1.43, 0.3, 1.0, 1.2, 0, soft([pink, cyan][i]), g.matrix); pinball(T, k, { id: 'pinball-' + i, place: (u, y, d) => [x + u, y, 0.14 + d], knob: knob[0], dark, white, steel });
  });
  // air hockey: lines, two mallets, a puck, and the light frame that hangs over it
  { const [x, z] = HOCKEY, r = mat(0xe23b6e), b = mat(0x2f86e0); for (const [dz, m] of [[-0.62, r], [0.7, b]]) { cyl(x + dz * 0.2, 0.757, z + dz, 0.05, 0.045, 0.022, m); cyl(x + dz * 0.2, 0.779, z + dz, 0.018, 0.022, 0.045, m); } cyl(x + 0.14, 0.757, z + 0.12, 0.034, 0.034, 0.009, mat(0xf0b030));
    const c = document.createElement('canvas'); c.width = 256; c.height = 512; const q = c.getContext('2d'); q.strokeStyle = '#e0407a'; q.lineWidth = 5; q.beginPath(); q.moveTo(0, 256); q.lineTo(256, 256); q.stroke(); q.beginPath(); q.arc(128, 256, 52, 0, 7); q.stroke(); q.strokeStyle = '#3a86d8'; for (const y of [0, 512]) { q.beginPath(); q.arc(128, y, 76, 0, 7); q.stroke(); }
    const lines = put(G, new T.PlaneGeometry(0.9, 1.9), mat(0xffffff, { map: tex(c), transparent: true, polygonOffset: true, polygonOffsetFactor: -2 }), x, 0.7585, z, -Math.PI / 2); lines.renderOrder = 1;
    for (const e of [-1, 1]) { L.bar(x + e * 0.42, 2.3, z, 0.03, 0.03, 1.8, e < 0 ? pink : cyan); L.bar(x, 2.3, z + e * 0.9, 0.81, 0.03, 0.03, e < 0 ? cyan : pink); for (const u of [-0.42, 0.42]) L.bar(x + u, 2.5, z + e * 0.9, 0.006, 0.36, 0.006, [0.1, 0.1, 0.12]); L.bar(x + e * 0.533, 0.68, z, 0.006, 0.02, 1.96, cyan); L.halo(x + e * 0.54, 0.68, z, 2.3, 0.5, Math.PI / 2, soft(cyan)); L.halo(x + e * 0.42, 2.3, z, 2.2, 0.42, Math.PI / 2, soft(e < 0 ? pink : cyan)); } }
  // the claw machine: soft toys, the claw that wanders over them, and glass
  { const g = corner(T, G, CLAW[0], CLAW[1], 1), toys = [0xffa9bd, 0x8fd0e8, 0xf6e3a8, 0xc3a4ec, 0xa8dcb0, 0xf4f0ea].map(c => mat(c)), eye = mat(0x2a1a24);
    const bear = (put, m, long) => { put(new T.SphereGeometry(0.078, 16, 12), m, 0, 0, 0).scale.set(1, 0.9, 1); for (const e of [-1, 1]) { put(new T.SphereGeometry(0.026, 10, 8), m, e * 0.05, 0.068, 0).scale.set(0.8, long ? 1.7 : 1, 0.6); put(new T.SphereGeometry(0.008, 8, 6), eye, e * 0.026, 0.014, 0.073); } };
    for (let i = 0; i < 26; i++) { const u = -0.33 + (i % 6) * 0.13 + (i > 11 ? 0.05 : 0), d = 0.12 + Math.floor(i / 6) % 4 * 0.16 + (i % 2) * 0.03, y = 0.79 + (i % 3) * 0.035; if (u > -0.13 || d < 0.5) bear((geo, m, a, b, c) => put(g, geo, m, u + a, y + b, d + c), toys[(i * 5 + (i >> 2)) % 6], i % 2); }
    // the hole they fall into, the tray where they come out, and what the hands do (machines.js)
    { const q = put(g, new T.CircleGeometry(0.105, 28), mat(0x100a10), -0.25, 0.724, 0.7, -Math.PI / 2), rim = put(g, new T.TorusGeometry(0.105, 0.006, 8, 28), mat(0xd5d8e2), -0.25, 0.726, 0.7, -Math.PI / 2), pink = mat(0xe06a9c); q.renderOrder = rim.renderOrder = 0; put(g, new T.BoxGeometry(0.3, 0.014, 0.16), pink, -0.18, 0.143, 0.925); put(g, new T.BoxGeometry(0.3, 0.06, 0.012), pink, -0.18, 0.16, 1.0); for (const e of [-1, 1]) put(g, new T.BoxGeometry(0.012, 0.06, 0.16), pink, -0.18 + e * 0.15, 0.16, 0.925); }
    clawMachine(T, k, { place: (u, y, d) => [CLAW[0] + d, y, CLAW[1] - u], spare: [0.32, 1.55, 3.67], chrome: mat(0xd5d8e2), knob: knob[0], dark, toy: (q, at) => bear((geo, m, a, b, c) => { const p = put(q, geo, m, at[0] + c, at[1] + b, at[2] - a); p.rotation.y = Math.PI / 2; return p; }, toys[0], true) });
    const glass = new T.MeshBasicMaterial({ color: 0xbfe0ff, transparent: true, opacity: 0.09, depthWrite: false, side: T.DoubleSide }), pane = put(g, new T.PlaneGeometry(0.8, 0.96), glass, 0, 1.2, 0.83); pane.renderOrder = 2; for (const e of [-1, 1]) { const q = put(g, new T.PlaneGeometry(0.8, 0.96), glass, e * 0.42, 1.2, 0.42); q.rotation.y = Math.PI / 2; q.renderOrder = 2; }
    for (const e of [-1, 1]) L.bar(e * 0.4, 1.2, 0.845, 0.014, 0.94, 0.008, gold, g.matrix); L.bar(0, 1.665, 0.42, 0.7, 0.012, 0.5, [2, 1.7, 1.5], g.matrix); L.halo(0, 1.25, 0.86, 1.4, 1.6, 0, soft(gold).map(v => v * 0.2), g.matrix); put(g, new T.CylinderGeometry(0.025, 0.025, 0.02, 16), knob[2], 0.2, 0.755, 0.89, 0.4);
    const t = sign(T, tex, 512, 160, q => { q.font = '900 92px "Arial Black", Arial, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.lineWidth = 14; q.lineJoin = 'round'; q.strokeStyle = '#7a1f52'; q.strokeText('CATCH!', 256, 84, 460); q.fillStyle = '#ffe48a'; q.fillText('CATCH!', 256, 84, 460); }, false); put(g, new T.PlaneGeometry(0.78, 0.244), t, 0, 1.81, 0.846); }
  // the sign over the low case, a line of light round the room, and coins on the change machine
  const big = sign(T, tex, 1024, 512, g => {
    tube(g, '#ff4fb4', q => { q.font = 'italic 700 150px "Brush Script MT", "Segoe Script", cursive'; q.textAlign = 'center'; q.strokeText('Wonderland', 512, 215, 900); }, 7); tube(g, '#45d8ff', q => { q.font = '700 120px "Arial Rounded MT Bold", Arial, sans-serif'; q.textAlign = 'center'; q.strokeText('A R C A D E', 512, 390, 820); }, 7);
    tube(g, '#ffd24f', q => { q.beginPath(); q.moveTo(90, 440); q.lineTo(934, 440); q.stroke(); }, 6);
  }); const s = put(G, new T.PlaneGeometry(1.9, 0.95), big, 2.15, 1.9, 5.205); s.rotation.y = Math.PI;
  for (const [x, z, w, d, turn, c] of [[2.575, 0.14, 4.85, 0.016, 0, pink], [0.14, 2.6, 0.016, 4.95, Math.PI / 2, cyan], [5.01, 1.5, 0.016, 2.75, Math.PI / 2, cyan], [2.05, 5.21, 3.8, 0.016, 0, pink]]) { L.bar(x, 2.6, z, w, 0.02, d, c); L.halo(x + (turn ? (x < 1 ? 0.02 : -0.02) : 0), 2.6, z + (turn ? 0 : z < 1 ? 0.02 : -0.02), Math.max(w, d) * 1.1, 0.5, turn, soft(c)); }
  L.bar(2.02, 1.142, 5.125, 3.7, 0.012, 0.012, cyan); L.halo(2.02, 1.1, 5.1, 4.2, 0.4, 0, soft(cyan)); for (let i = 0; i < 5; i++) L.bar(0.475, 1.12 + i * 0.05, 3.67, 0.006, 0.02, 0.28 - (i % 2) * 0.1, i % 2 ? gold : mint);
  L.done(); return show.tick;
}
