// 猜手腳的前後：真人的手和腳平常在哪裏。
// A drag on a flat picture says where a hand is up, down, left and right, but not how near or far. This guesses the rest from where people really have their hands and feet.
//
// places-data.js: two small fields, one for a hand seen from the shoulder joint in the frame of the chest, one for a foot seen from the hip joint in the frame of the hips,
// both divided by the length of the limb, x outward. A cell says how often people were there, as a logarithm. Made from 63 recordings of 24 people (CMU motion capture).
import * as THREE from 'three';
const STEPS = 81, APART = 0.12, V = () => new THREE.Vector3();

export function readPlaces(all) {
  const out = {};
  for (const [k, { n, r, lo, hi, cells }] of Object.entries(all)) { const a = Uint8Array.from(atob(cells), c => c.charCodeAt(0)); out[k] = field(a, n, r, lo, (hi - lo) / 255); }
  return out;
}
// The table is fetched when somebody is posed for the first time, so that the house starts as fast as before. Until it has come, every place counts the same.
let fields = null, coming = null;
export function loadPlaces() {
  coming ??= import('./places-data.js').then(m => { fields = readPlaces(m.default); }, e => { coming = null; console.warn('posing without the table of places:', e); });
  return { arm: (x, y, z) => fields ? fields.arm(x, y, z) : 0, leg: (x, y, z) => fields ? fields.leg(x, y, z) : 0, get ready() { return coming; } };
}
function field(a, n, r, lo, unit) {
  return (x, y, z) => {
    let s = 0; const at = v => Math.min(n - 1.001, Math.max(0, (v + r) / (2 * r) * (n - 1))), X = at(x), Y = at(y), Z = at(z), i = Math.floor(X), j = Math.floor(Y), k = Math.floor(Z), u = X - i, v = Y - j, w = Z - k;
    for (let q = 0; q < 8; q++) s += a[((i + (q >> 2)) * n + j + (q >> 1 & 1)) * n + k + (q & 1)] * (q >> 2 ? u : 1 - u) * (q >> 1 & 1 ? v : 1 - v) * (q & 1 ? w : 1 - w);
    return lo + s * unit;
  };
}

// The likely places along a line of sight, the likeliest first: [{ t, much }], t in metres from the eye.
// eye, way: the line, in the frame of the figure. root: the shoulder or hip joint. turn: how the chest or the hips are turned. long: the length of the limb. j: 1 left, -1 right. blocked(p, t): true inside the body.
// plain, loose: the depth at which it was when it was taken, and how far from there it goes easily, in metres. People who pose somebody often mean the plane that the hand is in already.
export function guess(how, { eye, way, root, turn, long, j, blocked = () => false, plain = null, loose = Infinity }, most = 3) {
  const back = turn.clone().invert(), e = V(), p = V(), mid = V().subVectors(root, eye).dot(way), line = [];
  for (let i = 0; i < STEPS; i++) {
    const t = mid + (i / (STEPS - 1) * 2 - 1) * long; p.copy(eye).addScaledVector(way, t); e.subVectors(p, root).divideScalar(long); const far = e.length();
    e.applyQuaternion(back); line.push({ t, much: far > 1.02 || far < 0.3 || blocked(p, t) ? -99 : how(e.x * j, e.y, e.z) - (plain === null ? 0 : (t - plain) ** 2 / (2 * loose * loose)) });
  }
  const good = line.filter(a => a.much > -50); if (!good.length) return [];
  const tops = line.filter((a, i) => a.much > -50 && a.much >= (line[i - 1]?.much ?? -99) && a.much >= (line[i + 1]?.much ?? -99)).sort((a, b) => b.much - a.much), out = [];
  for (const a of tops) if (out.length < most && out.every(b => Math.abs(b.t - a.t) > APART * long)) out.push(a);
  // Always something to change to, as long as there is room: the best place well away from the others.
  if (out.length === 1) { const rest = good.filter(a => Math.abs(a.t - out[0].t) > 0.3 * long).sort((a, b) => b.much - a.much)[0]; if (rest) out.push(rest); }
  return out;
}
