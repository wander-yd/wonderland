// 裁縫：照骨架和身材裁出布料。
// The tailor: makes clothes from a figure's own bones, so nothing has to be loaded. Everything is a tube or a band.
// A tube is a stack of rings; u runs round it (0 the middle of the back, 0.25 her left, 0.5 the front, 0.75 her right), v runs along it.
// All measures are in metres at the size the figure was modelled in; closet.js scales the result with the figure.
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ease = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const TAU = Math.PI * 2, add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// Reads a table of rows [key, ...values], keys in either order, smoothly in between.
export function table(rows) {
  const n = Math.max(...rows.map(r => r.length)), t = rows.map(r => Array.from({ length: n }, (_, i) => r[i] ?? 0)).sort((a, b) => a[0] - b[0]);
  return k => { if (k <= t[0][0]) return t[0].slice(1); if (k >= t.at(-1)[0]) return t.at(-1).slice(1); let i = 0; while (t[i + 1][0] < k) i++; const p = t[Math.max(0, i - 1)], a = t[i], b = t[i + 1], q = t[Math.min(t.length - 1, i + 2)], h = b[0] - a[0], s = (k - a[0]) / h, out = [];
    for (let j = 1; j < n; j++) { const d = (b[j] - a[j]) / h, m0 = p === a ? d : limit((a[j] - p[j]) / (a[0] - p[0]), d), m1 = q === b ? d : limit(d, (q[j] - b[j]) / (q[0] - b[0])); out.push((2 * s ** 3 - 3 * s * s + 1) * a[j] + (s ** 3 - 2 * s * s + s) * h * m0 + (3 * s * s - 2 * s ** 3) * b[j] + (s ** 3 - s * s) * h * m1); }
    return out; };
}
const limit = (a, b) => a * b <= 0 ? 0 : 2 * a * b / (a + b);        // no overshoot between rows

// rings: [{ c: centre, x: which way her left is, z: which way her front is, w, f, b: half width, depth to the front, depth to the back, p: 2 round .. 4 boxy }]
// from, to: where the cloth starts and stops, for a garment that is open in front (0.5 + gap .. 1.5 - gap), as numbers or by ring.
// bump(u, v, p): how far the cloth stands out there. weigh(p, u, v): [[bone, share], ...].
export function tube({ rings, weigh, n = 48, from = 0, to = 1, bump = null }) {
  const m = rings.length, at = (f, v) => typeof f === 'function' ? f(v) : f, pos = [], uv = [], idx = [], long = [0]; for (let i = 1; i < m; i++) long.push(long[i - 1] + Math.hypot(...sub(rings[i].c, rings[i - 1].c)) + 0.5 * Math.abs(rings[i].w - rings[i - 1].w));
  const all = long.at(-1) || 1, spot = (r, u) => { if (r.spot) return r.spot(((u % 1) + 1) % 1); const a = u * TAU, s = Math.sin(a), c = -Math.cos(a), d = c > 0 ? r.f : r.b, e = 2 / (r.p ?? 2.2), X = Math.sign(s) * Math.abs(s) ** e * r.w, Z = Math.sign(c) * Math.abs(c) ** e * d; return add(add(r.c, r.x, X), r.z, Z); };
  for (let i = 0; i < m; i++) for (let j = 0; j <= n; j++) { const v = long[i] / all, u = mix(at(from, v), at(to, v), j / n); pos.push(spot(rings[i], u)); uv.push([u, v]); }
  const w = n + 1; for (let i = 0; i < m - 1; i++) for (let j = 0; j < n; j++) { const a = i * w + j, b = a + 1, c = a + w, d = c + 1; idx.push(a, b, c, b, d, c); }
  const shut = Math.abs(at(to, 0) - at(from, 0) - 1) < 1e-6 && Math.abs(at(to, 1) - at(from, 1) - 1) < 1e-6;
  const cloth = { pos, uv, idx, seam: shut ? { w, m } : null, long: all, round: rings[Math.floor(m / 2)].w * 5.5 };
  if (bump) { const nor = normals(cloth); for (let k = 0; k < pos.length; k++) pos[k] = add(pos[k], nor[k], bump(((uv[k][0] % 1) + 1) % 1, uv[k][1], pos[k])); if (shut) for (let i = 0; i < m; i++) pos[i * w + n] = pos[i * w]; }
  cloth.nor = normals(cloth); cloth.bone = pos.map((p, k) => weigh(p, uv[k][0], uv[k][1])); return cloth;
}
function normals({ pos, idx, seam }) {
  const nor = pos.map(() => [0, 0, 0]); for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [idx[i], idx[i + 1], idx[i + 2]], f = cross(sub(pos[b], pos[a]), sub(pos[c], pos[a])); for (const k of [a, b, c]) nor[k] = add(nor[k], f); }
  if (seam) for (let i = 0; i < seam.m; i++) { const a = i * seam.w, b = a + seam.w - 1, s = add(nor[a], nor[b]); nor[a] = s; nor[b] = s; }
  return nor.map(unit);
}
// A flat band laid on something: path [[point, outward], ...], wide on both sides of it. thick rounds its middle out.
export function band({ path, wide, weigh, lift = 0.003, thick = 0, across = 4 }) {
  const pos = [], uv = [], idx = [], m = path.length, w = across + 1; let long = 0;
  const steps = path.map(([p], i) => i ? long += Math.hypot(...sub(p, path[i - 1][0])) : 0);
  path.forEach(([p, out], i) => { const way = unit(sub(path[Math.min(m - 1, i + 1)][0], path[Math.max(0, i - 1)][0])), side = unit(cross(way, out)), half = (typeof wide === 'function' ? wide(i / (m - 1)) : wide) / 2; for (let j = 0; j <= across; j++) { const s = j / across * 2 - 1; pos.push(add(add(p, side, s * half), out, lift + thick * (1 - s * s))); uv.push([j / across, steps[i] / long]); } });
  for (let i = 0; i < m - 1; i++) for (let j = 0; j < across; j++) { const a = i * w + j, b = a + 1, c = a + w, d = c + 1; idx.push(a, b, c, b, d, c); }
  const cloth = { pos, uv, idx, long, round: typeof wide === 'function' ? wide(0.5) : wide }; cloth.nor = normals(cloth); let turn = 0; cloth.nor.forEach((q, k) => turn += dot(q, path[Math.floor(k / w)][1])); if (turn < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]; cloth.nor = normals(cloth); }
  cloth.bone = pos.map((p, k) => weigh(p, uv[k][0], uv[k][1])); return cloth;
}
// A soft solid: a ball pulled into shape, for knots, bows, bobbles and buttons.
export function lump({ c, w, h, d, weigh, x = [1, 0, 0], z = [0, 0, 1], n = 16, m = 9, bump = null }) {
  const y = cross(z, x), rings = Array.from({ length: m }, (_, i) => { const a = (i / (m - 1) - 0.5) * Math.PI * 0.998, r = Math.cos(a); return { c: add(c, y, Math.sin(a) * h), x, z, w: w * r, f: d * r, b: d * r, p: 2 }; }).reverse();
  return tube({ rings, weigh, n, bump });
}
// The spots of a left leg, put on the right, face inwards: this turns them round.
const mirror = c => { for (let i = 0; i < c.idx.length; i += 3) [c.idx[i + 1], c.idx[i + 2]] = [c.idx[i + 2], c.idx[i + 1]]; c.nor = c.nor.map(n => n.map(v => -v)); return c; };
// Several cloths of one stuff in one piece.
export function join(list) { const o = { pos: [], uv: [], idx: [], nor: [], bone: [], long: list[0].long, round: list[0].round }; for (const c of list) { const k = o.pos.length; o.pos.push(...c.pos); o.uv.push(...c.uv); o.nor.push(...c.nor); o.bone.push(...c.bone); for (const i of c.idx) o.idx.push(i + k); } return o; }

// The measured body of a figure: where its joints are and how wide it is, and how cloth on it follows the bones.
export function bodyOf({ at, torso, arm, leg, foot, winged, skull, throat, grip = [-0.008, 0, 1.25] }) {
  const J = n => { const p = at[n]; return [p.x, p.y, p.z]; }, wide = table(torso), hip = J('hips')[1], thigh = J('upperLegL'), knee = J('lowerLegL')[1], waist = J('spine')[1], rib = J('chest')[1], neck = J('neck')[1];
  const trunk = p => { const a = ease(waist - 0.05, waist + 0.05, p[1]), b = ease(rib - 0.07, rib + 0.07, p[1]), c = ease(neck - 0.015, neck + 0.04, p[1]) * 0.7; return [['hips', 1 - a], ['spine', a * (1 - b)], ['chest', a * b * (1 - c)], ['neck', a * b * c]]; };
  // With a little of the shoulder and arm at the sides, so the cloth gives when the arm lifts.
  const upper = p => { const x = Math.abs(p[0]), s = J('upperArmL'), k = p[0] > 0 ? 'L' : 'R', near = ease(s[0] * 0.55, s[0] * 1.15, x) * ease(s[1] - 0.13, s[1] - 0.02, p[1]); return [...trunk(p).map(([b, v]) => [b, v * (1 - near * 0.6)]), ['shoulder' + k, near * 0.35], ['upperArm' + k, near * 0.25]]; };
  // In front, a hem goes along with the legs, so it does not hang through the lap of someone who sits.
  const top = p => { const lap = 0.7 * (1 - ease(thigh[1] + 0.03, thigh[1] + 0.15, p[1])) * ease(0, 0.06, p[2]); if (p[1] < waist - 0.05 || lap > 0) { const l = ease(-0.10, 0.10, p[0]); return [...skirt(p).map(([b, v]) => [b, v * (1 - lap)]), ['upperLegL', lap * l], ['upperLegR', lap * (1 - l)]]; } return upper(p); };
  const legs = (p, k, bend = 0.05) => { const low = 1 - ease(knee - bend, knee + bend, p[1]), up = 1 - ease(thigh[1] - 0.09, thigh[1] + 0.05, p[1]); return [['hips', 1 - up], ['upperLeg' + k, up * (1 - low)], ['lowerLeg' + k, up * low]]; };
  // A skirt goes with both legs: each side with its own, the middle with both.
  const skirt = p => { const l = ease(-0.10, 0.10, p[0]), a = p[1] > waist - 0.05 ? trunk(p) : null; if (a) return a; return [...legs(p, 'L', 0.12).map(([b, v]) => [b, v * l]), ...legs(p, 'R', 0.12).map(([b, v]) => [b, v * (1 - l)])]; };
  const limb = (names, side) => { const k = side < 0 ? -1 : 1, pts = names.map(n => { const p = J(n + 'L'); return [p[0] * k, p[1], p[2]]; }); return pts; };
  // A point on the arm: s 0 at the shoulder, 1 at the elbow, 2 at the wrist.
  const armAt = (s, side) => { const [a, b, c] = limb(['upperArm', 'lowerArm', 'hand'], side), d1 = sub(b, a), d2 = sub(c, b), p = s <= 1 ? add(a, d1, s) : add(b, d2, s - 1), t = ease(0.75, 1.25, s), way = unit(add(unit(d1).map(v => v * (1 - t)), unit(d2), t)); return { c: p, way }; };
  const armWeigh = side => (p, u, v, s) => { const k = side > 0 ? 'L' : 'R', a = J('upperArmL'), b = J('lowerArmL'), c = J('handL'), q = [Math.abs(p[0]), p[1], p[2]]; const d = unit(sub(c, a)), here = dot(sub(q, a), d), el = dot(sub(b, a), d), low = ease(el - 0.045, el + 0.045, here), off = 1 - ease(-0.05, 0.05, here); return [['shoulder' + k, off * 0.6], ['upperArm' + k, (1 - low) * (1 - off * 0.6)], ['lowerArm' + k, low * (1 - off * 0.6)]]; };
  const footWeigh = side => p => { const k = side > 0 ? 'L' : 'R', a = J('footL'), t = J('toeL'), front = ease(t[2] - 0.035, t[2] + 0.02, p[2]), up = ease(a[1] + 0.01, a[1] + 0.09, p[1]); return [['toe' + k, front * (1 - up)], ['foot' + k, (1 - front) * (1 - up)], ['lowerLeg' + k, up]]; };
  // Heights by joint, the same for every body: -1 the floor, 0 ankle, 1 knee, 2 top of the leg, 3 waist, 4 ribs, 5 shoulder, 6 foot of the neck.
  const marks = [0, J('footL')[1], knee, thigh[1], waist, rib, J('upperArmL')[1], neck], h = t => { const i = clamp(Math.floor(t + 1), 0, 6); return mix(marks[i], marks[i + 1], t + 1 - i); }, un = y => { let i = 0; while (i < 6 && y > marks[i + 1]) i++; return i - 1 + (y - marks[i]) / (marks[i + 1] - marks[i]); };
  return { J, wide, hip, thigh, knee, waist, rib, neck, marks, h, un, trunk, upper, top, legs, skirt, armAt, armWeigh, footWeigh, armSize: table(arm), legSize: table(leg), foot, winged, skull, throat, grip };
}

// The same, with heights given by joint.
export const tableH = (B, rows) => table(rows.map(([t, ...r]) => [B.h(t), ...r]));

const X = [1, 0, 0], Z = [0, 0, 1], range = (a, b, n) => Array.from({ length: n }, (_, i) => mix(a, b, i / (n - 1)));
// The upper body from a height down to a hem. loose: table of [height, extra width, extra front, extra back].
export function shell(B, { top, hem, loose, rows = 26, n = 56, from, to, bump, p = 2.3, weigh = B.top, tuck = 0 }) {
  const L = tableH(B, loose), rings = range(top, hem, rows).map(y => { const [w, f, b] = B.wide(y), [e, g, h] = L(y); return { c: [0, y, 0], x: X, z: Z, w: w + e, f: f + g, b: -b - h, p }; });
  if (tuck) { const r = rings.at(-1); rings.push({ ...r, c: [0, hem + 0.004, 0], w: r.w - tuck, f: r.f - tuck, b: r.b - tuck }); }
  const c = tube({ rings, weigh, n, from, to, bump }); c.surf = (u, y) => { const [w, f, b] = B.wide(y), [e, g, h] = L(y), a = u * TAU, s = Math.sin(a), k = -Math.cos(a), q = 2 / p, W = w + e, D = k > 0 ? f + g : -b - h, P = [Math.sign(s) * Math.abs(s) ** q * W, y, Math.sign(k) * Math.abs(k) ** q * D]; return [P, unit([P[0] / W / W, 0.0, P[2] / D / D])]; }; return c;
}
// A sleeve. size: table of [s, looser all round, more towards the back, more to the sides] on top of the arm; s 0 shoulder, 1 elbow, 2 wrist. It starts inside the body as a round cap.
export function sleeve(B, side, { to = 1.93, size, rows = 30, n = 30, bump, cap = 0.62 }) {
  const T = table(size), S = s => { const [w, f, b] = B.armSize(s), [e, g = 0, o = 0] = T(s); const n = 0.76 + 0.24 * ease(0, 0.4, s); return [(w + e + o) * n, (f + e) * n, (b + e + g) * n]; }, rings = []; for (const a of [0.12, 0.42, 0.68, 0.88]) { const [w, f, b] = S(0), h = Math.sqrt(1 - a * a) * w * cap, { c, way } = B.armAt(0, side); rings.push({ c: add(c, way, -h), w: w * a, f: f * a, b: b * a, way }); }
  for (const s of range(0, to, rows)) { const [w, f, b] = S(s), { c, way } = B.armAt(s, side); rings.push({ c, w, f, b, way }); }
  for (const r of rings) { r.x = unit(cross(Z, r.way).map(v => -v)); r.z = unit(cross(r.x, r.way)); if (r.x[0] < 0) r.x = r.x.map(v => -v); if (r.z[2] < 0) r.z = r.z.map(v => -v); r.p = 2.1; }
  const c = tube({ rings, weigh: B.armWeigh(side), n, bump }); if (side < 0) for (const q of c.uv) q[0] = 1 - q[0]; return c;
}
export const sleeves = (B, o) => join([sleeve(B, 1, o), sleeve(B, -1, o)]);
// Trousers: two legs, each half the hips at the top. size: table of [joint height, looser] on top of the leg.
export function trousers(B, { top, hem, size, loose = 0.008, rows = 40, n = 36, bump, crotch = B.thigh[1] - 0.085 }) {
  const T = tableH(B, size), S = y => { const e = T(y)[0]; return B.legSize(B.un(y)).map((v, i) => v + e * (i === 1 ? 0.75 : 1)); }, leg = side => { const rings = range(top, hem, rows).map(y => {
    const t = clamp((B.thigh[1] - y) / (B.thigh[1] - B.knee)), low = clamp((B.knee - y) / (B.knee - B.J('footL')[1])), kn = B.J('lowerLegL'), ft = B.J('footL'), mx = y > B.knee ? mix(B.thigh[0], kn[0], t) : mix(kn[0], ft[0], low), mz = y > B.knee ? mix(B.thigh[2], kn[2], t) : mix(kn[2], ft[2], low), [w, f, b] = B.wide(y), k = ease(crotch - 0.05, crotch + 0.09, y), [o, i, g, h] = S(Math.min(y, crotch + 0.05));
    // Below, a leg; above, half of the hips: round the outside like the clothes over it, and flat in the middle.
    const spot = u => { const a = u * TAU, sn = Math.sin(a), cs = -Math.cos(a), q = 2 / 2.3, lx = mx + (sn > 0 ? sn * o : sn * i), lz = mz + (cs > 0 ? cs * g : cs * h), hx = sn > 0 ? sn ** q * (w + loose) : -0.003, hz = Math.sign(cs) * Math.abs(cs) ** q * (cs > 0 ? f + loose : loose - b), ins = Math.max(lx, mix(-0.5, 0.0, ease(crotch - 0.05, crotch + 0.01, y))); return [mix(ins, hx, k) * side, y, mix(lz, hz, k)]; }; return { c: [mx * side, y, mz], w: o, spot }; });
    const c = tube({ rings, n, bump, weigh: p => { if (p[1] > B.waist - 0.05) return B.trunk(p); return B.legs(p, side > 0 ? 'L' : 'R'); } }); return side > 0 ? c : mirror(c); };
  return join([leg(1), leg(-1)]);
}
// A skirt from the waist to a hem. flare: table of [height, half width, front, back]; above the first row it lies on the hips.
export function skirt(B, { top, hem, flare, rows = 34, n = 72, bump, from, to, p = 2.15, weigh = B.skirt }) {
  const F = tableH(B, flare), rings = range(top, hem, rows).map(y => { const [w, f, b] = F(y); return { c: [0, y, 0], x: X, z: Z, w, f, b, p }; }); return tube({ rings, weigh, n, bump, from, to });
}
// One pair of shoes from the sole up. shape: table of [height, half width, front, back] round the ankle.
export function shoes(B, { shape, rows = 18, n = 32, to, bump }) {
  const S = table(shape), a = B.J('footL'), t = B.J('toeL'), one = side => { const out = Math.atan2(t[0] - a[0], t[2] - a[2]) * side, x = [Math.cos(out), 0, -Math.sin(out)], z = [Math.sin(out), 0, Math.cos(out)];
    const kn = B.J('lowerLegL'), rings = range(to, 0, rows).map(y => { const [w, f, b] = S(y), k = clamp((y - a[1]) / (kn[1] - a[1])); return { c: [mix(a[0], kn[0], k) * side, y, mix(a[2], kn[2], k)], x, z, w, f, b, p: 2.35 }; }), last = rings.at(-1); rings.push({ ...last, w: last.w * 0.02, f: last.f * 0.02, b: last.b * 0.02 });
    const c = tube({ rings, n, bump, weigh: B.footWeigh(side) }); if (side < 0) for (const q of c.uv) q[0] = 1 - q[0]; return c; };
  const c = join([one(1), one(-1)]); return c;
}
// A tube round the neck. shape: table of [height, half width, front, back, how far forward].
export function collar(B, { shape, top, low, rows = 10, n = 40, from, to, bump, weigh }) {
  const S = table(shape); return tube({ n, from, to, bump, weigh: weigh ?? (p => { const k = ease(B.neck - 0.02, B.neck + 0.05, p[1]) * 0.75; return [['chest', 1 - k], ['neck', k]]; }), rings: range(top, low, rows).map(y => { const [w, f, b, z] = S(y); return { c: [0, y, z], x: X, z: Z, w, f, b, p: 2 }; }) });
}
// A band laid on a shell: points [u, height] on its surface.
export function sewn(B, on, { path, wide, lift = 0.004, thick = 0.002, weigh = B.top, steps = 40, across }) { const P = table(path.map(([u, y], i) => [i, u, y])), pts = range(0, path.length - 1, steps).map(i => { const [u, y] = P(i); return on.surf(u, y); }); return band({ path: pts, wide, lift, thick, weigh, across }); }
export { X, Z, range, TAU, add, unit, sub };
