// 影音休息室的電視在播什麼：一場雙人遊戲和一段短片，都是用程式畫的。
// What the television in the lounge shows: a game for two and a short film. Both are drawn here, and made up for this house.
// Each is (g, w, h, t): a canvas, its size, and the time in seconds.
const TAU = Math.PI * 2, rnd = i => { const v = Math.sin(i * 91.7 + 11.3) * 43758.5; return v - Math.floor(v); };
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = (v, a = 0, b = 1) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); }, wrap = (v, n) => ((v % n) + n) % n;
const sky = (g, w, h, ...cols) => { const q = g.createLinearGradient(0, 0, 0, h); cols.forEach((c, i) => q.addColorStop(i / (cols.length - 1), c)); g.fillStyle = q; g.fillRect(0, 0, w, h); };
const glow = (g, x, y, r, col) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, col); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
const dot = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
const poly = (g, ...p) => { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); };
const pine = (g, x, y, s, col, snow) => { for (let j = 0; j < 3; j++) { const top = y - s * (1 - j * 0.25), low = y - s * (0.5 - j * 0.23), r = s * (0.17 + j * 0.08); g.fillStyle = col; poly(g, [x, top], [x + r, low], [x - r, low]); if (snow) { g.fillStyle = snow; poly(g, [x, top], [x + r * 0.45, top + (low - top) * 0.45], [x, top + (low - top) * 0.36], [x - r * 0.45, top + (low - top) * 0.45]); } } };

// Two small foxes run through a snowy night together, jump over what lies in the way and gather lanterns.
const EVERY = 300, KIND = n => Math.floor(rnd(n + 3) * 3);                  // something lies in the way every so many steps
const hill = x => Math.sin(x / 210) * 16 + Math.sin(x / 77 + 1) * 6;
const hop = x => { const d = wrap(x + EVERY / 2, EVERY) - EVERY / 2; return Math.abs(d) < 82 ? 74 * (1 - (d / 82) ** 2) : 0; };
export const caught = t => Math.floor((t * 150 + 190) / EVERY) % 1000;
export function foxes(g, w, h, t) {
  const k = h / 360, W = w / k, run = t * 150, base = 288; g.save(); g.scale(k, k);
  sky(g, W, 360, '#131a4a', '#3a3f8f', '#c97fa8'); g.fillStyle = '#fff6dc'; dot(g, W * 0.78, 74, 30); g.fillStyle = '#2b3178'; dot(g, W * 0.78 + 13, 66, 26);
  for (let i = 0; i < 46; i++) { g.fillStyle = `rgba(255,255,255,${0.35 + 0.5 * Math.abs(Math.sin(t * 0.8 + i))})`; g.fillRect(rnd(i) * W, rnd(i + 60) * 170, 2, 2); }
  for (const [far, y, high, col] of [[0.1, 236, 90, '#5a5aa6'], [0.22, 262, 58, '#444a90']]) { g.fillStyle = col; g.beginPath(); g.moveTo(0, 360); for (let x = 0; x <= W + 12; x += 12) { const u = (x + run * far) / 90; g.lineTo(x, y - high * (0.5 + 0.35 * Math.sin(u) + 0.15 * Math.sin(u * 2.7 + 2))); } g.lineTo(W + 12, 360); g.fill(); }
  for (let i = 0; i < 16; i++) { const span = W + 160, x = wrap(rnd(i + 20) * span * 1.0 + i * 61 - run * 0.45, span) - 80; pine(g, x, 286, 62 + rnd(i) * 52, '#27306b', '#8f95d2'); }
  const X = run - W * 0.36, ground = x => base + hill(x);
  g.fillStyle = '#eef2ff'; g.beginPath(); g.moveTo(0, 360); for (let x = 0; x <= W + 10; x += 10) g.lineTo(x, ground(X + x)); g.lineTo(W + 10, 360); g.fill();
  g.strokeStyle = '#ffffff'; g.lineWidth = 5; g.beginPath(); for (let x = 0; x <= W + 10; x += 10) g.lineTo(x, ground(X + x) + 1); g.stroke(); g.fillStyle = '#ccd5f6'; for (let n = Math.floor(X / 46); n * 46 < X + W; n++) g.fillRect(n * 46 - X, ground(n * 46) + 18 + rnd(n) * 38, 16 + rnd(n + 9) * 14, 3);
  for (let n = Math.floor(X / EVERY) - 1; n * EVERY < X + W + 80; n++) {
    const at = n * EVERY, x = at - X, y = ground(at), what = KIND(n);
    if (what === 0) { g.fillStyle = '#6b4a3a'; g.beginPath(); g.roundRect(x - 30, y - 22, 60, 24, 11); g.fill(); g.fillStyle = '#d6b894'; dot(g, x + 24, y - 10, 10); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x - 27, y - 26, 46, 9, 5); g.fill(); }
    if (what === 1) { g.fillStyle = '#f7f9ff'; dot(g, x, y - 10, 17); dot(g, x, y - 33, 11); g.fillStyle = '#23264a'; dot(g, x - 5, y - 35, 1.8); dot(g, x + 1, y - 35, 1.8); g.fillStyle = '#ff914d'; poly(g, [x - 5, y - 32], [x - 16, y - 30], [x - 5, y - 28]); }
    if (what === 2) { g.fillStyle = '#7fc9ee'; poly(g, [x - 30, y + 2], [x - 18, y - 26], [x - 9, y - 6], [x + 2, y - 36], [x + 13, y - 8], [x + 21, y - 22], [x + 30, y + 2]); }
    if (at > run - 34) { const u = x, v = y - 116 + Math.sin(t * 3 + n) * 4; glow(g, u, v, 34, 'rgba(255,196,90,.65)'); g.fillStyle = '#e2503f'; g.beginPath(); g.ellipse(u, v, 11, 13, 0, 0, TAU); g.fill(); g.fillStyle = '#ffd98a'; g.beginPath(); g.ellipse(u, v, 5, 11, 0, 0, TAU); g.fill(); g.fillStyle = '#7a2a22'; g.fillRect(u - 5, v - 16, 10, 4); g.fillRect(u - 5, v + 12, 10, 4); }
  }
  const fox = (at, coat, belly, scarf) => {
    const up = hop(at), x = at - X, y = ground(at) - up, step = up ? 0.9 : Math.sin(at / 9), tip = up ? clamp((wrap(at + EVERY / 2, EVERY) - EVERY / 2) / 160, -0.4, 0.4) : 0; g.fillStyle = 'rgba(80,90,160,.28)'; g.beginPath(); g.ellipse(x, ground(at) + 3, 24 - up * 0.1, 4, 0, 0, TAU); g.fill();
    g.save(); g.translate(x, y - 21); g.rotate(tip); g.strokeStyle = '#3a2430'; g.lineWidth = 5; g.lineCap = 'round'; for (const [a, s] of [[-13, 1], [-8, -1], [11, -1], [15, 1]]) { g.beginPath(); g.moveTo(a, 6); g.lineTo(a + step * s * 9, 19 - Math.abs(step) * 2); g.stroke(); }
    g.fillStyle = coat; g.beginPath(); g.ellipse(-31, -7 + step * 2, 17, 8, 0.5 + step * 0.12, 0, TAU); g.fill(); g.fillStyle = belly; dot(g, -43, -13 + step * 3, 6); g.fillStyle = coat; g.beginPath(); g.ellipse(0, 0, 22, 12, 0, 0, TAU); g.fill(); g.fillStyle = belly; g.beginPath(); g.ellipse(4, 6, 14, 5, 0, 0, TAU); g.fill();
    g.fillStyle = coat; poly(g, [13, -20], [15, -37], [25, -24]); poly(g, [24, -24], [31, -37], [34, -20]); dot(g, 24, -15, 12); g.fillStyle = belly; poly(g, [26, -14], [41, -8], [25, -4]); g.fillStyle = '#2a1822'; dot(g, 40, -9, 2.6); dot(g, 28, -17, 2.2); g.fillStyle = scarf; g.beginPath(); g.roundRect(9, -7, 18, 7, 3); g.fill(); poly(g, [11, -5], [-12, -13 + step * 4], [-10, -4 + step * 4]); g.restore();
  };
  fox(run - 78, '#8fa3d8', '#eef1ff', '#ffce54'); fox(run, '#ef7f45', '#fff0e0', '#4fd0b8');
  for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(255,255,255,.8)'; dot(g, wrap(rnd(i) * W - run * (0.3 + rnd(i + 5) * 0.5), W), wrap(rnd(i + 40) * 360 + t * (30 + rnd(i) * 40), 360), 1.1 + rnd(i + 2) * 1.8); }
  const tag = (x, col, name, n) => { g.fillStyle = 'rgba(15,18,56,.55)'; g.beginPath(); g.roundRect(x, 14, 124, 30, 15); g.fill(); g.fillStyle = col; dot(g, x + 16, 29, 8); g.fillStyle = '#fff'; g.font = 'bold 15px system-ui, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText(name, x + 31, 30); g.textAlign = 'right'; g.fillText('× ' + n, x + 112, 30); };
  tag(16, '#ef7f45', '1P', caught(t)); tag(W - 140, '#8fa3d8', '2P', caught(t - 0.52)); g.restore();
}

// "The Last Train": a night train through the mountains, in four shots of twelve seconds. Wide, so there is black above and below.
const SHOT = 12;
const SHOTS = [
  // over the viaduct, under the moon
  (g, w, h, t) => {
    sky(g, w, h, '#050b1f', '#13254a', '#33507c'); for (let i = 0; i < 80; i++) { g.fillStyle = `rgba(220,232,255,${0.2 + 0.6 * rnd(i + 4)})`; g.fillRect(rnd(i) * w, rnd(i + 30) * h * 0.55, 1.6, 1.6); }
    glow(g, w * 0.27, h * 0.27, h * 0.5, 'rgba(170,200,255,.35)'); g.fillStyle = '#f2f5ff'; dot(g, w * 0.27, h * 0.27, h * 0.085);
    const ridge = (y, high, col, far, seed) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, h); for (let i = -1; i <= 14; i++) { const x = i * w / 11 - t * far; g.lineTo(x, y - high * rnd(i + seed)); g.lineTo(x + w / 22, y - high * 0.3 * rnd(i + seed + 40)); } g.lineTo(w, h); g.fill(); };
    ridge(h * 0.66, h * 0.36, '#263f68', 2, 7); ridge(h * 0.78, h * 0.26, '#1a2d50', 4, 23);
    const y = h * 0.6; g.fillStyle = '#0c1730'; g.fillRect(0, y, w, h * 0.045); for (let x = -((t * 6) % (w / 7)); x < w; x += w / 7) { g.fillRect(x, y, w * 0.022, h * 0.4); g.beginPath(); g.moveTo(x, y + h * 0.04); g.arc(x + w / 14 + w * 0.011, y + h * 0.16, w / 14 - w * 0.011, Math.PI, 0); g.lineTo(x + w / 7, y + h * 0.04); g.fill(); }
    const head = -w * 0.1 + t / SHOT * w * 1.7, long = w * 0.135, high = h * 0.085; glow(g, head + 6, y - high * 0.4, h * 0.45, 'rgba(255,226,160,.5)');
    for (let i = 0; i < 6; i++) { const x = head - (i + 1) * (long + 4); g.fillStyle = i ? '#1c1420' : '#120d16'; g.beginPath(); g.roundRect(x, y - high, long, high * 0.92, 4); g.fill(); if (i) for (let j = 0; j < 6; j++) { g.fillStyle = (i * 7 + j) % 5 ? '#ffcf7d' : '#6d5636'; g.fillRect(x + long * (0.07 + j * 0.152), y - high * 0.74, long * 0.1, high * 0.36); } }
    for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(200,212,236,${0.26 * (1 - i / 9)})`; dot(g, head - long * 0.75 - i * w * 0.036, y - high * 1.35 - i * h * 0.012 - Math.sin(i + t * 2) * 3, h * (0.024 + i * 0.008)); }
  },
  // inside: a cup by the window, trees going past
  (g, w, h, t) => {
    sky(g, w, h, '#2a1712', '#3a2118'); const x0 = w * 0.2, x1 = w * 0.86, y0 = h * 0.1, y1 = h * 0.7; g.save(); g.beginPath(); g.roundRect(x0, y0, x1 - x0, y1 - y0, 18); g.clip(); sky(g, w, h, '#0a1632', '#2b4672', '#6d88b0');
    for (const [far, s, col] of [[60, 0.34, '#22395f'], [150, 0.52, '#13233f'], [330, 0.8, '#0a1428']]) for (let i = 0; i < 12; i++) pine(g, wrap(i * w * 0.14 + rnd(i) * 60 - t * far, w * 1.6) - w * 0.2, y1 + h * 0.06, h * s * (0.7 + rnd(i + 8) * 0.5), col);
    for (let i = 0; i < 50; i++) { g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(wrap(rnd(i) * w - t * (300 + rnd(i) * 300), w), wrap(rnd(i + 9) * h + t * 40, h), 14, 1.6); } g.restore();
    g.strokeStyle = '#5d3a27'; g.lineWidth = h * 0.035; g.beginPath(); g.roundRect(x0, y0, x1 - x0, y1 - y0, 18); g.stroke(); const jog = Math.sin(t * 9) * 0.8 + Math.sin(t * 5.3);
    g.fillStyle = '#6a3f28'; g.fillRect(0, h * 0.8 + jog, w, h * 0.2); g.fillStyle = '#8d5937'; g.fillRect(0, h * 0.8 + jog, w, h * 0.022);
    const lx = w * 0.72, ly = h * 0.8 + jog; g.fillStyle = '#b98a45'; g.fillRect(lx - 3, ly - h * 0.2, 6, h * 0.2); g.fillRect(lx - 18, ly - 5, 36, 6); g.fillStyle = '#ffdf9c'; poly(g, [lx - 18, ly - h * 0.29], [lx + 18, ly - h * 0.29], [lx + 34, ly - h * 0.17], [lx - 34, ly - h * 0.17]); glow(g, lx, ly - h * 0.22, h * 0.62, 'rgba(255,190,100,.5)');
    const cx = w * 0.42, cy = h * 0.8 + jog; g.fillStyle = '#eee3cf'; g.beginPath(); g.moveTo(cx - 25, cy - 40); g.lineTo(cx + 25, cy - 40); g.quadraticCurveTo(cx + 23, cy, cx + 10, cy); g.lineTo(cx - 10, cy); g.quadraticCurveTo(cx - 23, cy, cx - 25, cy - 40); g.fill(); g.strokeStyle = '#eee3cf'; g.lineWidth = 6; g.beginPath(); g.arc(cx + 27, cy - 24, 10, -1.4, 1.5); g.stroke(); g.fillStyle = '#7b4a2a'; g.beginPath(); g.ellipse(cx, cy - 39, 23, 4.5, 0, 0, TAU); g.fill();
    g.lineWidth = 4; for (let j = -1; j <= 1; j++) { g.strokeStyle = 'rgba(255,246,232,.26)'; g.beginPath(); for (let i = 0; i <= 12; i++) g.lineTo(cx + j * 11 + Math.sin(i * 0.6 - t * 2 + j) * (2 + i * 0.7), cy - 46 - i * h * 0.021); g.stroke(); }
    g.fillStyle = '#7d2f35'; g.save(); g.translate(w * 0.55, cy); g.rotate(-0.04); g.fillRect(-46, -13, 92, 13); g.fillStyle = '#e9dcc0'; g.fillRect(-42, -9, 88, 6); g.restore();
  },
  // a small station: the lamp, the snow, and a light coming nearer
  (g, w, h, t) => {
    sky(g, w, h, '#0a1024', '#1d2a4c', '#46587f'); for (let i = 0; i < 14; i++) pine(g, rnd(i + 2) * w, h * 0.74, h * (0.3 + rnd(i) * 0.3), i % 2 ? '#111d38' : '#182644', '#5b6f98'); g.fillStyle = '#c5d2ea'; g.fillRect(0, h * 0.72, w, h * 0.28);
    const near = smooth(t, 1, 11), px = w * 0.47, py = h * 0.665; g.strokeStyle = '#4a5878'; g.lineWidth = 4; for (const e of [-1, 1]) { g.beginPath(); g.moveTo(px + e * 2, py + 10); g.lineTo(px + e * w * 0.2 - w * 0.04, h); g.stroke(); }
    const s = h * (0.018 + 0.2 * near ** 2.4), y = py + h * 0.02 + s * 0.4; if (near > 0.2) { g.fillStyle = '#17121c'; g.beginPath(); g.roundRect(px - s * 0.75, y - s * 1.15, s * 1.5, s * 1.6, s * 0.2); g.fill(); } glow(g, px, y, h * (0.08 + 0.95 * near ** 1.8), `rgba(255,232,176,${0.5 + 0.45 * near})`); g.fillStyle = '#fffbe8'; dot(g, px, y, s * 0.24 + 2);
    g.fillStyle = '#e8eefb'; poly(g, [w * 0.62, h * 0.7], [w, h * 0.7], [w, h], [w * 0.7, h]); g.fillStyle = '#93a3c4'; poly(g, [w * 0.62, h * 0.7], [w * 0.7, h], [w * 0.68, h], [w * 0.61, h * 0.71]);
    const lx = w * 0.79; g.fillStyle = '#1a1c2c'; g.fillRect(lx - 4, h * 0.22, 8, h * 0.56); g.fillRect(lx - 4, h * 0.22, w * 0.05, 5); g.fillRect(lx + w * 0.036, h * 0.22, 16, 8); glow(g, lx + w * 0.045, h * 0.29, h * 0.55, 'rgba(255,196,110,.6)'); g.fillStyle = '#ffe9b6'; g.beginPath(); g.roundRect(lx + w * 0.034, h * 0.245, 21, 27, 6); g.fill();
    g.fillStyle = '#33293a'; g.fillRect(w * 0.86, h * 0.68, w * 0.1, 6); g.fillRect(w * 0.87, h * 0.68, 5, h * 0.09); g.fillRect(w * 0.945, h * 0.68, 5, h * 0.09); g.fillStyle = '#8a4a36'; g.beginPath(); g.roundRect(w * 0.885, h * 0.62, w * 0.042, h * 0.06, 5); g.fill();
    for (let i = 0; i < 110; i++) { const f = 0.4 + rnd(i + 3); g.fillStyle = `rgba(255,255,255,${0.35 + 0.5 * rnd(i)})`; dot(g, wrap(rnd(i) * w + Math.sin(t * 0.7 + i) * 14 - t * 9 * f, w), wrap(rnd(i + 70) * h + t * 38 * f, h), 1 + 2.2 * rnd(i + 5)); }
  },
  // northern lights, and the train small below them
  (g, w, h, t) => {
    sky(g, w, h, '#040818', '#0b1a34', '#1c3a50'); for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(230,240,255,${0.2 + 0.7 * rnd(i + 4)})`; g.fillRect(rnd(i) * w, rnd(i + 30) * h * 0.7, 1.7, 1.7); }
    for (const [y, a, col, v] of [[0.3, 0.1, '96,240,176', 0.35], [0.4, 0.07, '110,190,240', -0.28], [0.22, 0.06, '190,130,240', 0.22]]) for (let x = 0; x < w; x += 5) { const u = x / w, top = h * (y + a * Math.sin(u * 5 + t * v) + 0.03 * Math.sin(u * 17 - t * v * 2)), long = h * (0.24 + 0.1 * Math.sin(u * 9 + t * 0.5)), q = g.createLinearGradient(0, top - long, 0, top); q.addColorStop(0, `rgba(${col},0)`); q.addColorStop(0.85, `rgba(${col},${0.24 + 0.14 * Math.sin(u * 23 + t)})`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(x, top - long, 5, long); }
    g.fillStyle = '#0d1a30'; g.beginPath(); g.moveTo(0, h); for (let i = 0; i <= 10; i++) g.lineTo(i * w / 10, h * (0.74 - 0.2 * rnd(i + 12))); g.lineTo(w, h); g.fill(); g.fillStyle = '#a9bddb'; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 20) g.lineTo(x, h * (0.83 + 0.02 * Math.sin(x / 130))); g.lineTo(w, h); g.fill();
    const head = w * (0.12 + 0.62 * t / SHOT); for (let i = 0; i < 7; i++) { g.fillStyle = '#14121e'; g.fillRect(head - i * 25, h * 0.825, 23, 9); g.fillStyle = '#ffd487'; for (let j = 0; j < 3; j++) g.fillRect(head - i * 25 + 3 + j * 7, h * 0.825 + 2.5, 4, 3); } glow(g, head + 24, h * 0.835, h * 0.16, 'rgba(255,226,160,.8)');
    for (let i = 0; i < 9; i++) pine(g, w * (i / 8 + 0.03 * Math.sin(i * 4)), h * 1.03, h * (0.16 + 0.12 * rnd(i + 50)), '#0a1426', '#6f86a8');
  },
];
export const FILM = SHOT * SHOTS.length;
export function lastTrain(g, w, h, t) {
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h); const at = wrap(t, FILM), n = Math.min(SHOTS.length - 1, Math.floor(at / SHOT)), s = at - n * SHOT, tall = Math.min(h, w / 2.2), y = (h - tall) / 2;
  g.save(); g.translate(0, y); g.beginPath(); g.rect(0, 0, w, tall); g.clip(); const k = tall / 291; g.scale(k, k); SHOTS[n](g, w / k, 291, s); g.restore();
  const dark = 1 - smooth(s, 0, 1.1) * (1 - smooth(s, SHOT - 0.9, SHOT)); if (dark > 0) { g.fillStyle = `rgba(0,0,0,${dark.toFixed(3)})`; g.fillRect(0, 0, w, h); }
}
