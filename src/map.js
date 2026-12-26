// 右上角的小地圖。
// The small floor plan in the corner, drawn from the same layout.
import * as L from './layout.js';

export function createMap(canvas) {
  const S = 10, PAD = 8, c = canvas.getContext('2d'), plans = [];
  const k = 2;
  canvas.width = (18 * S + PAD * 2) * k; canvas.height = (12 * S + PAD * 2) * k;
  for (const f of [0, 1]) {
    const o = document.createElement('canvas'); o.width = canvas.width; o.height = canvas.height;
    const g = o.getContext('2d'); g.scale(k, k); g.translate(PAD, PAD);
    for (const r of [...L.rooms].reverse()) if (r.f === f && !r.open) {
      g.fillStyle = '#' + r.tint.toString(16).padStart(6, '0'); const [x, z, w, d] = r.r; g.fillRect(x * S, z * S, w * S, d * S);
    }
    g.strokeStyle = '#3c3833'; g.lineCap = 'square';
    for (const w of L.walls) if (w.f === f) {
      const ax = w.a[1] === w.b[1]; let at = ax ? w.a[0] : w.a[1]; const end = ax ? w.b[0] : w.b[1], fix = ax ? w.a[1] : w.a[0];
      g.lineWidth = w.t > 0.2 ? 2.2 : 1.4;
      const seg = (p, q) => { g.beginPath(); ax ? (g.moveTo(p * S, fix * S), g.lineTo(q * S, fix * S)) : (g.moveTo(fix * S, p * S), g.lineTo(fix * S, q * S)); g.stroke(); };
      for (const [m, s] of w.doors ?? []) { seg(at, m - s / 2); at = m + s / 2; }
      seg(at, end);
    }
    g.lineWidth = 1; g.strokeStyle = '#8c7f70';
    for (const r of L.rails) if (r.f === f) { g.beginPath(); g.moveTo(r.a[0] * S, r.a[1] * S); g.lineTo(r.b[0] * S, r.b[1] * S); g.stroke(); }
    g.fillStyle = '#6f6a64'; { const [x, z, w, d] = L.chimney.r; g.fillRect(x * S, z * S, w * S, d * S); }
    plans.push(o);
  }
  return p => {
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height);
    c.drawImage(plans[p.y > 1.9 ? 1 : 0], 0, 0);
    const x = Math.max(-0.5, Math.min(18.5, p.x)), z = Math.max(-0.5, Math.min(12.5, p.z));
    c.setTransform(k, 0, 0, k, (PAD + x * S) * k, (PAD + z * S) * k); c.rotate(-p.facing);
    c.fillStyle = '#c2410c'; c.beginPath(); c.moveTo(0, 7); c.lineTo(4.5, -5); c.lineTo(-4.5, -5); c.fill();
  };
}
