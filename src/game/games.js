// 螢幕上自己會動的小遊戲。
// The little games that play by themselves on the screens. All of them are made up for this house.
const TAU = Math.PI * 2, rnd = i => { const v = Math.sin(i * 127.1 + 3.7) * 43758.5; return v - Math.floor(v); };
const blit = (g, rows, x, y, k, col) => { g.fillStyle = col; rows.forEach((r, j) => [...r].forEach((c, i) => { if (c !== '.') g.fillRect(Math.round(x + (i - r.length / 2) * k), Math.round(y + (j - rows.length / 2) * k), k, k); })); };
const MOTH = [['x..x..x..x', 'xx.x..x.xx', 'xxx.xx.xxx', '.xxxxxxxx.', '..xx..xx..', '.xx....xx.'], ['..........', '.x.x..x.x.', '.xx.xx.xx.', '.xxxxxxxx.', '.xxx..xxx.', '..x....x..']];
const SHIP = ['...xx...', '..xxxx..', '..x..x..', '.xxxxxx.', 'xxxxxxxx', 'x.x..x.x'];
const text = (g, s, x, y, size, col, align = 'center') => { g.fillStyle = col; g.font = `bold ${size}px ui-monospace, Menlo, Consolas, monospace`; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y); };
const sky = (g, w, h, a, b) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(0, 0, w, h); };

// moths fly in formation, a small ship below shoots at them
export function moths(g, w, h, t) {
  sky(g, w, h, '#0b0726', '#1b0f45'); for (let i = 0; i < 40; i++) { g.fillStyle = i % 5 ? '#6b62b8' : '#fff'; g.fillRect(rnd(i) * w, (rnd(i + 50) * h + t * (12 + i % 3 * 14)) % h, 2, 2); }
  const k = w / 128, sway = Math.sin(t * 0.9) * 14 * k, flap = Math.floor(t * 3) % 2, ship = w / 2 + Math.sin(t * 1.3) * w * 0.32;
  for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) if ((r * 6 + c + Math.floor(t / 2.2)) % 9) blit(g, MOTH[(flap + c) % 2], w * (0.17 + c * 0.132) + sway, h * (0.2 + r * 0.115), 1.35 * k, ['#ff6fc4', '#ffc85a', '#6fe3ff', '#a78bff'][r]);
  for (let i = 0; i < 3; i++) { const p = (t * 1.1 + i / 3) % 1; g.fillStyle = '#fff6b0'; g.fillRect(w / 2 + Math.sin((t - p * 0.9) * 1.3) * w * 0.32, h * (0.86 - p * 0.8), 2 * k, 6 * k); }
  blit(g, SHIP, ship, h * 0.9, 2 * k, '#b8f5ff'); text(g, 'MOONLIT MOTHS', w / 2, h * 0.06, 11 * k, '#ffe9a8');
}
// a sledge on a winding road through the snow
export function sledge(g, w, h, t) {
  sky(g, w, h * 0.5, '#1d2f6b', '#f0a9b8'); const y0 = h * 0.42; g.fillStyle = '#5d6aa8'; g.beginPath(); g.moveTo(0, y0); for (let x = 0; x <= w; x += w / 16) g.lineTo(x, y0 - h * 0.13 * Math.abs(Math.sin(x / w * 7 + 1)) - 4); g.lineTo(w, y0); g.fill();
  const turn = Math.sin(t * 0.5) * 0.9;
  for (let y = Math.floor(y0); y < h; y += 2) {
    const d = (y - y0) / (h - y0), z = 1 / (d + 0.04), mid = w / 2 + turn * w * 0.4 * (1 - d) ** 2, half = w * (0.03 + 0.44 * d), band = Math.floor(z * 1.6 + t * 7) % 2;
    g.fillStyle = band ? '#eef4ff' : '#dbe6fa'; g.fillRect(0, y, w, 2); g.fillStyle = band ? '#ff5f86' : '#fff'; g.fillRect(mid - half * 1.1, y, half * 2.2, 2); g.fillStyle = band ? '#7f8fc0' : '#8797c8'; g.fillRect(mid - half, y, half * 2, 2); if (band) { g.fillStyle = '#e8eefc'; g.fillRect(mid - half * 0.03, y, half * 0.06, 2); }
  }
  for (let i = 0; i < 7; i++) { const z = 1 - ((t * 0.55 + i / 7) % 1), d = Math.max(0.01, (1 - z) ** 2.4), side = i % 2 ? 1 : -1, x = w / 2 + turn * w * 0.4 * (1 - d) ** 2 + side * w * (0.06 + 0.62 * d), y = y0 + (h - y0) * d, q = h * 0.42 * d + 2; g.fillStyle = '#24564e'; for (let j = 0; j < 3; j++) { g.beginPath(); g.moveTo(x, y - q * (1 - j * 0.24)); g.lineTo(x - q * (0.18 + j * 0.08), y - q * (0.5 - j * 0.24)); g.lineTo(x + q * (0.18 + j * 0.08), y - q * (0.5 - j * 0.24)); g.fill(); } }
  const x = w / 2 + turn * w * 0.1, y = h * 0.88, k = w / 100; g.fillStyle = 'rgba(40,50,100,.35)'; g.fillRect(x - 13 * k, y + 5 * k, 26 * k, 3 * k); g.fillStyle = '#c2314f'; g.fillRect(x - 11 * k, y - 5 * k, 22 * k, 9 * k); g.fillStyle = '#ffd166'; g.fillRect(x - 12 * k, y + 3 * k, 24 * k, 2 * k); g.fillStyle = '#ffc9d6'; g.beginPath(); g.arc(x, y - 10 * k, 6 * k, 0, TAU); g.fill();
  text(g, `${Math.floor(118 + 14 * Math.sin(t * 0.7))} km/h`, w * 0.96, h * 0.08, h * 0.07, '#fff', 'right'); text(g, 'SNOW LINE', w * 0.04, h * 0.08, h * 0.07, '#ffe9a8', 'left');
}
// lily pads: a dragon hops from leaf to leaf up the pond
export function lilies(g, w, h, t) {
  sky(g, w, h, '#0c5b6b', '#06303f'); const k = w / 128, up = t * 0.55, hop = up % 1, pad = n => w * (0.5 + 0.32 * Math.sin(n * 2.4)), y = n => h * (0.72 - (n - up) * 0.2);
  for (let i = 0; i < 12; i++) { g.strokeStyle = 'rgba(160,240,240,.25)'; g.lineWidth = k; g.beginPath(); g.ellipse(rnd(i) * w, (rnd(i + 9) * h + up * h * 0.2) % h, 9 * k, 3 * k, 0, 0, TAU); g.stroke(); }
  const n0 = Math.floor(up); for (let n = n0 - 2; n < n0 + 5; n++) { g.fillStyle = '#3fae6a'; g.beginPath(); g.ellipse(pad(n), y(n), 17 * k, 8 * k, 0, 0.35, TAU - 0.35); g.lineTo(pad(n), y(n)); g.fill(); if ((n % 3 + 3) % 3 === 0) { g.fillStyle = '#ffb3da'; for (let j = 0; j < 5; j++) { const a = j * TAU / 5; g.beginPath(); g.arc(pad(n) - 9 * k + Math.cos(a) * 4 * k, y(n) - 3 * k + Math.sin(a) * 3 * k, 3 * k, 0, TAU); g.fill(); } g.fillStyle = '#ffe48a'; g.fillRect(pad(n) - 10 * k, y(n) - 4 * k, 3 * k, 3 * k); } }
  const x = pad(n0) + (pad(n0 + 1) - pad(n0)) * hop, v = y(n0) + (y(n0 + 1) - y(n0)) * hop - Math.sin(hop * Math.PI) * 22 * k - 7 * k; g.fillStyle = '#ff9db4'; g.beginPath(); g.ellipse(x, v, 8 * k, 6.5 * k, 0, 0, TAU); g.fill(); g.fillStyle = '#ffd7df'; g.beginPath(); g.moveTo(x - 6 * k, v - 4 * k); g.lineTo(x - 9 * k, v - 12 * k); g.lineTo(x - 2 * k, v - 6 * k); g.moveTo(x + 6 * k, v - 4 * k); g.lineTo(x + 9 * k, v - 12 * k); g.lineTo(x + 2 * k, v - 6 * k); g.fill(); g.fillStyle = '#3a1830'; g.fillRect(x - 4 * k, v - 2 * k, 2 * k, 3 * k); g.fillRect(x + 2 * k, v - 2 * k, 2 * k, 3 * k);
  text(g, 'LILY HOP', w / 2, h * 0.07, 12 * k, '#fff2b8'); text(g, String(n0 * 10 % 10000).padStart(4, '0'), w * 0.96, h * 0.94, 10 * k, '#aef', 'right');
}
// a ball that knocks lanterns out of a wall
export function lanterns(g, w, h, t) {
  sky(g, w, h, '#2a0d2e', '#120718'); const k = w / 128, tri = v => Math.abs(((v % 2) + 2) % 2 - 1), bx = w * (0.08 + 0.84 * tri(t * 0.63)), by = h * (0.42 + 0.46 * tri(t * 0.9)), gone = Math.floor(t * 1.5) % 40;
  for (let r = 0; r < 5; r++) for (let c = 0; c < 8; c++) { const i = r * 8 + c; if (rnd(i + 5) * 40 < gone) continue; const x = w * (0.06 + c * 0.112), y = h * (0.15 + r * 0.055); g.fillStyle = ['#ff5a5f', '#ff914d', '#ffce54', '#8be28b', '#63c7ff'][r]; g.beginPath(); g.roundRect(x, y, w * 0.1, h * 0.044, 3 * k); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x + 2 * k, y + k, w * 0.06, k); }
  g.fillStyle = '#fff'; g.beginPath(); g.arc(bx, by, 3 * k, 0, TAU); g.fill(); g.fillStyle = '#ffd166'; g.beginPath(); g.roundRect(Math.min(w * 0.86, Math.max(w * 0.14, bx)) - 13 * k, h * 0.92, 26 * k, 4 * k, 2 * k); g.fill(); text(g, 'LANTERN NIGHT', w / 2, h * 0.07, 11 * k, '#ffd9a0');
}
// a valley seen from above, with small camps and a map
export function valley(g, w, h, t) {
  g.fillStyle = '#365a48'; g.fillRect(0, 0, w, h); const s = h / 144; for (let i = 0; i < 60; i++) { g.fillStyle = i % 3 ? '#2d4d3e' : '#42694f'; const x = (rnd(i) * w * 1.2 - t * 6 * s % (w * 1.2) + w * 1.2) % (w * 1.2) - w * 0.1; g.beginPath(); g.ellipse(x, rnd(i + 80) * h, (6 + rnd(i + 7) * 14) * s, (4 + rnd(i + 3) * 7) * s, 0, 0, TAU); g.fill(); }
  g.strokeStyle = '#4d9ab8'; g.lineWidth = 13 * s; g.beginPath(); for (let x = -10; x <= w + 10; x += 10) g.lineTo(x, h * 0.55 + Math.sin(x / w * 5 + t * 0.06) * h * 0.2); g.stroke();
  for (let i = 0; i < 9; i++) { const a = t * 0.4 + i * 0.7, x = w * 0.5 + Math.cos(a + i) * w * 0.26, y = h * 0.42 + Math.sin(a * 1.2 + i) * h * 0.24; g.fillStyle = i < 5 ? '#7fd4ff' : '#ff8a6b'; g.fillRect(x - 3 * s, y - 5 * s, 6 * s, 8 * s); g.fillStyle = '#1c2a22'; g.fillRect(x - 5 * s, y - 10 * s, 10 * s, 2 * s); g.fillStyle = i < 5 ? '#8bf08b' : '#ffcf5a'; g.fillRect(x - 5 * s, y - 10 * s, (4 + 6 * rnd(i)) * s, 2 * s); }
  g.fillStyle = 'rgba(12,16,24,.82)'; g.fillRect(0, h * 0.84, w, h * 0.16); g.fillRect(w * 0.82, h * 0.62, w * 0.18, h * 0.38); g.strokeStyle = '#c9a85a'; g.lineWidth = s; g.strokeRect(w * 0.825, h * 0.63, w * 0.17, h * 0.36); for (let i = 0; i < 5; i++) { g.fillStyle = ['#5aa9e6', '#e6705a', '#e6c65a', '#8f6be6', '#5ae6a0'][i]; g.fillRect(w * (0.32 + i * 0.07), h * 0.87, h * 0.1, h * 0.1); } g.fillStyle = '#79c98f'; g.fillRect(w * 0.04, h * 0.89, w * 0.2, h * 0.03); g.fillStyle = '#5a93e6'; g.fillRect(w * 0.04, h * 0.94, w * 0.15, h * 0.03);
}
// what stands on a second screen: a chat, a list, a level meter
export function chat(g, w, h, t) {
  g.fillStyle = '#171a24'; g.fillRect(0, 0, w, h); g.fillStyle = '#212636'; g.fillRect(0, 0, w * 0.2, h); const s = h / 144;
  for (let i = 0; i < 5; i++) { g.fillStyle = ['#7a8cff', '#ff8ab8', '#6fe0b8', '#ffcf6b', '#9fa7bd'][i]; g.beginPath(); g.arc(w * 0.1, (16 + i * 25) * s, 7 * s, 0, TAU); g.fill(); }
  const n = Math.floor(t * 0.5); for (let i = 0; i < 6; i++) { const q = n + i, y = (12 + i * 21) * s; g.fillStyle = ['#7a8cff', '#ff8ab8', '#6fe0b8'][q % 3]; g.fillRect(w * 0.25, y, w * 0.14, 5 * s); g.fillStyle = '#8d95ad'; g.fillRect(w * 0.25, y + 8 * s, w * (0.25 + 0.42 * rnd(q)), 5 * s); }
}
// What a cabinet shows besides its game: that it waits for somebody, that it begins (t counts from the start button), and that the round is over.
export function press(g, w, h, t) { if (t % 1.6 > 1.05) return; g.fillStyle = 'rgba(10,6,24,.72)'; g.fillRect(w * 0.16, h * 0.55, w * 0.68, h * 0.13); text(g, 'PRESS START', w / 2, h * 0.617, h * 0.078, '#fff'); }
export function ready(g, w, h, t) { g.fillStyle = '#05040c'; g.fillRect(0, 0, w, h); if (t < 0.35) { const k = Math.min(1, t / 0.18), y = t < 0.18 ? 2 : h * (t - 0.18) / 0.17; g.fillStyle = '#eaf6ff'; g.fillRect(w * (1 - k) / 2, (h - y) / 2, w * k, y); return; } text(g, 'READY', w / 2, h * 0.44, h * 0.13, '#ffe48a'); g.fillStyle = '#3fd8ff'; g.fillRect(w * 0.2, h * 0.58, w * 0.6 * Math.min(1, (t - 0.35) / 0.8), h * 0.03); }
export function over(g, w, h, t) { g.fillStyle = '#0b0620'; g.fillRect(0, 0, w, h); if (t % 0.5 < 0.4) text(g, 'NICE!', w / 2, h * 0.45, h * 0.2, '#ff8ad4'); text(g, 'SEE YOU AGAIN', w / 2, h * 0.66, h * 0.07, '#a8ecff'); }
