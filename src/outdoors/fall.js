// 瀑布：兩片彎彎的水，邊緣會動，越往下越白；下面有翻滾的水花、水珠和霧。
// The waterfall: two curved sheets. At the lip the water is smooth and one sees into it; on the way down it breaks up and turns white, first at its rims. Its foot: small churning lumps, drops that fly off, and mist. The rings on the pool are in brook.js.
// A drop's way down is worked out once, for the shape. Along the sheet the picture counts seconds of falling, not metres, so the streaks speed up by themselves as real water does.
import * as THREE from 'three';
import { GROUND_Y } from '../land.js';
import { TOP, LEVELS } from './map.js';
import { FOOT } from './brook.js';
import { ripple } from './ripple.js';
import { outside, FOG, haze, solid, WIND } from './outside.js';
import { SHADE, SHADE_AT, shadeParts } from './shade.js';

// 可以改：每一片水：[往旁邊, 寬, 往外]。LUMPS 是翻滾的水花有幾團，SPRAY 是飛起來的水珠和白霧有幾點，PUFFS 是大團水霧有幾團（最吃力，弱的電腦不畫）。
const SHEETS = [[0, 2.0, 0], [0.1, 1.5, 0.13]], LUMPS = 96, SPRAY = 80, PUFFS = 9;
const G = 9.81, OUT = 1.15, BACK = 1.4;                                   // how fast it leaves the edge, metres a second; how far back it starts, seconds

export function createFall({ scene }) {
  const [x0] = FOOT, high = TOP - 0.1, low = LEVELS[0][1], end = Math.sqrt(2 * (high - low) / G), z0 = FOOT[1] - OUT * end, pos = [], fall = [], idx = [], AC = 12, DO = 22;
  for (const [k, [aside, wide, ahead]] of SHEETS.entries()) {
    const first = pos.length / 3; for (let j = 0; j <= DO; j++) for (let i = 0; i <= AC; i++) {
      const u = i / AC * 2 - 1, t = -BACK + (end + BACK) * j / DO, f = Math.max(0, t), w = wide * (0.92 + 0.22 * f / end) / 2;
      pos.push(x0 + aside + u * w + 0.02 * Math.sin(u * 7 + k), GROUND_Y + high + 0.015 - G * f * f / 2 - 0.05 * u * u, z0 + OUT * t + ahead * Math.min(1, f * 3) - 0.22 * u * u * f / end); fall.push(u * w, t, w, k); }
    for (let j = 0; j < DO; j++) for (let i = 0; i < AC; i++) { const a = first + j * (AC + 1) + i, b = a + AC + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('fall', new THREE.Float32BufferAttribute(fall, 4)); g.setIndex(idx);
  const u = { time: outside.time, lum: outside.lum, dim: outside.dim, ...shadeParts, wind: outside.wind, shady: outside.shady, sunny: outside.sunny, ripple: { value: ripple() }, ...haze(scene) }, sheets = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 fall; varying vec4 f; varying float far; uniform float sunny; varying float less; ${WIND} ${SHADE} ${SHADE_AT} void main(){ f = fall; vec4 p = modelMatrix * vec4(position, 1.0), e = viewMatrix * p; less = sunny * keptTrees(inTrees(p.xyz, 2.0)); far = -e.z; gl_Position = projectionMatrix * e; }`,      // less: how much of the sun the trees keep from it
    // f: metres across, seconds of falling, half the width here, which sheet. What runs down with the water is laid along t; the rims waver with it too.
    fragmentShader: `varying vec4 f; varying float far; uniform float time; uniform sampler2D ripple; uniform vec3 lum, dim; varying float less; uniform vec3 shady; ${FOG}
      void main(){ vec3 lit = mix(lum, shady, less); float t = f.y - time, down = clamp(f.y / ${end.toFixed(3)}, 0.0, 1.0), s = f.x < 0.0 ? 1.0 : 2.7, k = f.w;
        float in1 = f.z - abs(f.x) - down * (0.10 * (0.5 + 0.5 * sin(t * 8.0 * s + k * 2.0)) + 0.09 * (0.5 + 0.5 * sin(t * 15.0 + s * 9.0 + k)));
        float a = texture2D(ripple, vec2(f.x * 0.42 + k * 0.37, t * 0.17)).z, b = texture2D(ripple, vec2(f.x * 1.05 + 0.3 + k * 0.2, t * 0.31)).z, v = 0.6 * a + 0.4 * b + 0.12 * (down - 0.6) - 0.16 * smoothstep(0.0, -0.8, f.y) + 0.22 * (1.0 - smoothstep(0.0, 0.22, in1)) * smoothstep(0.0, 0.25, down);
        float px = fwidth(in1) + 0.004, alpha = smoothstep(0.0, px * 1.5, in1) * smoothstep(${(-BACK).toFixed(2)}, ${(-BACK * 0.6).toFixed(2)}, f.y); if (k > 0.5) alpha *= smoothstep(0.40, 0.45, v + 0.10 * (1.0 - down)) * smoothstep(-0.02, 0.10, f.y);
        if (alpha < 0.01) discard;
        vec3 c = mix(dim, lit, 0.45) * mix(vec3(0.30, 0.52, 0.60), vec3(0.42, 0.66, 0.76), smoothstep(0.30, 0.46, v)); c = mix(c, lit * vec3(0.74, 0.90, 0.98), 0.85 * smoothstep(0.43, 0.49, v)); c = mix(c, lit * 1.04, smoothstep(0.53, 0.60, v));
        gl_FragColor = vec4(mix(c, fogColor, smoothstep(fogNear, fogFar, far)), alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); sheets.material.transparent = true; sheets.name = 'outdoor-fall'; sheets.renderOrder = 0.35;
  // Small white lumps at the foot, close together, so that they are one churning heap: each comes up, drifts away from the fall and sinks, again and again.
  let s = 99; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296, ball = new THREE.IcosahedronGeometry(1, 0), many = new THREE.InstancedBufferGeometry(); many.index = ball.index; for (const k of ['position', 'normal']) many.setAttribute(k, ball.attributes[k]); many.setAttribute('color', new THREE.Float32BufferAttribute(Array(ball.attributes.position.count * 3).fill(0.95), 3));
  many.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: LUMPS }, () => [rnd(), rnd(), rnd(), rnd()]).flat()), 4)); many.instanceCount = LUMPS;
  const foam = new THREE.Mesh(many, solid(scene, { head: 'attribute vec4 seed;', move: `float k = fract(time * (0.42 + 0.3 * seed.y) + seed.x), up1 = sin(3.1416 * k), o = (0.10 + 0.55 * k) * (0.3 + 0.7 * seed.w), big = (0.03 + 0.05 * seed.w) * sqrt(max(up1, 0.0));
    p = vec3(${x0.toFixed(2)} + (seed.z - 0.5) * (1.8 + 0.5 * k), ${(GROUND_Y + low).toFixed(3)} + (0.15 - 0.10 * k) * up1 - 0.03, ${FOOT[1].toFixed(2)} - 0.12 + o * (1.0 - 1.4 * (seed.z - 0.5) * (seed.z - 0.5))) + position * big * vec3(1.2, 0.75, 1.2); n = normalize(normal * 0.3 + vec3(0.0, 0.8, 0.25)); c = mix(vec3(0.70, 0.83, 0.89), vec3(0.95), smoothstep(-0.5, 0.45, position.y));` })); foam.frustumCulled = false; foam.name = 'outdoor-foam'; foam.renderOrder = 0.35;
  // Drops and small puffs that the fall throws up, a parabola each: the seed says which. Then the mist, in big soft pieces: left out where the picture is slow.
  const flung = new THREE.BufferGeometry(); flung.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: SPRAY }, () => [rnd(), rnd(), rnd()]).flat(), 3)); flung.setAttribute('kind', new THREE.Float32BufferAttribute(Array.from({ length: SPRAY }, (_, i) => i % 2), 1));
  const spray = new THREE.Points(flung, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: outside.time, lum: outside.lum, tall: { value: 800 } },
    vertexShader: `attribute float kind; uniform float time, tall; varying float a, hard; void main(){ float k = fract(time * (0.9 + 0.5 * position.y - 0.45 * kind) + position.x), t = k * 0.75, side = position.z * 2.0 - 1.0; vec3 p = vec3(${x0.toFixed(2)} + side * (0.85 + 0.3 * k), ${(GROUND_Y + low).toFixed(3)} + (kind > 0.5 ? 0.10 + 0.55 * k * (0.5 + position.y) : (1.7 + 1.5 * position.y) * t - 4.9 * t * t), ${FOOT[1].toFixed(2)} + (0.1 + 0.9 * position.y) * k * (kind > 0.5 ? 0.8 : 1.1));
      vec4 e = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * e; hard = 1.0 - kind; gl_PointSize = min(220.0, max(hard * 1.5, (kind > 0.5 ? 0.35 + 0.55 * k : 0.035 + 0.035 * position.z) * projectionMatrix[1][1] * tall * 0.5 / max(0.5, -e.z))); a = (kind > 0.5 ? 0.10 : 0.8) * sin(3.1416 * k) * smoothstep(0.4, 1.5, -e.z); }`,
    fragmentShader: `varying float a, hard; uniform vec3 lum; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0, k = max(0.0, 1.0 - d * d); gl_FragColor = vec4(lum, a * mix(k * k, smoothstep(0.0, 0.5, k), hard));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); spray.frustumCulled = false; spray.renderOrder = 3; spray.name = 'outdoor-spray';
  const dots = new THREE.BufferGeometry(); dots.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: PUFFS }, () => [rnd(), rnd(), rnd()]).flat(), 3));
  const mist = new THREE.Points(dots, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: outside.time, lum: outside.lum, tall: { value: 800 }, ...haze(scene) },
    vertexShader: `uniform float time, tall; varying float a; void main(){ float k = fract(time * (0.10 + 0.06 * position.y) + position.x); vec3 p = vec3(${x0.toFixed(2)} + (position.z - 0.5) * 2.6 * (0.6 + k), ${(GROUND_Y + low).toFixed(3)} + 0.25 + 1.5 * k, ${FOOT[1].toFixed(2)} + 0.3 + (position.y - 0.2) * 1.6 * k); vec4 e = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * e; gl_PointSize = min(300.0, (0.7 + 1.1 * k) * projectionMatrix[1][1] * tall * 0.5 / max(0.5, -e.z)); a = 0.22 * sin(3.1416 * k) * smoothstep(0.8, 2.5, -e.z); }`,
    fragmentShader: `varying float a; uniform vec3 lum; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0, k = max(0.0, 1.0 - d * d); gl_FragColor = vec4(lum, a * k * k);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); mist.frustumCulled = false; mist.renderOrder = 3; mist.name = 'outdoor-mist';
  const group = new THREE.Group(); group.add(sheets, foam, spray, mist); return { group, sheets, foam, spray, mist };
}
