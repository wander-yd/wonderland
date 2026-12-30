// 秋天的樹、沒有雪的松樹和遠處的樹林。
// The trees with leaves, what the pines wear in each season, and the plain pines far away. Leaves are solid, never cut out of a picture: see-through edges are what a weak laptop pays for.
import * as THREE from 'three';
import { GROUND_Y } from '../land.js';
import { createTrees } from '../detail.js';
import { outside, WIND, FOG, haze, solid } from './outside.js';
import { mix } from '../maths.js';
import { NEW, sunlit, shadeParts, HAZY, hazeParts } from './shade.js';

// 可以改：LEAVES 是一棵樹畫幾片葉子，越多越吃力。TINTS 是每種樹的兩個顏色，葉子在中間挑。
const LEAVES = 880, TINTS = [[[0.72, 0.42, 0.05], [0.60, 0.22, 0.03]], [[0.62, 0.14, 0.03], [0.70, 0.30, 0.05]], [[0.66, 0.50, 0.09], [0.34, 0.34, 0.06]]], BARK = [0.105, 0.078, 0.06];

// One tree of height 1: a trunk, limbs, and balls of leaves at the ends of the limbs.
function grow(kind) {
  let s = 313 + kind * 97; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296, V = (x, y, z) => new THREE.Vector3(x, y, z), pos = [], nor = [], col = [], balls = [];
  const limb = (a, b, ra, rb, n) => { const d = b.clone().sub(a).normalize(), x = V(0.3, 0.1, 1).cross(d).normalize(), y = d.clone().cross(x), at = (o, r, i) => { const t = i / n * 6.283, v = x.clone().multiplyScalar(Math.cos(t)).addScaledVector(y, Math.sin(t)); return [o.clone().addScaledVector(v, r), v]; }; for (let i = 0; i < n; i++) { const [p, np] = at(a, ra, i), [q, nq] = at(a, ra, i + 1), [r, nr] = at(b, rb, i), [t, nt] = at(b, rb, i + 1); for (const [v, w] of [[p, np], [q, nq], [r, nr], [q, nq], [t, nt], [r, nr]]) { pos.push(v.x, v.y, v.z); nor.push(w.x, w.y, w.z); col.push(...BARK.map(c => c * (0.85 + 0.3 * rnd()))); } } };
  const lean = V((rnd() - 0.5) * 0.06, 0.3, (rnd() - 0.5) * 0.06), top = lean.clone().add(V((rnd() - 0.5) * 0.08, 0.24, (rnd() - 0.5) * 0.08)); limb(V(0, -0.02, 0), lean, 0.027, 0.018, 7); limb(lean, top, 0.018, 0.010, 6); balls.push([top.clone().add(V(0, 0.16, 0)), 0.155]); limb(top, top.clone().add(V(0, 0.15, 0)), 0.010, 0.003, 4);
  const n = 6; for (let i = 0; i < n; i++) { const t = (i + rnd() * 0.6) / n * 6.283, from = lean.clone().lerp(top, 0.1 + 0.8 * i / n), far = 0.15 + 0.08 * rnd(), elbow = from.clone().add(V(Math.cos(t) * far * 0.6, 0.05 + 0.04 * rnd(), Math.sin(t) * far * 0.6)), end = from.clone().add(V(Math.cos(t) * far, 0.14 + 0.08 * rnd(), Math.sin(t) * far)); limb(from, elbow, 0.010, 0.007, 4); limb(elbow, end, 0.007, 0.002, 3); for (const q of [-1, 1]) limb(elbow, elbow.clone().add(V(Math.cos(t + q * 0.9) * far * 0.5, 0.06 + 0.05 * rnd(), Math.sin(t + q * 0.9) * far * 0.5)), 0.005, 0.0015, 3); balls.push([end.add(V(0, 0.015, 0)), 0.115 + 0.035 * rnd()]); }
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
// A far pine: four cones of six sides. It stands in the haze.
function plain() {
  const pos = [], col = [], snow = [0.24, 0.32, 0.47], dark = [0.03, 0.06, 0.065]; for (let j = 0; j < 4; j++) { const y = 0.12 + 0.2 * j, r = 0.2 * (1 - j / 4.6), top = y + 0.34 - 0.03 * j; for (let i = 0; i < 6; i++) { const a = (i + j * 0.5) / 6 * 6.283, b = a + 1.047, m = (a + b) / 2; pos.push(Math.cos(a) * r, y, Math.sin(a) * r, 0, top, 0, Math.cos(b) * r, y, Math.sin(b) * r); const k = 0.8 + 0.25 * Math.cos(m * 3); col.push(...dark, ...snow.map(c => c * k), ...dark); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}

// Trial: the colours of a pine were made for dusk, the same all round. Here its sunny side gets the sun, the other the blue of the sky, and what stands before it takes the sun away.
function sided(s) {
  Object.assign(s.uniforms, shadeParts, hazeParts, { time: outside.time, wind: outside.wind, sunAt: outside.sunAt, sunny: outside.sunny });
  s.vertexShader = s.vertexShader.replace('void main() {', `uniform vec3 sunAt, hazeGlow; uniform vec2 hazeWay; uniform float sunny; ${WIND} ${sunlit(false)}\nvoid main() {`).replace('float white =', `mat4 whole = modelMatrix * instanceMatrix; vec3 here = (whole * vec4(position, 1.0)).xyz, stem = (whole * vec4(0.0, position.y, 0.0, 1.0)).xyz, face = normalize(vec3(here.xz - stem.xz, 0.45 * length(here.xz - stem.xz) + 0.02).xzy);
    float sunSide = smoothstep(-0.25, 0.75, dot(face, sunAt)) * sunlit(here, 0.0); vec3 sided = mix(vec3(1.0), mix(vec3(0.50, 0.60, 0.80), vec3(1.42, 1.24, 0.98), sunSide), sunny) + hazeGlow * 1.6 * max(dot(face, normalize(vec3(hazeWay.x, 0.2, hazeWay.y))), 0.0);
    float white =`).replace('vColor.rgb = mix(vColor.rgb,', 'vColor.rgb = sided * mix(vColor.rgb,');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HAZY).replace('#include <fog_fragment>', 'float fogFactor = smoothstep(fogNear, fogFar, vFogDepth); gl_FragColor.rgb = mix(gl_FragColor.rgb, hazy(fogColor), fogFactor);');
}
// leafy, far: [{ x, z, h, turn, y }]. pines: the pines of the house (src/forest.js), whose colours have the snow in them.
export function createWood({ scene, leafy, far, pines, cover, fog }) {
  const group = new THREE.Group(), all = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), place = (mesh, list, k) => { list.forEach((t, i) => mesh.setMatrixAt(i, m.compose(new THREE.Vector3(t.x, GROUND_Y + t.y - 0.03, t.z), q.setFromAxisAngle(up, t.turn), new THREE.Vector3(...k.map(v => v * t.h))))); mesh.renderOrder = 0.5; group.add(mesh); all.push(mesh); return mesh; };
  const leaf = solid(scene, { side: THREE.DoubleSide, leafy: true, parts: { sun: outside.sun }, head: 'attribute vec2 leaf; uniform vec3 sun, sunAt;', move: `vec3 o = (m * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float g = gust(o.xz), high = p.y - o.y; p.xz += wind.xy * wind.z * 0.006 * high * high * (0.3 + g); p += n * 0.05 * leaf.y * sin(time * (3.0 + 4.0 * leaf.x) + leaf.x * 40.0) * (0.25 + g) * wind.z;
    c *= 1.0 + 0.55 * min(1.0, length(sun)) * pow(max(dot(normalize(p - cameraPosition), sunAt), 0.0), 3.0);` }), bark = solid(scene, { cover });      // the last line: leaves glow when the sun is behind them
  const crowns = [0, 1, 2].map(k => { const list = leafy.filter((_, i) => i % 3 === k), g = grow(k); place(new THREE.InstancedMesh(g.wood, bark, list.length), list, [1, 1, 1]).name = 'outdoor-wood'; const c = place(new THREE.InstancedMesh(g.leaves, leaf, list.length), list, [1, 1, 1]); c.name = 'outdoor-leaves'; return c; });
  const old = pines[0].material, bare = { value: 0 }, green = { value: new THREE.Vector3(0.017, 0.036, 0.013) }; old.onBeforeCompile = s => { s.uniforms.bare = bare; s.uniforms.green = green; s.vertexShader = s.vertexShader.replace('void main() {', 'uniform float bare; uniform vec3 green; void main() {').replace('#include <color_vertex>', '#include <color_vertex>\nfloat white = smoothstep(0.08, 0.5, color.b); vColor.rgb = mix(vColor.rgb, green * (0.55 + 1.5 * white), bare);'); if (NEW) sided(s); }; old.customProgramCacheKey = () => 'pine-by-season'; old.needsUpdate = true;
  place(new THREE.InstancedMesh(plain(), old, far.length), far, [0.95, 1.15, 0.95]).name = 'outdoor-far-pines'; const trees = createTrees(all, fog);
  return { group, leafy, crowns, dress(name) { bare.value = name === 'winter' ? 0 : 1; for (const c of crowns) c.visible = name !== 'winter'; }, step: lens => trees.update(lens), reach: v => trees.reach(v) };
}
