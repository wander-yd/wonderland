// 雪地上的腳印：誰走過就留下，下雪時會慢慢蓋住。
// Footprints in the snow, for whoever walks there. Falling snow fills them again; on a clear day they stay.
// Each print is one small sheet that lies on the snow and makes it darker or lighter, so that it keeps the light of the hour. Nothing else is drawn for it.
//
//   const tracks = createTracks()       tracks.mesh goes into the scene
//   tracks.update(people, fallen)       people: the figures in the picture. fallen: seconds of light snowfall so far
import * as THREE from 'three';
import { snowTop } from './house.js';
import { landY, shape } from './land.js';

// 可以改：MOST 是最多留幾個腳印。FILL 是小雪下多少秒之後腳印淡到三分之一。DEEP 是腳印多深（顏色，0 到 1）。
export const MOST = 300, FILL = 420, DEEP = 0.34;
const WIDE = 0.10, LONG = 0.19, SOLE = 0.05, SAME = 0.14, UP = 0.006;      // half the sheet; from the ankle to the middle of the sole; a print this close to an older one takes its place
const turn = (x, z, a) => [x * Math.cos(a) + z * Math.sin(a), z * Math.cos(a) - x * Math.sin(a)];      // across and along the foot, in the house

export function createTracks() {
  const g = new THREE.InstancedBufferGeometry(), set = (name, n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MOST * n), n); g.setAttribute(name, a); return a; };
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 1, 1, 1, 2, -1, 1, 3], 3)); g.setIndex([0, 2, 1, 0, 3, 2]); g.instanceCount = 0;      // the third number says which corner it is
  const place = set('place', 4), high = set('high', 4), fallen = { value: 0 };             // place: x, z, which way, and how much had fallen by then. high: the snow under each corner
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, uniforms: { fallen },
    blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,      // twice what is there times this: 0.5 changes nothing
    vertexShader: `attribute vec4 place, high; uniform float fallen; varying vec2 at; varying vec3 lamp; varying float left;
      void main() {
        at = position.xy * vec2(${WIDE.toFixed(3)}, ${LONG.toFixed(3)}); float c = cos(place.z), s = sin(place.z); int i = int(position.z + 0.5); lamp = vec3(c * 0.7 - s * 0.7, s * 0.7 + c * 0.7, 0.0);
        vec4 p = viewMatrix * vec4(place.x + at.x * c + at.y * s, (i == 0 ? high.x : i == 1 ? high.y : i == 2 ? high.z : high.w) + ${UP.toFixed(3)}, place.y + at.y * c - at.x * s, 1.0);
        left = exp(-max(0.0, fallen - place.w) / ${FILL.toFixed(1)}) * (1.0 - smoothstep(18.0, 30.0, -p.z)); gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `varying vec2 at; varying vec3 lamp; varying float left;
      float oval(vec2 p, vec2 r) { return (length(p / r) - 1.0) * min(r.x, r.y); }
      float sole(vec2 p, float soft) {
        float ball = oval(p - vec2(0.0, 0.050), vec2(0.046, 0.088)), heel = oval(p + vec2(0.0, 0.088), vec2(0.036, 0.048)), h = clamp(0.5 + (heel - ball) / 0.07, 0.0, 1.0);      // the ball and the heel, joined by a narrow middle
        return 1.0 - smoothstep(-soft, soft, mix(heel, ball, h) - 0.035 * h * (1.0 - h));
      }
      void main() {
        float soft = max(0.009, fwidth(at.x)), in0 = sole(at, soft), toward = sole(at + lamp.xy * 0.014, soft);      // the far wall of the hollow catches the light, the near one is dark
        vec3 c = (1.0 - ${DEEP.toFixed(2)} * in0 * vec3(1.0, 0.86, 0.66)) * (1.0 + 0.34 * (toward - in0)); if (left < 0.02 || in0 + toward < 0.01) discard;      // leaving out the empty part of the sheets is what makes hundreds of them cheap
        gl_FragColor = vec4(0.5 * mix(vec3(1.0), c, left), 1.0);
      }` }));
  mesh.name = 'tracks'; mesh.frustumCulled = false; mesh.renderOrder = 1.05; mesh.visible = false; mesh.userData.noHint = true;
  let next = 0, many = 0; const was = new WeakMap();

  function press(x, z, way) {
    const now = fallen.value, A = place.array; let i = -1;
    for (let j = 0; j < many; j++) if (Math.hypot(A[j * 4] - x, A[j * 4 + 1] - z) < SAME) { i = j; break; }
    if (i < 0) { i = next; next = (next + 1) % MOST; many = Math.max(many, i + 1); }      // the oldest one goes when there is no room
    place.setXYZW(i, x, z, way, now); high.setXYZW(i, ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const [dx, dz] = turn(a * WIDE, b * LONG, way); return snowTop(x + dx, z + dz); }));
    for (const a of [place, high]) { a.addUpdateRange(i * 4, 4); a.needsUpdate = true; }
    g.instanceCount = many; mesh.visible = true;
  }
  return {
    mesh, press, get many() { return many; },
    update(people, snow = 0) {
      fallen.value = snow; if (!shape.snowy) { mesh.visible = false; return; }
      for (const { motion } of people) {
        const feet = motion?.feet; if (!feet) continue; let up = was.get(motion); if (!up) was.set(motion, up = {});
        for (const s in feet) { const { trod = 0, at } = feet[s], landed = up[s] !== undefined && trod !== up[s]; up[s] = trod; if (!landed || at.y > landY(at.x, at.z) + 0.03 || shape.slip?.(at.x, at.z, at.y)) continue; const [dx, dz] = turn(0, SOLE, at.yaw); press(at.x + dx, at.z + dz, at.yaw); }      // counted, not looked at: jumping in a run, a foot is down and up again within one picture
      }
    },
  };
}
