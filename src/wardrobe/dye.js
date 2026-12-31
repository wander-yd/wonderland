// 替衣服換顏色和花紋。
// Colours and patterns for clothes that are already made. Nothing is painted again: the shader takes the cloth's own colour, sees which of the
// piece's main colours it belongs to, and puts the chosen one in its place, darker and lighter where the old one was. A pattern lies on the first colour only.
// A choice of pieces keeps it as { paint: { top: '#8e3b4c', 'top.second': '#e9e6ee', 'top.print': 'check', 'top.ink': '#c9a26a', 'top.big': 1.5, 'top.turn': 45 } }.
import * as THREE from 'three';
import { clamp, mix, smoothstep } from '../maths.js';
import { hasPrint, printOf } from './prints.js';
import { WHITE, INSIDE } from '../people/tone.js';

// 可以改：花紋最小和最大可以拉到幾倍。
export const BIG = { min: 0.4, max: 3, step: 0.1, plain: 1 }, TURN = { min: -90, max: 90, step: 5, plain: 0 };
// Which slots are large enough to show a pattern.
export const PRINTED = new Set(['neck', 'outer', 'top', 'bottom', 'legs']);
// A colour can be chosen by itself when it covers at least this share of the piece.
// 可以改：第二個顏色在衣服上至少佔多少才能改，太小的看不出來。
export const SHOWN = 0.04;
const HEX = /^#[0-9a-f]{6}$/i;
// What is known and in range of a paint choice, for the slots that are worn.
export function tidyPaint(paint, slots) {
  const out = {}; for (const s of slots) {
    if (HEX.test(paint?.[s])) out[s] = paint[s].toLowerCase(); if (HEX.test(paint?.[s + '.second'])) out[s + '.second'] = paint[s + '.second'].toLowerCase();
    const p = paint?.[s + '.print']; if (!PRINTED.has(s) || !(hasPrint(p))) continue; out[s + '.print'] = p; if (HEX.test(paint[s + '.ink'])) out[s + '.ink'] = paint[s + '.ink'].toLowerCase();
    for (const [k, r] of [['big', BIG], ['turn', TURN]]) { const v = paint[`${s}.${k}`]; if (Number.isFinite(v)) { const w = +clamp(v, r.min, r.max).toFixed(2); if (w !== r.plain) out[`${s}.${k}`] = w; } }
  } return out;
}

const lab = ([r, g, b]) => { const l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0515 * b), m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b), s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.6300 * b); return [0.6 * (0.2105 * l + 0.7936 * m - 0.0041 * s), 1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s]; };
const LAB = `vec3 dyeLab(vec3 c) { vec3 q = pow(max(vec3(dot(c, vec3(0.4122, 0.5363, 0.0515)), dot(c, vec3(0.2119, 0.6807, 0.1074)), dot(c, vec3(0.0883, 0.2817, 0.6300))), 0.0), vec3(1.0 / 3.0)); return vec3(0.6 * dot(q, vec3(0.2105, 0.7936, -0.0041)), dot(q, vec3(1.978, -2.4286, 0.4506)), dot(q, vec3(0.0259, 0.7828, -0.8087))); }`;
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// A small copy of a picture in linear light, to read colours from.
const small = new WeakMap();
function reader(map) {
  const im = map === WHITE ? null : map?.image; if (!im) return null; if (small.has(im)) return small.get(im);
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, N, N); const d = g.getImageData(0, 0, N, N).data, lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const f = (u, v) => { const x = ((Math.floor(u * N) % N) + N) % N, y = clamp(Math.floor(v * N), 0, N - 1), i = (y * N + x) * 4; return d[i + 3] < 100 ? null : [lin(d[i]), lin(d[i + 1]), lin(d[i + 2])]; }; small.set(im, f); return f;
}
// The colours a piece is made of, the largest first: [{ rgb, lab, area }], shares of its surface. parts: [{ s: mesh, own: its flat colour, share: how much its surface counts }].
export function coloursOf(parts) {
  const all = []; for (const { s, own, share = 1 } of parts) {
    const { position: P, uv: U, color: C } = s.geometry.attributes, I = s.geometry.index, read = reader(s.material.map), flip = s.material.map?.flipY, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i < I.count; i += 3) { const [x, y, z] = [I.getX(i), I.getX(i + 1), I.getX(i + 2)]; a.fromBufferAttribute(P, x); b.fromBufferAttribute(P, y).sub(a); c.fromBufferAttribute(P, z).sub(a); const area = b.cross(c).length(); if (!(area > 0)) continue;
      const m = read ? read((U.getX(x) + U.getX(y) + U.getX(z)) / 3, flip ? 1 - (U.getY(x) + U.getY(y) + U.getY(z)) / 3 : (U.getY(x) + U.getY(y) + U.getY(z)) / 3) : [1, 1, 1]; if (!m) continue; const col = s.material.vertexColors && C ? [C.getX(x), C.getY(x), C.getZ(x)] : [1, 1, 1], rgb = [own.r, own.g, own.b].map((v, k) => v * m[k] * col[k]); all.push({ rgb, lab: lab(rgb), area: area * share }); }
  }
  if (!all.length) return []; let sum = 0; for (const q of all) sum += q.area;
  // Gathered into a few colours: first by nearness, then each to the middle of what it gathered.
  let groups = []; for (const q of all) { let g = groups.find(g => far(g.lab, q.lab) < 0.10); if (!g) groups.push(g = { lab: q.lab, area: 0 }); g.area += q.area; }
  groups.sort((a, b) => b.area - a.area); groups = groups.slice(0, 4);
  for (let n = 0; n < 6; n++) { for (const g of groups) { g.t = [0, 0, 0]; g.area = 0; } for (const q of all) { let best = groups[0]; for (const g of groups) if (far(g.lab, q.lab) < far(best.lab, q.lab)) best = g; best.area += q.area; for (let k = 0; k < 3; k++) best.t[k] += q.rgb[k] * q.area; } groups = groups.filter(g => g.area > 0); for (const g of groups) { g.rgb = g.t.map(v => v / g.area); g.lab = lab(g.rgb); } }
  // Lighter and darker of the same hue is one dye: the lit and the shaded side of a pleat. In greys only a small step counts as that.
  const chroma = q => Math.hypot(q.lab[1], q.lab[2]), alike = (a, b) => { const c = chroma(a), d = chroma(b); return Math.min(c, d) > 0.03 ? (a.lab[1] * b.lab[1] + a.lab[2] * b.lab[2]) / c / d > 0.94 && Math.abs(a.lab[0] - b.lab[0]) < 0.17 : Math.max(c, d) < 0.05 && Math.abs(a.lab[0] - b.lab[0]) < 0.12; };
  groups.sort((a, b) => b.area - a.area); const out = [], bright = c => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722; for (const g of groups) g.luma = bright(g.rgb);      // luma: how light the lit side is, which is what the chosen colour stands for
  for (const g of groups) { const to = out.find(o => alike(o, g)); if (!to) { out.push(g); continue; } const all = to.area + g.area; if (g.area > 0.2) to.luma = Math.max(to.luma, g.luma); to.rgb = to.rgb.map((v, i) => (v * to.area + g.rgb[i] * g.area) / all); to.area = all; to.lab = lab(to.rgb); } groups = out;
  return groups.map(({ rgb, lab, area, luma }) => ({ rgb, lab, luma, area: area / sum })).sort((a, b) => b.area - a.area);
}

// Where each corner lies on the cloth, in metres: round the body, an arm or a leg, and along it. Written as (side, front, along, radius); the shader takes the angle.
// B: the measured body, k: its scale, legs: two legs instead of a skirt.
// gs: the parts of one piece, laid out together so that a pattern goes on from one to the next. arms: it has sleeves; a cape has none and hangs from the body.
export function layOut(gs, B, k, names, { legs, arms }) {
  const parts = gs.map(g => spread(g, B, k, names, legs, arms));
  for (let t = 0; t < 5; t++) { const mid = c => { const v = parts.flatMap(({ out, box }) => box[t].map(i => Math.abs(out[i * 4 + c]))).sort((a, b) => a - b); return Math.max(0.012, v[Math.floor(v.length * 0.9)] ?? 0); }, a = mid(0), b = mid(1); for (const { out, box } of parts) for (const i of box[t]) { out[i * 4] /= Math.sqrt(a); out[i * 4 + 1] /= Math.sqrt(b); out[i * 4 + 3] = Math.sqrt(a * b); } }
  // Trousers are laid out as they are sewn: each half from its outer seam to the middle of the front and of the back, round the hips above and round the leg below.
  if (legs) parts.forEach(({ out, box }, g) => { const Q = gs[g].attributes.position; for (const t of [3, 4]) for (const i of box[t]) {
    const s = t === 3 ? 1 : -1, R = out[i * 4 + 3], y = Q.getY(i) / k, up = smoothstep(B.thigh[1] - 0.11, B.thigh[1] + 0.02, y), seam = a => { const d = a - s * Math.PI / 2; return Math.atan2(Math.sin(d), Math.cos(d)); }; let a = seam(Math.atan2(out[i * 4], out[i * 4 + 1]));
    if (up > 0) { const [w, f, b] = B.wide(y), d = (f - b) / 2, hip = seam(Math.atan2(Q.getX(i) / k / Math.sqrt(w), Q.getZ(i) / k / Math.sqrt(d))) * Math.sqrt(w * d) / R; a = mix(a, clamp(hip, -3.1, 3.1), up); } out[i * 4] = Math.sin(a); out[i * 4 + 1] = Math.cos(a);
  } });
  parts.forEach(({ out }, i) => gs[i].setAttribute('wrap', new THREE.BufferAttribute(out, 4)));
}
function spread(g, B, k, names, legs, arms) {
  const P = g.attributes.position, J = g.attributes.skinIndex, W = g.attributes.skinWeight, n = P.count, main = i => { let b = 0; for (let c = 1; c < 4; c++) if (W.getComponent(i, c) > W.getComponent(i, b)) b = c; return names[J.getComponent(i, b)]; };
  const joint = b => B.J(b), kind = new Uint8Array(n); for (let i = 0; i < n; i++) { const x = P.getX(i), b = main(i); kind[i] = arms && /^(upperArm|lowerArm|hand|finger|thumb)/.test(b) ? (x > 0 ? 1 : 2) : legs || /^(foot|toe)/.test(b) ? (x > 0 ? 3 : 4) : 0; }
  // A triangle belongs to one of them; corners on the border are doubled.
  const old = Array.from(g.index.array), from = Array.from({ length: n }, (_, i) => i), of = Array.from(kind), twin = new Map(); for (let t = 0; t < old.length; t += 3) { const [a, b, c] = [kind[old[t]], kind[old[t + 1]], kind[old[t + 2]]]; if (a === b && b === c) continue; const m = b === c ? b : a; for (let q = t; q < t + 3; q++) { const v = old[q]; if (kind[v] === m) continue; const key = v * 8 + m; if (!twin.has(key)) { twin.set(key, from.length); from.push(v); of.push(m); } old[q] = twin.get(key); } }
  if (from.length > n) { for (const name of Object.keys(g.attributes)) { const a = g.attributes[name], s = a.itemSize, out = new a.array.constructor(from.length * s); for (let i = 0; i < from.length; i++) for (let c = 0; c < s; c++) out[i * s + c] = a.array[from[i] * s + c]; g.setAttribute(name, new THREE.BufferAttribute(out, s, a.normalized)); } g.setIndex(new THREE.BufferAttribute(new Uint32Array(old), 1)); }
  const line = [['upperArmL', 'lowerArmL', 'handL'], ['upperLegL', 'lowerLegL', 'footL']].map(l => l.map(joint)), Q = g.attributes.position, m = Q.count, out = new Float32Array(m * 4), box = Array.from({ length: 5 }, () => []);
  for (let i = 0; i < m; i++) {
    const p = [Q.getX(i) / k, Q.getY(i) / k, Q.getZ(i) / k], t = of[i]; let x = p[0], z = p[2], y = -p[1];
    if (t) { const L = line[t > 2 ? 1 : 0], s = t % 2 ? 1 : -1, q = [p[0] * s, p[1], p[2]]; if (t > 2) { const y0 = q[1] > L[1][1] ? 0 : 1, a = L[y0], b = L[y0 + 1], f = clamp((a[1] - q[1]) / (a[1] - b[1])); x = q[0] - (a[0] + (b[0] - a[0]) * f); z = q[2] - (a[2] + (b[2] - a[2]) * f); x *= s; } else { let best = 9, gone = 0; for (let j = 0; j < 2; j++) { const a = L[j], d = L[j + 1].map((v, c) => v - a[c]), l = Math.hypot(...d), u = d.map(v => v / l), w = q.map((v, c) => v - a[c]); let h = w[0] * u[0] + w[1] * u[1] + w[2] * u[2]; h = clamp(h, j ? 0 : -1, j ? 1 : l); const r = w.map((v, c) => v - u[c] * h), e = Math.hypot(...r); if (e < best) { best = e; const o = Math.hypot(u[0], u[1]), side = [-u[1] / o, u[0] / o, 0]; x = (r[0] * side[0] + r[1] * side[1]) * s; z = r[2]; y = gone + h; } gone += l; } } }
    out.set([x, z, y, 0], i * 4); box[t].push(i);
  }
  return { out, box };
}

const lin = h => { const c = new THREE.Color(h); return new THREE.Vector3(c.r, c.g, c.b); };
const luma = q => q[0] * 0.2126 + q[1] * 0.7152 + q[2] * 0.0722;
// Makes a material able to take colours. own: its flat colour. Returns { set(colours, choice) }: choice null puts the cloth back as it was made.
// flat: it has one colour without folds, so it takes the chosen one as it is.
export function dyeable(m, own, flat = false) {
  let on = 0; const u = { was: { value: Array.from({ length: 4 }, () => new THREE.Vector4(9, 9, 9, 1)) }, to1: { value: new THREE.Vector4() }, to2: { value: new THREE.Vector4() }, rest: { value: [0, 1].map(() => new THREE.Vector4()) }, print: { value: null }, ink: { value: new THREE.Vector4() }, lay: { value: new THREE.Vector3(0.08, 1, 0) }, flat0: { value: new THREE.Vector3(Math.max(own.r, 0.002), Math.max(own.g, 0.002), Math.max(own.b, 0.002)) } };
  const first = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    first.call(m, s, r); if (!on) return; for (const n in u) s.uniforms['dye_' + n] = u[n];
    if (on > 1) s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 wrap; varying vec4 vWrap;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWrap = wrap;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec4 dye_was[4], dye_rest[2], dye_to1, dye_to2, dye_ink; uniform vec3 dye_lay, dye_flat0; uniform sampler2D dye_print; ${on > 1 ? 'varying vec4 vWrap;' : ''}\n${LAB}
      vec3 dyed(vec3 to, float k) { k = pow(clamp(k, 0.12, 2.4), 0.8); return min(to * k + max(0.0, k - 1.0) * 0.12, vec3(1.0)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nvec3 back; { vec3 lit = diffuse / dye_flat0, raw = diffuseColor.rgb / max(lit, vec3(1e-4)), q = dyeLab(raw); vec4 near; for (int i = 0; i < 4; i++) near[i] = 1.0 / (pow(distance(q, dye_was[i].xyz), 6.0) + 1e-8);
        near /= near.x + near.y + near.z + near.w; float l = dot(raw, vec3(0.2126, 0.7152, 0.0722)); vec3 one = raw, two = raw; float k = ${flat ? '1.0' : 'l / dye_was[0].w'}; back = dye_to1.w > 0.0 ? dye_to1.rgb * 0.42 * lit : vec3(-1.0); if (dye_to1.w > 0.0) one = dyed(dye_to1.rgb, k); if (dye_to2.w > 0.0) two = dyed(dye_to2.rgb, l / dye_was[1].w);` + (on > 1 ? `
        float R = vWrap.w, turn = atan(vWrap.x, vWrap.y), c1 = cos(dye_lay.z), s1 = sin(dye_lay.z); vec2 a = vec2(turn * R, vWrap.z); if (abs(s1) < 0.001) a.x *= max(1.0, floor(6.2832 * R / dye_lay.x + 0.5)) * dye_lay.x / (6.2832 * R);
        vec2 dx = dFdx(vWrap.xy), dy = dFdy(vWrap.xy); float r2 = max(dot(vWrap.xy, vWrap.xy), 1e-5); vec2 gx = vec2((vWrap.y * dx.x - vWrap.x * dx.y) / r2 * R, dFdx(vWrap.z)), gy = vec2((vWrap.y * dy.x - vWrap.x * dy.y) / r2 * R, dFdy(vWrap.z)); mat2 M = mat2(c1, s1 / dye_lay.y, -s1, c1 / dye_lay.y) / dye_lay.x;
        vec4 p = textureGrad(dye_print, M * a, M * gx, M * gy); vec3 col = dye_ink.w > 0.5 ? dye_ink.rgb : p.rgb; one = mix(one, dyed(col, dye_ink.w > 0.5 ? k : pow(k, 1.6)), p.a * (dye_ink.w > 0.5 ? mix(0.4, 1.0, smoothstep(0.35, 0.85, k)) : 1.0));` : '') + `
        diffuseColor.rgb = (one * near.x + two * near.y + (dye_rest[0].w > 0.0 ? dyed(dye_rest[0].rgb, l / dye_was[2].w) : raw) * near.z + (dye_rest[1].w > 0.0 ? dyed(dye_rest[1].rgb, l / dye_was[3].w) : raw) * near.w) * lit; }`)
      // The inside of the cloth follows its outside.
      .replace(INSIDE, `if (back.r < 0.0) ${INSIDE} else diffuseColor.rgb = back;`);
  };
  m.customProgramCacheKey = () => on ? `${key}${flat ? ' flat' : ''} dye${on}` : key;
  return { set(colours, c) {
    const want = c && (c.main || c.second || c.print) ? c.print ? 2 : 1 : 0; if (want) {
      u.was.value.forEach((v, i) => { const q = colours[i]; if (q) v.set(...q.lab, Math.max(0.004, q.luma)); else v.set(9, 9, 9, 1); });
      const put = (t, h) => { if (h) { const { x, y, z } = lin(h); t.value.set(x, y, z, 1); } else t.value.set(0, 0, 0, 0); }; put(u.to1, c.main);
      // Buttons and trims that nobody can choose a colour for stay as they were, unless the new cloth would swallow them: then they get lighter or darker.
      const now = c.print && printOf(c.print).mean || c.main && lin(c.main).toArray() || colours[0]?.rgb, clear = q => { if (!q || !now || far(lab(now), q.lab) > Math.min(0.1, 0.75 * far(colours[0].lab, q.lab))) return null; const pale = luma(now) > 0.18; return q.rgb.map(v => mix(v, pale ? 0.01 : 0.6, pale ? 0.35 : 0.6)); };
      const trim = (v, q) => { const n = clear(q); if (n) v.set(...n, 1); else v.set(0, 0, 0, 0); }; if (c.second || !(colours[1]?.area < SHOWN)) put(u.to2, c.second); else trim(u.to2.value, colours[1]); trim(u.rest.value[0], colours[2]); trim(u.rest.value[1], colours[3]);
      if (c.print) { const p = printOf(c.print); u.print.value = p.texture; put(u.ink, p.picture ? null : c.ink ?? p.ink); u.lay.value.set(p.size * (c.big ?? 1), p.tall ?? 1, (c.turn ?? 0) * Math.PI / 180); }
    } if (want !== on) { on = want; m.needsUpdate = true; }
  } };
}
