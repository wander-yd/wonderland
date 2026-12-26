// How the kitchen's surfaces look up close. The brightness still comes from the baked
// light; this adds the grain, joints and weave as real relief, and a soft shine that
// mirrors the lamps and the two windows. No image files: every texture is painted here.
import * as THREE from 'three';
import { noise, fine, cell, clock, later } from '../materials.js';
import { RANGE, LAMP } from '../light.js';
import { lamps, FLOOR_Y } from '../layout.js';

// 0 at a, 1 at b, smooth between; a may be the larger
const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const warm = (v, w) => [v * (1 + w), v, v * (1 - w)];

// Each painter returns [red, green, blue, height], 0 to 1, and repeats seamlessly.
function wood(u, v) {
  const t = v * 11 + 0.9 * Math.sin(Math.PI * 2 * (u + noise(u, v, 1, 4, 5))) * noise(u, v, 1, 3, 6) + 0.35 * fine(u, v, 3, 9, 8), saw = t - Math.floor(t), ring = saw * saw * step(1, 0.86, saw) * (0.4 + 0.6 * noise(u, v, 2, 7, 2));
  const streak = fine(u, v, 3, 64, 3), pore = step(0.78, 0.95, noise(u, v, 22, 256, 7)) * (0.3 + 0.5 * saw);
  return [...warm(0.93 - 0.26 * ring + 0.24 * (streak - 0.5) - 0.14 * pore + 0.12 * (noise(u, v, 1, 5, 11) - 0.5), 0.03 * ring), 0.8 - 0.3 * ring - 0.45 * pore];
}
function marble(u, v) {
  const a = u + 0.13 * (fine(u, v, 3, 3, 1) - 0.5), b = v + 0.13 * (fine(u, v, 3, 3, 9) - 0.5), line = (n, k, w) => Math.max(0, 1 - Math.abs(fine(a, b, n, n + 1, k) - 0.5) * w);
  const vein = line(2, 7, 26) ** 2 * 0.24 * noise(u, v, 5, 5, 3) + line(5, 12, 20) ** 2 * 0.1 * noise(u, v, 4, 4, 6);
  return [...warm(0.97 - vein - 0.07 * fine(u, v, 4, 4, 15), 0.012 - vein * 0.05), 1];
}
function floorTile(u, v) {
  const x = u * 4, y = v * 4, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, id = cell(i * 5 + j * 11 + 2), rough = fine(u, v, 22, 22, 3);
  const e = Math.min(a, 1 - a, b, 1 - b) + 0.012 * (noise(u, v, 40, 40, 5) - 0.5), on = step(0.014, 0.032, e), pit = step(0.74, 0.86, noise(u, v, 70, 70, 6)) * 0.5;
  const c = warm((0.8 + 0.2 * (id - 0.5) + 0.26 * (rough - 0.5) - 0.12 * pit) * (0.86 + 0.14 * step(0.02, 0.09, e)), 0.05 * (cell(i * 7 + j * 3 + 40) - 0.4));
  return [...c.map((q, k) => q * on + [0.5, 0.47, 0.43][k] * (1 - on) * (0.85 + 0.3 * rough)), on * (0.62 + 0.3 * step(0.02, 0.12, e) + 0.12 * (rough - 0.5) - 0.2 * pit)];
}
function wallTile(u, v) {                                   // hand-made and glazed, no two quite level
  const y = v * 8, j = Math.floor(y), x = u * 4 + (j % 2) * 0.5, i = Math.floor(x) % 4, a = x - Math.floor(x), b = y - j, k = i * 13 + j * 29;
  const e = Math.min(Math.min(a, 1 - a) * 2, b, 1 - b) + 0.03 * (noise(u, v, 30, 30, 4) - 0.5), on = step(0.035, 0.09, e), tone = 0.9 + 0.12 * (cell(k + 9) - 0.5) + 0.06 * (fine(u, v, 9, 9, 2) - 0.5);
  return [...warm(tone * on + 0.74 * (1 - on), 0.015 + 0.03 * (cell(k + 77) - 0.5)), on * (0.55 + 0.25 * step(0.05, 0.2, e) + 0.22 * (cell(k + 200) - 0.5) * (a - 0.5) + 0.16 * (cell(k + 300) - 0.5) * (b - 0.5) + 0.08 * noise(u, v, 11, 11, 8))];
}
function cloth(u, v) {                                      // over one thread, under the next
  const x = u * 24, y = v * 24, i = Math.floor(x), j = Math.floor(y), a = Math.sin((x - i) * Math.PI), b = Math.sin((y - j) * Math.PI), over = (i + j) % 2, h = over ? a * (0.45 + 0.55 * b) : b * (0.45 + 0.55 * a);
  return [...warm(0.66 + 0.32 * h + 0.1 * (cell(over ? i * 3 + 7 : j * 5 + 90) - 0.5), 0), h];
}
const SKIN = {   // metres per repeat, depth of the relief in metres, shine, sharpness of the shine, metal?
  'k-wood': { paint: wood, size: 1, px: [512, 1024], deep: 0.0009, shine: 0.03, sharp: 38 },
  'k-marble': { paint: marble, size: 1.7, px: [512, 512], shine: 0.09, sharp: 260 },
  'k-floor': { paint: floorTile, size: 1.2, px: [512, 512], deep: 0.004, shine: 0.045, sharp: 46 },
  'k-glaze': { paint: wallTile, size: 0.6, px: [512, 512], deep: 0.0035, shine: 0.1, sharp: 200 },
  'k-cloth': { paint: cloth, size: 0.09, px: [256, 256], deep: 0.0011, shine: 0.0, sharp: 8 },
  'k-enamel': { shine: 0.08, sharp: 240 }, 'k-clay': { shine: 0.035, sharp: 40 }, 'k-iron': { shine: 0.03, sharp: 26 }, 'k-metal': { shine: 1, sharp: 110, metal: true },
};
export const isSkin = name => name in SKIN;
export const relief = { value: 1 };

const near = lamps.filter(l => l.f === 0 && l.at[0] > 12 && l.at[2] < 8).slice(0, 4);
export const spots = near.map(l => new THREE.Vector4(l.at[0], l.at[1] + FLOOR_Y[l.f], l.at[2], l.p));

// Nothing shines in a lamp that is off.
export const glint = (s, on) => near.forEach((l, i) => { if (l.s === s) spots[i].w = on ? l.p : 0; });
function texture({ paint, px: [w, h], size }, sharp) {
  const fill = (w, h) => { const d = new Uint8Array(w * h * 4); for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++) for (const c of paint((x + 0.5) / w, (y + 0.5) / h)) d[i++] = 255 * Math.min(1, Math.max(0, c)); return { data: d, width: w, height: h }; };
  const t = new THREE.DataTexture(null, 16, 16); t.image = fill(16, 16);
  later(() => { t.dispose(); t.image = fill(w, h); t.needsUpdate = true; });
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.setScalar(1 / size); t.anisotropy = sharp;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

const made = new Map();
export function skin(name, sharp) {
  if (made.has(name)) return made.get(name);
  const k = SKIN[name], m = new THREE.MeshBasicMaterial({ vertexColors: true, side: k.paint && name !== 'k-cloth' ? THREE.FrontSide : THREE.DoubleSide });
  if (k.paint) m.map = texture(k, sharp);
  m.customProgramCacheKey = () => name;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { flicker: clock.flicker, relief, spots: { value: spots } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 light; varying vec4 vLight; varying vec3 vAt, vOut;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLight = light; vAt = (modelMatrix * vec4(position, 1.0)).xyz; vOut = mat3(modelMatrix) * normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vLight; varying vec3 vAt, vOut; uniform float flicker, relief; uniform vec4 spots[${spots.length}];
      float within(float a, float b, float v, float s) { return smoothstep(a - s, a + s, v) * (1.0 - smoothstep(b - s, b + s, v)); }
      // What a shiny surface at p sees in direction r: floor, walls, ceiling and the two windows.
      vec3 mirror(vec3 p, vec3 r, float soft) {
        vec3 c = mix(vec3(0.10, 0.06, 0.04), vec3(0.42, 0.33, 0.22), smoothstep(-0.35, 0.15, r.y)); c = mix(c, vec3(0.26, 0.16, 0.09), smoothstep(0.35, 0.8, r.y));
        float w = 0.0;
        if (r.z < -0.02) { vec3 q = p + r * (p.z / -r.z); w = within(13.6, 16.0, q.x, soft) * within(1.1, 2.2, q.y, soft); }
        if (r.x > 0.02) { vec3 q = p + r * ((18.0 - p.x) / r.x); w += within(1.0, 2.6, q.z, soft) * within(1.1, 2.2, q.y, soft); }
        return mix(c, vec3(0.55, 0.78, 1.2), min(w, 1.0));
      }`).replace('#include <color_fragment>', `#include <color_fragment>
      vec4 e = vLight * vLight * ${RANGE.toFixed(1)}; vec3 lit = e.rgb + e.a * flicker * vec3(1.0, 0.45, 0.17);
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
