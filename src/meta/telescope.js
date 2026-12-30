// 看望遠鏡：彎下腰，畫面變成圓圓的鏡頭。晚上看月亮、土星和星團，白天看遠山。
// Looking through the telescope. Whoever uses it bends down to it; for you the picture becomes what stands in the eyepiece, one thing after the other.
import { smooth } from '../maths.js';

// 可以改：LONG 是看多久（秒）。
const LONG = 9, SIZE = 720;
const random = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function sky(g, r, n) { g.fillStyle = '#05070f'; g.fillRect(0, 0, SIZE, SIZE); for (let i = 0; i < n; i++) { const s = 0.5 + r() ** 4 * 2; g.globalAlpha = 0.25 + 0.7 * r(); g.fillStyle = ['#fff', '#cfdcff', '#ffe9cf'][i % 3]; g.beginPath(); g.arc(r() * SIZE, r() * SIZE, s, 0, 7); g.fill(); } g.globalAlpha = 1; }
const glow = (g, x, y, a, b, c) => { const q = g.createRadialGradient(x, y, a, x, y, b); q.addColorStop(0, c); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - b, y - b, 2 * b, 2 * b); };
// What there is to see at night, and the hills by day.
const NIGHT = [
  function moon(g) {
    const r = random(77), c = SIZE / 2, R = 225; sky(g, r, 60); glow(g, c, c, R * 0.95, R * 1.35, 'rgba(214,220,240,.28)'); g.save(); g.beginPath(); g.arc(c, c, R, 0, 7); g.clip(); g.fillStyle = '#d9d5ca'; g.fillRect(0, 0, SIZE, SIZE);
    for (const [x, y, a, b] of [[-0.35, -0.38, 0.3, 0.24], [0.1, -0.42, 0.2, 0.17], [0.3, -0.2, 0.17, 0.2], [0.5, 0.02, 0.15, 0.12], [-0.52, 0.02, 0.2, 0.34], [-0.2, 0.3, 0.2, 0.15], [0.62, -0.32, 0.09, 0.11]]) { g.fillStyle = 'rgba(128,128,134,.62)'; g.filter = 'blur(9px)'; g.beginPath(); g.ellipse(c + x * R, c + y * R, a * R, b * R, x, 0, 7); g.fill(); } g.filter = 'none';
    for (let i = 0; i < 170; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 0.97, x = c + Math.cos(a) * d * R, y = c + Math.sin(a) * d * R, s = 2 + r() ** 5 * 22, flat = Math.sqrt(1 - d * d * 0.9); g.save(); g.translate(x, y); g.rotate(a); g.scale(flat, 1); g.fillStyle = 'rgba(96,94,98,.22)'; g.beginPath(); g.arc(0, 0, s, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,253,244,.42)'; g.lineWidth = 1.2; g.beginPath(); g.arc(0, 0, s, a * 0 + 2, 5); g.stroke(); g.restore(); }
    for (const [x, y, n, l] of [[-0.12, 0.72, 15, 0.55], [-0.3, -0.02, 11, 0.24]]) { g.fillStyle = 'rgba(255,254,248,.8)'; g.beginPath(); g.arc(c + x * R, c + y * R, 7, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,254,248,.2)'; g.lineWidth = 3; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + r() * 0.3, d = l * R * (0.4 + 0.6 * r()); g.beginPath(); g.moveTo(c + x * R, c + y * R); g.lineTo(c + x * R + Math.cos(a) * d, c + y * R + Math.sin(a) * d); g.stroke(); } }
    const dark = g.createRadialGradient(c - R * 0.55, c - R * 0.1, R * 0.7, c - R * 0.55, c - R * 0.1, R * 1.62); dark.addColorStop(0, 'rgba(5,7,15,0)'); dark.addColorStop(0.55, 'rgba(5,7,15,.35)'); dark.addColorStop(0.85, 'rgba(5,7,15,.96)'); g.fillStyle = dark; g.fillRect(0, 0, SIZE, SIZE); g.restore();
  },
  function saturn(g) {
    const r = random(31), c = SIZE / 2, R = 74; sky(g, r, 90); g.save(); g.translate(c, c); g.rotate(-0.3); glow(g, 0, 0, R, R * 2.6, 'rgba(240,214,160,.16)');
    const rings = (from, to) => { for (const [a, b, col] of [[1.32, 1.5, 'rgba(150,132,104,.55)'], [1.52, 1.96, 'rgba(232,212,170,.95)'], [2.05, 2.32, 'rgba(196,176,138,.8)']]) { g.strokeStyle = col; g.lineWidth = (b - a) * R; g.save(); g.scale(1, 0.34); g.beginPath(); g.arc(0, 0, (a + b) / 2 * R, from, to); g.stroke(); g.restore(); } };
    rings(Math.PI, 2 * Math.PI); g.save(); g.beginPath(); g.ellipse(0, 0, R, R * 0.92, 0, 0, 7); g.clip(); [['#c9a771', -1], ['#e2c48c', -0.62], ['#d3b27a', -0.36], ['#f0d9a6', -0.14], ['#e0c088', 0.2], ['#cda873', 0.5], ['#b8935f', 0.76]].forEach(([k, y]) => { g.fillStyle = k; g.fillRect(-R, y * R, 2 * R, R * 1.2); });
    const s = g.createRadialGradient(-R * 0.35, -R * 0.2, R * 0.3, -R * 0.2, 0, R * 1.25); s.addColorStop(0, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(20,10,0,.75)'); g.fillStyle = s; g.fillRect(-R, -R, 2 * R, 2 * R); g.restore(); rings(0, Math.PI); g.restore();
    for (const [x, y, k] of [[-215, 62, 2.6], [188, -96, 1.9], [262, -30, 1.5]]) { g.fillStyle = '#f4e8cf'; g.beginPath(); g.arc(c + x, c + y, k, 0, 7); g.fill(); }
  },
  function seven(g) {                                                    // the Pleiades
    const r = random(9), c = SIZE / 2; sky(g, r, 240); for (const [x, y, k] of [[-10, -8, 9], [104, 26, 7.5], [-98, 38, 7.5], [-64, -62, 7], [-112, -40, 6.5], [-134, 14, 6], [112, -4, 5], [-132, -68, 4], [30, 82, 3.4], [-30, 116, 3], [64, -112, 3]]) { const X = c + x * 1.55, Y = c + y * 1.55; glow(g, X, Y, 0, k * 13, 'rgba(120,160,255,.34)'); glow(g, X, Y, 0, k * 2.4, 'rgba(235,242,255,1)'); g.fillStyle = '#fff'; g.beginPath(); g.arc(X, Y, k * 0.55, 0, 7); g.fill(); g.strokeStyle = 'rgba(200,218,255,.35)'; g.lineWidth = 1; for (const a of [0, Math.PI / 2]) { g.beginPath(); g.moveTo(X - Math.cos(a) * k * 5, Y - Math.sin(a) * k * 5); g.lineTo(X + Math.cos(a) * k * 5, Y + Math.sin(a) * k * 5); g.stroke(); } }
  },
];
// By day: snowy peaks, lit from the left, and the forest below them.
function hills(g) {
  const r = random(5), q = g.createLinearGradient(0, 0, 0, 520); q.addColorStop(0, '#6f9cc6'); q.addColorStop(1, '#dfeaf2'); g.fillStyle = q; g.fillRect(0, 0, SIZE, SIZE);
  const rough = (x0, y0, x1, y1, w, n = 5) => { let p = [[x0, y0], [x1, y1]]; for (let k = 0; k < n; k++, w *= 0.5) p = p.flatMap(([x, y], i) => i ? [[(x + p[i - 1][0]) / 2 + (r() - 0.5) * w, (y + p[i - 1][1]) / 2 + (r() - 0.5) * w], [x, y]] : [[x, y]]); return p; };
  const fill = (c, ...lines) => { g.fillStyle = c; g.beginPath(); lines.flat().forEach(p => g.lineTo(...p)); g.fill(); };
  // One peak: the lit side, the side in shade behind a ridge that comes down towards you, and bare rock on the steep parts.
  const peak = (x, y, wide, base, light, shade, rock) => {
    const left = rough(x - wide, base, x, y, wide * 0.16), right = rough(x, y, x + wide * 0.95, base, wide * 0.16), ridge = rough(x, y, x - wide * 0.12, base, wide * 0.2); fill(light, left, right); fill(shade, ridge.slice().reverse(), right);
    g.save(); g.beginPath(); [...left, ...right].forEach(p => g.lineTo(...p)); g.clip();
    for (let i = 0; i < 26; i++) { const h = 0.12 + 0.8 * r(), side = r() < 0.5 ? -1 : 1, X = x + side * wide * h * (0.12 + 0.7 * r()), Y = y + (base - y) * h, l = wide * (0.05 + 0.1 * r()); g.globalAlpha = 0.25 + 0.3 * r(); fill(rock, rough(X, Y - l, X + side * l * 0.9, Y + l * 0.9, l * 0.5, 3), rough(X + side * l * 0.9, Y + l * 0.9, X + side * l * 0.1, Y + l * 0.35, l * 0.5, 3)); }
    g.globalAlpha = 1; g.restore();
  };
  for (const [x, y, w] of [[120, 300, 210], [640, 270, 230], [420, 330, 190]]) peak(x, y, w, 560, '#dde8f2', '#b3c6da', '#a3b4c6');
  for (const [x, y, w] of [[560, 300, 240], [330, 170, 330], [130, 370, 200]]) peak(x, y, w, 600, '#f8fbfd', '#a9bfd8', '#66788c');
  const mist = g.createLinearGradient(0, 430, 0, 600); mist.addColorStop(0, 'rgba(226,236,243,0)'); mist.addColorStop(0.75, 'rgba(232,240,245,1)'); g.fillStyle = mist; g.fillRect(0, 430, SIZE, 290);
  const trees = Array.from({ length: 90 }, () => [r() * SIZE, 560 + r() * 130]).sort((a, b) => a[1] - b[1]);
  for (const [x, y] of trees) { const near = (y - 560) / 130, h = (34 + near * 56) * (0.8 + 0.7 * r()), green = `rgb(${86 - near * 48},${112 - near * 44},${122 - near * 56})`; for (let k = 0; k < 4; k++) { const Y = y - h + h * 0.2 * k, w = h * (0.11 + 0.055 * k), low = Y + h * 0.36; fill(green, [[x, Y], [x - w, low], [x + w, low]]); fill('rgba(244,249,252,.9)', [[x, Y], [x - w, low], [x - w * 0.35, low - h * 0.05], [x + w * 0.1, low - h * 0.12], [x + w * 0.45, low - h * 0.14]]); } }
}

let glass = null, turn = 0;
function open(night) {
  if (!glass) {
    glass = document.createElement('div'); glass.id = 'scope'; glass.style.cssText = 'position:fixed;inset:0;pointer-events:none;overflow:hidden;opacity:0'; const c = document.createElement('canvas'), ring = document.createElement('div'); c.width = c.height = SIZE;
    c.style.cssText = 'position:absolute;left:50%;top:50%;width:92vmin;height:92vmin;translate:-50% -50%'; ring.style.cssText = 'position:absolute;inset:0;background:radial-gradient(circle at 50% 50%,transparent 36vmin,rgba(0,0,0,.55) 38.5vmin,#060505 40.5vmin)'; glass.append(c, ring); document.body.append(glass);
  }
  const g = glass.firstChild.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); (night ? NIGHT[turn++ % NIGHT.length] : hills)(g);
}
// k: from props(). at: where one takes hold, eye: where one looks in.
export function lookThrough(k, { at, eye }) {
  let who = null, left = 0;
  return k.use({
    id: 'telescope', icon: 'telescope', zh: () => '看望遠鏡', at, size: [0.4, 0.25, 0.18], steps: 1, near: 0.75, long: LONG, stay: LONG - 0.4, deep: 0, sound: () => 'slide', hand: () => eye,
    start(w, night) { who = w.you && typeof document !== 'undefined' ? w : null; left = 0; if (who) open(night); },
    run(t) {
      if (!who) return; if (!left && Math.hypot(who.body.wx ?? 0, who.body.wz ?? 0) > 0.5) left = t; const on = smooth(t, 0.35, 0.8) * (1 - smooth(t, left || LONG - 0.7, (left || LONG - 0.7) + 0.35));
      glass.style.opacity = on; glass.hidden = on < 0.01; glass.firstChild.style.transform = `translate(${(Math.sin(t * 0.9) * 0.5 - t * 0.12).toFixed(3)}vmin,${(Math.cos(t * 1.3) * 0.35).toFixed(3)}vmin)`; if (t >= LONG) who = null;
    },
  });
}
