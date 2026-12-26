// node tools/cuffs.mjs : puts the wide cuffs of Daisy's jacket round the hands, and lets them turn with the hands.
// As modelled, the cuffs hung behind the arms and followed only the forearms, so a hand came out through the side.
// It has been run: hoodie.json holds the result and is marked `cuffs`. For a newly made hoodie.json run it once more, then npm run pack.
import { readFileSync, writeFileSync } from 'node:fs';
const DIR = new URL('../src/daisy-home/', import.meta.url), read = f => JSON.parse(readFileSync(new URL(f, DIR), 'utf8')), base = read('base.json'), coat = read('hoodie.json');
if (coat.cuffs) { console.log('hoodie.json has its cuffs already.'); process.exit(); }
// How far the end of a sleeve moves in the arm's own frame, in metres: away from the body (less than 0: towards it), and forwards. It begins FROM the wrist (up the arm) and is complete at TO.
const MOVE = [-0.011, 0.036], FROM = -0.11, TO = 0.035, TURN = [-0.045, 0.055];      // TURN: between these the sleeve goes over from forearm to hand
const PARTS = new Set(['sleeve', 'sleevein', 'rib', 'tape']), names = base.bones.map(b => b.name), at = n => base.bones.find(b => b.name === n).at;
const ease = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, bytes = s => Uint8Array.from(Buffer.from(s, 'base64')), text = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
const arm = Object.fromEntries(['L', 'R'].map(s => {
  const a = at('lowerArm' + s), hand = at('hand' + s), d = hand.map((v, i) => v - a[i]), l = Math.hypot(...d), y = d.map(v => v / l), j = s === 'L' ? 1 : -1, n = Math.hypot(1 - y[0] * y[0], y[0] * y[1], y[0] * y[2]), x = [1 - y[0] * y[0], -y[0] * y[1], -y[0] * y[2]].map(v => v / n * j), z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]].map(v => v * j);
  return [s, { hand, y, x, z: z[2] < 0 ? z.map(v => -v) : z, low: names.indexOf('lowerArm' + s), end: names.indexOf('hand' + s) }];
}));
for (const p of coat.parts) if (PARTS.has(p.name)) {
  const P = new Uint16Array(bytes(p.pos).buffer), J = bytes(p.joint), W = bytes(p.weight), n = P.length / 3, spot = new Float64Array(n * 3);
  for (let i = 0; i < n; i++) {
    const q = [0, 1, 2].map(a => p.lo[a] + P[i * 3 + a] / 65535 * (p.hi[a] - p.lo[a])), A = arm[q[0] > 0 ? 'L' : 'R'], t = q.reduce((s, v, a) => s + (v - A.hand[a]) * A.y[a], 0), k = ease(FROM, TO, t); let low = -1, free = -1, least = -1;
    for (let c = 0; c < 4; c++) { const w = W[i * 4 + c]; if (w && J[i * 4 + c] === A.low) low = c; else if (!w) free = c; else if (least < 0 || w < W[i * 4 + least]) least = c; }
    if (low >= 0) for (let a = 0; a < 3; a++) q[a] += (A.x[a] * MOVE[0] + A.z[a] * MOVE[1]) * k;
    const over = low < 0 ? 0 : Math.round(W[i * 4 + low] * ease(...TURN, t)); if (over) { const c = free < 0 ? least : free; if (free < 0) W[i * 4 + low] += W[i * 4 + c]; W[i * 4 + low] -= over; W[i * 4 + c] = over; J[i * 4 + c] = A.end; }
    spot.set(q, i * 3);
  }
  for (let a = 0; a < 3; a++) { p.lo[a] = Infinity; p.hi[a] = -Infinity; for (let i = a; i < spot.length; i += 3) { p.lo[a] = Math.min(p.lo[a], spot[i]); p.hi[a] = Math.max(p.hi[a], spot[i]); } p.lo[a] = +(p.lo[a] - 1e-5).toFixed(5); p.hi[a] = +(p.hi[a] + 1e-5).toFixed(5); }
  for (let i = 0; i < spot.length; i++) P[i] = Math.round((spot[i] - p.lo[i % 3]) / (p.hi[i % 3] - p.lo[i % 3]) * 65535);
  p.pos = text(P); p.joint = text(J); p.weight = text(W);
}
coat.cuffs = 1; writeFileSync(new URL('hoodie.json', DIR), JSON.stringify(coat)); console.log('hoodie.json: cuffs moved. Now: npm run pack');
