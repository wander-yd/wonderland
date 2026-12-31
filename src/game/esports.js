// 遊戲室的佈置：電競房。
// One way the game room can look: a gaming den. Two desks for playing side by side, and a sofa before the big screen.
import { gameKit, lights, screens, corner, down, no } from './kit.js';
import { sledge, valley, chat, moths } from './games.js';
export { floor } from './kit.js';
export const id = 'esports', zh = '電競房';
const PLACES = [0.83, 2.17], CX = 3.82, TV = [2.0, 1.82];
export const blocks = down([
  { r: [4.28, 0.15, 0.75, 2.7], h: 0.75 }, ...PLACES.map(z => ({ r: [CX - 0.32, z - 0.29, 0.6, 0.58], h: 0.48, back: 'w' })), { r: [1.0, 1.85, 2.0, 0.92], h: 0.44, back: 'n' },
  { r: [0.14, 0.14, 1.3, 0.36], h: 2.0 }, { r: [1.72, 0.14, 1.56, 0.4], h: 0.62 }, { r: [0.3, 3.4, 0.76, 0.76], h: 0.42 }, { r: [0.95, 1.6, 2.4, 2.75], h: 0.02, k: 'rug' },
]);
export const seats = down([
  ...PLACES.map(z => ({ at: [CX, z], h: 0.5, facing: Math.PI / 2, look: [4.78, 1.1, z], pose: 'sit', zh: '電競椅' })),
  ...[1.6, 2.4].map(x => ({ at: [x, 2.4], h: 0.47, facing: 0, look: [TV[0], 1.7, 5.2], pose: 'sit', soft: 1, zh: '沙發' })), { at: [0.7, 3.8], h: 0.4, facing: 0.6, look: [TV[0], 1.7, 5.2], pose: 'sit', soft: 1.3, zh: '懶骨頭' },
]);
const CY = [0.42, 0.8, 1], VI = [0.66, 0.46, 1], WARM = [1, 0.74, 0.5];
export const lamps = down([
  { at: [4.2, 1.35, 0.83], p: 1.2, c: CY, k: 'none' }, { at: [4.2, 1.35, 2.17], p: 1.2, c: VI, k: 'none' }, { at: [2.0, 1.7, 4.75], p: 1.6, c: [0.6, 0.72, 1], k: 'none' }, { at: [2.0, 2.45, 2.3], p: 2.5, c: WARM, k: 'none' },
  { at: [0.8, 1.6, 0.8], p: 0.8, c: WARM, k: 'none' }, { at: [0.45, 1.9, 4.2], p: 1.0, c: VI, k: 'none' }, { at: [4.4, 2.45, 4.1], p: 1.1, c: WARM, k: 'none' },
]);
export const fill = [0.24, 0.24, 0.3];

export function build(s) {
  const k = gameKit(s), { box, puff, paint, ceiling, ground, panel, stand } = k, ink = 0x1f2127, mid = 0x343842, steel = 0x6d727e;
  paint(0x59606e); ceiling(0x3a3d46, 0x2e3038); ground(0x6b625c, 'floor', 0x3a3531); panel(0x2b2e36);
  for (let i = 1; i < 5; i++) box(0.12 + i * 0.762 - 0.004, 0.03, 5.108, 0.12 + i * 0.762 + 0.004, 1.09, 5.116, 'plain', 0x15161a, no);
  // the desk for two
  { const c = stand(5.01, 1.5, -1); c.box(-1.35, 0.71, 0, 1.35, 0.75, 0.73, 'oak', 0x4a4440); for (const u of [-1.33, -0.02, 1.29]) { c.box(u, 0.02, 0.1, u + 0.04, 0.71, 0.16, 'plain', ink, no); c.box(u, 0.02, 0.58, u + 0.04, 0.71, 0.64, 'plain', ink, no); c.box(u, 0, 0.06, u + 0.04, 0.03, 0.7, 'plain', ink, no); } c.box(-1.3, 0.62, 0.02, 1.3, 0.71, 0.05, 'plain', ink, no);
    for (const u of [-0.67, 0.67]) c.box(u - 0.45, 0.75, 0.3, u + 0.45, 0.754, 0.7, 'wool', 0x23252d, no); }
  // chairs with high backs
  PLACES.forEach((z, i) => {
    const c = stand(CX, z, 1), col = [0x2f8fb0, 0x7a56b8][i]; s.lathe(CX, z, [[0.03, 0.08], [0.03, 0.36]], 'plain', steel, 12); for (let j = 0; j < 5; j++) { const a = j * 1.2566 + 0.3, x = CX + Math.cos(a) * 0.27, q = z + Math.sin(a) * 0.27; s.hexa([[CX - 0.02, 0.05, z - 0.02], [CX + 0.02, 0.05, z - 0.02], [CX + 0.02, 0.05, z + 0.02], [CX - 0.02, 0.05, z + 0.02]].map(([u, y, v], n) => n === 0 || n === 3 ? [u, y, v] : [x, y, q + (n === 1 ? -0.02 : 0.02)]).concat([[CX - 0.02, 0.09, z - 0.02], [x, 0.075, q - 0.02], [x, 0.075, q + 0.02], [CX - 0.02, 0.09, z + 0.02]]), 'plain', ink); puff(x - 0.03, 0.013, q - 0.03, x + 0.03, 0.07, q + 0.03, 'plain', 0x121216, 2, 6); }
    c.puff(-0.27, 0.36, -0.25, 0.27, 0.5, 0.29, 'wool', ink, 5, 14); c.puff(-0.25, 0.46, -0.33, 0.25, 1.24, -0.2, 'wool', ink, 5, 14); for (const e of [-1, 1]) { c.puff(e * 0.21 - 0.05, 0.5, -0.32, e * 0.21 + 0.05, 1.12, -0.17, 'wool', col, 4, 10); c.puff(e * 0.24 - 0.045, 0.42, -0.22, e * 0.24 + 0.045, 0.535, 0.27, 'wool', col, 4, 10); c.box(e * 0.31 - 0.02, 0.42, -0.06, e * 0.31 + 0.02, 0.66, -0.01, 'plain', ink, no); c.puff(e * 0.31 - 0.04, 0.65, -0.16, e * 0.31 + 0.04, 0.69, 0.14, 'plain', 0x2a2c34, 4, 8); }
    c.puff(-0.13, 1.0, -0.23, 0.13, 1.16, -0.15, 'wool', col, 4, 10);
  });
  // sofa towards the big screen, with a rug and two cushions
  { const c = stand(2.0, 1.85, 0), g = 0x5b6270; box(0.95, 0, 1.6, 3.35, 0.016, 4.35, 'wool', 0x3d4250, no); for (const [m, col] of [[0.1, 0x59a9bf], [0.13, 0x3d4250]]) box(0.95 + m, 0.016, 1.6 + m, 3.35 - m, 0.018 + m * 0.03, 4.35 - m, 'wool', col, no);
    c.box(-0.94, 0.07, 0.06, 0.94, 0.26, 0.88, 'wool', 0x4c5260); c.puff(-1.0, 0.1, 0, 1.0, 0.86, 0.24, 'wool', g, 7, 16); for (const e of [-1, 1]) c.puff(e * 0.9 - 0.1, 0.1, 0.02, e * 0.9 + 0.1, 0.6, 0.92, 'wool', g, 7, 12); for (const e of [-1, 1]) c.puff(e * 0.4 - 0.4, 0.24, 0.2, e * 0.4 + 0.4, 0.47, 0.92, 'wool', 0x656d7c, 7, 14);
    c.puff(-0.78, 0.45, 0.2, -0.42, 0.8, 0.37, 'wool', 0x7a56b8, 3.4, 12); c.puff(0.46, 0.45, 0.2, 0.8, 0.79, 0.37, 'wool', 0x2f8fb0, 3.4, 12); }
  puff(0.28, 0.01, 3.38, 1.08, 0.44, 4.18, 'wool', 0x7a56b8, 2.6, 16); puff(0.26, 0.1, 3.34, 1.02, 0.84, 3.8, 'wool', 0x7a56b8, 2.6, 14);
  // open case with the collection, and a low cabinet with a small fridge under the window
  { const c = stand(0.79, 0.14, 0); c.box(-0.65, 0, 0, 0.65, 2.0, 0.03, 'timber', 0x2b2d34); for (const u of [-0.65, -0.015, 0.62]) c.box(u, 0, 0, u + 0.03, 2.0, 0.34, 'timber', mid); for (let i = 0; i < 6; i++) c.box(-0.65, i * 0.394, 0, 0.65, i * 0.394 + 0.03, 0.35, 'timber', mid, no); }
  { const c = stand(2.5, 0.14, 0); c.box(-0.77, 0.05, 0, 0.77, 0.58, 0.38, 'timber', mid); c.box(-0.78, 0.58, 0, 0.78, 0.62, 0.4, 'oak', 0x4a4440, no); c.box(0.33, 0.08, 0.38, 0.74, 0.55, 0.39, 'plain', 0x101216, no); for (const u of [-0.74, -0.2]) c.box(u, 0.08, 0.38, u + 0.5, 0.55, 0.392, 'timber', 0x3d424e, no); }
}

export function props(T, k) {
  const { G, mat, tex, box, cyl, ball } = k, L = lights(T, k), cyan = [0.3, 1.8, 2.5], violet = [1.5, 0.6, 2.8], soft = (c, n = 0.1) => c.map(v => v * n), ink = mat(0x1b1c22), grey = mat(0x4a4e5a), white = mat(0xe6e8ee), turnTo = (a, b, n) => a.map((v, i) => v + (b[i] - v) * n);
  const put = (g, geo, m, x, y, z, r = [0, 0, 0]) => { const q = new T.Mesh(geo, m); q.position.set(x, y, z); q.rotation.set(...r); g.add(q); return q; };
  const show = screens(T, k, { w: 384, h: 216, across: 2, count: 4, draw: (g, i, t) => [sledge, valley, moths, chat][i](g, 384, 216, t + i * 5) });
  // the big screen on the wall, light behind it, and what belongs to it on the low case
  { const g = corner(T, G, TV[0], 5.22, 2); put(g, new T.BoxGeometry(1.62, 0.93, 0.04), ink, 0, TV[1], 0.05); const s = show.piece(0, 1.58, 0.89); s.position.set(0, TV[1], 0.0715); g.add(s); L.halo(0, TV[1], 0.02, 2.7, 1.9, 0, soft(violet, 0.2), g.matrix); L.bar(0, 1.15, 0.107, 3.6, 0.01, 0.008, violet, g.matrix); L.halo(0, 1.1, 0.13, 4, 0.36, 0, soft(violet), g.matrix);
    put(g, new T.BoxGeometry(0.9, 0.06, 0.08), grey, 0, 1.2, 0.055); put(g, new T.BoxGeometry(0.07, 0.2, 0.09), white, 0.72, 1.237, 0.055); put(g, new T.BoxGeometry(0.012, 0.2, 0.092), ink, 0.72, 1.24, 0.055); pad(g, -0.72, 1.138, 0.06, white, 0.4); }
  function pad(g, x, y, z, m, turn) { const p = new T.Group(); p.position.set(x, y, z); p.rotation.y = turn; g.add(p); put(p, new T.CapsuleGeometry(0.024, 0.075, 6, 12), m, 0, 0.026, 0, [0, 0, Math.PI / 2]); for (const e of [-1, 1]) { put(p, new T.CapsuleGeometry(0.017, 0.045, 6, 10), m, e * 0.055, 0.02, 0.028, [Math.PI / 2 - 0.2, 0, -e * 0.25]); put(p, new T.CylinderGeometry(0.009, 0.009, 0.012, 10), ink, e * 0.026, 0.053, 0.008); } }
  // each place: a wide screen, a second one, keyboard, mouse, headset; the computer stands between them
  { const g = corner(T, G, 5.01, 1.5, -1);
    [-0.67, 0.67].forEach((u, i) => {
      const glow = [cyan, violet][i], side = i ? 1 : -1; put(g, new T.BoxGeometry(0.72, 0.42, 0.03), ink, u - side * 0.08, 1.12, 0.2); const a = show.piece(1 + i, 0.695, 0.392); a.position.set(u - side * 0.08, 1.12, 0.217); g.add(a); put(g, new T.CylinderGeometry(0.018, 0.018, 0.2, 12), ink, u - side * 0.08, 0.85, 0.17); put(g, new T.BoxGeometry(0.26, 0.012, 0.18), ink, u - side * 0.08, 0.756, 0.18);
      const m = new T.Group(); m.position.set(u + side * 0.47, 1.1, 0.27); m.rotation.y = -side * 0.55; g.add(m); put(m, new T.BoxGeometry(0.4, 0.25, 0.024), ink, 0, 0, 0); const b = show.piece(3, 0.38, 0.226); b.position.z = 0.0135; m.add(b); put(m, new T.CylinderGeometry(0.014, 0.014, 0.26, 10), ink, 0, -0.22, -0.02); put(m, new T.BoxGeometry(0.17, 0.012, 0.14), ink, 0, -0.34, 0);
      put(g, new T.BoxGeometry(0.4, 0.018, 0.13), ink, u - 0.06, 0.764, 0.5); for (let r = 0; r < 4; r++) for (let c = 0; c < 13; c++) { const h = c / 12, q = turnTo(cyan, violet, h); L.bar(u - 0.06 - 0.18 + c * 0.03, 0.776, 0.455 + r * 0.03, 0.022, 0.007, 0.021, q.map(v => v * 0.35), g.matrix); }
      put(g, new T.SphereGeometry(1, 14, 10), white, u + 0.25, 0.766, 0.5).scale.set(0.03, 0.02, 0.05);
      put(g, new T.CylinderGeometry(0.045, 0.055, 0.012, 16), grey, u + side * 0.58, 0.757, 0.48); put(g, new T.CylinderGeometry(0.008, 0.008, 0.24, 8), grey, u + side * 0.58, 0.88, 0.48); put(g, new T.TorusGeometry(0.082, 0.011, 8, 24, Math.PI), ink, u + side * 0.58, 0.925, 0.48, [0, 0.4, 0]); for (const e of [-1, 1]) put(g, new T.CylinderGeometry(0.04, 0.04, 0.032, 16), [mat(0x2f8fb0), mat(0x7a56b8)][i], u + side * 0.58 + e * 0.082 * Math.cos(0.4), 0.905, 0.48 - e * 0.082 * Math.sin(0.4), [0, 0.4, Math.PI / 2]);
      L.halo(u, 1.1, 0.03, 1.6, 1.0, 0, soft(glow, 0.13), g.matrix);
    });
    put(g, new T.BoxGeometry(0.2, 0.44, 0.42), ink, 0, 0.975, 0.27); for (let i = 0; i < 3; i++) for (let j = 0; j < 14; j++) { const a = j / 14 * 6.283; L.bar(Math.cos(a) * 0.05, 0.835 + i * 0.137 + Math.sin(a) * 0.05, 0.483, 0.022, 0.022, 0.006, turnTo(cyan, violet, (Math.sin(a + i) + 1) / 2), g.matrix); } L.halo(0, 0.97, 0.49, 0.5, 0.7, 0, soft(cyan, 0.14), g.matrix);
    L.bar(0, 0.7, 0.735, 2.66, 0.01, 0.006, cyan, g.matrix); L.halo(0, 0.6, 0.72, 3, 0.7, 0, soft(cyan, 0.08), g.matrix); }
  // six-sided lights on the west wall
  { const g = corner(T, G, 0.128, 4.25, 1), r = 0.17, cells = [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [-1, 1], [1, -1], [2, -1], [3, -1]], hex = new T.CylinderGeometry(r * 0.94, r * 0.94, 0.022, 6).rotateX(Math.PI / 2);
    cells.forEach(([a, b], i) => { const c = turnTo(cyan, violet, i / 8).map(v => v * [0.3, 0.55, 0.4][i % 3]), x = (a + b / 2) * r * 1.76 - 0.3, y = 1.85 + b * r * 1.52; put(g, hex.clone(), new T.MeshBasicMaterial({ color: new T.Color(...c) }), x, y, 0.014); L.halo(x, y, 0.03, 0.75, 0.75, 0, soft(c, 0.16), g.matrix); }); }
  // on the shelves: cups, small figures, boxes, a ball; and light under each board
  { const cols = [0x2f8fb0, 0x7a56b8, 0xd8a13c, 0xc2486a, 0x4d9a6b, 0xe6e8ee].map(c => mat(c)), gold = mat(0xd9ac4c);
    for (let j = 0; j < 5; j++) for (const [n, u] of [[0, 0.47], [1, 1.11]]) { const y = j * 0.394 + 0.03, i = j * 2 + n; L.bar(u, y + 0.352, 0.46, 0.58, 0.008, 0.012, turnTo([2.2, 1.6, 0.9], violet, j / 6).map(v => v * 0.8)); L.halo(u, y + 0.2, 0.18, 0.62, 0.42, 0, [0.12, 0.09, 0.07]);
      if (i % 5 === 0) for (const [d, h] of [[-0.17, 0.2], [0, 0.26], [0.17, 0.17]]) { cyl(u + d, y, 0.3, 0.04, 0.045, 0.03, ink); cyl(u + d, y + 0.03, 0.3, 0.012, 0.012, h * 0.4, gold); cyl(u + d, y + 0.03 + h * 0.4, 0.3, 0.022, 0.055, h * 0.45, gold); }
      if (i % 5 === 1 || i % 5 === 3) for (let q = 0; q < 9; q++) box(u - 0.24 + q * 0.055, y, 0.31, 0.045, 0.2 + (q * 7 % 4) * 0.02, 0.2, cols[(q * 5 + i) % 6]);
      if (i % 5 === 2) for (let q = 0; q < 4; q++) { const x = u - 0.2 + q * 0.135; cyl(x, y, 0.32, 0.045, 0.045, 0.012, ink); cyl(x, y + 0.012, 0.32, 0.034, 0.02, 0.1, cols[q]); ball(x, y + 0.15, 0.32, 0.038, 0.042, 0.038, cols[(q + 5) % 6]); ball(x, y + 0.165, 0.312, 0.042, 0.038, 0.042, cols[(q + 2) % 5]); }
      if (i % 5 === 4) { box(u - 0.12, y, 0.32, 0.26, 0.07, 0.2, white); box(u - 0.12, y + 0.07, 0.32, 0.22, 0.05, 0.18, grey); pad(G, u + 0.15, y, 0.34, cols[1], 0.3); } } }
  // the low cabinet: an old console, a plant of light, cans in the fridge
  box(2.05, 0.62, 0.34, 0.34, 0.08, 0.22, grey); box(2.05, 0.7, 0.32, 0.12, 0.05, 0.02, ink); pad(G, 2.42, 0.62, 0.38, white, -0.3); for (let i = 0; i < 6; i++) cyl(2.9 + (i % 3) * 0.11, 0.15 + (i > 2 ? 0.2 : 0), 0.536, 0.028, 0.028, 0.11, [mat(0x59c4de), mat(0xd86a9a), mat(0xe0c14c)][i % 3]); L.bar(3.03, 0.655, 0.545, 0.36, 0.008, 0.006, [0, 0, 0]); L.bar(3.03, 0.53, 0.538, 0.34, 0.012, 0.006, [1.6, 2.2, 2.5]); L.halo(3.03, 0.34, 0.56, 0.55, 0.62, 0, [0.1, 0.16, 0.2]);
  // a line of light under the ceiling, and two controllers on the sofa
  for (const [x, z, w, d, turn, c] of [[2.575, 0.14, 4.85, 0.016, 0, cyan], [0.14, 2.6, 0.016, 4.95, Math.PI / 2, violet], [5.01, 1.5, 0.016, 2.75, Math.PI / 2, violet], [2.05, 5.21, 3.8, 0.016, 0, cyan]]) { L.bar(x, 2.6, z, w, 0.014, d, c); L.halo(x + (turn ? (x < 1 ? 0.02 : -0.02) : 0), 2.6, z + (turn ? 0 : z < 1 ? 0.02 : -0.02), Math.max(w, d) * 1.1, 0.4, turn, soft(c, 0.08)); }
  pad(G, 2.0, 0.47, 2.55, ink, 0.4); L.done(); return show.tick;
}
