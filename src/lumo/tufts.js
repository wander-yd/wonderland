// Lumo 濕了才出現的毛尖：下巴、肚子、腳後和尾巴下面結成一撮撮尖尖的毛。
// Pointed tufts that only a wet Lumo has. A wet animal is recognised by its outline, and paint can't change that, so these few are real: small bent cones where water runs together.
// They grow out of the skin with how wet he is there, take its colour and light, and are neither there nor drawn while he is dry.
import * as THREE from 'three';
import { halves } from '../bytes.js';

// 可以改：LONG 是一撮毛最長多少（公尺），WIDE 是根部多寬，APART 是兩撮至少隔多遠。
const LONG = 0.026, WIDE = 0.0098, APART = 0.013, RINGS = 4, SIDES = 5;
// Where they grow: a test on the point and its normal, and how many there are at most. All in metres at rest.
const SPOTS = [      // first those that no garment covers
  [(p, n) => p.y > 0.13 && p.z > 0.12 && p.z < 0.23 && n.y < -0.35 && Math.abs(p.x) > 0.012, 8, 0.75],      // chin and cheeks
  [(p, n) => p.z < -0.04 && n.y < -0.25, 18, 0.9], [p => p.z < -0.262, 6, 0.9],      // under the tail, and its end
  [(p, n) => p.y < 0.085 && p.z < 0.11 && p.z > -0.02 && n.y < -0.55 && Math.abs(p.x) < 0.045, 9, 0.9],      // belly
  [(p, n) => p.y > 0.045 && p.y < 0.095 && p.z > -0.05 && n.z < -0.55 && Math.abs(p.x) > 0.025, 8, 0.8],      // behind the elbows and the knees
];

// g: the body's geometry with its attribute `hairs` (hairs.js), bones: names in the order of skinIndex, ways: what comb() returns. Gives the tufts and, a little larger, what draws their line.
export function growTufts(g, bones, ways) {
  const { position: P, normal: N, color: C, skinIndex: J, skinWeight: W, hairs: H } = g.attributes, p = new THREE.Vector3(), n = new THREE.Vector3(), took = [], at = [], BARE = 3; let open = 0;
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (const [nr, [test, most, size]] of SPOTS.entries()) {
    const fit = []; for (let i = 0; i < P.count; i++) if (test(p.fromBufferAttribute(P, i), n.fromBufferAttribute(N, i))) fit.push(i);
    for (let k = 0, tries = 0; k < most && fit.length && tries < 400; tries++) { const i = fit[Math.floor(rnd() * fit.length)]; p.fromBufferAttribute(P, i); if (took.some(q => q.distanceTo(p) < APART)) continue; took.push(p.clone()); at.push([i, size * (0.7 + 0.5 * rnd())]); k++; }
    if (nr < BARE) open = at.length;
  }
  const make = grown => {
    const out = { position: [], normal: [], color: [], skinIndex: [], skinWeight: [], hairs: [], root: [], away: [] }, idx = [], way = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3(), c = new THREE.Vector3(), q = new THREE.Vector3(), root = new THREE.Vector3();
    for (const [i, size] of at) {
      root.fromBufferAttribute(P, i); n.fromBufferAttribute(N, i); let b = 0; for (let k = 1; k < 4; k++) if (W.getComponent(i, k) > W.getComponent(i, b)) b = k; const w = ways[bones[J.getComponent(i, b)]]?.way ?? new THREE.Vector3(0, 0, -1);
      way.copy(w).addScaledVector(n, -w.dot(n)).normalize(); side.crossVectors(n, way).normalize(); const first = out.position.length / 3, long = LONG * size, wide = WIDE * (0.6 + 0.4 * size) + grown;
      for (let r = 0; r <= RINGS; r++) {
        const t = r / RINGS, thick = wide * (1 - t) ** 1.15 + (r === RINGS ? 0 : 0.0002);
        c.copy(root).addScaledVector(n, -0.0025 + long * (0.66 * t - 0.12 * t * t)).addScaledVector(way, long * (0.45 * t + 0.42 * t * t) + (r === RINGS ? grown : 0)); c.y -= long * 0.25 * t * t; up.copy(n).addScaledVector(way, -0.5).normalize();
        for (let s = 0; s < SIDES; s++) {
          const a = s / SIDES * Math.PI * 2; q.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(up, 0.6 * Math.sin(a)); out.position.push(c.x + q.x * thick, c.y + q.y * thick, c.z + q.z * thick); q.normalize().multiplyScalar(0.35).addScaledVector(n, 0.65).normalize(); out.normal.push(q.x, q.y, q.z);
          const dim = 255 * (1 - 0.10 * t); out.color.push(C.getX(i) * dim, C.getY(i) * dim, C.getZ(i) * dim); out.hairs.push(H.getX(i), H.getY(i), H.getZ(i)); out.away.push(n.x, n.y, n.z); out.root.push(root.x - n.x * 0.004, root.y - n.y * 0.004, root.z - n.z * 0.004); for (let k = 0; k < 4; k++) { out.skinIndex.push(J.getComponent(i, k)); out.skinWeight.push(W.getComponent(i, k)); }
          if (r) { const u = first + (r - 1) * SIDES, v = u + SIDES, s2 = (s + 1) % SIDES; idx.push(u + s, u + s2, v + s, u + s2, v + s2, v + s); }
        }
      }
    }
    const made = new THREE.BufferGeometry(); for (const k in out) made.setAttribute(k, k === 'color' ? new THREE.BufferAttribute(new Uint8Array(out[k]), 3, true) : k === 'skinIndex' ? new THREE.BufferAttribute(halves(out[k]), 4) : new THREE.Float32BufferAttribute(out[k], k === 'skinWeight' ? 4 : 3));
    made.setAttribute('uv', new THREE.Float32BufferAttribute(out.position.length / 3 * 2, 2)); made.setIndex(idx); return made;
  };
  return { tufts: make(0), line: make(0.0007), count: at.length, bare: open * RINGS * SIDES * 6 };
}
// How far they have grown: nothing where the skin looks at you, where one would be a drawn triangle on him instead of an edge, and nothing where he is dry, `soaked` as in src/finish/soaked.js. Goes into both of their materials.
export function grow(m, soaked) {
  const first = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = (s, r) => { first.call(m, s, r); s.uniforms.damp = soaked; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 root, away; uniform vec4 damp;')
    .replace('#include <skinning_vertex>', `vec3 out1 = normalize(normalMatrix * mat3(skinMatrix) * away), eye1 = normalize((modelViewMatrix * skinMatrix * vec4(root, 1.0)).xyz);
transformed = mix(root, transformed, (1.0 - smoothstep(0.45, 0.70, -dot(out1, eye1))) * smoothstep(0.15, 0.85, max(damp.x * (1.0 - smoothstep(damp.y - 0.02, damp.y + 0.02, root.y)), damp.z * smoothstep(0.02, 0.20, root.y))));\n#include <skinning_vertex>`); };
  m.customProgramCacheKey = () => key.call(m) + ' tufts';
}
