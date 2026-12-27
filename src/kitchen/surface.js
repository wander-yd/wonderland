// 廚房的表面近看是什麼樣子：反光和凹凸。
// How the kitchen's surfaces look up close. The brightness still comes from the baked
// light; this adds the grain, joints and weave as real relief, and a soft shine that
// mirrors the lamps and the two windows. No image files: every texture is painted here.
import * as THREE from 'three';
import { clock, DAY } from '../materials.js';
import { later } from '../painting.js';
import { PAINTED, painting } from '../painted.js';
import { fill } from './paint.js';
import { RANGE, LAMP } from '../light.js';
import { lamps, FLOOR_Y } from '../layout.js';

const SKIN = {   // metres per repeat, depth of the relief in metres, shine, sharpness of the shine, metal?
  'k-wood': { painted: true, size: 1, px: [512, 1024], deep: 0.0009, shine: 0.03, sharp: 38 },
  'k-marble': { painted: true, size: 1.7, px: [512, 512], shine: 0.09, sharp: 260 },
  'k-floor': { painted: true, size: 1.2, px: [512, 512], deep: 0.004, shine: 0.045, sharp: 46 },
  'k-glaze': { painted: true, size: 0.6, px: [512, 512], deep: 0.0035, shine: 0.1, sharp: 200 },
  'k-cloth': { painted: true, size: 0.09, px: [256, 256], deep: 0.0011, shine: 0.0, sharp: 8 },
  'k-enamel': { shine: 0.08, sharp: 240 }, 'k-clay': { shine: 0.035, sharp: 40 }, 'k-iron': { shine: 0.03, sharp: 26 }, 'k-metal': { shine: 1, sharp: 110, metal: true },
};
export const isSkin = name => name in SKIN;
export const relief = { value: 1 };

const near = lamps.filter(l => l.f === 0 && l.at[0] > 12 && l.at[2] < 8).slice(0, 4);
export const spots = near.map(l => new THREE.Vector4(l.at[0], l.at[1] + FLOOR_Y[l.f], l.at[2], l.p));

// Nothing shines in a lamp that is off.
export const glint = (s, on) => near.forEach((l, i) => { if (l.s === s) spots[i].w = on ? l.p : 0; });
function texture(name, { px: [w, h], size }, sharp) {
  const t = new THREE.DataTexture(null, 16, 16); t.image = { data: fill(name, 16, 16), width: 16, height: 16 };
  later({ from: 'kitchen', name, w, h, put(data) { t.dispose(); t.image = { data, width: w, height: h }; t.needsUpdate = true; } });
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.setScalar(1 / size); t.anisotropy = sharp;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

const made = new Map();
export function skin(name, sharp) {
  if (made.has(name)) return made.get(name);
  const k = SKIN[name], m = new THREE.MeshBasicMaterial({ vertexColors: true, side: k.painted && name !== 'k-cloth' ? THREE.FrontSide : THREE.DoubleSide });
  if (k.painted) m.map = texture(name, k, sharp);
  m.customProgramCacheKey = () => name; painting.follow(brush => { m.defines = brush ? { BRUSH: 1 } : {}; m.needsUpdate = true; });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { flicker: clock.flicker, relief, spots: { value: spots } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 light; varying vec4 vLight; varying vec3 vAt, vOut; ' + DAY.vertex)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + DAY.read + ' vLight = light; vAt = (modelMatrix * vec4(position, 1.0)).xyz; vOut = mat3(modelMatrix) * normal;');
    DAY.uniforms(s); painting.uniforms(s);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      ${DAY.fragment} ${PAINTED} varying vec4 vLight; varying vec3 vAt, vOut; uniform float flicker, relief; uniform vec4 spots[${spots.length}];
      float within(float a, float b, float v, float s) { return smoothstep(a - s, a + s, v) * (1.0 - smoothstep(b - s, b + s, v)); }
      // What a shiny surface at p sees in direction r: floor, walls, ceiling and the two windows.
      vec3 mirror(vec3 p, vec3 r, float soft) {
        vec3 c = mix(vec3(0.10, 0.06, 0.04), vec3(0.42, 0.33, 0.22), smoothstep(-0.35, 0.15, r.y)); c = mix(c, vec3(0.26, 0.16, 0.09), smoothstep(0.35, 0.8, r.y));
        float w = 0.0;
        if (r.z < -0.02) { vec3 q = p + r * (p.z / -r.z); w = within(13.6, 16.0, q.x, soft) * within(1.1, 2.2, q.y, soft); }
        if (r.x > 0.02) { vec3 q = p + r * ((18.0 - p.x) / r.x); w += within(1.0, 2.6, q.z, soft) * within(1.1, 2.2, q.y, soft); }
        return mix(c, vec3(0.55, 0.78, 1.2) * dayPane, min(w, 1.0));
      }`).replace('#include <color_fragment>', `#include <color_fragment>
      vec4 e = vLight * vLight * ${RANGE.toFixed(1)}; ${DAY.add} vec3 lit = painted(e.rgb + e.a * flicker * vec3(1.0, 0.45, 0.17), 0.5);
      if (relief > 0.5) {
        vec3 flat_ = normalize(vOut) * (gl_FrontFacing ? 1.0 : -1.0), n = flat_, eye = normalize(cameraPosition - vAt);
        ${k.deep ? `{ vec2 du = dFdx(vMapUv), dv = dFdy(vMapUv); float h = sampledDiffuseColor.a, hx = texture2D(map, vMapUv + du).a - h, hy = texture2D(map, vMapUv + dv).a - h;
          vec3 px = dFdx(vAt), py = dFdy(vAt), a = cross(py, flat_), b = cross(flat_, px); float det = dot(px, a);
          n = normalize(abs(det) * flat_ - sign(det) * ${k.deep.toFixed(5)} * (hx * a + hy * b)); }` : ''}
        float even = 0.22, bent = 0.22, all = 0.0; vec3 glint = vec3(0.0);
        for (int i = 0; i < ${spots.length}; i++) {
          vec3 d = spots[i].xyz - vAt; float r2 = dot(d, d), w = spots[i].w / (r2 + 0.25); d /= sqrt(r2);
          float f = max(0.0, dot(flat_, d)); all += w * f; even += w * f; bent += w * max(0.0, dot(n, d));
          glint += w * step(0.0, dot(flat_, d)) * pow(max(0.0, dot(n, normalize(d + eye))), ${k.sharp.toFixed(1)}) * vec3(${LAMP.join(', ')});
        }
        lit *= clamp(bent / even, 0.35, 1.8);
        float seen = clamp(e.g / (all * ${LAMP[1]} + 0.05), 0.0, 1.0), level = min(1.0, dot(lit, vec3(0.33)) * 0.9 + 0.06);
        vec3 back = mirror(vAt, reflect(-eye, n), ${(6 / k.sharp + 0.02).toFixed(3)}) * level;
        float edge = pow(1.0 - max(0.0, dot(n, eye)), 5.0);
        ${k.metal ? 'vec3 own = diffuseColor.rgb; diffuseColor.rgb = own * lit * 0.22 + own * (back * 2.2 + glint * seen * 3.0) * (1.0 + edge);'
      : `diffuseColor.rgb = diffuseColor.rgb * lit + (back * (${(k.shine).toFixed(3)} + ${(k.shine * 3.5).toFixed(3)} * edge) * 1.6 + glint * seen * ${(k.shine * k.sharp / 40 + k.shine).toFixed(3)});`}
      } else diffuseColor.rgb *= lit;`);
  };
  made.set(name, m); return m;
}
