// 瀑布：幾片彎彎的水，有洞、會流，下面是白色的水花。
// The waterfall: curved sheets with holes, solid, not see-through, so that it costs a weak laptop next to nothing. Its foot is white lumps that swell and sink.
// A drop's way down is worked out once, for the shape. Along the sheet the picture counts seconds of falling, not metres, so the streaks speed up by themselves as real water does.
import * as THREE from 'three';
import { GROUND_Y } from '../land.js';
import { TOP, LEVELS } from './map.js';
import { FOOT } from './brook.js';
import { ripple } from './ripple.js';
import { outside, FOG, haze, solid, WIND } from './outside.js';
import { NEW, SHADE, SHADE_AT, shadeParts } from './shade.js';

// 可以改：每一片水：[往旁邊, 寬, 往外, 有多破（0 到 1）]。LUMPS 是白色水花有幾團，PUFFS 是水霧有幾團（最吃力，弱的電腦不畫）。
const SHEETS = [[0, 1.75, 0, 0.30], [-0.12, 1.25, 0.16, 0.50]], LUMPS = 26, PUFFS = 8;
const G = 9.81, OUT = 1.15, BACK = 0.55;                                   // how fast it leaves the edge, metres a second; how far back it starts, seconds

export function createFall({ scene }) {
  const [x0] = FOOT, high = TOP - 0.1, low = LEVELS[0][1], end = Math.sqrt(2 * (high - low) / G), z0 = FOOT[1] - OUT * end, pos = [], fall = [], idx = [], AC = 10, DO = 20;
  for (const [k, [aside, wide, ahead, torn]] of SHEETS.entries()) {
    const first = pos.length / 3; for (let j = 0; j <= DO; j++) for (let i = 0; i <= AC; i++) {
      const u = i / AC * 2 - 1, t = -BACK + (end + BACK) * j / DO, f = Math.max(0, t), w = wide * (0.92 + 0.28 * f / end) / 2;
      pos.push(x0 + aside + u * w + 0.05 * Math.sin(u * 7 + k), GROUND_Y + high + 0.015 - G * f * f / 2 - 0.05 * u * u, z0 + OUT * t + ahead * Math.min(1, f * 3) - 0.22 * u * u * f / end); fall.push(u * wide / 2 + k * 3.7, t, (1 - Math.abs(u)) * 1.6, torn + 0.16 * f / end + 1.5 * Math.max(0, -t / BACK - 0.12)); }
    for (let j = 0; j < DO; j++) for (let i = 0; i < AC; i++) { const a = first + j * (AC + 1) + i, b = a + AC + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('fall', new THREE.Float32BufferAttribute(fall, 4)); g.setIndex(idx);
  const u = { time: outside.time, lum: outside.lum, dim: outside.dim, ...NEW && { ...shadeParts, wind: outside.wind, shady: outside.shady, sunny: outside.sunny }, ripple: { value: ripple() }, ...haze(scene) }, sheets = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 fall; varying vec4 f; varying float far; ${NEW ? `uniform float sunny; varying float less; ${WIND} ${SHADE} ${SHADE_AT}` : ''} void main(){ f = fall; vec4 p = modelMatrix * vec4(position, 1.0), e = viewMatrix * p; ${NEW ? 'less = sunny * keptTrees(inTrees(p.xyz, 2.0));' : ''} far = -e.z; gl_Position = projectionMatrix * e; }`,      // less: how much of the sun the trees keep from it
    fragmentShader: `varying vec4 f; varying float far; uniform float time; uniform sampler2D ripple; uniform vec3 lum, dim; ${NEW ? 'varying float less; uniform vec3 shady;' : ''} ${FOG}
      void main(){ ${NEW ? 'vec3 lit = mix(lum, shady, less);' : 'vec3 lit = lum;'} float t = f.y - time, q = 0.62 * texture2D(ripple, vec2(f.x * 0.85, t * 0.42)).z + 0.38 * texture2D(ripple, vec2(f.x * 2.3 + 0.3, t * 0.9)).z, need = f.w * 0.5 + 0.12 + 0.34 * (1.0 - smoothstep(0.0, 0.30, f.z));
        if (q < need) discard; float k = smoothstep(need, need + 0.05, q) * 0.5 + smoothstep(0.50, 0.53, q) * 0.5; vec3 c = mix(mix(dim, lit, 0.35) * vec3(0.50, 0.72, 0.84), lit * 1.06, k * (0.55 + 0.45 * smoothstep(0.44, 0.60, texture2D(ripple, vec2(f.x * 1.4 + 0.6, t * 0.22)).z)));
        gl_FragColor = vec4(mix(c, fogColor, smoothstep(fogNear, fogFar, far)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); sheets.name = 'outdoor-fall'; sheets.renderOrder = 0.35;
  // White lumps at the foot: each comes up, drifts away from the fall and sinks, again and again.
  let s = 99; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296, ball = new THREE.IcosahedronGeometry(1, 1), many = new THREE.InstancedBufferGeometry(); many.index = ball.index; for (const k of ['position', 'normal']) many.setAttribute(k, ball.attributes[k]); many.setAttribute('color', new THREE.Float32BufferAttribute(Array(ball.attributes.position.count * 3).fill(0.95), 3));
  many.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: LUMPS }, () => [rnd(), rnd(), rnd(), rnd()]).flat()), 4)); many.instanceCount = LUMPS;
  const foam = new THREE.Mesh(many, solid(scene, { head: 'attribute vec4 seed;', move: `float k = fract(time * (0.42 + 0.3 * seed.y) + seed.x), up1 = sin(3.1416 * k), a = (seed.z - 0.5) * 3.4, r = (0.25 + 0.75 * k) * (0.45 + 0.55 * seed.w), big = (0.13 + 0.16 * seed.w) * sqrt(max(up1, 0.0));
    p = vec3(${x0.toFixed(2)} + sin(a) * r * 1.25 + (seed.x - 0.5) * 1.1, ${(GROUND_Y + low).toFixed(3)} + 0.10 * up1 - 0.05, ${FOOT[1].toFixed(2)} + cos(a) * r * 0.75) + position * big * vec3(1.15, 0.8, 1.15); n = normal;` })); foam.frustumCulled = false; foam.name = 'outdoor-foam'; foam.renderOrder = 0.35;
  // Mist: the only part that is see-through. Left out where the picture is slow.
  const dots = new THREE.BufferGeometry(); dots.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: PUFFS }, () => [rnd(), rnd(), rnd()]).flat(), 3));
  const mist = new THREE.Points(dots, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: outside.time, lum: outside.lum, tall: { value: 800 }, ...haze(scene) },
    vertexShader: `uniform float time, tall; varying float a; void main(){ float k = fract(time * (0.10 + 0.06 * position.y) + position.x); vec3 p = vec3(${x0.toFixed(2)} + (position.z - 0.5) * 2.6 * (0.6 + k), ${(GROUND_Y + low).toFixed(3)} + 0.25 + 1.5 * k, ${FOOT[1].toFixed(2)} + 0.3 + (position.y - 0.2) * 1.6 * k); vec4 e = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * e; gl_PointSize = min(300.0, (0.7 + 1.1 * k) * projectionMatrix[1][1] * tall * 0.5 / max(0.5, -e.z)); a = 0.16 * sin(3.1416 * k) * smoothstep(0.8, 2.5, -e.z); }`,
    fragmentShader: `varying float a; uniform vec3 lum; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0, k = max(0.0, 1.0 - d * d); gl_FragColor = vec4(lum, a * k * k);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); mist.frustumCulled = false; mist.renderOrder = 3; mist.name = 'outdoor-mist';
  const group = new THREE.Group(); group.add(sheets, foam, mist); return { group, sheets, foam, mist };
}
