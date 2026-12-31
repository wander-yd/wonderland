// 秋天的樹、沒有雪的松樹和遠處的樹林。
// The trees with leaves, what the pines wear in each season, and the plain pines far away. Leaves are solid, never cut out of a picture: see-through edges are what a weak laptop pays for.
import * as THREE from 'three';
import { GROUND_Y } from '../land.js';
import { createTrees } from '../detail.js';
import { outside, WIND, FOG, haze, solid } from './outside.js';
import { mix } from '../maths.js';
import { NEW, SHADE, SHADE_AT, shadeParts, HAZE_AT, hazeParts } from './shade.js';

// 可以改：LEAVES 是一棵樹畫幾片葉子，越多越吃力。TINTS 是每種樹的兩個顏色，葉子在中間挑。
const LEAVES = 880, TINTS = [[[0.72, 0.42, 0.05], [0.60, 0.22, 0.03]], [[0.62, 0.14, 0.03], [0.70, 0.30, 0.05]], [[0.66, 0.50, 0.09], [0.34, 0.34, 0.06]], [[0.74, 0.55, 0.07], [0.62, 0.42, 0.04]]], BARK = [0.105, 0.078, 0.06], BIRCH = [0.42, 0.40, 0.37];
// 可以改：NEAR 是多近（公尺）的松樹會畫出一枝一枝的樹枝，再遠就畫簡單的。越大越好看，也越吃力。
const NEAR = 12, CLOSE = 6.5;                                           // CLOSE: those that can go thin before the camera (see CLEAR)

// Whatever stands between you and the camera goes thin, dot by dot, so that no trunk hides you. clear: metres before the camera that are kept free.
const CLEAR = `uniform float clear; void thinned(){ float d = 1.0 / gl_FragCoord.w; if (d < clear && fract(52.98 * fract(dot(floor(gl_FragCoord.xy), vec2(0.0671, 0.00584)))) > smoothstep(clear * 0.78, clear, d)) discard; }
`;

// One tree of height 1: a trunk, limbs, and balls of leaves at the ends of the limbs.
export function grow(kind) {
  let s = 313 + kind * 97; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296, V = (x, y, z) => new THREE.Vector3(x, y, z), pos = [], nor = [], col = [], balls = [];
  const limb = (a, b, ra, rb, n, birch = kind === 3 && ra > 0.0095) => { const d = b.clone().sub(a).normalize(), x = V(0.3, 0.1, 1).cross(d).normalize(), y = d.clone().cross(x), at = (o, r, i) => { const t = i / n * 6.283, v = x.clone().multiplyScalar(Math.cos(t)).addScaledVector(y, Math.sin(t)); return [o.clone().addScaledVector(v, r), v]; }; for (let i = 0; i < n; i++) { const white = birch ? BIRCH : BARK; const [p, np] = at(a, ra, i), [q, nq] = at(a, ra, i + 1), [r, nr] = at(b, rb, i), [t, nt] = at(b, rb, i + 1); for (const [v, w] of [[p, np], [q, nq], [r, nr], [q, nq], [t, nt], [r, nr]]) { pos.push(v.x, v.y, v.z); nor.push(w.x, w.y, w.z); { const k = 0.88 + 0.24 * rnd(); col.push(...white.map(c => c * k)); } } } };
  const lean = V((rnd() - 0.5) * 0.06, 0.3, (rnd() - 0.5) * 0.06), top = lean.clone().add(V((rnd() - 0.5) * 0.08, 0.24, (rnd() - 0.5) * 0.08)); if (kind === 3) { let from = V(0, -0.02, 0); for (let i = 1; i <= 16; i++) { const to = V(0, -0.02, 0).lerp(lean, i / 16); limb(from, to.clone().add(V(0, 0.0015, 0)), 0.0182 - 0.00034 * i, 0.01786 - 0.00034 * i, 8); from = to; } for (let i = 0; i < 46; i++) { const u = (i + rnd()) / 46, o = V(0, -0.02, 0).lerp(lean, u), R = 0.0184 - 0.0054 * u, a = i * 2.4 + rnd(), half = 0.2 + 0.7 * rnd() ** 2, tall = 0.0012 + 0.0030 * rnd() ** 2, k = 0.22 + 0.25 * rnd(), at = (f, y) => [o.x + R * Math.cos(a + f * half), o.y + y * tall, o.z + R * Math.sin(a + f * half)], E = [[-1, 0, 0], [-0.4, -0.8, 1], [0.35, -1, 0.7], [1, 0.1, 0.1]]; for (let j = 0; j < 3; j++) { const [f, l, h] = E[j], [g, m, e] = E[j + 1]; for (const q of [[f, l], [f, h], [g, m], [g, m], [f, h], [g, e]]) { const v = at(...q); pos.push(...v); nor.push(Math.cos(a + q[0] * half), 0, Math.sin(a + q[0] * half)); col.push(...BIRCH.map(c => c * k)); } } } } /* above: the dark marks of a birch, narrow, pointed, round the trunk */ else { limb(V(0, -0.02, 0), lean.clone().multiplyScalar(0.16), 0.036, 0.025, 8); limb(lean.clone().multiplyScalar(0.14), lean, 0.0256, 0.018, 8); }
  limb(lean.clone().lerp(top, -0.05), top, kind === 3 ? 0.0128 : 0.0178, 0.009, 7); balls.push([top.clone().add(V(0, 0.16, 0)), 0.155]); limb(top, top.clone().add(V(0, 0.15, 0)), 0.010, 0.003, 4);
  // Fine twigs along a limb, turning up at their ends: they are what a bare tree is seen by.
  const twigs = (a, b, t, far) => { for (let i = 0; i < 5; i++) { const from = a.clone().lerp(b, 0.15 + 0.17 * i), w = t + (i % 2 ? 1 : -1) * (0.5 + 0.7 * rnd()), l = far * (0.42 - 0.05 * i), mid = from.clone().add(V(Math.cos(w) * l * 0.6, 0.02 + 0.03 * rnd(), Math.sin(w) * l * 0.6)); limb(from, mid, 0.0028, 0.0018, 3); limb(mid, mid.clone().add(V(Math.cos(w + 0.3) * l * 0.5, 0.03 + 0.03 * rnd(), Math.sin(w + 0.3) * l * 0.5)), 0.0018, 0.0006, 3); } };
  const n = 6; for (let i = 0; i < n; i++) { const t = (i + rnd() * 0.6) / n * 6.283, from = lean.clone().lerp(top, 0.1 + 0.8 * i / n), far = 0.15 + 0.08 * rnd(), elbow = from.clone().add(V(Math.cos(t) * far * 0.6, 0.05 + 0.04 * rnd(), Math.sin(t) * far * 0.6)), end = from.clone().add(V(Math.cos(t) * far, 0.14 + 0.08 * rnd(), Math.sin(t) * far)); limb(from, elbow, 0.010, 0.007, 4); limb(elbow, end, 0.007, 0.002, 3); for (const q of [-1, 1]) limb(elbow, elbow.clone().add(V(Math.cos(t + q * 0.9) * far * 0.5, 0.06 + 0.05 * rnd(), Math.sin(t + q * 0.9) * far * 0.5)), 0.005, 0.0015, 3); twigs(elbow, end, t, far); balls.push([end.add(V(0, 0.015, 0)), 0.115 + 0.035 * rnd()]); }
  const wood = new THREE.BufferGeometry(); for (const [k, l] of [['position', pos], ['normal', nor], ['color', col]]) wood.setAttribute(k, new THREE.Float32BufferAttribute(l, 3));
  // Leaves lie on the balls like tiles, most of them near the outside. Their light comes from where they are on the crown, not from which way each one faces, so that the crown reads as one soft form.
  const lp = [], ln = [], lc = [], lf = [], idx = [], middle = V(0, 0.66, 0), all = balls.reduce((a, [, r]) => a + r * r, 0), [c0, c1] = TINTS[kind];
  for (const [c, r] of balls) for (let i = 0, m = Math.round(LEAVES * r * r / all); i < m; i++) {
    const y = 1 - 2 * (i + 0.5) / m, t = i * 2.39996 + rnd() * 0.5, q = Math.sqrt(1 - y * y), d = V(q * Math.cos(t), y * 0.85, q * Math.sin(t)), deep = rnd() ** 2 * 0.45, p = c.clone().addScaledVector(d, r * (1 - deep)), n0 = p.clone().sub(middle).normalize().multiplyScalar(0.6).addScaledVector(d, 0.4).normalize();
    const face = d.clone().add(V(rnd() - 0.5, rnd() - 0.2, rnd() - 0.5).multiplyScalar(0.9)).normalize(), u = V(rnd() - 0.5, -0.6 - rnd(), rnd() - 0.5).cross(face).normalize(), w = face.clone().cross(u), long = 0.024 + 0.012 * rnd(), wide = long * 0.62, k = rnd(), dark = 0.62 + 0.38 * (1 - deep / 0.45), first = lp.length / 3, own = rnd();
    for (const [a, b] of [[-1, 0], [0.1, -1], [1, 0], [0.1, 1]]) { const v = p.clone().addScaledVector(w, a * long).addScaledVector(u, b * wide); lp.push(v.x, v.y, v.z); ln.push(n0.x, n0.y, n0.z); lc.push(...c0.map((q, j) => mix(q, c1[j], k) * dark * (0.8 + 0.4 * own))); lf.push(own, (a + 1) / 2); } idx.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  const leaves = new THREE.BufferGeometry(); for (const [k, l, z] of [['position', lp, 3], ['normal', ln, 3], ['color', lc, 3], ['leaf', lf, 2]]) leaves.setAttribute(k, new THREE.Float32BufferAttribute(l, z)); leaves.setIndex(idx); return { wood, leaves };
}
// A far pine: five rings of points with snow on them, and a trunk. It stands in the haze.
function plain() {
  let s = 7; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296, pos = [], col = [], snow = [0.29, 0.38, 0.55], mid = [0.03, 0.065, 0.06], bark = [0.05, 0.038, 0.032], layers = 6, n = 7, put = (...p) => { for (const [x, y, z, c] of p) { pos.push(x, y, z); col.push(...c); } };
  for (const a of [0, 2.1, 4.2]) put([Math.cos(a) * 0.022, 0, Math.sin(a) * 0.022, bark], [0, 0.3, 0, bark], [Math.cos(a + 2.1) * 0.022, 0, Math.sin(a + 2.1) * 0.022, bark]);
  for (let j = 0; j < layers; j++) { const t = j / layers, y = 0.13 + 0.8 * t, r = 0.225 * (1 - t) ** 0.85 + 0.018, top = y + 0.21 * (1 - t * 0.4), turn = rnd() * 6; for (let i = 0; i < n; i++) { const at = (k, q, c, h = 0) => { const a = turn + (i + k) / n * 6.283; return [Math.cos(a) * r * q, y + h, Math.sin(a) * r * q, c]; }, k = 0.75 + 0.3 * rnd(), white = snow.map(c => c * k), tip = at(0.5, 1.05, mid.map((c, q) => mix(c, snow[q], 0.55)), -0.03), a = at(0, 0.62, mid), b = at(1, 0.62, mid), m = at(0.5, 0.55, white, (top - y) * 0.36), up = [0, top, 0, white]; put(a, m, tip); put(tip, m, b); put(a, up, m); put(m, up, b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}

// A pine from close by: every layer is a ring of drooping boughs, each with its own snow and green needles at the edge. As tall and as wide as the pine of the house (pine() in src/forest.js), so that the change is not seen.
function boughs(kind) {
  let s = 91 + kind * 37; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296, pos = [], col = [], layers = 12, snow = [0.29, 0.38, 0.55], deep = [0.026, 0.056, 0.058], mid = [0.03, 0.07, 0.064], bark = [0.05, 0.038, 0.032], put = (...p) => { for (const [x, y, z, c] of p) { pos.push(x, y, z); col.push(...c); } }, tone = (c, k) => c.map(v => v * k), mixed = (k, q = 1) => mid.map((c, i) => mix(c, snow[i], k) * q);
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283, b = (i + 1) / 7 * 6.283, c = tone(bark, 0.8 + 0.4 * rnd()), at = (t, r, y) => [Math.cos(t) * r, y, Math.sin(t) * r, c]; put(at(a, 0.032, -0.01), at(a, 0.021, 0.05), at(b, 0.032, -0.01)); put(at(b, 0.032, -0.01), at(a, 0.021, 0.05), at(b, 0.021, 0.05)); put(at(a, 0.021, 0.05), [0, 0.6, 0, c], at(b, 0.021, 0.05)); }
  for (let j = 0; j < layers; j++) {
    const t = j / layers, y = 0.13 + 0.82 * t, R = 0.225 * (1 - t) ** 0.85 + 0.016, rise = 0.15 * (1 - t * 0.5), n = Math.round(14 - 6 * t), turn = rnd() * 6;
    for (let i = 0; i < 8; i++) { const a = turn + i / 8 * 6.283, b = a + 0.7854, q = R * 0.55; put([Math.cos(a) * q, y + 0.012, Math.sin(a) * q, deep], [0, y + rise * 0.92, 0, mixed(0.35)], [Math.cos(b) * q, y + 0.012, Math.sin(b) * q, deep]); }      // the dark inside between the boughs
    for (let i = 0; i < n; i++) {
      const a = turn + (i + 0.3 * rnd()) / n * 6.283, c = Math.cos(a), z = Math.sin(a), long = R * (0.86 + 0.28 * rnd()), wide = long * (3.9 / n) * (0.9 + 0.2 * rnd()), drop = 0.03 * (1 - t * 0.5) * (0.6 + 0.9 * rnd()), load = 0.68 + 0.24 * rnd(), high = f => y + rise * Math.max(0, 1 - f) ** 1.5 * 0.96 + 0.012 - drop * f * f, on = (f, v, h, tint) => [c * long * f - z * v, high(f) + h, z * long * f + c * v, tint], F = [0.10, 0.30, 0.47, 0.63, 0.78, 0.90, 1], W = [0.24, 0.66, 0.86, 0.80, 0.60, 0.34, 0], N = F.length - 1;
      for (let k = 0; k < N; k++) for (const q of [-1, 1]) {                                 // from the ridge of the bough down to its needles, which stand out in points
        const f = F[k], g = F[k + 1], a0 = on(f, 0, 0.010, tone(snow, load * (0.8 + 0.2 * f))), b0 = on(g, 0, k === N - 1 ? -0.006 : 0.010, tone(snow, load * (k === N - 1 ? 0.7 : 0.86 + 0.14 * g))), a1 = on(f + 0.01, q * wide * W[k] * 0.52, 0.002, tone(snow, load * 0.78)), b1 = on(g, q * wide * W[k + 1] * 0.52, 0.002, tone(snow, load * 0.72)), tip = on(g + 0.055 + 0.02 * rnd(), q * wide * (W[k] * 0.55 + W[k + 1] * 0.45 + 0.16 + 0.08 * rnd()), -0.016 * (1 - t * 0.4), mixed(0.16 + 0.26 * rnd())), back = on(f + 0.03, q * wide * W[k] * 0.62, -0.006, mixed(0.32));
        put(a0, a1, b0); if (k < N - 1) put(a1, b1, b0); put(a1, back, tip); put(a1, tip, b1); if (k % 2) put(back, on(f + 0.05, 0, -0.022, deep), tip);
      }
      put(on(0.12, wide * 0.2, -0.02, deep), on(0.12, -wide * 0.2, -0.02, deep), on(0.92, 0, -0.018, deep)); put(on(0.3, wide * 0.6, -0.012, deep), on(0.2, 0, -0.024, deep), on(0.85, wide * 0.4, -0.012, deep)); put(on(0.3, -wide * 0.6, -0.012, deep), on(0.2, 0, -0.024, deep), on(0.85, -wide * 0.4, -0.012, deep));
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}

// Trial: the colours of a pine were made for dusk, the same all round. Here its sunny side gets the sun, the other the blue of the sky, and what stands before it takes the sun away.
function sided(s) {
  Object.assign(s.uniforms, shadeParts, hazeParts, { time: outside.time, wind: outside.wind, sunAt: outside.sunAt, sunny: outside.sunny });
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform vec3 sunAt; uniform float sunny; varying vec3 vHaze; ${WIND} ${SHADE} ${SHADE_AT}\n${HAZE_AT}`).replace('float white =', `mat4 whole = modelMatrix * instanceMatrix; vec3 here = (whole * vec4(position, 1.0)).xyz, off = here - (whole * vec4(0.0, position.y, 0.0, 1.0)).xyz, face = normalize(vec3(off.x, 0.45 * length(off.xz) + 0.02, off.z)); vHaze = hazeAt(here);
    float noon = smoothstep(0.4, 0.55, sunAt.y);      // a high sun is white, and the open sky lights the other side as well
    vec3 sided = mix(vec3(1.0), mix(mix(vec3(0.50, 0.60, 0.80), vec3(0.62, 0.69, 0.80), noon), mix(vec3(1.42, 1.24, 0.98), vec3(1.25, 1.24, 1.21), noon), smoothstep(-0.25, 0.75, dot(face, sunAt)) * (1.0 - 0.6 * keptTrees(inStill(here, 3.0) + vec4(0.0, 0.0, 0.0, 0.024)))), sunny);
    float white =`).replace('vColor.rgb = mix(vColor.rgb,', 'vColor.rgb = sided * mix(vColor.rgb,');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHaze;').replace('#include <fog_fragment>', 'gl_FragColor.rgb = mix(gl_FragColor.rgb, vHaze, smoothstep(fogNear, fogFar, vFogDepth));');
}

// leafy, far: [{ x, z, h, turn, y }]. pines: the pines of the house (src/forest.js), whose colours have the snow in them.
export function createWood({ scene, leafy, far, pines, cover, fog }) {
  const group = new THREE.Group(), all = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), place = (mesh, list, k) => { list.forEach((t, i) => mesh.setMatrixAt(i, m.compose(new THREE.Vector3(t.x, GROUND_Y + t.y - 0.03, t.z), q.setFromAxisAngle(up, t.turn), new THREE.Vector3(...k.map(v => v * t.h))))); mesh.renderOrder = 0.35; group.add(mesh); all.push(mesh); return mesh; };      // before the ground, so that what stands behind a tree isn't drawn twice
  const clear = { value: 0 }, leaf = solid(scene, { side: THREE.DoubleSide, soft: null, parts: { sun: outside.sun }, head: 'attribute vec2 leaf; uniform vec3 sun, sunAt;', move: `vec3 o = (m * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float g = gust(o.xz), high = p.y - o.y; p.xz += wind.xy * wind.z * 0.006 * high * high * (0.3 + g); p += n * 0.05 * leaf.y * sin(time * (3.0 + 4.0 * leaf.x) + leaf.x * 40.0) * (0.25 + g) * wind.z;
    c *= 1.0 + 0.55 * min(1.0, length(sun)) * pow(max(dot(normalize(p - cameraPosition), sunAt), 0.0), 3.0);` }), bark = solid(scene, { cover, soft: 2.2, off: 1 }), thinBark = solid(scene, { cover, parts: { clear }, cut: CLEAR, soft: 2.2, off: 1 });      // the last line: leaves glow when the sun is behind them
  const crowns = [0, 1, 2, 3].map(k => { const list = leafy.filter((o, i) => o.birch ? k === 3 : i % 3 === k), g = grow(k); for (const [material, span] of [[thinBark, [-Infinity, CLOSE]], [bark, [CLOSE, Infinity]]]) { const w = place(new THREE.InstancedMesh(g.wood, material, list.length), list, [1, 1, 1]); w.name = 'outdoor-wood'; w.userData.span = span; } const c = place(new THREE.InstancedMesh(g.leaves, leaf, list.length), list, [1, 1, 1]); c.name = 'outdoor-leaves'; return c; });
  const old = pines[0].material, bare = { value: 0 }, green = { value: new THREE.Vector3(0.017, 0.036, 0.013) }; old.onBeforeCompile = s => { s.uniforms.bare = bare; s.uniforms.green = green; s.vertexShader = s.vertexShader.replace('void main() {', 'uniform float bare; uniform vec3 green; void main() {').replace('#include <color_vertex>', '#include <color_vertex>\nfloat white = smoothstep(0.08, 0.5, color.b); vColor.rgb = mix(vColor.rgb, green * (0.55 + 1.5 * white), bare);'); if (NEW) sided(s); }; old.customProgramCacheKey = () => 'pine-by-season'; old.needsUpdate = true;
  // Only trees right before the camera can go thin: a shader that may leave out dots is dearer on a weak laptop.
  const thin = old.clone(); thin.color = old.color; thin.onBeforeCompile = s => { old.onBeforeCompile(s); s.uniforms.clear = clear; s.fragmentShader = s.fragmentShader.replace('void main() {', CLEAR + 'void main() { thinned();'); }; thin.customProgramCacheKey = () => 'pine-by-season-thin';
  // Pines close by are drawn bough by bough instead (see `span` in src/detail.js).
  for (const [k, p] of pines.entries()) { const g = boughs(k); p.renderOrder = 0.36; for (const [material, span] of [[thin, [-Infinity, CLOSE]], [old, [CLOSE, NEAR]]]) { const fine = new THREE.InstancedMesh(g, material, p.count); for (let i = 0; i < p.count; i++) { p.getMatrixAt(i, m); fine.setMatrixAt(i, m); } fine.name = 'outdoor-near-pines'; fine.renderOrder = 0.34; fine.userData.span = span; group.add(fine); all.push(fine); } p.userData.span = [NEAR, Infinity]; }
  place(new THREE.InstancedMesh(plain(), old, far.length), far, [0.95, 1.15, 0.95]).name = 'outdoor-far-pines'; all.at(-1).renderOrder = 0.37; const trees = createTrees(all, fog);
  return { group, leafy, crowns, dress(name) { bare.value = name === 'winter' ? 0 : 1; for (const c of crowns) c.visible = name !== 'winter'; }, step(lens, room = 0, glass = null) { clear.value = room; trees.update(lens, glass); }, reach: v => trees.reach(v) };
}
