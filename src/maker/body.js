// Gives a character another build, before the figure is made: another base, longer legs, wider shoulders, another height.
// The joints move first; then every point of the model goes along, the way src/wardrobe/refit.js carries clothes from one body to another.
// So their own clothes, skirts, wings and hair stay theirs and keep moving, and the closet cuts its clothes to the new measures.
import { BODIES } from '../wardrobe/bodies.js';
import { bodyOf, clamp, ease, mix } from '../wardrobe/tailor.js';
import { mover } from '../wardrobe/refit.js';
import { BASES } from './bases.js';
import { PEOPLE } from './look.js';

export const CORE = /^(hips|spine|chest|neck|head|(shoulder|upperArm|lowerArm|hand|upperLeg|lowerLeg|foot|toe)[LR])$/;
// How thick the soles they were modelled on are, and how far the top of the head is above its joint.
const STANDS = { wander: { sole: 0.025, top: 0.205 }, lotus: { sole: 0.0156, top: 0.212 }, daisy: { sole: 0.05, top: 0.179 }, metachan: { sole: 0.009, top: 0.178 } };
const V = p => ({ x: p[0], y: p[1], z: p[2] }), SIDES = ['L', 'R'], round = v => Math.round(v * 1e5) / 1e5;
const raw = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
export const unpack = p => { const q = new Uint16Array(raw(p.pos)), P = new Float32Array(q.length); for (let i = 0; i < q.length; i++) P[i] = p.lo[i % 3] + q[i] / 65535 * (p.hi[i % 3] - p.lo[i % 3]); return P; };
export const bytes = s => new Uint8Array(raw(s));
export function text(a) { const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); }
export function pack(p, P) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < P.length; i++) { const a = i % 3; if (P[i] < lo[a]) lo[a] = P[i]; if (P[i] > hi[a]) hi[a] = P[i]; }
  const q = new Uint16Array(P.length); for (let i = 0; i < P.length; i++) { const a = i % 3; q[i] = Math.round((P[i] - lo[a]) / Math.max(1e-9, hi[a] - lo[a]) * 65535); } p.lo = lo; p.hi = hi; p.pos = text(q);
}

// Where the joints go and what the body measures then, in the units the character was modelled in. at: { bone: [x, y, z] } of the 19 joints.
export function target(who, own, look) {
  const size = BODIES[who], { sole, top } = STANDS[who], at = Object.fromEntries(Object.entries(own).map(([n, p]) => [n, [...p]]));
  let { torso, arm, leg, foot } = size; const base = BASES[look.base];
  if (base) {                                      // as tall as before, on their own soles and with their own head
    const m = BODIES[base.size], u = (own.head[1] - sole) / base.at.head[1]; for (const n in at) at[n] = base.at[n].map((v, a) => v * u + (a === 1 ? sole : 0));
    torso = m.torso.map(([y, ...r]) => [y * u + sole, ...r.map(v => v * u)]); arm = m.arm.map(([s, ...r]) => [s, ...r.map(v => v * u)]); leg = m.leg.map(([s, ...r]) => [s, ...r.map(v => v * u)]);
    for (const s of SIDES) { const a = at['foot' + s], b = own['foot' + s], t = own['toe' + s]; a[1] = b[1]; at['toe' + s] = [a[0] + t[0] - b[0], t[1], a[2] + t[2] - b[2]]; }        // and in their own shoes
  }
  const { legs = 1, arms = 1, shoulders = 1, waist = 1, build = 1, head = 1 } = look, up = d => { for (const n in at) if (!/^(lowerLeg|foot|toe)/.test(n)) at[n][1] += d; torso = torso.map(([y, ...r]) => [y + d, ...r]); };
  if (legs !== 1) {
    const [ankle, knee, thigh] = ['footL', 'lowerLegL', 'upperLegL'].map(n => at[n][1]); for (const s of SIDES) at['lowerLeg' + s][1] = ankle + (knee - ankle) * legs; up((thigh - ankle) * (legs - 1));
  }
  for (const s of SIDES) {                         // the arm hangs from the shoulder, so what is below goes along
    const [sh, a, e, h] = ['shoulder', 'upperArm', 'lowerArm', 'hand'].map(n => at[n + s]), k = shoulders * (1 + (build - 1) * 0.4), dx = a[0] * (k - 1), fore = h.map((v, i) => v - e[i]), upper = e.map((v, i) => v - a[i]);
    sh[0] *= k; a[0] += dx; for (let i = 0; i < 3; i++) { e[i] = a[i] + upper[i] * arms; h[i] = e[i] + fore[i] * arms; }
    for (const n of ['upperLeg', 'lowerLeg', 'foot', 'toe']) at[n + s][0] *= 1 + (build - 1) * 0.7;
  }
  const y0 = at.spine[1], y1 = at.chest[1], y2 = at.upperArmL[1], neck = at.neck[1], middle = mix(y0, y1, 0.4), wide = (y1 - y0) * 0.75;
  torso = torso.map(([y, w, f, b]) => { const s = 1 + (waist - 1) * Math.exp(-(((y - middle) / wide) ** 2)), t = 1 + (build - 1) * (1 - 0.5 * ease(y2, neck, y)), o = 1 + (shoulders - 1) * ease(y1, y2 - 0.02, y) * (1 - ease(neck - 0.03, neck + 0.02, y)); return [y, w * s * t * o, f * s * t, b * s * t]; });
  arm = arm.map(([s, ...r]) => [s, ...r.map(v => v * build)]); leg = leg.map(([s, ...r]) => [s, ...r.map(v => v * build)]); foot = { ...foot, w: foot.w * (1 + (build - 1) * 0.5) };
  const tall = look.cm ?? PEOPLE[who].cm, k = tall / PEOPLE[who].cm * (own.head[1] + top - sole) / (at.head[1] + top * head - sole);
  return { at, size: { ...size, torso, arm, leg, foot, skull: size.skull.map(v => v * head), head: at.head[1] }, k };
}

// pieces: the character's files; the first holds the bones, and all count their joints by it. Changes them, and says what else has to follow:
// k: how much larger than modelled. size: the measures now. back(bone, y): how high that was before. across, along: how much wider and longer the hips and legs are. manner(M): the way they hold themselves, for this body.
export function rebuild(who, pieces, look) {
  const { bones } = pieces[0], own = Object.fromEntries(bones.filter(b => CORE.test(b.name)).map(b => [b.name, b.at])), T0 = target(who, own, look), make = (at, size) => bodyOf({ at: Object.fromEntries(Object.entries(at).map(([n, p]) => [n, V(p)])), ...size }), S = make(own, BODIES[who]), T = make(T0.at, T0.size), { move } = mover(S, T);
  const by = new Map(bones.map(b => [b.name, b])), anchor = b => { let root = b; while (b && !CORE.test(b.name)) { root = b; b = by.get(b.parent); } return [b?.name ?? 'hips', root]; };
  // A skirt is as wide as the hips at its top, and lower down it has to leave room for the thighs, which may have grown more.
  const legs = (B, t) => { const y = B.h(t), [o, , f, b] = B.legSize(t), k = (t - 1), x = mix(B.J('lowerLegL')[0], B.thigh[0], k), z = mix(B.J('lowerLegL')[2], B.thigh[2], k), [w, F, K] = B.wide(y); return [(x + o) / w, (z + f) / F, (z - b) / K]; }, had = legs(S, 1.6), more = legs(T, 1.6).map((v, a) => Math.max(1, v / Math.max(0.9, had[a])));
  const skirt = ([x, y, z], was) => { const k = 1 - ease(S.thigh[1] - 0.1, S.waist - 0.01, was); return [x * mix(1, more[0], k), y, z * mix(1, more[z > 0 ? 1 : 2], k)]; };
  // What hangs on a bone of its own goes with the part of the body that bone hangs on. Wings and his extension keep their shape.
  const ways = bones.map(b => {
    if (CORE.test(b.name)) return p => move(p, b.name); const [core, root] = anchor(b);
    if (/^(wing|tail|ext|charm)/.test(root.name)) { const to = move(root.at, 'chest'), d = to.map((v, i) => v - root.at[i]); return p => p.map((v, i) => v + d[i]); }
    if (/^(skirt|hem)/.test(root.name)) return p => skirt(move(p, 'chest'), p[1]);
    return p => move(p, /^(ribbon|hood)/.test(root.name) ? 'chest' : core);
  });
  for (const { parts = [] } of pieces) for (const p of parts) {
    const P = unpack(p), J = bytes(p.joint), W = bytes(p.weight), n = P.length / 3; if (!n) continue;
    for (let i = 0; i < n; i++) { const at = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], q = [0, 0, 0]; let all = 0; for (let c = 0; c < 4; c++) { const w = W[i * 4 + c]; if (!w) continue; const m = ways[J[i * 4 + c]](at); all += w; for (let a = 0; a < 3; a++) q[a] += m[a] * w; } if (all) for (let a = 0; a < 3; a++) P[i * 3 + a] = q[a] / all; }
    pack(p, P);
  }
  const moved = bones.map((b, i) => ({ at: T0.at[b.name] ?? ways[i](b.at), tip: b.tip && ways[i](b.tip) })); bones.forEach((b, i) => { b.at = moved[i].at.map(round); if (b.tip) b.tip = moved[i].tip.map(round); });
  // A skirt goes round the hips or, when someone sits or walks, round the thighs, whichever takes more room.
  const gap = B => B.hip - B.thigh[1], len = B => B.thigh[1] - B.h(0), wide = B => B.wide(B.thigh[1])[0], thick = B => B.legSize(1.8)[2], side = B => B.thigh[0] + B.legSize(1.6)[0], fat = thick(T) / thick(S), across = Math.max(wide(T) / wide(S), side(T) / side(S), fat), along = len(T) / len(S), legX = T.thigh[0] / S.thigh[0], thigh = (T.thigh[1] - T.knee) / (S.thigh[1] - S.knee), low = gap(T) - gap(S);
  for (const d of pieces) {
    if (d.waist) d.waist = d.waist.map(p => move(p, 'chest'));
    if (Array.isArray(d.rows)) d.rows = d.rows.map(v => v * along); if (d.size?.across) d.size = { ...d.size, across: d.size.across * across, along: d.size.along * along };
    if (d.trunk?.y) {                              // the same table for the new body: evenly spaced rows again
      const { y, w, f, b } = d.trunk, n = y.length, h = v => move([0, v, 0], 'chest')[1], ys = y.map(h), even = y.map((_, i) => mix(ys[0], ys[n - 1], i / (n - 1))), spot = v => { let i = 0; while (i < n - 2 && ys[i + 1] > v) i++; return [i, clamp((ys[i] - v) / (ys[i] - ys[i + 1]))]; };
      const row = (list, a, sign) => list && even.map((v, i) => { const [j, t] = spot(v), was = mix(list[j], list[j + 1] ?? list[j], t), y = mix(d.trunk.y[j], d.trunk.y[j + 1], t); return was + (T.wide(v)[a] - S.wide(y)[a]) * sign; }); d.trunk = { ...d.trunk, w: row(w, 0, 1), f: row(f, 1, 1), b: row(b, 2, 1), y: even };
    }
  }
  const hand = T.J('handL')[1] - S.J('handL')[1], back = (bone, y) => /^(hand|lowerArm)/.test(bone) ? y - hand : /^head|^hair/.test(bone) ? y - (T.J('head')[1] - S.J('head')[1]) : y > T.neck ? S.neck + y - T.neck : S.h(T.un(y));
  const manner = M => {
    const o = { ...M }, times = (n, k) => { if (n in o) o[n] *= k; }; times('spread', legX); times('seatOut', legX); times('lapOut', legX); times('lapAhead', thigh); for (const n of ['seatThick', 'lapUp', 'kneel', 'kneelUp', 'backThick']) times(n, fat);
    if ('seatThick' in o) o.seatThick += low; for (const n of ['lapUp', 'kneelUp']) if (n in o) o[n] -= low; return o;
  };
  return { k: T0.k, size: T0.size, back, across, along, manner, body: T };
}
