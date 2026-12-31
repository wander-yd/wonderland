// 菜、刀和手在砧板上的柔影。
// The soft shadows on the board and on the worktop round it. Each thing that throws one is a flat rounded patch; the higher it is over the wood, the softer and paler.
//   const shade = createShade(BOARD); shade.begin(); shade.add({ x, z, turn, a, b, high, dark, low }); shade.end()
//   x, z: the middle, a, b: half as long and wide along turn, high: how far above the wood, low: on the worktop instead of on the board. All in the numbers of the board.
import * as THREE from 'three';

const MOST = 48;
export function createShade({ w, d, t, r }) {
  const g = new THREE.InstancedBufferGeometry(), sheet = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), at = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4), size = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
  g.index = sheet.index; g.attributes.position = sheet.attributes.position; g.setAttribute('at', at); g.setAttribute('size', size); let n = 0;
  // at: x, z, turn, how dark. size: half long, half wide, how soft, and 1 on the worktop
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    vertexShader: `attribute vec4 at, size; varying vec2 own, flatAt; varying vec4 how; varying float dark;
      void main() { own = position.xz * (size.xy + size.z); how = size; dark = at.w; float c = cos(at.z), s = sin(at.z); flatAt = at.xy + vec2(own.x * c + own.y * s, own.y * c - own.x * s);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(flatAt.x, ${(-t).toFixed(4)} * size.w + 0.0004, flatAt.y, 1.0); }`,
    fragmentShader: `varying vec2 own, flatAt; varying vec4 how; varying float dark;
      void main() { float round = min(how.x, how.y) * 0.9; vec2 q = abs(own) - how.xy + round; float off = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - round, k = 1.0 - smoothstep(-how.z * 0.8, how.z, off);
        vec2 e = abs(flatAt) - vec2(${(w / 2 - r).toFixed(4)}, ${(d / 2 - r).toFixed(4)}); float edge = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - ${r.toFixed(4)};
        k *= mix(1.0 - smoothstep(-0.0025, -0.0010, edge), 1.0, how.w); if (k * dark < 0.004) discard; gl_FragColor = vec4(0.012, 0.006, 0.004, k * dark); }` });
  const mesh = new THREE.InstancedMesh(g, m, MOST); mesh.name = 'cutting-shade'; mesh.frustumCulled = false; mesh.renderOrder = 1; mesh.count = 0; mesh.userData.noHint = true;
  return {
    mesh, begin() { n = 0; },
    add({ x, z, turn = 0, a, b, high = 0, dark = 0.6, low = false }) { if (n >= MOST) return; const soft = 0.006 + high * 0.55, pale = dark / (1 + high * 14); at.setXYZW(n, x, z, turn, pale); size.setXYZW(n++, a, b, soft, low ? 1 : 0); },
    end() { mesh.count = n; at.needsUpdate = size.needsUpdate = true; },
  };
}
