// Alters an outfit that was modelled on one figure so that it fits another. Every corner keeps its distance from the body:
// it is measured against the body it was made on (from), and put at the same place on the other one (to).
import { BODIES } from './bodies.js';
import { bodyOf, clamp, ease, mix } from './tailor.js';

const raw = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer, V = b => ({ x: b[0], y: b[1], z: b[2] });
const CORE = /^(hips|spine|chest|neck|head|(shoulder|upperArm|lowerArm|hand|upperLeg|lowerLeg|foot|toe)[LR])$/, base = new URL('../', import.meta.url).href;
const files = new Map(), read = f => { if (!files.has(f)) files.set(f, fetch(base + f + '.json').then(r => { if (!r.ok) throw new Error(`${f}.json ${r.status}`); return r.json(); }).catch(e => { files.delete(f); throw e; })); return files.get(f); };

// Scales what lies inside the body with it; what stands off it keeps its distance.
const grow = (x, z, w, d, w1, d1) => { const r = Math.hypot(x / w, z / d); return r <= 1 ? [x / w * w1, z / d * d1] : [x / r / w * w1 + x - x / r, z / r / d * d1 + z - z / r]; };
function mover(S, T) {
  const up = y => y > S.neck ? T.neck + y - S.neck : T.h(S.un(Math.max(y, 0))), aS = S.h(0), aT = T.h(0);
  const trunk = ([x, y, z]) => { const y1 = up(y), [w, f, b] = S.wide(y), [w1, f1, b1] = T.wide(y1), q = grow(x, z, w, z > 0 ? f : -b, w1, z > 0 ? f1 : -b1); return [q[0], y1, q[1]]; };
  const middle = (B, y) => { const [a, b, t] = y > B.knee ? ['lowerLegL', 'upperLegL', (y - B.knee) / (B.thigh[1] - B.knee)] : ['footL', 'lowerLegL', (y - B.h(0)) / (B.knee - B.h(0))], p = B.J(a), q = B.J(b), k = clamp(t); return [mix(p[0], q[0], k), mix(p[2], q[2], k)]; };
  const leg = ([x, y, z], s) => { const y1 = up(y), [cx, cz] = middle(S, y), [dx, dz] = middle(T, y1), a = S.legSize(clamp(S.un(y), 0, 2)), b = T.legSize(clamp(T.un(y1), 0, 2)), u = x * s - cx, v = z - cz, i = u > 0 ? 0 : 1, j = v > 0 ? 2 : 3, q = grow(u, v, a[i], a[j], b[i], b[j]); return [Math.max(0.002, dx + q[0]) * s, y1, dz + q[1]]; };
  const foot = ([x, y, z], s) => { const a = S.J('footL'), b = T.J('footL'), d = aT - aS, y1 = y > aS ? up(y) : d > 0 ? y + d * ease(0.004, 0.03, y) : y * aT / aS; return [(b[0] + (x * s - a[0]) * T.foot.w / S.foot.w) * s, y1, b[2] + (z - a[2]) * (z > a[2] ? T.foot.f / S.foot.f : T.foot.b / S.foot.b)]; };
  const joints = B => ['upperArmL', 'lowerArmL', 'handL'].map(B.J), sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], JS = joints(S), JT = joints(T);
  const frame = (a, b) => { const d = sub(b, a), l = Math.hypot(...d), y = d.map(v => v / l), k = y[0], x = [1 - k * y[0], -k * y[1], -k * y[2]], n = Math.hypot(...x), X = x.map(v => v / n); return { a, l, y, x: X, z: [X[1] * y[2] - X[2] * y[1], X[2] * y[0] - X[0] * y[2], X[0] * y[1] - X[1] * y[0]].map(v => -v) }; };
  const FS = [frame(JS[0], JS[1]), frame(JS[1], JS[2])], FT = [frame(JT[0], JT[1]), frame(JT[1], JT[2])];
  const arm = i => ([x, y, z], s) => { const f = FS[i], t = FT[i], p = sub([x * s, y, z], f.a), along = dot(p, f.y) / f.l, k = clamp(along) + i, a = S.armSize(k), b = T.armSize(k), u = dot(p, f.x), v = dot(p, f.z), q = grow(u, v, a[0], v > 0 ? a[1] : a[2], b[0], v > 0 ? b[1] : b[2]), l = along < 0 && i === 0 ? along * f.l : along * t.l; return [(t.a[0] + t.y[0] * l + t.x[0] * q[0] + t.z[0] * q[1]) * s, t.a[1] + t.y[1] * l + t.x[1] * q[0] + t.z[1] * q[1], t.a[2] + t.y[2] * l + t.x[2] * q[0] + t.z[2] * q[1]]; };
  const by = { upperLeg: leg, lowerLeg: leg, foot, toe: foot, upperArm: arm(0), lowerArm: arm(1), hand: arm(1) };
  return (p, bone) => { const m = /^(.+)([LR])$/.exec(bone); return m && by[m[1]] ? by[m[1]](p, m[2] === 'L' ? 1 : -1) : trunk(p); };
}

// who: the figure it was made on. art: the folder of its pictures. bones, pieces: its files under src/. pick(part): false, true, 'skin' for bare skin (takes the wearer's colour), or a test (bone, x, y, z).
export async function refit({ who, art, bones, pieces, pick }, T) {
  const [rig, ...sets] = await Promise.all([bones, ...pieces].map(read)), list = [...rig.bones, ...sets.flatMap(s => s.bones ?? [])], names = list.map(b => b.name), S = bodyOf({ at: Object.fromEntries(rig.bones.map(b => [b.name, V(b.at)])), ...BODIES[who] }), move = mover(S, T), out = [];
  sets.forEach((set, n) => set.parts.forEach(p => {
    const want = pick(p, n); if (!want) return; const skin = want === 'skin' || want.skin, test = typeof want === 'function' ? want : want.test;
    const P = new Uint16Array(raw(p.pos)), N = new Int8Array(raw(p.nor)), J = new Uint8Array(raw(p.joint)), W = new Uint8Array(raw(p.weight)), C = new Uint8Array(raw(p.col)), U = new Uint16Array(raw(p.uv)), count = P.length / 3, I = count < 65536 ? new Uint16Array(raw(p.idx)) : new Uint32Array(raw(p.idx));
    const pos = [], bone = [], ok = [];
    for (let i = 0; i < count; i++) {
      const at = [0, 1, 2].map(a => p.lo[a] + P[i * 3 + a] / 65535 * (p.hi[a] - p.lo[a])), own = []; let most = 0, main = 'hips'; for (let c = 0; c < 4; c++) { const w = W[i * 4 + c] / 255; if (!w) continue; const b = names[J[i * 4 + c]]; own.push([b, w]); if (w > most) { most = w; main = b; } }
      const q = [0, 0, 0]; let all = 0; for (const [b, w] of own) { const m = move(at, b); all += w; for (let a = 0; a < 3; a++) q[a] += m[a] * w; } for (let a = 0; a < 3; a++) q[a] /= all || 1;
      // What hung from bones of its own now goes with the body.
      const hung = own.flatMap(([b, w]) => { if (CORE.test(b)) return [[b, w]]; const s = /^cuff([LR])/.exec(b); return s ? [['lowerArm' + s[1], w]] : /^(skirt|hem|tail|ribbon)/.test(b) ? T.skirt(q).map(([n, v]) => [n, v * w]) : [['chest', w]]; });
      pos.push(q); bone.push(hung); ok.push(!test || test(main, ...at));
    }
    const idx = []; for (let i = 0; i < I.length; i += 3) if (ok[I[i]] && ok[I[i + 1]] && ok[I[i + 2]]) idx.push(I[i], I[i + 1], I[i + 2]); if (!idx.length) return;
    out.push({ cut: { pos, bone, idx, nor: Array.from({ length: count }, (_, i) => [N[i * 3] / 127, N[i * 3 + 1] / 127, N[i * 3 + 2] / 127]), uv: Array.from({ length: count }, (_, i) => [U[i * 2] / 65535, U[i * 2 + 1] / 65535]), col: skin ? null : Float32Array.from(C, v => (v / 255) ** 2) }, look: p.look, map: p.map && base + art + p.map, skin });
  }));
  return out;
}
