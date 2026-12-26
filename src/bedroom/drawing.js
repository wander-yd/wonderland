// Wander 牆上那張沒畫完的地圖。
// The map on Wander's wall, drawn on a clear canvas that lies over the pinned sheets and the wall between them.
// It thins out towards the right: that part of the world has not been walked yet.
const HILLS = [[0.17, 0.62, 0.13, 1], [0.33, 0.3, 0.12, 0.8], [0.47, 0.66, 0.1, 0.75], [0.6, 0.36, 0.13, 0.9], [0.78, 0.6, 0.12, 0.7], [0.05, 0.2, 0.1, 0.5]];
const height = (u, v) => { let h = 0.06 * Math.sin(u * 31 + v * 9) + 0.05 * Math.sin(v * 27 - u * 14); for (const [x, y, r, k] of HILLS) h += k * Math.exp(-((u - x) ** 2 + ((v - y) * 0.6) ** 2) / (r * r)); return h; };

export const INK = '#4a4148', PURPLE = '#6f5a86', TOAST = '#b0703a';
export function drawMap(w = 2048, h = 1117) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), k = w / 2048; g.lineCap = g.lineJoin = 'round';
  const X = u => u * w, Y = v => (0.21 + v * 0.69) * h,      // the first sheet begins a little below the top of the canvas
     known = u => Math.max(0, Math.min(1, (0.62 - u) / 0.2));       // how sure he is of this part
  // height lines, found cell by cell
  const nx = 170, ny = 93, H = Array.from({ length: (nx + 1) * (ny + 1) }, (_, i) => height(i % (nx + 1) / nx, Math.floor(i / (nx + 1)) / ny));
  for (let l = 1; l < 11; l++) {
    const at = l * 0.1; g.strokeStyle = INK; g.lineWidth = (l % 5 ? 1.7 : 3) * k;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const sure = known(i / nx); if (!sure || i < 7 || j < 2 || j > ny - 3) continue;
      if (sure < 1 && (i * 7 + j * 3) % 10 > sure * 10) continue;                                       // broken lines, then none
      const q = [H[j * (nx + 1) + i], H[j * (nx + 1) + i + 1], H[(j + 1) * (nx + 1) + i + 1], H[(j + 1) * (nx + 1) + i]], P = [[0, 0], [1, 0], [1, 1], [0, 1]], cut = [];
      for (let e = 0; e < 4; e++) { const a = q[e], b = q[(e + 1) % 4]; if (a < at !== b < at) { const t = (at - a) / (b - a), m = P[e], n = P[(e + 1) % 4]; cut.push([X((i + m[0] + (n[0] - m[0]) * t) / nx), Y((j + m[1] + (n[1] - m[1]) * t) / ny)]); } }
      g.globalAlpha = 0.62; for (let e = 0; e + 1 < cut.length; e += 2) { g.beginPath(); g.moveTo(...cut[e]); g.lineTo(...cut[e + 1]); g.stroke(); }
    }
  }
  g.globalAlpha = 1;
  const line = (pts, col, width, dash = []) => { g.strokeStyle = col; g.lineWidth = width * k; g.setLineDash(dash.map(v => v * k)); g.beginPath(); g.moveTo(X(pts[0][0]), Y(pts[0][1])); for (let i = 1; i < pts.length - 1; i++) g.quadraticCurveTo(X(pts[i][0]), Y(pts[i][1]), X((pts[i][0] + pts[i + 1][0]) / 2), Y((pts[i][1] + pts[i + 1][1]) / 2)); g.lineTo(X(pts.at(-1)[0]), Y(pts.at(-1)[1])); g.stroke(); g.setLineDash([]); };
  // a river, and trees where there is forest
  for (const d of [0, 0.012]) line([[0.06, 0.42 + d], [0.13, 0.36 + d], [0.22, 0.45 + d], [0.3, 0.56 + d], [0.38, 0.5 + d], [0.45, 0.4 + d], [0.5, 0.3 + d], [0.53, 0.16 + d]], '#6d8d93', 3);
  for (let i = 0; i < 46; i++) { const u = 0.08 + (i * 0.6180339 % 1) * 0.42, v = 0.14 + (i * 0.7548777 % 1) * 0.72; if (height(u, v) > 0.45) continue; const x = X(u), y = Y(v), s = (9 + i % 4 * 2) * k; g.strokeStyle = '#6a6d62'; g.lineWidth = 2.4 * k; g.beginPath(); g.moveTo(x - s * 0.6, y); g.lineTo(x, y - s * 1.9); g.lineTo(x + s * 0.6, y); g.closePath(); g.stroke(); }
  // the ways he has gone: one gets lost and comes back, one leaves the paper
  line([[0.235, 0.64], [0.2, 0.52], [0.13, 0.5], [0.1, 0.62], [0.13, 0.76], [0.2, 0.8], [0.26, 0.74], [0.24, 0.66]], PURPLE, 6, [3, 13]);
  line([[0.235, 0.64], [0.3, 0.68], [0.36, 0.6], [0.35, 0.44], [0.41, 0.38], [0.43, 0.48], [0.38, 0.5], [0.4, 0.34], [0.48, 0.24], [0.57, 0.3], [0.61, 0.46], [0.67, 0.52], [0.7, 0.4], [0.76, 0.3], [0.84, 0.34], [0.9, 0.24], [0.985, 0.2]], PURPLE, 7, [20, 13]);
  line([[0.235, 0.64], [0.3, 0.8], [0.4, 0.82], [0.5, 0.76], [0.54, 0.84]], TOAST, 6, [14, 12]);
  // home, places worth another look, and notes too small to read
  const hx = X(0.235), hy = Y(0.64), r = 21 * k; g.fillStyle = '#efe7d8'; g.strokeStyle = INK; g.lineWidth = 4 * k; g.beginPath(); for (const [x, y] of [[-0.8, 1], [-0.8, 0], [-1.2, 0], [0, -1.15], [1.2, 0], [0.8, 0], [0.8, 1]]) g.lineTo(hx + x * r, hy + y * r); g.closePath(); g.fill(); g.stroke();
  const ring = (u, v, q = 17, col = TOAST) => { g.strokeStyle = col; g.lineWidth = 4 * k; g.beginPath(); g.ellipse(X(u), Y(v), q * k, q * 0.85 * k, 0.3, 0, 6.6); g.stroke(); };
  const mark = (u, v, s, col = PURPLE) => { g.font = `italic ${s * k}px Georgia, serif`; g.fillStyle = col; g.textAlign = 'center'; g.fillText('?', X(u), Y(v)); };
  ring(0.35, 0.44); ring(0.54, 0.84); ring(0.12, 0.72, 15, INK); mark(0.61, 0.38, 74); mark(0.73, 0.62, 110); mark(0.9, 0.43, 58, TOAST); mark(0.4, 0.29, 50, INK);
  const note = (u, v, rows, len) => { g.strokeStyle = INK; g.lineWidth = 2.6 * k; for (let i = 0; i < rows; i++) { let x = X(u), y = Y(v) + i * 19 * k; const end = x + len * k * (1 - (i * 37 % 10) / 28); while (x < end) { const n = (9 + (x * 7 + i * 13) % 17) * k; g.beginPath(); g.moveTo(x, y); for (let q = 0; q <= n; q += 4 * k) g.lineTo(x + q, y + Math.sin(q / k * 1.1 + x) * 3.2 * k); g.stroke(); x += n + 8 * k; } } };
  note(0.065, 0.92, 2, 170); note(0.42, 0.63, 3, 130); note(0.63, 0.16, 3, 150); note(0.66, 0.84, 2, 120); note(0.82, 0.62, 4, 150);
  // the compass rose
  const cx = X(0.085), cy = Y(0.17), q = 40 * k; g.strokeStyle = INK; g.lineWidth = 2.6 * k; g.beginPath(); g.arc(cx, cy, q, 0, 7); g.stroke(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, s = i ? 1 : 1.55; g.fillStyle = i ? INK : PURPLE; g.beginPath(); g.moveTo(cx + Math.sin(a) * q * s, cy - Math.cos(a) * q * s); g.lineTo(cx + Math.cos(a) * q * 0.2, cy + Math.sin(a) * q * 0.2); g.lineTo(cx - Math.cos(a) * q * 0.2, cy - Math.sin(a) * q * 0.2); g.fill(); }
  return c;
}
