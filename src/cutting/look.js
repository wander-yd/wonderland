// 砧板上的東西長什麼樣子：紅蘿蔔、蘑菇、砧板、刀、籃子。
// How the things by the stove look: vegetables outside and inside, board, knife and basket. The light on them is laid by light.js.
// A vegetable is painted by where each point sits in the whole vegetable, so slices and what is left always fit together.
import * as THREE from 'three';
import { Shapes, rgb } from '../shapes.js';
import { createKit } from '../kitchen/kit.js';
import { skin } from '../kitchen/surface.js';
import { material } from '../draw.js';
import { painting } from '../painted.js';
import { clamp } from '../maths.js';
import { BRASS } from '../kitchen/colours.js';
import { carrot, mushroom, piece } from './shapes.js';

const NOISE = `
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
vec3 ink(float r, float g, float b){ return pow(vec3(r, g, b), vec3(2.2)); }`;

const PAINT = {
  // 可以改：ink(紅, 綠, 藍) 是顏色，0 到 1。
  carrot: `vec3 paint(vec3 p, float cut, vec2 round){
    vec2 q = vec2(p.z, p.y - round.x) / max(round.y, 1e-4); float r = length(q), a = atan(q.x, q.y);
    // outside: fine creases across, lighter and darker patches, darker at the thick end
    float crease = smoothstep(0.62, 0.86, noise(vec2(p.x * 900.0 + 3.0 * noise(vec2(a * 2.0, p.x * 90.0)), a * 1.6))), patchy = noise(vec2(p.x * 120.0, a * 1.4)) * 0.6 + noise(vec2(p.x * 40.0, a * 3.0)) * 0.4;
    vec3 skin = mix(ink(0.86, 0.36, 0.07), ink(0.96, 0.50, 0.13), patchy) * (1.0 - 0.20 * crease); skin = mix(skin, ink(0.62, 0.42, 0.14), smoothstep(-0.119, -0.127, p.x) * 0.7);
    // inside: a darker rim, the orange, a pale ring that wavers, the lighter heart with rays
    float edge = 0.47 + 0.030 * sin(a * 5.0 + 1.0) + 0.018 * sin(a * 9.0 + p.x * 60.0), rays = noise(vec2(a * 15.0, r * 2.5 + p.x * 30.0));
    vec3 flesh = mix(ink(0.99, 0.56, 0.17), ink(0.95, 0.45, 0.09), smoothstep(0.5, 1.0, r)) * (0.94 + 0.12 * rays);
    vec3 heart = mix(ink(0.99, 0.72, 0.30), ink(0.99, 0.62, 0.20), smoothstep(0.0, 0.42, r)) * (0.95 + 0.12 * smoothstep(0.55, 0.9, noise(vec2(a * 8.0, r * 3.0))));
    vec3 c = mix(heart, flesh, smoothstep(edge - 0.02, edge + 0.02, r)); c = mix(c, ink(0.99, 0.76, 0.40), 0.75 * (1.0 - smoothstep(0.012, 0.040, abs(r - edge))));
    c = mix(c, ink(0.84, 0.34, 0.06), smoothstep(0.94, 0.985, r)); return mix(skin, c, cut); }`,
  mushroom: `uniform vec4 cap; vec3 paint(vec3 p, float cut, vec2 round){                 // cap: middle, half width, height, stalk; p.y runs along its own axis from the end of the stalk
    const float UNDER = 0.0165, RIM = 0.0225; vec2 d = vec2(p.x - cap.x, p.z); float r = length(d), a = atan(d.x, d.y), up = p.y - RIM, k = clamp((r - cap.w) / (cap.y - cap.w), 0.0, 1.0);
    // outside: a pale cap with broad soft patches and a few flat scales, a stalk with fine threads, dark gills under the rim
    float patchy = 0.6 * noise(d * 75.0 + 3.0) + 0.4 * noise(d * 190.0 + 5.0), scales = smoothstep(0.70, 0.88, noise(d * 430.0 + 9.0)) * (1.0 - smoothstep(0.35, 0.95, r / cap.y));
    vec3 top = mix(ink(0.955, 0.920, 0.865), ink(0.880, 0.815, 0.730), 0.80 * patchy); top = mix(top, ink(0.78, 0.67, 0.55), 0.45 * scales);
    vec3 stem = mix(ink(0.940, 0.905, 0.850), ink(0.850, 0.785, 0.700), 0.55 * noise(vec2(a * 9.0, p.y * 90.0))); stem = mix(stem, ink(0.80, 0.70, 0.57), 0.75 * (1.0 - smoothstep(0.0002, 0.0012, p.y)));
    vec3 gills = ink(0.50, 0.36, 0.29) * (0.72 + 0.50 * noise(vec2(a * 34.0, 2.0)));
    vec3 skin = mix(top, mix(stem, gills, smoothstep(0.05, 0.13, k) * (1.0 - smoothstep(0.86, 0.97, k))), 1.0 - smoothstep(-0.0012, 0.0, up));
    // inside: cream, a thin line where the skin is, the gills as a dark band under the cap, and faintly where the stalk goes on
    float below = RIM - (RIM - UNDER) * sqrt(max(0.0, 1.0 - k * k)), roof = below + 0.0050 * sqrt(max(0.0, sin(3.14159 * clamp(k * 0.96 + 0.02, 0.0, 1.0)))), e = up > 0.0 ? pow(r / cap.y, 2.0) + pow(up / (cap.z - RIM), 2.15) : r / cap.y;
    vec3 c = ink(0.975, 0.945, 0.890) * (0.955 + 0.06 * noise(p.zy * 330.0)); c = mix(c, ink(0.880, 0.810, 0.710), 0.55 * (1.0 - smoothstep(0.0003, 0.0012, abs(r - cap.w * (1.0 - 12.0 * max(0.0, p.y - UNDER))))) * smoothstep(UNDER - 0.002, UNDER + 0.002, p.y) * (1.0 - smoothstep(UNDER + 0.008, UNDER + 0.016, p.y)));
    c = mix(c, ink(0.54, 0.39, 0.31) * (0.80 + 0.36 * noise(vec2(r * 1500.0, 1.0))), smoothstep(roof + 0.0003, roof - 0.0004, p.y) * smoothstep(0.015, 0.05, k) * (1.0 - smoothstep(0.90, 0.97, k)));
    c = mix(c, ink(0.74, 0.62, 0.49), smoothstep(0.945, 0.975, e) * step(0.0, up)); c = mix(c, ink(0.80, 0.70, 0.58), 0.7 * smoothstep(cap.w - 0.0006, cap.w - 0.0001, r) * (1.0 - step(UNDER, p.y))); return mix(skin, c, cut); }`,
};

const made = new Map();
// The kitchen's own soft shine with the colour painted on: one material for each vegetable, soft is how far the knife presses the top in before the skin gives way (where, how deep, how wide).
export function vegetable(veg) {
  const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), base = skin('k-clay'), cap = { value: new THREE.Vector4(veg.at ?? 0, veg.r ?? 1, veg.h ?? 1, veg.stalk ?? 1) }, soft = m.userData.soft = { value: new THREE.Vector3(0, 0, 0.01) };
  m.customProgramCacheKey = () => 'veg-' + veg.kind; m.userData.off = painting.follow(brush => { m.defines = brush ? { BRUSH: 1 } : {}; m.needsUpdate = true; });
  m.onBeforeCompile = s => {
    base.onBeforeCompile(s); s.uniforms.cap = cap; s.uniforms.soft = soft;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rest; attribute float face; attribute vec2 round_; varying vec3 vRest; varying float vFace; varying vec2 vRound; uniform vec3 soft;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = rest; vFace = face; vRound = round_; { float w = (rest.x - soft.x) / soft.z; transformed.y -= soft.y * exp(-w * w) * smoothstep(0.0, 0.03, position.y); }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRest; varying float vFace; varying vec2 vRound;${NOISE}\n${PAINT[veg.kind]}`).replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = paint(vRest, step(0.5, vFace), vRound);');
  };
  return m;
}
export function mesh(p, material) {
  const g = new THREE.BufferGeometry(); for (const [name, list, n] of [['position', p.pos, 3], ['normal', p.nor, 3], ['rest', p.rest, 3], ['face', p.face, 1], ['round_', p.round, 2]]) g.setAttribute(name, new THREE.BufferAttribute(list, n));
  g.setAttribute('layer', new THREE.BufferAttribute(new Int8Array(p.face.length * 4), 4, true));      // none: without it the kitchen's shader draws it in front of what touches it (src/layers.js)
  g.setIndex(p.idx); const m = new THREE.Mesh(g, material); m.frustumCulled = false; return m;
}
// Gives plain shapes of three.js what the kitchen's surfaces want: colour, and a place in the grain, which runs along x.
function dressed(g, col, grain = p => [p.x, p.z], name = 'k-wood') {
  const n = g.attributes.position.count, c = rgb(col), uv = new Float32Array(n * 2), v = new THREE.Vector3(); for (let i = 0; i < n; i++) uv.set(grain(v.fromBufferAttribute(g.attributes.position, i)), i * 2);
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => c[i % 3]), 3)); g.setAttribute('layer', new THREE.BufferAttribute(new Int8Array(n * 4), 4, true)); return new THREE.Mesh(g, material(name));
}
// What is built with the kitchen's kit becomes meshes the same way.
export function built(fn) {
  const s = new Shapes(), group = new THREE.Group(); fn(createKit(s)); for (const [name, q] of Object.entries(s.groups)) { const g = new THREE.BufferGeometry(); for (const [a, list, n] of [['position', q.pos, 3], ['normal', q.nor, 3], ['uv', q.uv, 2], ['color', q.col, 3]]) g.setAttribute(a, new THREE.Float32BufferAttribute(list, n)); g.setAttribute('layer', new THREE.BufferAttribute(new Int8Array(q.pos.length / 3 * 4), 4, true)); g.setIndex(q.idx); group.add(new THREE.Mesh(g, material(name))); } return group;
}

// The green end of a carrot, cut short.
export function greens(veg, long = 1) { const y = veg.middle(veg.a) + 0.001; return built(k => { for (let i = 0; i < 9; i++) { const t = i / 9 * 6.283, r = i ? 0.0045 + 0.002 * (i % 2) : 0, l = (0.012 + 0.007 * ((i * 7) % 5) / 5) * long, a = [veg.a + 0.002, y + r * Math.cos(t), r * Math.sin(t)]; k.rod([a, [a[0] - l * 0.6, a[1] + r * Math.cos(t) * 0.5 * long, a[2] + r * Math.sin(t) * 0.5 * long], [a[0] - l, a[1] + r * Math.cos(t) * 1.2 * long, a[2] + r * Math.sin(t) * 1.2 * long]], i % 3 ? 0.0019 : 0.0015, 'k-clay', i % 3 ? 0x7c9a3f : 0x92ab55, { n: 6, smooth: 3 }); } }); }

// 可以改：w 寬、d 深、t 厚（公尺）。砧板的上面是高度 0。LIGHT、MID 是三條木頭的顏色。
export const BOARD = { w: 0.42, d: 0.27, t: 0.022, r: 0.022 }, STAVES = [0xc79b6c, 0xb98a5b, 0xcda476];
export function board() {
  const { w, d, t, r } = BOARD, group = new THREE.Group(), bevel = 0.0022, edge = [-d / 2, -d / 2 + d * 0.31, d / 2 - d * 0.36, d / 2];
  for (let i = 0; i < 3; i++) {                                          // three staves glued side by side; the outer ones have the round corners
    const a = edge[i] + (i ? 0.0004 : bevel), b = edge[i + 1] - (i < 2 ? 0.0004 : bevel), s = new THREE.Shape(), lo = i ? 0 : r, hi = i < 2 ? 0 : r, x = w / 2 - (i === 1 ? 0.0010 : bevel);
    s.moveTo(-x + lo, a); s.lineTo(x - lo, a); if (lo) s.absarc(x - lo, a + lo, lo, -Math.PI / 2, 0); s.lineTo(x, b - hi); if (hi) s.absarc(x - hi, b - hi, hi, 0, Math.PI / 2); s.lineTo(-x + hi, b); if (hi) s.absarc(-x + hi, b - hi, hi, Math.PI / 2, Math.PI); s.lineTo(-x, a + lo); if (lo) s.absarc(-x + lo, a + lo, lo, Math.PI, Math.PI * 1.5);
    if (!i) { const hole = new THREE.Path(); hole.absarc(0.030 - w / 2, a + 0.028, 0.0085, 0, Math.PI * 2, true); s.holes.push(hole); }
    const g = new THREE.ExtrudeGeometry(s, { depth: t - 2 * bevel, bevelEnabled: true, bevelSize: i === 1 ? 0.0002 : bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 10 }); g.rotateX(-Math.PI / 2); g.translate(0, -t + bevel, 0); group.add(dressed(g, STAVES[i], p => [p.x * 0.9 + i * 0.43, (p.z + p.y) * 1.2 + i * 0.29]));
  }
  return group;
}

// The knife. Its edge runs away from you along -z, from the heel to the point; 0 is the edge when it lies flat on the board.
export const BLADE = { heel: 0.098, point: -0.104, high: 0.046, belly(z) { const k = clamp((-0.02 - z) / 0.084); return 0.0135 * k ** 2.2; } };
// A closed skin round a row of cross-sections [how far along z, top, bottom, half the thickness], with rounded corners, smoothed along its length.
function skinned(rows, n) {
  const N = 4 * (rows.length - 1), pick = (k, j) => { const i = Math.min(rows.length - 2, Math.floor(k)), f = k - i, q = [rows[Math.max(0, i - 1)][j], rows[i][j], rows[i + 1][j], rows[Math.min(rows.length - 1, i + 2)][j]]; return q[1] + 0.5 * f * (q[2] - q[0] + f * (2 * q[0] - 5 * q[1] + 4 * q[2] - q[3] + f * (3 * (q[1] - q[2]) + q[3] - q[0]))); };
  const pos = [], idx = []; for (let r = 0; r <= N; r++) { const k = r / 4, z = pick(k, 0), hi = pick(k, 1), lo = pick(k, 2), half = Math.max(0.0002, pick(k, 3)); for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), round = v => Math.sign(v) * Math.abs(v) ** 0.62; pos.push(half * round(c), (hi + lo) / 2 + (hi - lo) / 2 * round(s), z); } }
  for (let r = 0; r < N; r++) for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + (i + 1) % n; idx.push(a, b, a + n, b, b + n, a + n); }
  for (const [r, flip] of [[0, true], [N, false]]) { const c = pos.length / 3, at = r * n; let y = 0; for (let i = 0; i < n; i++) y += pos[(at + i) * 3 + 1] / n; pos.push(0, y, pos[at * 3 + 2]); for (let i = 0; i < n; i++) { const a = at + i, b = at + (i + 1) % n; if (flip) idx.push(c, b, a); else idx.push(c, a, b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

// 可以改：COLD 刀面的顏色，比廚房其他的鋼冷一點，不然照着木頭會變咖啡色。
const COLD = 0xbcc9de;
export function knife() {
  const { heel, point, high, belly } = BLADE, group = new THREE.Group(), N = 40, spine = z => { const k = clamp((-0.030 - z) / 0.074); return high - (high - 0.0140) * k ** 1.9; };
  // Each side in three strips, from the edge over the ground bevel up to the back, and the back itself. Every strip has its own points, so that the light breaks between them.
  const pos = [], idx = [], strip = (one, two, flip) => { const at = pos.length / 3; for (let i = 0; i <= N; i++) { const z = heel + (point - heel) * i / N; pos.push(...one(z, i), ...two(z, i)); } for (let i = 0; i < N; i++) { const a = at + i * 2; if (flip) idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); else idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } };
  const bands = [0, 0.07, 0.4, 1], thick = [0.00006, 0.0005, 0.00075, 0.0012], spot = (side, j) => (z, i) => { const lo = belly(z), hi = Math.max(lo + 0.0002, spine(z)); return [side * thick[j] * (i === N ? 0.3 : 1), lo + (hi - lo) * bands[j], z]; };
  for (const side of [1, -1]) for (let j = 0; j < 3; j++) strip(spot(side, j), spot(side, j + 1), side < 0);
  strip(spot(1, 3), spot(-1, 3), false); { const at = pos.length / 3; for (const side of [1, -1]) for (let j = 0; j < 4; j++) pos.push(...spot(side, j)(heel, 0)); for (let j = 0; j < 2; j++) idx.push(at + j, at + j + 1, at + 4 + j, at + 4 + j, at + j + 1, at + 5 + j); }
  const flat = new THREE.BufferGeometry(); flat.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); flat.setIndex(idx); flat.computeVertexNormals();
  // 可以改：ROUND 刀面看起來有多鼓（弧度），越大，亮和暗的變化越多。
  const ROUND = 0.12, turn = flat.attributes.normal; for (let n = 0, s = 0; s < 2; s++) for (let j = 0; j < 3; j++) for (let i = 0; i <= N; i++) for (const k of [j, j + 1]) { if (j) { const a = ROUND * (2 * bands[k] - 1); turn.setXYZ(n, (s ? -1 : 1) * Math.cos(a), Math.sin(a), 0); } n++; }
  const plain = p => [p.z, p.y]; group.add(dressed(flat, COLD, plain, 'k-metal'));
  const collar = skinned([[-0.0060, 0.0464, 0.0175, 0.0014], [-0.002, 0.0466, 0.0168, 0.0022], [0.002, 0.0462, 0.0164, 0.0046], [0.006, 0.0446, 0.0166, 0.0076], [0.0105, 0.0430, 0.0168, 0.0090]], 26); collar.translate(0, 0, heel); group.add(dressed(collar, COLD, plain, 'k-metal'));
  const mid = high * 0.60 + 0.002, grip = skinned([[0.000, 0.0130, -0.0122, 0.0086], [0.012, 0.0136, -0.0128, 0.0092], [0.034, 0.0137, -0.0146, 0.0094], [0.050, 0.0133, -0.0152, 0.0094], [0.072, 0.0129, -0.0140, 0.0092], [0.092, 0.0136, -0.0132, 0.0092], [0.108, 0.0148, -0.0146, 0.0092], [0.117, 0.0138, -0.0148, 0.0086], [0.1225, 0.0108, -0.0126, 0.0070], [0.1252, 0.0066, -0.0084, 0.0045], [0.1262, 0.0012, -0.0030, 0.0012]], 30); grip.translate(0, mid, heel + 0.010); group.add(dressed(grip, 0x6a4a33, p => [p.z * 1.3, p.y * 1.4 + p.x * 0.8]));
  for (const z of [0.022, 0.058, 0.094]) group.add(dressed(new THREE.CylinderGeometry(0.0027, 0.0027, 0.0192, 14).rotateZ(Math.PI / 2).translate(0, mid - 0.001, heel + 0.010 + z), BRASS, plain, 'k-metal'));
  group.userData = resting(group); return group;
}
// A knife on its side lies on two points, one of the blade and one of the handle: how far it tips for that (radians), and how high its middle line is then at the heel.
function resting(group) {
  const pts = [], v = new THREE.Vector3(); group.updateMatrixWorld(true); group.traverse(m => { if (m.isMesh) for (let a = m.geometry.attributes.position, k = 0; k < a.count; k++) { v.fromBufferAttribute(a, k).applyMatrix4(m.matrixWorld); pts.push([v.x, v.z]); } });
  const low = (t, back) => { let l = 9; for (const [x, z] of pts) if (z > 0 === back) l = Math.min(l, x * Math.cos(t) + z * Math.sin(t)); return l; };
  let a = 0, b = 0.2; for (let i = 0; i < 24; i++) { const t = (a + b) / 2; if (low(t, true) < low(t, false)) a = t; else b = t; } return { tip: b, lift: -Math.min(low(b, true), low(b, false)) };
}


// A low oval basket of willow, with what is to be cut.
// 可以改：RX、RZ 籃子一半的寬和深，TALL 多高（公尺）。
const RX = 0.135, RZ = 0.10, TALL = 0.085;
export function basket() {
  const group = new THREE.Group(), UPS = 22, ring = (h, grow, wave, r, col, k, phase) => { const pts = []; for (let i = 0; i <= UPS * 2; i++) { const a = i / (UPS * 2) * Math.PI * 2, w = grow + wave * Math.cos(i * Math.PI / 2 * 2 / 2 + phase) / RX; pts.push([Math.cos(a) * RX * w, h, Math.sin(a) * RZ * w]); } k.rod(pts, r, 'k-wood', col, { n: 6, smooth: 2 }); };
  const wide = h => 0.80 + 0.20 * Math.sin(Math.min(1, h / TALL) * Math.PI / 2);
  const weave = built(k => {
    k.with({ rx: 0 }, () => { const s = []; for (let i = 0; i <= 5; i++) s.push(i / 5); k.sheet((u, v) => { const a = -u * Math.PI * 2, r = 0.79 * v; return [Math.cos(a) * RX * r, 0.006, Math.sin(a) * RZ * r]; }, 0.6, 0.12, 36, 3, 'k-wood', 0x7a5a38); });
    k.sheet((u, v) => { const a = u * Math.PI * 2, h = 0.004 + v * (TALL - 0.006), w = wide(h) - 0.022; return [Math.cos(a) * RX * w, h, Math.sin(a) * RZ * w]; }, 0.9, TALL, 44, 4, 'k-wood', 0x5f452b);      // behind the weave, so that nothing shines through
    for (let i = 0; i < UPS; i++) { const a = i / UPS * Math.PI * 2, p = h => [Math.cos(a) * RX * wide(h), h, Math.sin(a) * RZ * wide(h)]; k.rod([p(0.004), p(TALL * 0.5), p(TALL)], 0.0026, 'k-wood', 0xb08a58, { n: 5, smooth: 2 }); }
    for (let j = 0; j < 13; j++) { const h = 0.006 + j * 0.0059, dark = (j * 7) % 5; ring(h, wide(h), 0.0032, 0.0031, [0xc09a66, 0xb48c58, 0xc7a472, 0xa98050, 0xbb9360][dark], k, j % 2 ? Math.PI : 0); }
    for (const [h, w, r, c] of [[TALL, 1.0, 0.0052, 0xb48c58], [TALL + 0.007, 1.012, 0.0048, 0xc7a472]]) { const pts = []; for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2; pts.push([Math.cos(a) * RX * w, h + 0.0012 * Math.sin(i * 1.9), Math.sin(a) * RZ * w]); } k.rod(pts, r, 'k-wood', c, { n: 7, smooth: 2 }); }
    for (const e of [-1, 1]) k.rod([[e * RX * 0.98, TALL + 0.002, -0.034], [e * (RX + 0.010), TALL + 0.026, -0.022], [e * (RX + 0.014), TALL + 0.034, 0], [e * (RX + 0.010), TALL + 0.026, 0.022], [e * RX * 0.98, TALL + 0.002, 0.034]], 0.0044, 'k-wood', 0xb48c58, { n: 7, smooth: 4 });
  });
  weave.name = 'weave'; group.add(weave);
  // [哪一種, 放在哪裏（公尺）, 三個方向轉多少]. Worked out by a small program that let them fall into the basket, so that each lies on something and none is inside another.
  const inside = [['carrot', [0.0094,0.0139,0.0093], [0.933,0.141,-0.219]], ['carrot', [-0.0234,0.0168,-0.0220], [1.992,-0.030,2.997]], ['carrot', [0.0112,0.0079,-0.0096], [-0.033,0.195,0.009]], ['mushroom', [0.0358,0.0323,0.0296], [-1.963,0.241,-2.217]], ['mushroom', [0.0687,0.0296,-0.0377], [1.340,1.092,-1.125]], ['mushroom', [0.0105,0.0239,0.0475], [0.615,-0.431,0.218]]];
  for (const [kind, at, turn] of inside) { const v = kind === 'carrot' ? carrot({ a: -0.076, b: 0.066, r: 0.0185 }) : mushroom({ r: 0.025, h: 0.042 }), one = new THREE.Group(); one.name = kind; const m = mesh(piece(v, v.a, v.b, { rings: 24, n: kind === 'carrot' ? 22 : 40, endA: 0, endB: 0 }), vegetable(v)); one.add(m); if (kind === 'carrot') one.add(greens(v)); one.position.set(...at); one.rotation.set(...turn); group.add(one); }
  group.userData = { rx: RX, rz: RZ, tall: TALL }; return group;
}
