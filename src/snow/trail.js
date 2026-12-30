// 滾雪球留下的痕跡：一條凹下去的溝，下雪時會慢慢蓋住。
// The groove a rolling ball leaves: a band of short pieces that lie on the snow, each joined to the one before. Like src/tracks.js it only makes the snow darker or lighter, and falling snow fills it.
//
//   const trail = createTrail();  trail.mesh goes into the scene
//   trail.go(ball)      as it rolls; trail.end(ball) when it is let go
import * as THREE from 'three';
import { snowTop } from '../house.js';
import { FILL } from '../tracks.js';
import { deep } from './balls.js';

// 可以改：LONG 是最多記多少段，PIECE 是一段幾公尺，DARK 是溝有多深（顏色，0 到 1）。
export const LONG = 700, PIECE = 0.12, DARK = 0.20;
const UP = 0.006;

export function createTrail() {
  const g = new THREE.InstancedBufferGeometry(), set = (name, n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(LONG * n), n); g.setAttribute(name, a); return a; };
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 0;
  // from, to: the left and the right end of an edge, x z x z. high: the snow under the four corners. more: how much had fallen, how far along it is, half its width
  const from = set('edge0', 4), to = set('edge1', 4), high = set('high', 4), more = set('more', 3), fallen = { value: 0 };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3, uniforms: { fallen },
    blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,      // as in tracks.js: 0.5 changes nothing
    vertexShader: `attribute vec4 edge0, edge1, high; attribute vec3 more; uniform float fallen; varying vec3 at; varying float left; varying vec2 lamp;
      void main() {
        vec4 e = mix(edge0, edge1, position.y); vec2 p = mix(e.xy, e.zw, position.x), side = normalize(e.zw - e.xy); float y = position.y < 0.5 ? mix(high.x, high.y, position.x) : mix(high.z, high.w, position.x);
        vec4 v = viewMatrix * vec4(p.x, y + ${UP.toFixed(3)}, p.y, 1.0); at = vec3(position.x * 2.0 - 1.0, more.y + position.y * ${PIECE.toFixed(3)}, more.z); lamp = vec2(dot(side, vec2(0.7, 0.7)), 0.0);
        left = exp(-max(0.0, fallen - more.x) / ${FILL.toFixed(1)}) * (1.0 - smoothstep(22.0, 38.0, -v.z)); gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `varying vec3 at; varying float left; varying vec2 lamp;
      float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        if (left < 0.02) discard; vec2 p = vec2(at.x * at.z, at.y); float ragged = 0.80 + 0.12 * (n(vec2(sign(at.x) * 7.0, p.y * 9.0)) + 0.5 * n(vec2(sign(at.x) * 3.0, p.y * 25.0))), a = abs(at.x) / ragged + 0.9 * (1.0 - smoothstep(0.0, 0.22, at.y + 0.08 * n(p * 14.0))); if (a > 1.0) discard;
        float floor0 = 1.0 - smoothstep(0.62, 0.94, a), wall = smoothstep(0.55, 0.86, a) * (1.0 - smoothstep(0.90, 1.0, a)), press = n(p * vec2(26.0, 17.0)) - 0.5;
        vec3 c = 1.0 - ${DARK.toFixed(2)} * floor0 * vec3(1.0, 0.86, 0.62) * (0.85 + 0.6 * press); c *= 1.0 + 0.24 * wall * sign(at.x) * lamp.x;      // one wall of the groove catches the light, the other is dark
        gl_FragColor = vec4(0.5 * mix(vec3(1.0), c, left), 1.0);
      }` }));
  mesh.name = 'trail'; mesh.frustumCulled = false; mesh.renderOrder = 0.45; mesh.visible = false; mesh.userData.noHint = true;
  let next = 0, many = 0; const on = new WeakMap(), half = b => Math.sqrt(Math.max(1e-4, b.r ** 2 - (b.r - deep(b.r) - 0.03) ** 2));
  function edge(b, x, z, dx, dz) { const w = half(b), l = Math.hypot(dx, dz) || 1, a = -dz / l * w, c = dx / l * w; return [x + a, z + c, x - a, z - c]; }
  return {
    mesh, get many() { return many; }, fall(v) { fallen.value = v; },
    go(b) {
      const was = on.get(b); if (!was) { on.set(b, { x: b.x, z: b.z, e: null, far: 0 }); return; } const dx = b.x - was.x, dz = b.z - was.z; if (Math.hypot(dx, dz) < PIECE) return;
      const a = was.e ?? edge(b, was.x, was.z, dx, dz), e = edge(b, b.x, b.z, dx, dz), i = next; next = (next + 1) % LONG; many = Math.max(many, i + 1);
      from.setXYZW(i, ...a); to.setXYZW(i, ...e); high.setXYZW(i, snowTop(a[0], a[1]), snowTop(a[2], a[3]), snowTop(e[0], e[1]), snowTop(e[2], e[3])); more.setXYZ(i, fallen.value, was.far, half(b));
      for (const t of [from, to, high, more]) { t.addUpdateRange(i * t.itemSize, t.itemSize); t.needsUpdate = true; } g.instanceCount = many; mesh.visible = true; Object.assign(was, { x: b.x, z: b.z, e, far: was.far + PIECE });
    },
    end(b) { on.delete(b); },
    clear() { next = many = g.instanceCount = 0; mesh.visible = false; },
  };
}
