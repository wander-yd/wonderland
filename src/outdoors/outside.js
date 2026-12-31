// 屋外的東西共用的數字：時間、風、天空的顏色、季節。
// What everything outside shares: the time, the wind, the light of the hour and the season. Each shader takes the parts it needs, so that one gust goes through all of them.
import * as THREE from 'three';
import { daylight } from '../materials.js';
import { DUSK_SKY } from '../sky/times.js';
import { SUNS } from '../sky/sun.js';
import { smoothstep } from '../maths.js';
import { lay } from '../painted.js';
import { grain as grains, GRAIN } from './grain.js';
import { SHADE, SHADE_AT, shadeParts, HAZE_AT, HAZY, hazeParts } from './shade.js';

// 可以改：初秋沒有雪反光，黃昏和晚上草地會太黑，看不清路。DIM 是那時地面和石頭提亮幾倍：[黃昏, 晚上]，1 是不提亮。
const DIM = [2.1, 3.4];
export const PUSHERS = 6, PUSHED = 12;                                   // who leans on the plants now, and the last places that were let go
const many = (n, w = 0) => ({ value: Array.from({ length: n }, () => new THREE.Vector4(0, -99, 0, w)) });
export const outside = {
  time: { value: 0 },
  wind: { value: new THREE.Vector4(0.8, 0.6, 1, 0) },                     // which way it blows (x, z), how strong (1: a breeze), and how far the gusts have come
  lum: { value: new THREE.Vector3(...DUSK_SKY) },                          // what falls on something that lies open to the sky
  shady: { value: new THREE.Vector3(...DUSK_SKY) },                        // what falls on it when something stands before the sun
  dim: { value: new THREE.Vector3(...DUSK_SKY) }, sunny: { value: 0 },      // what falls on a side that sees half of the sky and no sun; how much of the light is the sun's, 0 to 1
  crowns: { value: new THREE.Vector3(...DUSK_SKY) },                       // lum for the crowns of trees, which stand against the sky and need less help than the ground
  sun: { value: new THREE.Vector3() }, sunAt: { value: new THREE.Vector3(0, 1, 0) },
  lift: 1,                                                                // how much brighter dark ground is made while the sun is away
  push: many(PUSHERS), pushed: many(PUSHED),                              // x, y, z and how wide; x, z, when it was let go, which way
};
// A gust is a wave that runs over the land. 0 to 1 at a place on the ground.
// 可以改：0.22 越小，一陣風越寬；1.1 是風走得多快。
export const WIND = `uniform float time; uniform vec4 wind;
  float gust(vec2 p){ float a = dot(p, wind.xy) * 0.22 - wind.w, b = dot(p, vec2(-wind.y, wind.x)); float g = 0.5 + 0.5 * sin(a + 1.4 * sin(b * 0.13 + time * 0.07)); return g * g * (0.75 + 0.25 * sin(a * 2.7 + b * 0.3)); }`;
export const gust = (x, z) => { const w = outside.wind.value, a = (x * w.x + z * w.y) * 0.22 - w.w, b = z * w.x - x * w.y, g = 0.5 + 0.5 * Math.sin(a + 1.4 * Math.sin(b * 0.13 + outside.time.value * 0.07)); return g * g * (0.75 + 0.25 * Math.sin(a * 2.7 + b * 0.3)); };
// Haze, as three.js does it for its own materials. FOG goes before main, HAZE at its end. far: metres from the eye.
export const FOG = 'uniform vec3 fogColor; uniform float fogNear, fogFar;' + HAZY + '\n#define fogColor hazy(fogColor)\n';
export const haze = scene => ({ ...hazeParts, fogColor: { value: scene.fog.color }, fogNear: { get value() { return scene.fog.near; } }, fogFar: { get value() { return scene.fog.far; } } });

// For a material that has its light in its corners (src/materials.js), such as the ground: the sun less the shade of trees and people, and haze that is warm towards the sun. The corners work out where to look, a pixel reads two pictures.
// off: for what throws shade itself, such as a snow house: how many metres higher something has to stand to count.
export function shaded(m, off = 0) {
  const before = m.onBeforeCompile, key = m.customProgramCacheKey?.bind(m);
  m.onBeforeCompile = s => {
    before(s); Object.assign(s.uniforms, shadeParts, hazeParts, { time: outside.time, wind: outside.wind });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec4 vTrees, vPeople; varying vec3 vHaze; ${WIND} ${SHADE} ${SHADE_AT}\n${HAZE_AT}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n{ vec3 p = (modelMatrix * vec4(position, 1.0)).xyz; vHaze = hazeAt(p); p += ${off.toFixed(2)} * vec3(slant.x, 1.0, slant.y); vTrees = inTrees(p, 0.3); vPeople = inPeople(p); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vTrees, vPeople; varying vec3 vHaze; ${SHADE}`).replace('d.y * dayMorning + d.z * dayNoon', `(d.y * dayMorning + d.z * dayNoon) * (1.0 - ${off ? 'keptOn' : 'kept'}(vTrees, vPeople))`).replace('#include <fog_fragment>', 'gl_FragColor.rgb = mix(gl_FragColor.rgb, vHaze, smoothstep(fogNear, fogFar, vFogDepth));');
  };
  m.customProgramCacheKey = () => 'outdoor-shade' + off + (key ? key() : ''); return m;
}
// The light on open snow at this hour, by the same sums as on the ground (DAY.add in src/materials.js, then src/painted.js).
function open(sky = 1, sun = 1) {
  const d = daylight.sky.value, m = daylight.morning.value, n = daylight.noon.value;
  return lay(['x', 'y', 'z'].map((k, i) => { const was = DUSK_SKY[i] * 0.93, less = Math.min(d[k], 0); return sky * (Math.max(was * (1 + less / DUSK_SKY[i]), was + less) + Math.max(d[k], 0)) + sun * (m[k] * SUNS.morning[1] + n[k] * SUNS.noon[1]); }));
}
// The material of everything solid out here that is not the ground: rocks, foam, leaves. Its light comes from which way a side faces; what looks up wears the season (snow, moss).
// soft, off: how soft the shade on it is, no shade at all if null; and how many metres higher, towards the sun, it looks itself up, so that a thing that throws shade itself does not stand in its own; it also gets the smoother edges (keptOn).
// In the shade a side has a little more light than one that faces away from the sun (it sees the bright snow); what looks up takes the blue of the open sky, white things all of it, stone and wood half.
// grain: ['stone' or 'bark', GLSL that says how much of it here, 0 to 1] (grain.js).
// move: GLSL that may change vec3 p (the place), vec3 n (the way it faces) and vec3 c (the colour), all in the world. parts: more uniforms. head: more GLSL before main.
export function solid(scene, { move = '', head = '', parts = {}, cover = null, cut = '', side = THREE.FrontSide, grain = null, soft = 0.3, off = 0 } = {}) {
  const shade = soft !== null, [kind, where = '1.0'] = grain ?? [];
  return new THREE.ShaderMaterial({ side, vertexColors: true, uniforms: { time: outside.time, wind: outside.wind, lum: outside.lum, dim: outside.dim, shady: outside.shady, sunny: outside.sunny, sunAt: outside.sunAt, ...haze(scene), ...cover && { cover: cover.colour, from: cover.from }, ...shade && shadeParts, ...kind && grains.uniforms(kind), ...parts },
    vertexShader: `varying vec3 vC, vN; varying float far; ${kind ? 'varying vec4 vGrain;' : ''} ${WIND} ${shade ? `varying vec4 vTrees, vPeople; ${SHADE} ${SHADE_AT}` : ''} ${head} void main(){ mat4 m = modelMatrix;
      #ifdef USE_INSTANCING
      m = m * instanceMatrix;
      #endif
      vec3 p = (m * vec4(position, 1.0)).xyz, n = normalize(mat3(m) * normal), c = color; ${move}
      vC = c; vN = n; ${kind ? `vGrain = vec4(p, ${where});` : ''} ${shade ? `vTrees = inTrees(p + ${off.toFixed(2)} * vec3(slant.x, 1.0, slant.y), ${soft.toFixed(2)}); vPeople = inPeople(p);` : ''} vec4 e = viewMatrix * vec4(p, 1.0); far = -e.z; gl_Position = projectionMatrix * e; }`,
    fragmentShader: `varying vec3 vC, vN; varying float far; ${kind ? 'varying vec4 vGrain; ' + GRAIN(kind) : ''} ${shade ? `varying vec4 vTrees, vPeople; ${SHADE}` : ''} uniform vec3 lum, dim, shady, sunAt${cover ? ', cover' : ''}; uniform float sunny${cover ? ', from' : ''}; ${FOG}
      ${cut} void main(){ ${cut && 'thinned();'} vec3 n = normalize(gl_FrontFacing ? vN : -vN), c = vC; ${kind ? 'float rough = mix(1.0, grained(vGrain.xyz, n), vGrain.w); c *= rough;' : ''} ${cover ? `c = mix(c, cover${kind ? ' * mix(1.0, rough, 0.45 - 0.45 * smoothstep(0.2, 0.7, cover.r))' : ''}, smoothstep(from, from + 0.08, n.y));` : ''}
        float k = clamp(mix(0.5 + 0.5 * n.y, 0.22 + 1.0 * max(dot(n, sunAt), 0.0), sunny), 0.0, 1.0); c *= ${shade ? `mix(mix(dim, lum, k), mix(mix(dim, lum, 0.32), shady * (0.7 + 0.3 * n.y * n.y), smoothstep(0.2, 0.9, n.y) * (0.5 + 0.5 * smoothstep(0.4, 0.8, c.r))), sunny * ${off ? 'keptOn' : 'kept'}(vTrees, vPeople))` : 'mix(dim, lum, k)'};
        gl_FragColor = vec4(mix(c, fogColor, smoothstep(fogNear, fogFar, far)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
}
// sky: src/sky/sky.js. blow: how strong the wind is, about 0.35 to 2.2 (src/sky/times.js).
// snowy: whether white ground lights everything up by itself.
export function stepOutside(dt, sky, blow = 1, snowy = true) {
  const o = outside, s = sky.shown; o.time.value += dt; o.wind.value.z += (blow - o.wind.value.z) * Math.min(1, dt); o.wind.value.w += dt * 1.1 * (0.6 + 0.4 * o.wind.value.z);
  o.sun.value.copy(daylight.morning.value).add(daylight.noon.value); o.sunAt.value.set(...s.at).normalize(); o.sunny.value = Math.min(1, o.sun.value.length() / 1.6); { const l = open()[1], k = (a, b) => smoothstep(a, b, l); o.lift = snowy ? 1 : DIM[1] + (DIM[0] - DIM[1]) * k(0.05, 0.2) + (1 - DIM[0]) * k(0.27, 0.6); }
  o.lum.value.set(...open()); o.crowns.value.copy(o.lum.value).multiplyScalar(Math.min(o.lift, 1.5)); o.lum.value.multiplyScalar(o.lift); o.dim.value.set(...open(0.5, 0)).multiplyScalar(o.lift); o.shady.value.set(...open(1, 0)).multiplyScalar(o.lift);
}
