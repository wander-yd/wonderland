// 單件衣服的大小、長短和位置。
// The size and place of a single piece, changed by whoever wears it: longer, looser, moved, turned, or cut off.
// A choice of pieces keeps them as { size: { bottom: 1.2, 'bottom.wide': 1.1, 'head.turn': 15 } }; what is not named is as made.
//   <slot>  length (a share)      .arm  length of the sleeves      .wide  looser or tighter      .all  the whole size
//   .up .side .front  moved, in cm      .turn .tilt .nod  turned, in degrees      .crop  the share of the length that is cut off below
// An outfit says in shape what a piece is: hem, the height it ends at (see marks in tailor.js); arm: has sleeves; legs: two legs, not a skirt; sock: it stands on the foot, up to that height.
// Clothes keep to limits, so that they stay on the body: a skirt or trousers never end higher than the shorts under them.
import { sub, add } from './tailor.js';
import { mix, smoothstep } from '../maths.js';

const HIGH = { top: 2.6, bottom: 1.4, outer: 3, legs: 1.3 }, LOW = 0.02, ALSO = 1.4, HEM = { skirt: 2.3, legs: 1.8, top: 3.6 };
const typical = t => { const m = [0, 0.071, 0.505, 0.9, 1.01, 1.139, 1.302, 1.345], i = Math.min(6, Math.max(0, Math.floor(t + 1))); return mix(m[i], m[i + 1], t + 1 - i); };
const from = (slot, k) => k.legs ? HEM.legs : slot === 'bottom' || slot === 'legs' ? HEM.skirt : HEM.top, high = (slot, o) => o.also?.[slot]?.includes('bottom') ? ALSO : HIGH[slot];
const step = (v, s, up) => +((up ? Math.ceil(v / s - 1e-6) : Math.floor(v / s + 1e-6)) * s).toFixed(4), share = (key, zh, min, max) => ({ key, zh, min: Math.min(1, step(Math.max(0.15, min), 0.05, true)), max: Math.max(1, step(Math.min(2.2, max), 0.05)), step: 0.05, plain: 1 });
const cm = (key, zh, far) => ({ key, zh, min: -far, max: far, step: 0.5, plain: 0 }), turn = (key, zh, far) => ({ key, zh, min: -far, max: far, step: 1, plain: 0 });

// Everything that can be changed about a piece of an outfit: [{ key, zh, min, max, step, plain }].
export function sizesOf(o, slot) {
  if (!o?.slots?.[slot]) return []; const k = o.shape?.[slot] ?? {}, s = slot;
  if (s === 'head' || s === 'neck' || s === 'back') { const [small, big, far, round] = { head: [0.8, 1.3, 6, 40], neck: [0.9, 1.35, 3, 15], back: [0.5, 1.3, 12, 25] }[s]; return [share(s + '.all', '大小', small, big), share(s, '高度', 0.7, 1.4), share(s + '.wide', '寬度', small, big), cm(s + '.up', '上下移動', far), cm(s + '.side', '左右移動', s === 'neck' ? 1.5 : far), cm(s + '.front', '前後移動', far / 2), turn(s + '.turn', '左右轉', round), turn(s + '.tilt', '傾斜', round), turn(s + '.nod', '前後傾', round)]; }
  if (s === 'shoes') return [share(s + '.all', '大小', 0.9, 1.25), share(s + '.wide', '寬窄', 0.9, 1.25)];
  if (/^hand/.test(s)) return [share(s, '長度', 0.15, 1.05), share(s + '.wide', '鬆緊', 0.9, 1.4)];
  if (/^leg[LR]/.test(s)) return [share(s, '長度', 0.6, 1.3), share(s + '.wide', '鬆緊', 0.95, 1.4), cm(s + '.up', '上下移動', 6)];
  const list = [], a = typical(from(s, k)), long = h => k.sock ? (typical(h) - typical(0)) / (typical(k.sock) - typical(0)) : (a - typical(h)) / (a - typical(k.hem)), wide = share(s + '.wide', '鬆緊', 0.95, 1.4);
  if (k.sock) return [share(s, '長度', long(0.2), long(1.5)), wide];
  if (k.hem !== undefined) { list.push(share(s, '長度', long(high(s, o)), k.hem < LOW ? 1 : long(s === 'top' && !o.also?.[s] ? 1.3 : LOW))); if (k.arm) list.push(share(s + '.arm', '袖長', 0.3, 1.1)); }
  list.push(wide); if (k.hem !== undefined) list.push({ key: s + '.crop', zh: '裁短', min: 0, max: Math.max(0, step((typical(high(s, o)) - typical(k.hem)) / (a - typical(k.hem)), 0.05)), step: 0.05, plain: 0 });
  if (s !== 'legs') list.push(cm(s + '.up', '上下移動', 3), cm(s + '.side', '左右移動', 1.5), cm(s + '.front', '前後移動', 1.5)); return list.filter(v => v.max > v.min);
}
// One value, inside the limits and on a step. undefined: nothing to keep.
export function held(sizes, key, value) { const k = sizes.find(s => s.key === key); if (!k || !Number.isFinite(value)) return undefined; const v = +(Math.min(k.max, Math.max(k.min, Math.round(value / k.step) * k.step))).toFixed(4); return v === k.plain ? undefined : v; }

const sum = (l, test) => { let a = 0, all = 0; for (const [b, v] of l) { all += v; if (test.test(b)) a += v; } return all ? a / all : 0; }, ARM = /^(upperArm|lowerArm|hand|finger|thumb)/;
// The pieces of one slot at the size asked for. list: [{ cut, … }] as an outfit gives them; they are copied, not changed.
export function resize(B, list, slot, size, o) {
  const get = (part, plain) => size[part ? slot + '.' + part : slot] ?? plain, k = o.shape?.[slot] ?? {}, long = get('', 1), arm = get('arm', 1), wide = get('wide', 1), all = get('all', 1), crop = get('crop', 0), go = [get('side', 0) / 100, get('up', 0) / 100, get('front', 0) / 100];
  const [th, kn, ft] = ['upperLegL', 'lowerLegL', 'footL'].map(B.J), leg = y => { const [a, b, t] = y > kn[1] ? [th, kn, (th[1] - y) / (th[1] - kn[1])] : [kn, ft, Math.min(1, (kn[1] - y) / (kn[1] - ft[1]))]; return [mix(a[0], b[0], t), mix(a[2], b[2], t)]; }, girth = (y, x, z) => { const [o, i, f, b] = B.legSize(Math.max(0, Math.min(1.9, B.un(y)))), w = x > 0 ? o : i, d = z > 0 ? f : b; return 1 / Math.hypot(x / w, z / d); };      // how far the leg reaches in a direction
  const joints = ['upperArmL', 'lowerArmL', 'handL'].map(B.J), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], share = (p, a, b) => { const d = sub(b, a); return dot(sub(p, a), d) / dot(d, d); }, thick = s => { const [a, b, c] = B.armSize(Math.max(0, Math.min(2, s))); return (a + b + c) / 3; };
  // Along the leg: to another height, and as much wider as the leg is there.
  const onLeg = ([x, y, z], to, w) => { const s = x < 0 ? -1 : 1, [ax, az] = leg(y), [bx, bz] = leg(to), dx = x * s - ax, dz = z - az, r = Math.hypot(dx, dz) || 1, g = Math.max(0.2, (r + girth(to, dx / r, dz / r) - girth(y, dx / r, dz / r)) / r) * w; return [Math.max(0.001, bx + dx * g) * s, to, bz + dz * g]; };
  // Along the arm, the same way. fixed: the share of the arm that stays where it is.
  const onArm = (p, f, fixed, w) => { const side = p[0] < 0 ? -1 : 1, q = [p[0] * side, p[1], p[2]]; let s = share(q, joints[0], joints[1]); if (s > 1) s = 1 + Math.max(0, share(q, joints[1], joints[2])); const to = fixed ? (s < fixed ? fixed - (fixed - s) * f : s) : s > 0.15 ? 0.15 + (s - 0.15) * f : s; const a = B.armAt(s, side).c, b = B.armAt(to, side).c, d = sub(p, a), r = Math.hypot(...d) || 1, near = fixed ? w : mix(1, w, smoothstep(0, 0.4, s)); return add(b, d, Math.max(0.2, (r + thick(to) - thick(s)) / r) * near); };
  const flat = list.flatMap(l => { const seen = new Set(l.cut.idx), out = []; for (const i of seen) if (sum(l.cut.bone[i], ARM) < 0.5) out.push(l.cut.pos[i]); return out; }), low = flat.reduce((m, p) => Math.min(m, p[1]), 9), tall = flat.reduce((m, p) => Math.max(m, p[1]), -9);
  const free = slot === 'head' || slot === 'neck' || slot === 'back', angle = ['nod', 'turn', 'tilt'].map(n => get(n, 0) * Math.PI / 180), spin = ([x, y, z]) => { const [a, b, c] = angle; let s = Math.sin(c), q = Math.cos(c); [x, y] = [x * q - y * s, x * s + y * q]; s = Math.sin(a); q = Math.cos(a); [y, z] = [y * q - z * s, y * s + z * q]; s = Math.sin(b); q = Math.cos(b); return [x * q + z * s, y, z * q - x * s]; };
  const head = B.J('head'), middle = slot === 'head' ? [head[0], head[1] + (B.skull?.[0] ?? 0.2) * 0.42, head[2]] : slot === 'neck' ? [0, B.neck + 0.02, B.J('neck')[2]] : [0, B.h(4.6), B.J('chest')[2] - 0.08], a = B.h(from(slot, k)), end = a - (a - low) * long, mid = (low + tall) / 2;
  const move = free ? p => { const d = sub(p, middle); return add(add(middle, spin([d[0] * all * wide, d[1] * all * long, d[2] * all * (slot === 'back' ? 1 : wide)])), go); }
    : slot === 'shoes' ? p => { const s = p[0] < 0 ? -1 : 1, [ax, az] = leg(Math.max(ft[1], p[1])); return [(ax + (p[0] * s - ax) * all * wide) * s, p[1] * all, az + (p[2] - az) * all * mix(1, wide, 0.3)]; }
    : /^hand/.test(slot) ? p => onArm(p, long, 1.95, 1) && onArm(p, long, 1.95, (q => mix(1, wide, 1 - smoothstep(1.5, 1.95, q > 1 ? 1 + share([Math.abs(p[0]), p[1], p[2]], joints[1], joints[2]) : q)))(share([Math.abs(p[0]), p[1], p[2]], joints[0], joints[1])))
    : /^leg[LR]/.test(slot) ? p => onLeg(p, Math.min(B.h(1.75), mid + (p[1] - mid) * long + go[1]), wide)
    : k.sock ? p => p[1] < ft[1] ? p : onLeg(p, ft[1] + (p[1] - ft[1]) * long, mix(1, wide * (long > 1 ? 1.04 : 1), smoothstep(ft[1], ft[1] + 0.06, p[1])))
    : (p, arms) => {
      const y = p[1] < a ? a - (a - p[1]) * long : p[1]; let q;
      if (k.legs) { const on = onLeg(p, y, wide), t = smoothstep(a - 0.03, a + 0.06, p[1]), w = mix(1, wide, 0.5 * (1 - smoothstep(B.waist - 0.05, B.waist + 0.03, p[1]))); q = t ? on.map((v, i) => mix(v, [p[0] * w, p[1], p[2] * w][i], t)) : on; }
      else { const skirt = slot === 'bottom' || slot === 'legs', w = skirt ? mix(1, wide, 1 - smoothstep(B.h(1.6), B.h(2.8), p[1])) : mix(wide, 1, smoothstep(B.h(4.2), B.h(5.2), p[1])); let [sx, sz] = [w, w];
        // A shorter skirt also stands out less, but stays clear of the hips.
        if (skirt && long < 1) { const A = B.wide(B.h(2)), r = Math.hypot(p[0] / A[0], p[2] / (p[2] > 0 ? A[1] : A[2])), s = Math.max(Math.min(1, 1.12 / r), mix(1, 0.4 + 0.6 * long, smoothstep(a, low, p[1]) || 0)); sx *= s; sz *= s; } if (!skirt && y !== p[1]) { const A = B.wide(Math.max(B.h(1.9), p[1])), C = B.wide(Math.max(B.h(1.9), y)), e = p[2] > 0 ? 1 : 2; sx *= C[0] / A[0]; sz *= C[e] / A[e]; } q = [p[0] * sx, y, p[2] * sz]; }
      if (arms > 0) { const s = onArm(p, arm, 0, wide); q = q.map((v, i) => mix(v, s[i], arms)); } return add(q, go);
    };
  // What moved far goes with the bones of where it is now.
  const again = (old, p, q, arms) => { const side = q[0] < 0 ? -1 : 1, far = Math.min(1, Math.abs(q[1] - p[1] - go[1]) / 0.02); if (free || slot === 'shoes' || far < 0.05 || arms > 0 && arms < 0.95) return old; const now = arms ? B.armWeigh(side)(q) : k.legs || k.sock || /^leg/.test(slot) ? q[1] > B.waist - 0.05 ? B.trunk(q) : B.legs(q, side > 0 ? 'L' : 'R') : B.skirt(q); return [...old.map(([b, v]) => [b, v * (1 - far)]), ...now.map(([b, v]) => [b, v * far])]; };
  const line = crop ? Math.min(end + (a - end) * crop, B.h(high(slot, o))) + go[1] : -9;
  return list.map(l => {
    const c = l.cut, n = c.pos.length, pos = [], nor = [], bone = [], used = new Set(c.idx), arms = c.bone.map(b => smoothstep(0.25, 0.75, sum(b, ARM))), e = 0.0005;
    for (let i = 0; i < n; i++) { const p = c.pos[i], m = c.nor[i]; if (!used.has(i)) { pos.push(p); nor.push(m); bone.push(c.bone[i]); continue; }
      const q = move(p, arms[i]), t = Math.abs(m[1]) < 0.8 ? [m[2], 0, -m[0]] : [0, -m[2], m[1]], u = [m[1] * t[2] - m[2] * t[1], m[2] * t[0] - m[0] * t[2], m[0] * t[1] - m[1] * t[0]], x = sub(move(add(p, t, e), arms[i]), q), y = sub(move(add(p, u, e), arms[i]), q), v = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], r = Math.hypot(...v);
      pos.push(q); nor.push(r > 1e-12 ? v.map(w => w / r) : m); bone.push(again(c.bone[i], p, q, arms[i])); }
    const out = { ...c, pos, nor, bone }; return { ...l, first: l, cut: line > -9 ? above(out, line, arms) : out };
  });
}
// What a resized piece no longer covers for certain: the measure in under.js is too coarse for an end in the middle of an arm or leg.
export function bared(B, list, slot, size) {
  let low = 9; for (const { cut: c } of list) for (const i of new Set(c.idx)) if (sum(c.bone[i], ARM) < 0.5) low = Math.min(low, c.pos[i][1]); const arm = size[slot + '.arm'] ?? 1;
  return [...(low > B.knee - 0.05 ? ['thigh'] : []), ...(low > B.h(0.12) ? ['calf'] : []), ...(arm < 1 ? ['lowerArm'] : []), ...(arm < 0.6 ? ['upperArm'] : [])];
}
// Cuts off what is below a height. Sleeves that hang lower stay whole.
function above(c, y, arms) {
  const pos = [...c.pos], nor = [...c.nor], uv = [...c.uv], bone = [...c.bone], col = c.col && Array.from(c.col), idx = [], made = new Map(), ok = i => pos[i][1] >= y || arms[i] > 0.5;
  const between = (a, b) => { const key = a < b ? a + '/' + b : b + '/' + a; if (made.has(key)) return made.get(key); const t = Math.min(1, Math.max(0, (y - pos[a][1]) / (pos[b][1] - pos[a][1] || 1))), n = pos.length, m = l => l[a].map((v, i) => mix(v, l[b][i], t)); pos.push(m(pos)); nor.push(m(nor)); uv.push(m(uv)); bone.push([...bone[a].map(([q, v]) => [q, v * (1 - t)]), ...bone[b].map(([q, v]) => [q, v * t])]); if (col) for (let q = 0; q < 3; q++) col.push(mix(col[a * 3 + q], col[b * 3 + q], t)); made.set(key, n); return n; };
  for (let t = 0; t < c.idx.length; t += 3) { const v = [c.idx[t], c.idx[t + 1], c.idx[t + 2]], out = []; for (let i = 0; i < 3; i++) { const a = v[i], b = v[(i + 1) % 3]; if (ok(a)) out.push(a); if (ok(a) !== ok(b)) out.push(between(a, b)); } for (let i = 2; i < out.length; i++) idx.push(out[0], out[i - 1], out[i]); }
  return { ...c, pos, nor, uv, bone, idx, ...(col && { col }) };
}
