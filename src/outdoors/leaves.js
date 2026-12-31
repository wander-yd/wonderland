// 落葉：從樹上飄下來、浮在小溪上、被腳踢起來。
// Leaves that are on their way: falling from the trees, floating on the brook, kicked up by feet. No leaf is moved here; each works out from the time where it is.
import * as THREE from 'three';
import { outside, WIND, FOG, haze } from './outside.js';
import { LAND, LIT } from './plants.js';
import { shadeParts } from './shade.js';
import { lanternParts } from './lanterns.js';

// 可以改：FALLING 是空中有幾片，FLOATING 是溪上有幾片，KICKS 乘 EACH 是腳邊踢起來的。
const FALLING = 140, FLOATING = 46, KICKS = 8, EACH = 10, NEAR = 12;      // NEAR: from how many trees round the camera leaves fall
const SHAPE = { pos: [0, 0, -1, 0.55, 0.14, 0.05, 0, 0, 1, -0.55, 0.14, 0.05], idx: [0, 2, 1, 0, 3, 2] };
const COLOURS = 'vec3 tint(float k){ return mix(mix(vec3(0.72, 0.42, 0.06), vec3(0.62, 0.16, 0.03), smoothstep(0.25, 0.6, k)), vec3(0.50, 0.42, 0.10), step(0.82, k)); }';
const SPIN = 'mat3 about(vec3 a, float t){ float c = cos(t), s = sin(t), q = 1.0 - c; return mat3(c + a.x*a.x*q, a.y*a.x*q + a.z*s, a.z*a.x*q - a.y*s, a.x*a.y*q - a.z*s, c + a.y*a.y*q, a.z*a.y*q + a.x*s, a.x*a.z*q + a.y*s, a.y*a.z*q - a.x*s, c + a.z*a.z*q); }';

export function createLeaves({ scene, leafy, water, picture }) {
  let s = 555; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296, group = new THREE.Group(), u = { time: outside.time, wind: outside.wind, lum: outside.lum, dim: outside.dim, sunny: outside.sunny, ...shadeParts, ...lanternParts, ...picture, ...haze(scene) };
  const many = (n, f, head, body, parts, name) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(SHAPE.pos, 3)); g.setIndex(SHAPE.idx); g.setAttribute('who', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: n }, (_, i) => f(i)).flat()), 4)); g.instanceCount = n;
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...u, ...parts }, vertexShader: `attribute vec4 who; varying vec3 vC; varying float far; ${WIND} ${LAND} ${LIT} ${COLOURS} ${SPIN} ${head} void main(){ vec3 p; float size = 1.0; vec3 n = vec3(0.0, 1.0, 0.0); ${body} vC = tint(fract(who.w * 5.3)) * (0.7 + 0.45 * abs(n.y)) * lit(texture2D(net2, onNet(p.xz)), p); vec4 e = viewMatrix * vec4(p, 1.0); far = -e.z; gl_Position = size > 0.01 ? projectionMatrix * e : vec4(2.0, 2.0, 2.0, 1.0); }`,
      fragmentShader: `varying vec3 vC; varying float far; ${FOG} void main(){ gl_FragColor = vec4(mix(vC, fogColor, smoothstep(fogNear, fogFar, far)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); mesh.frustumCulled = false; mesh.renderOrder = 0.6; mesh.name = name; group.add(mesh); return mesh; };
  // From the trees round the camera. Each leaf falls again and again, every time from another place; it swings from side to side and tips with the swing, as flat things do.
  const from = { value: Array.from({ length: NEAR }, () => new THREE.Vector4(0, -99, 0, 1)) };
  const falling = many(FALLING, i => [i % NEAR, rnd(), rnd(), rnd()], `uniform vec4 from[${NEAR}]; float some(float a, float b){ return fract(sin(a * 12.9898 + b * 78.233) * 43758.5453); }`, `vec4 tree = from[int(who.x + 0.5)]; float v = 0.62 + 0.4 * who.y, turnTime = 9.0 + 7.0 * who.z, k = time / turnTime + who.w * 3.0, n0 = floor(k), t = fract(k) * turnTime, a = 6.283 * some(n0, who.y), r = 0.27 * tree.w * sqrt(some(n0 + 3.0, who.z)), top = tree.y + tree.w * (0.42 + 0.25 * some(n0, who.w));
      float w = 2.0 + 1.1 * who.z, f = w * t + who.y * 20.0; p = vec3(tree.x + cos(a) * r, top - v * t + 0.10 * sin(2.0 * f), tree.z + sin(a) * r); p.xz += wind.xy * wind.z * 0.45 * t + vec2(cos(a * 3.0), sin(a * 3.0)) * 0.34 * sin(f);
      float floor0 = texture2D(net, onNet(p.xz)).r + 0.02, lies = step(p.y, floor0); mat3 m = about(normalize(vec3(-sin(a * 3.0), 0.001, cos(a * 3.0))), (1.0 - lies) * 0.95 * cos(f)) * about(vec3(0.0, 1.0, 0.0), a * 5.0 + (1.0 - lies) * 0.8 * t); size = (0.05 + 0.035 * who.y) * smoothstep(0.0, 0.03, fract(k)) * smoothstep(1.0, 0.96, fract(k)) * step(-50.0, tree.y);
      if (lies > 0.5) { float t1 = (top - floor0) / v; p.xz -= wind.xy * wind.z * 0.45 * max(0.0, t - t1); p.y = floor0; } n = m[1]; p += m * position * size;`, { from }, 'outdoor-falling');
  // On the brook: a small picture says where the water is after how many seconds (brook.js), so a leaf goes exactly as fast as the ripples under it.
  const way = water.way, last = way.at(-1)[0], N = 512, d = new Float32Array(N * 4); for (let i = 0, j = 0; i < N; i++) { const T = i / (N - 1) * last; while (j < way.length - 2 && way[j + 1][0] < T) j++; const a = way[j], b = way[j + 1], k = (T - a[0]) / (b[0] - a[0] || 1); d.set([a[1] + (b[1] - a[1]) * k, a[3] + (b[3] - a[3]) * k, a[2] + (b[2] - a[2]) * k, Math.atan2(a[5], a[4])], i * 4); }
  const path = new THREE.DataTexture(d, N, 1, THREE.RGBAFormat, THREE.FloatType); path.minFilter = path.magFilter = THREE.NearestFilter; path.needsUpdate = true;
  const floating = many(FLOATING, () => [rnd(), rnd(), rnd(), rnd()], `uniform highp sampler2D path; uniform float last;`, `float T = mod(time + who.x * last, last), q = T / last * ${N - 1}.0; vec4 a = texelFetch(path, ivec2(int(q), 0), 0), b = texelFetch(path, ivec2(int(q) + 1, 0), 0); p = mix(a.xyz, b.xyz, fract(q)); float side = (who.y - 0.5) * 1.35 + 0.12 * sin(time * 0.3 + who.z * 30.0); p.xz += vec2(-sin(a.w), cos(a.w)) * side; p.y += 0.008 + 0.006 * sin(time * 1.7 + who.z * 20.0);
      size = (0.05 + 0.035 * who.z) * smoothstep(0.0, 2.0, T) * smoothstep(last, last - 2.0, T); mat3 m = about(vec3(0.0, 1.0, 0.0), who.w * 40.0 + 0.25 * time * (who.z - 0.5) * 4.0); p += m * position * size;`, { path: { value: path }, last: { value: last } }, 'outdoor-floating');
  // Kicked up: thrown a little, stopped by the air at once, then they sink. The sum is that of a thing with drag.
  const ev = { value: Array.from({ length: KICKS }, () => new THREE.Vector4(0, -99, 0, -99)) }, go = { value: Array.from({ length: KICKS }, () => new THREE.Vector4()) }; let next = 0;
  const kicked = many(KICKS * EACH, i => [Math.floor(i / EACH), rnd(), rnd(), rnd()], `uniform vec4 ev[${KICKS}], go[${KICKS}];`, `int i = int(who.x + 0.5); vec4 e0 = ev[i], g = go[i]; float age = time - e0.w, q = (1.0 - exp(-5.0 * age)) / 5.0, a = who.y * 6.283, rise = 1.1 + 2.6 * who.z * g.z; p = e0.xyz + vec3(cos(a) * (0.5 + who.w) + g.x * 1.4, 0.0, sin(a) * (0.5 + who.w) + g.y * 1.4) * q * (0.6 + g.z); p.y += (rise + 0.8) * q - 0.8 * age + 0.03;
      p.xz += 0.08 * vec2(sin(age * 5.0 + a), cos(age * 4.0 + a)) * min(age, 1.0); size = (0.045 + 0.03 * who.z) * step(e0.y, p.y) * step(0.0, age) * step(age, 3.0); mat3 m = about(normalize(vec3(cos(a), 0.3, sin(a))), age * (4.0 + 5.0 * who.w)); n = m[1]; p += m * position * size;`, { ev, go }, 'outdoor-kicked');
  let look = 0; const was = new WeakMap();
  return {
    group, falling, floating, kicked, detail(k) { falling.geometry.instanceCount = Math.round(FALLING * k); }, dress(name) { group.visible = name !== 'winter'; },
    step(lens, people, soft) {
      if (!group.visible) return; if ((look -= 1) < 0) { look = 30; const e = lens.position; leafy.map(t => [Math.hypot(t.x - e.x, t.z - e.z), t]).sort((a, b) => a[0] - b[0]).slice(0, NEAR).forEach(([, t], i) => from.value[i].set(t.x, t.y - 0.12, t.z, t.h)); }
      let on = false; for (const b of people) { const feet = b.motion?.feet; if (!feet) continue; let up = was.get(b.motion); if (!up) was.set(b.motion, up = {}); for (const s in feet) { const F = feet[s], left = (F.trod ?? 0) !== (up[s] ?? F.trod ?? 0); up[s] = F.trod ?? 0; if (left && (b.speed ?? 1) > 0.8 && soft(F.p.x, F.p.z)) { ev.value[next].set(F.p.x, F.p.y, F.p.z, outside.time.value); go.value[next].set(Math.sin(b.group.rotation.y), Math.cos(b.group.rotation.y), Math.min(1, (b.speed ?? 1) / 4), 0); next = (next + 1) % KICKS; } } }
      kicked.visible = ev.value.some(e => outside.time.value - e.w < 3);
    },
  };
}
