// 雪球打中東西時散開的雪粉和小雪塊。
// The snow that flies off when a ball bursts. Nothing is drawn while nothing flies.
import * as THREE from 'three';
import { snowTop } from '../house.js';

const MOST = 240, LAST = 1.1;
// size: { flake, px } from the falling snow of src/forest.js, so that it has the same light and the same scale.
export function createPuff(snow) {
  const g = new THREE.BufferGeometry(), at = new THREE.BufferAttribute(new Float32Array(MOST * 3), 3), big = new THREE.BufferAttribute(new Float32Array(MOST), 1), bits = Array.from({ length: MOST }, () => ({ p: [0, -9, 0], v: [0, 0, 0], t: 9, r: 0 })); g.setAttribute('position', at); g.setAttribute('big', big); let next = 0, busy = 0;
  const mesh = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { px: snow.px, flake: snow.flake },
    vertexShader: 'attribute float big; uniform float px; void main(){ vec4 v = viewMatrix * vec4(position, 1.0); gl_Position = big > 0.0 ? projectionMatrix * v : vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = big * px / max(0.2, -v.z); }',
    fragmentShader: `uniform vec3 flake; void main(){ float r = length(gl_PointCoord - 0.5); if (r > 0.5) discard; gl_FragColor = vec4(vec3(0.72, 0.8, 0.94) * flake * (1.12 - 0.5 * gl_PointCoord.y), smoothstep(0.5, 0.36, r));
      #include <colorspace_fragment>
    }` })); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 3; mesh.name = 'puff'; mesh.userData.noHint = true;
  return {
    mesh, get busy() { return busy > 0; },
    // r: how big the ball was. go: which way it flew.
    burst([x, y, z], r, go = [0, 0, 0], random = Math.random) {
      const n = Math.min(MOST / 2, 26 + Math.round(r * 160)); for (let i = 0; i < n; i++) { const b = bits[next]; next = (next + 1) % MOST; const a = random() * 6.283, u = random() * 2 - 1, s = Math.sqrt(1 - u * u), d = [Math.cos(a) * s, u, Math.sin(a) * s], v = 0.5 + 1.9 * random(); b.p = [x + d[0] * r * 0.7, y + d[1] * r * 0.7, z + d[2] * r * 0.7]; b.v = d.map((c, k) => c * v - go[k] * 0.10 * random() + (k === 1 ? 0.9 : 0)); b.t = 0; b.r = (random() < 0.2 ? 0.03 : 0.012) * (0.7 + random()) * (0.8 + r * 2); }
      busy = LAST; mesh.visible = true;
    },
    step(dt) {
      if (busy <= 0) return; busy -= dt; bits.forEach((b, i) => { if ((b.t += dt) < LAST) { b.v[1] -= 7 * dt; const floor = snowTop(b.p[0], b.p[2]); b.p = b.p.map((c, k) => c + b.v[k] * dt); if (b.p[1] < floor) { b.p[1] = floor; b.v = [0, 0, 0]; } } at.setXYZ(i, ...b.p); big.setX(i, b.t < LAST ? b.r * (1 - (b.t / LAST) ** 3) : 0); }); at.needsUpdate = big.needsUpdate = true; if (busy <= 0) mesh.visible = false;
    },
  };
}
