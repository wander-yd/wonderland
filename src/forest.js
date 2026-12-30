// 戶外：黃昏的天空、松樹、飄雪和雪人。
// The dusk sky, snow-laden pines, falling snow and the snowman.
import * as THREE from 'three';
import * as L from './layout.js';
import { snowY } from './house.js';
import { landY } from './land.js';

// Outdoors is drawn after the house, so what a wall covers costs nothing. Still before anything you can see through.
const LATE = 0.5;
// 剛打開時霧的顏色。平常天空和霧的顏色跟着時間走，要改就改 src/sky/times.js。
export const DUSK = 0x5d7391;
// The colours are set by the time of day (src/sky/times.js).
const dome = `uniform vec3 low, mid, high, glow, disc, at; uniform vec2 way; uniform float stars;
  vec3 dusk(vec3 d){ float y = max(d.y, 0.0); vec3 c = mix(low, mid, smoothstep(0.0, 0.35, y)); c = mix(c, high, smoothstep(0.25, 0.95, y));
  float w = max(dot(normalize(d.xz + 1e-4), way), 0.0), s = max(dot(d, normalize(at)), 0.0); return c + glow * pow(w, 5.0) * exp(-y * 7.0) + disc * (smoothstep(0.9993, 0.9996, s) + 0.035 * pow(s, 60.0)); }`;

export function drawForest(world) {
  const group = new THREE.Group();
  const three = () => ({ value: new THREE.Vector3() }), air = { low: three(), mid: three(), high: three(), glow: three(), disc: three(), at: three(), way: { value: new THREE.Vector2() }, stars: { value: 0.7 } };
  const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(120, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: air,
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 d; ${dome} float h(vec3 p){ return fract(sin(dot(p, vec3(12.9, 78.2, 37.7))) * 43758.5); }
      void main(){ vec3 v = normalize(d), c = dusk(v); vec3 q = v * 90.0, i = floor(q); float s = step(0.9965, h(i)) * smoothstep(0.35, 0.05, length(fract(q) - 0.5)) * smoothstep(0.25, 0.7, v.y); gl_FragColor = vec4(c + s * stars, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` }));
  skyMesh.renderOrder = LATE + 0.1; group.add(skyMesh);

  // One pine: drooping, uneven layers, snow on top and dark green below.
  const kinds = [0, 1, 2].map(k => pine(k)), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  kinds.forEach((g, k) => {
    const list = world.trees.filter((_, i) => i % 3 === k), trees = new THREE.InstancedMesh(g, mat, list.length);
    list.forEach((t, i) => trees.setMatrixAt(i, m.compose(new THREE.Vector3(t.x, landY(t.x, t.z) - 0.03, t.z), q.setFromAxisAngle(up, t.turn), new THREE.Vector3(t.h * 0.95, t.h * 1.15, t.h * 0.95))));
    trees.renderOrder = LATE; group.add(trees);
  });

  const [sx, sz] = L.outdoors.snowman, y0 = snowY(sx, sz), solid = (g, hex, x, y, z) => { const o = new THREE.Mesh(shade(g, hex), new THREE.MeshBasicMaterial({ vertexColors: true })); o.position.set(sx + x, y0 + y, sz + z); group.add(o); return o; };
  for (const [r, y] of [[0.52, 0.42], [0.38, 1.12], [0.27, 1.65]]) solid(new THREE.SphereGeometry(r, 22, 16), 0xf4f7fb, 0, y, 0);
  for (const x of [-0.09, 0.09]) solid(new THREE.SphereGeometry(0.035, 8, 8), 0x1c1c1c, x, 1.72, -0.25);
  for (const y of [1.0, 1.18, 1.34]) solid(new THREE.SphereGeometry(0.03, 8, 8), 0x1c1c1c, 0, y, -0.375 + Math.abs(y - 1.14) * 0.1);
  solid(new THREE.ConeGeometry(0.04, 0.24, 8).rotateX(-Math.PI / 2), 0xe07a2c, 0, 1.64, -0.36);
  solid(new THREE.TorusGeometry(0.25, 0.065, 8, 20).rotateX(Math.PI / 2), 0xb23a2a, 0, 1.42, 0); solid(new THREE.BoxGeometry(0.12, 0.42, 0.05), 0xb23a2a, 0.14, 1.22, -0.36);
  for (const s of [-1, 1]) solid(new THREE.CylinderGeometry(0.014, 0.022, 0.7, 5).rotateZ(s * -1.0), 0x4a3323, s * 0.6, 1.32, 0);

  // Falling snow follows the camera and stays out of the house.
  // 可以改：n 是雪花的數量，越多越吃力。飄落的速度是 src/sky/times.js 裏 WEATHERS 的 fall。
  const n = 13000, box = 26, p = new Float32Array(n * 3).map(() => Math.random() * box), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const u = { time: { value: 0 }, eye: { value: new THREE.Vector3() }, px: { value: 600 }, size: { value: 1 }, fall: { value: 0 }, gust: { value: 0 }, flake: { value: new THREE.Vector3(1, 1, 1) }, shelter: { value: new THREE.Vector4() } };      // shelter: a ball without snowfall, for whoever sits in a snow house: middle and radius
  const flakes = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u,
    vertexShader: `uniform float time, px, fall, gust, size; uniform vec3 eye; uniform vec4 shelter; varying float a; void main(){ vec3 p = position; float k = fract(position.x * 7.3);
      p.y -= fall * (0.55 + 0.5 * k); p.x += sin(time * 0.5 + position.z) * 0.5 + gust * 0.12 * (0.8 + 0.4 * k); p.z += cos(time * 0.4 + position.x) * 0.4;
      p = mod(p - eye + ${box / 2}.0, ${box}.0) - ${box / 2}.0 + eye;
      float in1 = step(-0.75, p.x) * step(p.x, 18.75) * step(-0.75, p.z) * step(p.z, 12.75) * step(p.y, ${(L.EAVE + 0.4).toFixed(1)} + (9.0 - abs(p.x - 9.0)) * ${L.PITCH});
      vec4 v = viewMatrix * vec4(p, 1.0); float d = -v.z; a = (1.0 - in1) * step(shelter.w, distance(p, shelter.xyz)) * smoothstep(13.0, 8.0, d) * smoothstep(0.4, 1.2, d) * step(-0.1, p.y);
      gl_Position = a < 0.01 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * v; gl_PointSize = max(1.5, (0.022 + 0.025 * k) * size * px / max(d, 0.3)); }`,
    fragmentShader: `varying float a; uniform vec3 flake; void main(){ float r = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(0.72, 0.8, 0.94) * flake, a * 0.85 * smoothstep(0.5, 0.15, r));
      #include <colorspace_fragment>
    }` }));
  flakes.frustumCulled = false; flakes.renderOrder = 4; group.add(flakes);
  // air: the colours of the sky. tint: how bright the trees and the snowman are. fall: the share of all flakes that is there.
  const plain = new Set(); group.traverse(o => { if (o.material?.isMeshBasicMaterial) plain.add(o.material); });
  return { group, sky: skyMesh, snow: u, air, tint: c => { for (const m of plain) m.color.setRGB(...c); }, fall: k => { flakes.visible = k > 0; g.setDrawRange(0, Math.round(n * k)); } };
}

const skylight = (n, warm = 0) => { const t = 0.5 + 0.5 * n.y; return [0.1 + 0.16 * t + warm, 0.15 + 0.22 * t + warm * 0.6, 0.25 + 0.36 * t + warm * 0.3]; };
function shade(g, hex) {                                // dusk light, a little warm on the side of the house
  const c = new THREE.Color(hex), N = g.attributes.normal, o = [], v = new THREE.Vector3();
  for (let i = 0; i < N.count; i++) { v.fromBufferAttribute(N, i); const l = skylight(v, Math.max(0, -v.z) * 0.22); o.push(c.r * l[0], c.g * l[1], c.b * l[2]); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(o, 3)); return g;
}
function pine(kind) {
  let s = 91 + kind * 37; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296, pos = [], col = [], n = 10, layers = 8;
  const tri = (...p) => p.forEach(([x, y, z, c]) => { pos.push(x, y, z); col.push(...c); });
  const snow = [0.29, 0.38, 0.55], deep = [0.012, 0.03, 0.034], mid = [0.03, 0.06, 0.06], bark = [0.035, 0.028, 0.026];
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, b = (i + 1) / 6 * 6.283, r = 0.022; tri([Math.cos(a) * r, 0, Math.sin(a) * r, bark], [Math.cos(b) * r, 0, Math.sin(b) * r, bark], [0, 0.5, 0, bark]); }
  for (let j = 0; j < layers; j++) {
    const t = j / layers, y = 0.13 + 0.8 * t, r = 0.225 * (1 - t) ** 0.85 + 0.018, top = y + 0.17 * (1 - t * 0.45), turn = rnd() * 6;
    const rim = [...Array(n * 2)].map((_, i) => { const a = turn + i / (n * 2) * 6.283, tip = i % 2 === 0, k = r * (tip ? 0.86 + rnd() * 0.3 : 0.6), heavy = rnd() * 0.7 + 0.3; return [Math.cos(a) * k, y - (tip ? 0.035 : 0) * (1 - t * 0.5) + rnd() * 0.01, Math.sin(a) * k, (tip ? snow.map((v, q) => v * heavy + mid[q] * (1 - heavy)) : mid)]; });
    for (let i = 0; i < n * 2; i++) {
      const a = rim[i], b = rim[(i + 1) % (n * 2)], c = [0, top, 0, snow.map(v => v * 0.75)];
      const h = p => [p[0] * 0.55, y + (top - y) * 0.36, p[2] * 0.55, p[3] === mid ? snow.map(v => v * 0.55) : snow], A = h(a), B = h(b);
      tri(a, A, b); tri(b, A, B); tri(A, c, B); tri([a[0], a[1] - 0.004, a[2], mid], [b[0], b[1] - 0.004, b[2], deep], [0, y + 0.05, 0, deep]);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
