// 打底的 T 恤、短褲和襪子，永遠在。
// What is worn under pieces from the closet: a T-shirt, shorts and socks, always there and never see-through, and the skin of arms and legs.
// It is cut in zones, so that closet.js can leave out what is covered.
import { shell, sleeves, trousers, shoes } from './tailor.js';
import { mix } from '../maths.js';

const SHIRT = '#8792a8', SHORTS = '#3d4356', SOCK = '#e9e4dc', plain = () => {};
export function under(B) {
  const a = B.h(0), { w, f, b } = B.foot, l = B.legSize(0.3);
  // Arms and legs are one tube each, cut across: a zone ends where the next begins.
  const cut = (c, test) => { const idx = []; for (let i = 0; i < c.idx.length; i += 3) if (test(c.pos[c.idx[i]])) idx.push(c.idx[i], c.idx[i + 1], c.idx[i + 2]); return { ...c, idx }; };
  const arms = sleeves(B, { to: 1.99, size: [[0, -0.004], [2, 0.0]] }), elbow = B.J('lowerArmL')[1], bare = mix(B.J('upperArmL')[1], elbow, 0.5), legs = trousers(B, { top: B.h(2.2), hem: a - 0.02, size: [[0, -0.002], [2, -0.002]], loose: -0.002 }), knee = B.knee, below = mix(knee, B.J('footL')[1], 0.2), short = B.h(1.5), sock = B.h(0.24);
  return [
    { zone: 'chest', color: SHIRT, draw: plain, line: 0.0011, cut: shell(B, { top: B.neck - 0.004, hem: B.h(2.5), weigh: B.upper, loose: [[2, 0.010, 0.008, -0.008], [4, 0.007, 0.005, -0.006], [6, 0.004, 0.004, -0.004]] }) },
    { zone: 'sleeve', color: SHIRT, draw: plain, line: 0.0011, cut: sleeves(B, { to: 0.62, rows: 14, size: [[0, 0.006], [0.62, 0.012]] }) },
    { zone: 'chest', skin: true, line: 0, cut: shell(B, { top: B.neck + 0.012, hem: B.h(5.4), rows: 10, loose: [[5, -0.001, -0.001, 0.001], [6, 0, 0, 0]] }) },
    { zone: 'hips', color: SHORTS, draw: plain, line: 0.0011, cut: trousers(B, { top: B.h(3) + 0.01, hem: short, size: [[1, 0.020], [2, 0.008], [3, 0.003]], loose: 0.005 }) },
    { zone: 'upperArm', skin: true, line: 0.0011, ink: 0x4a2f2c, cut: cut(arms, p => p[1] >= elbow && p[1] < bare) }, { zone: 'shoulder', skin: true, line: 0.0011, ink: 0x4a2f2c, cut: cut(arms, p => p[1] >= bare) }, { zone: 'lowerArm', skin: true, line: 0.0011, ink: 0x4a2f2c, cut: cut(arms, p => p[1] < elbow) },
    { zone: 'lap', color: SHORTS, draw: plain, line: 0, cut: cut(legs, p => p[1] >= short + 0.02 && p[1] < B.h(1.95)) },
    { zone: 'thigh', skin: true, line: 0.0011, ink: 0x4a2f2c, cut: cut(legs, p => p[1] >= knee && p[1] < short + 0.03) }, { zone: 'knee', skin: true, line: 0.0011, ink: 0x4a2f2c, cut: cut(legs, p => p[1] < knee && p[1] >= below) }, { zone: 'calf', skin: true, line: 0.0011, ink: 0x4a2f2c, cut: cut(legs, p => p[1] < below && p[1] >= sock) }, { zone: 'ankle', skin: true, line: 0.0011, ink: 0x4a2f2c, cut: cut(legs, p => p[1] < sock) },
    { zone: 'foot', color: SOCK, draw: plain, line: 0.0011, cut: shoes(B, { to: B.h(0.3), shape: [[0, w * 0.86, f - 0.012, b - 0.008], [mix(0, a, 0.45), w * 0.86, f * 0.74, b - 0.004], [a, w * 0.76, f * 0.35, b * 0.84], [B.h(0.3), l[0] + 0.002, l[2] + 0.002, l[3] + 0.002]] }) },
  ];
}

// Which zones are covered all round by some cloths. Each zone is looked at in slices, and each slice in eight directions.
// The cloth must also reach both ends of the zone, all round. Just under the knee is a zone of its own (knee), for socks that stop there.
const SLICES = 5, WAYS = 8;
export function covered(B, cuts) {
  const seen = new Map(), ends = new Map(), mark = (zone, k, angle) => { const way = zone + Math.floor((angle / (2 * Math.PI) + 1) % 1 * WAYS), e = ends.get(way) ?? [1, 0]; ends.set(way, [Math.min(e[0], k), Math.max(e[1], k)]); if (k < 0 || k >= 1) return; if (!seen.has(zone)) seen.set(zone, new Set()); seen.get(zone).add(Math.floor(k * SLICES) * WAYS + Math.floor((angle / (2 * Math.PI) + 1) % 1 * WAYS)); };
  const pts = ['upperArmL', 'lowerArmL', 'handL'].map(B.J), sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], limb = (p, a, b, zone, k0, k1, far) => { const d = sub(b, a), l = Math.hypot(...d), q = sub(p, a), t = dot(q, d) / l / l, x = q[0] - d[0] * t, z = q[2] - d[2] * t; if (Math.hypot(x, z) < far) mark(zone, (t - k0) / (k1 - k0), Math.atan2(x, z)); };
  const hip = B.J('upperLegL'), knee = B.J('lowerLegL'), foot = B.J('footL'), low = B.h(2.05), waist = B.h(2.95), neck = B.h(5.3);
  for (const { pos, idx } of cuts) { const done = new Set(); for (let t = 0; t < idx.length; t += 3) { const c = [pos[idx[t]], pos[idx[t + 1]], pos[idx[t + 2]]], all = [...c, c[0].map((_, i) => (c[0][i] + c[1][i] + c[2][i]) / 3)]; all.forEach((p, n) => {
    if (n < 3 && done.has(idx[t + n])) return; if (n < 3) done.add(idx[t + n]); const [x, y, z] = p, a = Math.atan2(x, z);
    if (Math.abs(x) < 0.26) { if (y > waist) mark('chest', (y - waist) / (neck - waist), a); else if (y > low) mark('hips', (y - low) / (waist - low), a); else { mark('skirt', (low - y) / (low - knee[1]), a); mark('long', (knee[1] - y) / (knee[1] - foot[1]), a); } }
    if (x > 0) { limb(p, pts[0], pts[1], 'upperArm', 0.3, 1, 0.15); limb(p, pts[1], pts[2], 'lowerArm', 0, 0.85, 0.16); limb(p, hip, knee, 'thigh', 0.25, 1, 0.13); limb(p, knee, foot, 'calf', 0, 0.9, 0.12); if (y < foot[1] && z > foot[2]) mark('foot', 0.5, Math.atan2(x - foot[0], z - foot[2] - 0.05)); }
  }); } }
  const reach = (z, low = 0.93) => { let n = 0; for (let i = 0; i < WAYS; i++) { const [a, b] = ends.get(z + i) ?? [1, 0]; if (a < 0.05 && b > low) n++; } return n >= WAYS - 1; }, full = (z, n = SLICES * WAYS) => (seen.get(z)?.size ?? 0) >= n * 0.92, out = new Set(['chest', 'hips', 'upperArm', 'lowerArm', 'thigh', 'calf'].filter(z => full(z) && (/^(chest|hips|calf)$/.test(z) || reach(z))));
  if (full('skirt') && reach('skirt')) out.add('thigh'); if (full('long')) out.add('calf'); if (out.has('calf') && (reach('calf', 0) || reach('long', 0))) out.add('knee'); if (full('foot', WAYS)) out.add('foot'); return out;
}
// Which zones show, given the zones that are covered and whether what is worn below brings its own lining.
export function shown(covers, lined) {
  const out = new Set(['chest', 'sleeve', 'hips', 'upperArm', 'lowerArm', 'thigh', 'knee', 'calf', 'foot'].filter(z => !covers.has(z)));
  if (!out.has('chest') || !out.has('upperArm')) out.delete('sleeve'); if (out.has('calf')) out.add('knee'); if (out.has('upperArm') && !out.has('sleeve')) out.add('shoulder'); if (out.has('calf') && !out.has('foot')) out.add('ankle'); if (covers.has('hips') && !covers.has('thigh')) { if (lined) out.add('lap'); else out.add('hips'); } return out;
}
