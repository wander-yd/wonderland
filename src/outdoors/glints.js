// 雪地微光：太陽出來時，走過的雪地上有幾粒雪淡淡亮一下。
// Grains of snow that shine, near by. Each is a tiny mirror with its own tilt: it lights up, softly, while it happens to face half way between the eye and the sun, so they come and go as one walks past. Never a flash: a grain takes about half a second.
// One fixed set of points that always lies round the camera, as the grass does. Each asks the small picture of the land how high it lies and whether the snow there is untrodden, and the pictures of the shade whether the sun gets there.
import * as THREE from 'three';
import { outside, WIND } from './outside.js';
import { LAND } from './plants.js';
import { SHADE, SHADE_AT, shadeParts } from './shade.js';

// 可以改：MANY 是有幾粒，SIDE 是鏡頭四周多寬有微光（公尺），WIDE 是一粒多大（公尺），BRIGHT 是多亮。
const MANY = 6000, SIDE = 15, WIDE = 0.011, BRIGHT = 0.85;

export function createGlints({ picture }) {
  let s = 4711; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296, g = new THREE.BufferGeometry(), centre = { value: new THREE.Vector2() }, px = { value: 600 }; g.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: MANY * 3 }, rnd), 3)); g.setAttribute('turn', new THREE.Float32BufferAttribute(Array.from({ length: MANY }, rnd), 1));
  const mesh = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...picture, ...shadeParts, time: outside.time, wind: outside.wind, sun: outside.sun, sunAt: outside.sunAt, centre, px },
    vertexShader: `attribute float turn; uniform vec2 centre; uniform float px; uniform vec3 sunAt; varying float shine; ${WIND} ${LAND} ${SHADE} ${SHADE_AT}
      void main(){ vec2 q = mod(position.xy * ${SIDE}.0 - centre + ${(SIDE / 2).toFixed(1)}, ${SIDE}.0) - ${(SIDE / 2).toFixed(1)}, xz = centre + q; vec4 l = texture2D(net, onNet(xz)); vec3 p = vec3(xz.x, l.r + 0.012, xz.y), v = cameraPosition - p; float d = length(v), a = turn * 6.283, o = 0.55 * sqrt(position.z);
        shine = l.b * smoothstep(${(SIDE / 2).toFixed(1)}, ${(SIDE / 2 - 3).toFixed(1)}, length(q)) * smoothstep(0.5, 1.2, d) * pow(max(dot(normalize(v / d + sunAt), normalize(vec3(o * cos(a), 0.75, o * sin(a)))), 0.0), 90.0);
        if (shine < 0.05) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } shine *= 1.0 - kept(inStill(p, 0.0), inPeople(p));
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); gl_PointSize = clamp(${WIDE.toFixed(4)} * px / d, 1.6, 6.0); }`,
    fragmentShader: `varying float shine; uniform vec3 sun; void main(){ gl_FragColor = vec4(min(sun, 1.0) * ${BRIGHT.toFixed(2)} * shine * smoothstep(0.5, 0.1, length(gl_PointCoord - 0.5)), 1.0); }` })); mesh.frustumCulled = false; mesh.name = 'outdoor-glints'; mesh.renderOrder = 1.2;
  let snowy = true, wanted = true;
  return {
    mesh, dress(name) { snowy = name === 'winter'; }, detail(on) { wanted = on; },
    // height: how many points high the picture is
    step(lens, height) { mesh.visible = snowy && wanted && outside.sun.value.length() > 0.3; if (!mesh.visible) return; const e = lens.matrixWorld.elements, l = Math.hypot(e[8], e[10]) || 1; centre.value.set(e[12] - e[8] / l * (SIDE / 2 - 2), e[14] - e[10] / l * (SIDE / 2 - 2)); px.value = height / 2 / Math.tan(lens.fov * Math.PI / 360) * lens.zoom; },
  };
}
