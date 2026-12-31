// 草、蘆葦和路邊的小樹叢：風吹會動，人走過會讓開，再搖幾下彈回來。
// Grass, reeds and shrubs. Nothing is moved by the computer's own work: who walks where is told to the shader once a picture (createTouch), and each plant works out by itself how far it leans.
//   grass    one fixed set of tufts that always lies round the camera. A tuft asks a small picture of the land how high the ground is there and whether anything grows
//   reeds    along the water, in every season         shrubs   beside the paths, at the height of a hand; touched, they let go what they carry: snow or leaves
import * as THREE from 'three';
import { createSparse } from '../detail.js';
import { outside, PUSHERS, PUSHED, WIND, FOG, haze } from './outside.js';
import { SHADE, SHADE_AT, shadeParts } from './shade.js';
import { LAMPED, lanternParts } from './lanterns.js';
import { lanterns } from './choice.js';
import { noise } from '../paint.js';
import { PLACES } from './map.js';
import { clamp, mix, smoothstep } from '../maths.js';

// How a plant leans. give: which way and how far, from the wind, from who stands there, and from the swing after somebody has gone. bend: a point of the plant, h from 0 at its foot to 1 at its tip.
// 可以改：1.1 是人推開多遠，2.6 是搖多久才停（越小越久），8.0 是搖得多快。
export const GIVE = `uniform vec4 push[${PUSHERS}], pushed[${PUSHED}];
  vec2 give(vec3 p, float wide){
    vec2 s = wind.z * (wind.xy * (0.06 + 0.40 * gust(p.xz)) + 0.05 * vec2(sin(time * 1.9 + p.x * 3.1), cos(time * 1.6 + p.z * 2.7)));
    for (int i = 0; i < ${PUSHERS}; i++) { vec2 d = p.xz - push[i].xz; float l = length(d); s += step(abs(p.y - push[i].y), 1.1) * (1.0 - smoothstep(push[i].w * 0.4, push[i].w + wide, l)) * 1.1 * d / max(l, 0.05); }
    for (int i = 0; i < ${PUSHED}; i++) { float a = time - pushed[i].z; vec2 d = p.xz - pushed[i].xy; float l = length(d); s += (1.0 - smoothstep(0.15, 0.4 + wide, l)) * smoothstep(0.0, 0.25, a) * exp(-2.6 * a) * cos(8.0 * a) * 0.9 * d / max(l, 0.05); }
    return s; }
  float clearOf(vec3 p){ return smoothstep(0.9, 1.8, distance(cameraPosition.xz, p.xz)); }                         // nothing grows right before the camera
  vec3 bend(vec3 p, vec2 s, float h){ float l = length(s) + 1e-4, a = min(l, 1.4) * h; return vec3(p.x + s.x / l * sin(a) * p.y, p.y * cos(a), p.z + s.y / l * sin(a) * p.y); }`;
const given = scene => ({ time: outside.time, wind: outside.wind, push: outside.push, pushed: outside.pushed, lum: outside.lum, dim: outside.dim, sunny: outside.sunny, ...shadeParts, ...lanternParts, ...haze(scene) });
// The light on a plant: the open sky, less what the trees take, and the sun if nobody and no tree stands before it. land: the second picture of the land there (w: share of the sky). at: where it stands.
export const LIT = `uniform vec3 lum, dim; uniform float sunny; ${SHADE} ${SHADE_AT} ${lanterns ? LAMPED : ''} vec3 lit(vec4 land, vec3 at){ return mix(dim * 1.45, lum, 1.0 - 0.92 * sunny * kept(inStill(at, 2.0), inPeople(at))) * land.w${lanterns ? ' + lamped(at)' : ''}; }`;
const flat = scene => ({ side: THREE.DoubleSide, fragmentShader: `varying vec3 vC; varying float far; ${FOG} void main(){ gl_FragColor = vec4(mix(vC, fogColor, smoothstep(fogNear, fogFar, far)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });

// Who walks through the plants: where they are now, and the last places that they left.
export function createTouch() {
  const left = new WeakMap(); let next = 0;
  return people => {
    let n = 0; for (const b of people) {
      const f = b.motion?.feet, p = f ? { x: (f.L.p.x + f.R.p.x) / 2, y: Math.min(f.L.p.y, f.R.p.y), z: (f.L.p.z + f.R.p.z) / 2 } : b.group.position; if (n < PUSHERS) outside.push.value[n++].set(p.x, p.y, p.z, b.small ? 0.22 : 0.34);
      const was = left.get(b.group); if (!was) { left.set(b.group, { x: p.x, z: p.z }); continue; } if (Math.hypot(p.x - was.x, p.z - was.z) < 0.4) continue; outside.pushed.value[next].set(was.x, was.z, outside.time.value, 0); next = (next + 1) % PUSHED; was.x = p.x; was.z = p.z;
    }
    for (; n < PUSHERS; n++) outside.push.value[n].set(0, -99, 0, 0);
  };
}

const HEAPS = [10, 12.4, 20.5, 19.9];                                    // no grass where snow is heaped up for a snow house (src/snow/field.js): it would stand inside, in the dark
// The land as two small pictures: [height, how much grows, how much untrodden snow, ] and [, , which colour, share of the sky].
export function landPicture(ground) {
  const { X0, Z0, NX, NZ, CELL, firm, soft, wet, path, crown } = ground.net, W = NX + 1, H = NZ + 1, a = new Float32Array(W * H * 4), b = new Uint8Array(W * H * 4);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = j * W + i, x = X0 + i * CELL, z = Z0 + j * CELL, i1 = Math.min(NX, i + 1), j1 = Math.min(NZ, j + 1), steep = Math.hypot(firm[j * W + i1] - firm[k], firm[j1 * W + i] - firm[k]) / CELL, house = Math.hypot(Math.max(-x, x - 18, 0), Math.max(-z, z - 12, 0)), n = noise(x / 27 + 9, z / 27 + 9, 13, 13, 3);
    const free = x > HEAPS[0] && x < HEAPS[2] && z > HEAPS[1] && z < HEAPS[3] ? 0 : 1; a[k * 4] = firm[k] + soft[k]; a[k * 4 + 1] = smoothstep(0.75, 1.7, path[k]) * smoothstep(0.2, 0.7, wet[k]) * (1 - smoothstep(0.55, 0.8, steep)) * smoothstep(0.5, 1.6, house) * free * mix(0.25, 1, smoothstep(0.35, 0.62, n)); a[k * 4 + 2] = smoothstep(0.7, 1.2, path[k]) * smoothstep(0.1, 0.5, wet[k]) * smoothstep(0.3, 0.9, house) * free * (1 - smoothstep(0.55, 0.8, steep)); a[k * 4 + 3] = 1;
    b.set([255, 255, 255 * noise(x / 40 + 9, z / 40 + 9, 9, 9, 3), 255 * clamp(crown[k])], k * 4);
  }
  const tex = (d, type, sharp) => { const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat, type); t.minFilter = t.magFilter = sharp ? THREE.NearestFilter : THREE.LinearFilter; t.needsUpdate = true; return t; }, half = new Uint16Array(a.length); for (let i = 0; i < a.length; i++) half[i] = THREE.DataUtils.toHalfFloat(a[i]);
  return { net: { value: tex(half, THREE.HalfFloatType) }, net2: { value: tex(b, THREE.UnsignedByteType) }, box: { value: new THREE.Vector4(X0, Z0, CELL, 0) }, cells: { value: new THREE.Vector2(W, H) } };
}
export const LAND = 'uniform sampler2D net, net2; uniform vec4 box; uniform vec2 cells; vec2 onNet(vec2 p){ return ((p - box.xy) / box.z + 0.5) / cells; }';

// A tuft: a few blades from one place, each two pieces that bend outwards.
// ears: so many of them are stalks with a full ear at the end.
function tuft({ blades, long, wide, out, seed, ears = 0 }) {
  let s = seed; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296, pos = [], h = [], idx = [];
  for (let b = 0; b < blades; b++) {
    const t = (b + rnd() * 0.7) / blades * 6.283, c = Math.cos(t), z = Math.sin(t), l = long * (0.6 + 0.55 * rnd()), o = out * (0.35 + 0.9 * rnd()), r = 0.03 + 0.05 * rnd(), w = wide * (0.8 + 0.5 * rnd()), at = pos.length / 3, side = (f, y, k) => { for (const q of k ? [-1, 1] : [0]) { pos.push(c * f - z * w * q * k, y, z * f + c * w * q * k); h.push(y / long / 1.15); } };
    side(r, 0, 0.7); side(r + o * 0.36, l * 0.6, 1); side(r + o, l * (1 - o * 0.35), 0); idx.push(at, at + 1, at + 2, at + 1, at + 3, at + 2, at + 2, at + 3, at + 4);
    if (b % 3 === 0 && b / 3 < ears) for (const turn of [0, 1]) { const f = pos.length / 3; for (const [u, v] of [[0.74, 0], [0.84, 1], [0.84, -1], [0.95, 0.8], [0.95, -0.8], [1.07, 0]]) { const q = r + o * u ** 1.6, a = v * 0.022, y = l * (u - u * u * o * 0.35); pos.push(c * q - (turn ? z : c) * a, y, z * q + (turn ? c : z) * a); h.push(y / long / 1.15); } idx.push(f, f + 1, f + 2, f + 1, f + 3, f + 2, f + 2, f + 3, f + 4, f + 3, f + 5, f + 4); }
  }
  return { pos, h, idx };
}
const instanced = ({ pos, h, idx }, count, list) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('h', new THREE.Float32BufferAttribute(h, 1)); g.setIndex(idx); for (const [k, v] of Object.entries(list)) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(v), 4)); g.instanceCount = count; return g; };

// 可以改：FULL_SHRUB 是多近（公尺）的樹叢畫得最細。MANY 是草有幾叢，SIDE 是鏡頭四周多寬有草（公尺）。這兩個決定草有多吃力。
const FULL_SHRUB = 11, MANY = 2600, SIDE = 27, WINTER = 260;
// 可以改：每個季節的草和蘆葦的顏色。
const COLOUR = { winter: { a: [0.36, 0.29, 0.16], b: [0.50, 0.42, 0.26], reed: [0.44, 0.34, 0.18] }, autumn: { a: [0.13, 0.185, 0.05], b: [0.36, 0.31, 0.11], reed: [0.46, 0.33, 0.12] } };

// 可以改：花的顏色。petal 和 petal2 是花瓣的兩個顏色，每一叢在中間挑；heart 是花心，leaf 是葉子。
const FLOWER = { winter: { petal: [0.50, 0.10, 0.24], petal2: [0.80, 0.42, 0.52], heart: [0.70, 0.52, 0.10], leaf: [0.075, 0.125, 0.085] }, autumn: { petal: [0.34, 0.20, 0.58], petal2: [0.62, 0.36, 0.62], heart: [0.72, 0.46, 0.06], leaf: [0.09, 0.15, 0.04] } };

export function createPlants({ scene, land, ground, picture, clear = () => false }) {
  let s = 1234; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296, group = new THREE.Group(), v3 = () => ({ value: new THREE.Vector3() }), a = v3(), b = v3(), reed = v3(), centre = { value: new THREE.Vector2() }, snow = { value: 1 };
  // Grass. The set is a grid with every place a little off it, repeated over the land; who.z decides how thick the grass must be for this tuft to be there.
  const side = Math.round(Math.sqrt(MANY)), who = []; for (let i = 0; i < side * side; i++) who.push([((i % side) + rnd()) / side, (Math.floor(i / side) + rnd()) / side, rnd(), rnd()]); for (let i = who.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [who[i], who[j]] = [who[j], who[i]]; }
  const grass = new THREE.Mesh(instanced(tuft({ blades: 9, long: 0.36, wide: 0.011, out: 0.2, seed: 5 }), who.length, { who: who.flat() }), new THREE.ShaderMaterial({ ...flat(), uniforms: { ...given(scene), ...picture, a, b, centre },
    vertexShader: `attribute vec4 who; attribute float h; uniform vec3 a, b; uniform vec2 centre; varying vec3 vC; varying float far; ${WIND} ${GIVE} ${LAND} ${LIT}
      void main(){ vec2 q = mod(who.xy * ${SIDE}.0 - centre + ${SIDE / 2}, ${SIDE}.0) - ${SIDE / 2}, xz = centre + q; vec4 l = texture2D(net, onNet(xz)), k = texture2D(net2, onNet(xz));
        float size = step(who.z, l.g) * smoothstep(${SIDE / 2}, ${SIDE / 2 - 4}, length(q)) * (0.6 + 0.8 * who.w) * (0.6 + 0.4 * l.g); if (size < 0.05) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        float t = fract(who.w * 7.31) * 6.283, c = cos(t), z = sin(t); vec3 root = vec3(xz.x, l.r - 0.03, xz.y); size *= clearOf(root); vec3 p = root + bend(vec3(c * position.x + z * position.z, position.y, c * position.z - z * position.x) * size, give(root, 0.15), h);
        vC = mix(a, b, clamp(smoothstep(0.35, 0.7, k.z) + 0.6 * (fract(who.w * 3.7) - 0.5), 0.0, 1.0)) * mix(0.35, 1.0 + 0.35 * gust(xz), h) * lit(k, p); vec4 e = viewMatrix * vec4(p, 1.0); far = -e.z; gl_Position = projectionMatrix * e; }` })); grass.frustumCulled = false; grass.name = 'outdoor-grass'; grass.renderOrder = 0.32; group.add(grass);

  // Reeds stand where they stand: along the banks, away from the paths.
  const at = [], own = [], put = (x, z, size) => { if (clear(x, z, 0.1)) return; at.push(x, ground.top(x, z) - 0.04, z, rnd() * 6.283); own.push(size, rnd(), 0, 0); };
  for (const [line, n] of [[land.brook, 190], [land.out, 24]]) for (let i = 0; i < n; i++) { const p = line[Math.floor(rnd() * line.length)], q = line[Math.min(line.length - 1, line.indexOf(p) + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, k = (rnd() < 0.5 ? -1 : 1) * (1.2 + rnd() ** 2 * 0.7), x = p[0] - (q[1] - p[1]) / l * k, z = p[1] + (q[0] - p[0]) / l * k; if (noise(x / 9 + 5, z / 9 + 5, 9, 9, 6) < 0.42 || land.trail(x, z, 2).d < 1.2 || land.water(x, z)) continue; put(x, z, 0.7 + 0.6 * rnd()); }
  const POND = [36, 31, 6, 4.6]; for (let i = 0; i < 120; i++) { const t = rnd() * 6.283, k = 0.98 + 0.14 * rnd(), x = POND[0] + POND[2] * k * Math.cos(t), z = POND[1] + POND[3] * k * Math.sin(t); if (noise(x / 7 + 5, z / 7 + 5, 9, 9, 2) > 0.45 && land.trail(x, z, 2).d > 1.2) put(x, z, 0.8 + 0.7 * rnd()); }
  for (const [x0, z0, far] of PLACES.grass) for (let i = 0; i < 15 * far; i++) { const t = rnd() * 6.283, k = far * Math.sqrt(rnd()), x = x0 + k * Math.cos(t), z = z0 + k * Math.sin(t); if (land.trail(x, z, 2).d > 0.95 && !land.water(x, z)) put(x, z, 0.75 + 0.75 * rnd() ** 1.5); }
  const reeds = new THREE.Mesh(instanced(tuft({ blades: 9, long: 0.85, wide: 0.012, out: 0.24, seed: 11, ears: 3 }), at.length / 4, { at, own }), new THREE.ShaderMaterial({ ...flat(), uniforms: { ...given(scene), ...picture, reed, snow },
    vertexShader: `attribute vec4 at, own; attribute float h; uniform vec3 reed; uniform float snow; varying vec3 vC; varying float far; ${WIND} ${GIVE} ${LAND} ${LIT}
      void main(){ float c = cos(at.w), z = sin(at.w); vec3 p = at.xyz + bend(vec3(c * position.x + z * position.z, position.y, c * position.z - z * position.x) * own.x * clearOf(at.xyz), give(at.xyz, 0.2), h);
        vC = mix(reed * (0.75 + 0.5 * own.y), vec3(0.8, 0.86, 0.93), snow * smoothstep(0.80, 0.86, h)) * mix(0.4, 1.0, h) * lit(texture2D(net2, onNet(at.xz)), p); vec4 e = viewMatrix * vec4(p, 1.0); far = -e.z; gl_Position = projectionMatrix * e; }` })); reeds.frustumCulled = false; reeds.name = 'outdoor-reeds'; reeds.renderOrder = 0.32; group.add(reeds);

  // Shrubs. Every leaf (in winter: every lump of snow) hangs at one place of a stem and has a number; when the shrub is touched, those with a low number let go and fall, later they are there again.
  const { geometry, few } = shrub(), spots = []; for (const [k, line] of Object.entries(land.ways)) if (k !== 'door') for (let d = 3 + rnd() * 3; d < line.long - 2; d += 2.6 + rnd() * 5) { let i = 1; while (line[i][2] < d) i++; const p = line[i - 1], q = line[i], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, off = (rnd() < 0.5 ? -1 : 1) * (1.15 + 0.35 * rnd()), x = p[0] - (q[1] - p[1]) / l * off, z = p[1] + (q[0] - p[0]) / l * off; if (land.trail(x, z, 3).d < 1.05 || land.shore(x, z, 3).d < 0.5 || land.free(x, z) < 0.25 || clear(x, z, 0.3) || [...PLACES.grass, ...PLACES.flowers].some(([a, b, far]) => Math.hypot(a - x, b - z) < far + 0.6) || x > 9 && x < 21.2 && z > 11.5 && z < 21) continue; if (spots.some(s => Math.hypot(s.x - x, s.z - z) < 1.8)) continue; spots.push({ x, z, y: ground.top(x, z) - 0.05, size: 0.8 + 0.45 * rnd(), last: -99 }); }
  geometry.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(spots.flatMap(s => [s.x, s.y, s.z, rnd() * 6.283])), 4)); const mine = new THREE.InstancedBufferAttribute(new Float32Array(spots.flatMap(s => [s.size, rnd(), 0, -99])), 4); geometry.setAttribute('own', mine); geometry.instanceCount = spots.length;
  const shrubs = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ ...flat(), uniforms: { ...given(scene), ...picture, snow },
    vertexShader: `attribute vec4 at, own, hang; attribute vec3 pad; attribute float h; uniform float snow; varying vec3 vC; varying float far; ${WIND} ${GIVE} ${LAND} ${LIT}
      void main(){ float c = cos(at.w), z = sin(at.w), age = time - own.w, leaf = step(0.0, hang.w), goes = leaf * step(hang.w, mix(0.22, 1.0, snow)), a = age - 0.45 * fract(hang.w * 7.3), on = goes * step(0.0, a), back = smoothstep(40.0, 60.0, age), still = 1.0 - on * (1.0 - back);
        float down = on * (1.0 - step(40.0, age)) * mix(max(0.0, 0.7 * a - 0.12 * (1.0 - exp(-4.0 * a))), 4.9 * a * a, snow), load = snow * (1.0 - smoothstep(0.0, 0.3, age) * (1.0 - back));                          // how far this one has fallen; how much snow still weighs the stems down
        float berry = step(hang.w, -1.5); vec3 p = hang.xyz + (mix(position, pad, snow * leaf) - hang.xyz) * mix(1.0, back, on * step(40.0, age)) * (1.0 - berry * step(own.y, 0.4)); p = vec3(c * p.x + z * p.z, p.y, c * p.z - z * p.x) * own.x * clearOf(at.xyz); vec2 s = give(at.xyz, 0.45) * 0.7; float k = h * h; p = bend(p, s, h); p.xz *= 1.0 + 0.16 * load * k; p.y *= 1.0 - 0.24 * load * k; p.y += 0.10 * k * (1.0 - load) * snow * exp(-2.2 * age) * cos(9.0 * age);
        p.y -= down; p.xz += on * (1.0 - snow) * step(age, 40.0) * 0.12 * vec2(sin(3.1 * a + hang.w * 40.0), cos(2.7 * a + hang.w * 30.0)) * smoothstep(0.0, 0.6, a); if (down > 0.0 && p.y < 0.03) p = snow > 0.5 ? vec3(0.0) : vec3(p.x, 0.05, p.z);
        vec3 gold = mix(mix(vec3(0.62, 0.35, 0.05), vec3(0.55, 0.13, 0.03), smoothstep(0.3, 0.6, own.y)), vec3(0.25, 0.27, 0.05), step(0.78, own.y)) * (0.75 + 0.5 * fract(hang.w * 13.0));
        vC = mix(vec3(0.19, 0.135, 0.095), mix(gold, vec3(0.8, 0.86, 0.93), snow), leaf) * mix(0.5, 1.0, max(h, leaf * 0.8)); vC = mix(vC, vec3(0.52, 0.035, 0.03) * (0.55 + 0.55 * (-2.0 - hang.w)), berry) * lit(texture2D(net2, onNet(at.xz)), at.xyz + p); vec4 e = viewMatrix * vec4(at.xyz + p, 1.0); far = -e.z; gl_Position = projectionMatrix * e; }` })); shrubs.frustumCulled = false; shrubs.name = 'outdoor-shrubs'; shrubs.renderOrder = 0.31; group.add(shrubs);
  // Flowers, in small groups beside the paths: hellebores in the snow, asters in autumn. The same plant in other colours.
  const fa = [], fo = []; for (const [x0, z0, far, n] of PLACES.flowers) for (let i = 0; i < n; i++) { const t = i * 2.4 + rnd(), k = far * Math.sqrt((i + 0.4) / n), x = x0 + k * Math.cos(t), z = z0 + k * Math.sin(t); if (land.trail(x, z, 3).d < 0.75 || land.shore(x, z, 2).d < 0.3 || clear(x, z, 0.2)) continue; fa.push(x, ground.top(x, z) - 0.02, z, rnd() * 6.283); fo.push(0.8 + 0.5 * rnd(), rnd(), 0, 0); }
  const bloom = flower(), blossom = v3(), blossom2 = v3(), heart = v3(), green = v3(), bg = instanced(bloom, fa.length / 4, { at: fa, own: fo }); bg.setAttribute('part', new THREE.Float32BufferAttribute(bloom.part, 1));
  const flowers = new THREE.Mesh(bg, new THREE.ShaderMaterial({ ...flat(), uniforms: { ...given(scene), ...picture, blossom, blossom2, heart, green },
    vertexShader: `attribute vec4 at, own; attribute float h, part; uniform vec3 blossom, blossom2, heart, green; varying vec3 vC; varying float far; ${WIND} ${GIVE} ${LAND} ${LIT}
      void main(){ float c = cos(at.w), z = sin(at.w); vec3 p = at.xyz + bend(vec3(c * position.x + z * position.z, position.y, c * position.z - z * position.x) * own.x * smoothstep(0.35, 0.8, distance(cameraPosition.xz, at.xz)), give(at.xyz, 0.15) * 0.6, h);
        vec3 petal = mix(blossom, blossom2, own.y); float k = fract(part); vC = part < 1.0 ? green * (0.55 + 0.9 * k) : part < 2.0 ? petal * (0.62 + 0.42 * k) : heart; vC *= lit(texture2D(net2, onNet(at.xz)), p); vec4 e = viewMatrix * vec4(p, 1.0); far = -e.z; gl_Position = projectionMatrix * e; }` })); flowers.frustumCulled = false; flowers.name = 'outdoor-flowers'; flowers.renderOrder = 0.32; group.add(flowers);
  // Further away the same shrubs with half as many triangles.
  const lighter = new THREE.InstancedBufferGeometry(); for (const k of ['position', 'pad', 'h', 'hang']) lighter.setAttribute(k, geometry.attributes[k]); for (const k of ['at', 'own']) lighter.setAttribute(k, new THREE.InstancedBufferAttribute(geometry.attributes[k].array.slice(), 4)); lighter.setIndex(few); const farther = new THREE.Mesh(lighter, shrubs.material); farther.frustumCulled = false; farther.name = 'outdoor-far-shrubs'; farther.renderOrder = shrubs.renderOrder; group.add(farther);
  const shrubby = [createSparse(geometry, ['at', 'own'], 1.6, [0, FULL_SHRUB]), createSparse(lighter, ['at', 'own'], 1.6, [FULL_SHRUB, Infinity])], sparse = [...shrubby, createSparse(reeds.geometry, ['at', 'own'], 1.5), createSparse(bg, ['at', 'own'], 0.7)];
  const cells = new Map(), key = (x, z) => Math.floor(x / 2) + ',' + Math.floor(z / 2); spots.forEach((s, i) => { const k = key(s.x, s.z); cells.has(k) ? cells.get(k).push(i) : cells.set(k, [i]); });

  // Any part of the tufts is spread evenly, because their order is shuffled: fewer of them is thinner grass everywhere.
  let most = who.length, share = 1; const count = () => { grass.geometry.instanceCount = Math.round(most * share); };
  return {
    group, grass, reeds, shrubs, spots, snow, detail(k) { share = k; count(); },
    dress(name) { const w = COLOUR[name]; a.value.set(...w.a); b.value.set(...w.b); reed.value.set(...w.reed); for (const [k, u] of [['petal', blossom], ['petal2', blossom2], ['heart', heart], ['leaf', green]]) u.value.set(...FLOWER[name][k]); snow.value = name === 'winter' ? 1 : 0; most = name === 'winter' ? WINTER : who.length; count(); },
    // touched(x, y, z): somebody has just brushed against a shrub, for the sound.
    step(lens, touched, glass = null) {
      const e = lens.matrixWorld.elements, l = Math.hypot(e[8], e[10]) || 1; centre.value.set(e[12] - e[8] / l * (SIDE / 2 - 5), e[14] - e[10] / l * (SIDE / 2 - 5));
      for (const p of outside.push.value) { if (p.y < -50) continue; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const n of cells.get(key(p.x + i * 2, p.z + j * 2)) ?? []) { const s = spots[n]; if (outside.time.value - s.last < 3 || Math.hypot(s.x - p.x, s.z - p.z) > 0.36 + 0.42 * s.size || Math.abs(s.y - p.y) > 1.2) continue; const fresh = outside.time.value - s.last > 60; if (fresh) { for (const q of shrubby) q.set('own', n, 3, outside.time.value); } s.last = fresh ? outside.time.value : s.last; if (fresh) touched?.(s.x, s.y + 0.7, s.z); } }
      lens.updateMatrixWorld(); for (const q of sparse) q.update(lens, glass);
    },
  };
}

// Nine stems that arch outwards, with leaves on both sides.
function shrub() {
  let s = 77; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296, pos = [], pad = [], h = [], hang = [], idx = [], few = []; let leaves = 0;                  // pad: where the corners of a leaf lie in winter, when it is a strip of snow along the stem
  for (let k = 0; k < 9; k++) {
    const t = (k + rnd() * 0.6) / 9 * 6.283, c = Math.cos(t), z = Math.sin(t), H = 0.95 + 0.35 * rnd(), out = 0.35 + 0.35 * rnd(), at = u => [c * out * u ** 1.4, H * (u - 0.22 * u * u) * 1.1, z * out * u ** 1.4], first = pos.length / 3;
    for (let i = 0; i < 7; i++) { const u = i / 6, p = at(u), w = 0.0125 * (1 - 0.62 * u); for (let k = 0; k < 3; k++) { const a = k * 2.0944, o = Math.sin(a) * w; pos.push(p[0] - z * w * Math.cos(a) - c * o * 0.6, p[1] + o * 0.8, p[2] + c * w * Math.cos(a) - z * o * 0.6); h.push(u); pad.push(0, 0, 0); hang.push(0, 0, 0, -1); if (i) { const n = first + i * 3 + k, m = first + i * 3 + (k + 1) % 3; idx.push(n - 3, m - 3, n, m - 3, m, n); if (i % 2 === 0) few.push(n - 6, m - 6, n, m - 6, m, n); } } }      // three-sided, so that a stem never goes thin
    for (let i = 0; i < 4; i++) { const u = 0.48 + 0.16 * i, p = at(u), q = i % 2 ? 1 : -1, x = p[0] + (-z * q * 0.022 + c * 0.01), y = p[1] - 0.012 - 0.02 * rnd(), w = p[2] + (c * q * 0.022 + z * 0.01), R = 0.017 + 0.005 * rnd(), f = pos.length / 3; for (const [a, b, d] of [[0, 1, 0], [1, 0.1, 0], [0.5, 0.1, 0.87], [-0.5, 0.1, 0.87], [-1, 0.1, 0], [-0.5, 0.1, -0.87], [0.5, 0.1, -0.87], [0, -1, 0]]) { pos.push(x + a * R, y + b * R, w + d * R); pad.push(0, 0, 0); h.push(u); hang.push(x, y, w, -2 - 0.5 * (b + 1)); } for (let k = 0; k < 6; k++) { const p = f + 1 + k, q = f + 1 + (k + 1) % 6; idx.push(f, q, p, f + 7, p, q); } few.push(f, f + 3, f + 1, f, f + 5, f + 3, f, f + 1, f + 5, f + 1, f + 3, f + 5); }      // berries
    for (let i = 0; i < 9; i++) { const u = 0.28 + 0.72 * (i + 0.5 * rnd()) / 9, p = at(u), q = i % 2 ? 1 : -1, yaw = t + q * (0.7 + 0.5 * rnd()), long = 0.10 + 0.05 * rnd(), wide = 0.036 + 0.012 * rnd(), dx = Math.cos(yaw), dz = Math.sin(yaw), drop = -0.25 - 0.4 * rnd(), n = leaves++, id = ((n * 0.61803) % 1) * 0.999, f = pos.length / 3; for (const [a, b] of [[0, 0], [0.45, -1], [1, 0], [0.45, 1]]) { pos.push(p[0] + dx * long * a - dz * wide * b, p[1] + drop * long * a + 0.012 * (b ? 1 : 0), p[2] + dz * long * a + dx * wide * b); { const e = at(Math.min(1, 0.28 + 0.72 * (i - 0.3 + a * 1.75) / 9)), w = b * 0.0125; pad.push(e[0] - z * w, e[1] + (b ? 0.008 + 0.010 * (b === q) : 0.010), e[2] + c * w); } h.push(u); hang.push(...p, id); } idx.push(f, f + 1, f + 2, f, f + 2, f + 3); few.push(f, f + 1, f + 2, f, f + 2, f + 3); }
  }
  const geometry = new THREE.InstancedBufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geometry.setAttribute('pad', new THREE.Float32BufferAttribute(pad, 3)); geometry.setAttribute('h', new THREE.Float32BufferAttribute(h, 1)); geometry.setAttribute('hang', new THREE.Float32BufferAttribute(hang, 4)); geometry.setIndex(idx); return { geometry, few };
}

// One flowering plant: a ring of long leaves and six flowers of five petals that nod a little. part: 0 to 1 a leaf, 1 to 2 a petal, 2 and more the heart; its fraction is how light it is there.
function flower() {
  let s = 41; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296, pos = [], h = [], part = [], idx = [], put = (x, y, z, k) => { pos.push(x, y, z); h.push(y / 0.3); part.push(k); return pos.length / 3 - 1; };
  for (let i = 0; i < 9; i++) { const t = (i + 0.5 * rnd()) / 9 * 6.283, c = Math.cos(t), z = Math.sin(t), l = 0.15 + 0.08 * rnd(), up = 0.10 + 0.06 * rnd(), w = 0.021 + 0.007 * rnd(), a = put(0.01 * c, 0, 0.01 * z, 0.1), b = put(c * l * 0.5 - z * w, up + 0.012, z * l * 0.5 + c * w, 0.75), m = put(c * l * 0.5, up, z * l * 0.5, 0.4), d = put(c * l * 0.5 + z * w, up + 0.012, z * l * 0.5 - c * w, 0.6), e = put(c * l, up * 0.75, z * l, 0.95); idx.push(a, b, m, a, m, d, m, b, e, m, e, d); }
  for (let i = 0; i < 6; i++) {
    const t = i * 1.047 + rnd(), far = i ? 0.07 + 0.08 * rnd() : 0.01, y = 0.22 + 0.10 * rnd(), x0 = Math.cos(t) * far, z0 = Math.sin(t) * far, R = 0.050 + 0.014 * rnd(), stalk = (dx, dz) => { const [p, q, r, w] = [put(x0 * 0.2 - dx, 0, z0 * 0.2 - dz, 0.4), put(x0 * 0.2 + dx, 0, z0 * 0.2 + dz, 0.4), put(x0 - dx * 0.7, y, z0 - dz * 0.7, 0.8), put(x0 + dx * 0.7, y, z0 + dz * 0.7, 0.8)]; idx.push(p, q, r, q, w, r); }; stalk(0.005, 0); stalk(0, 0.005);
    const n = new THREE.Vector3(Math.cos(t) * 0.75, 0.8, Math.sin(t) * 0.75).normalize(), u = new THREE.Vector3(0, 1, 0).cross(n).normalize(), v = n.clone().cross(u), at = (r, w, lift, k) => { const p = u.clone().multiplyScalar(r * Math.cos(w)).addScaledVector(v, r * Math.sin(w)).addScaledVector(n, lift); return put(x0 + p.x, y + p.y, z0 + p.z, k); };
    for (let k = 0; k < 5; k++) { const w = k * 1.2566, o = at(0.004, w, 0, 1.1), l = at(R * 0.72, w - 0.46, 0.008, 1.7), q = at(R, w, 0.010, 1.98), r = at(R * 0.72, w + 0.46, 0.008, 1.8); idx.push(o, l, q, o, q, r); }
    const heart = [0, 1, 2, 3].map(k => at(0.010, k * 1.5708, 0.007, 2.5)); idx.push(heart[0], heart[1], heart[2], heart[0], heart[2], heart[3]);
  }
  return { pos, h, idx, part };
}
