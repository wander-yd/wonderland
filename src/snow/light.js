// 雪球和雪屋受多少光：直接讀腳下那片雪算好的光，所以傍晚、中午、開關燈時顏色都和雪地一樣。
// The light on anything made of snow. It is read from the baked light of the ground right there (and what the time of day adds), and then only shaped:
// brighter towards the sky and the nearest lamp, blue and dark underneath. So snow on snow matches at any hour, and nothing has to be baked.
//
//   const light = createSnowLight(group, land)    group: the drawn house. land: which corners of its snow are the ground (house.js)
//   light.at(x, z)       { key, base: [r, g, b, fire], day: [sky, morning, noon], lamp: [x, z] }    base and day as amounts, lamp: which way it gets lighter, 0 to 1 long
//   light.lay(geometry, matrix, at, near)    writes the attributes `light` and `day` of a mesh. here may also be a function of x and z. near(x, y, z, i): what stands close leaves of the sky, 0 to 1. sunny(x, y, z, i, sun): and of the sun, which stands that way
//   createSnowMaterial()       the snow itself. Corners need position, normal, color, light, day and grain (0 smooth, 1 rough)
import * as THREE from 'three';
import { lit } from '../materials.js';
import { RANGE } from '../light.js';
import { SUNS, FULL } from '../sky/sun.js';
import { landAt } from '../house.js';
import { clamp } from '../maths.js';

// 可以改：UNDER 是雪球底下還剩多少光，SIDE 是朝着燈的一面亮多少。COOL 是背光的雪偏什麼顏色（紅、綠、藍）。
const UNDER = 0.30, SIDE = 0.75, COOL = [0.80, 0.92, 1.12];
// 可以改：雪的顆粒。GRAIN 是多明顯，FINE 是每公尺幾粒。
const GRAIN = 0.20, FINE = 34;
export const SNOW = [0.80, 0.85, 0.92];

const glowing = { value: 0 };
export function createSnowLight(group, land) {
  const mesh = group.children.find(m => m.name === 'snow'), read = (name, v, k) => { const a = mesh.geometry.attributes[name]; return a ? (a.array[(land + v) * 4 + k] / 255) ** 2 : 0; };
  const amount = (corners, k) => corners.reduce((sum, [v, w]) => sum + w * read('light', v, k), 0) * RANGE, daily = (corners, k) => corners.reduce((sum, [v, w]) => sum + w * read('day', v, k), 0) * FULL;
  const p = new THREE.Vector3(), n = new THREE.Vector3(), turned = new THREE.Matrix3(), root = v => Math.round(255 * Math.sqrt(clamp(v)));
  const it = {
    fire: glowing,                                                       // how high the fire in the snow house burns now, for the `glow` of the corners round it
    at(x, z) {
      const c = landAt(x, z), base = [0, 1, 2, 3].map(k => amount(c, k)), day = [0, 1, 2].map(k => daily(c, k)), lum = (x, z) => { const c = landAt(x, z); return amount(c, 0) + amount(c, 3); }, far = 0.7, one = Math.max(0.02, base[0] + base[3]);
      const gx = (lum(x + far, z) - lum(x - far, z)) / one, gz = (lum(x, z + far) - lum(x, z - far)) / one, g = Math.hypot(gx, gz), k = g > 1e-4 ? Math.min(1, g * 1.6) / g : 0;
      return { base, day, lamp: [gx * k, gz * k], key: [...base, ...day].map(v => v.toFixed(3)).join() };
    },
    lay(g, matrix, here, near = null, sunny = null) {
      const { position, normal, light, day: days } = g.attributes; turned.getNormalMatrix(matrix);
      for (let i = 0; i < position.count; i++) {
        p.fromBufferAttribute(position, i).applyMatrix4(matrix); n.fromBufferAttribute(normal, i).applyMatrix3(turned).normalize();
        const { base, day, lamp } = typeof here === 'function' ? here(p.x, p.z) : here;
        const up = UNDER + (1 - UNDER) * (0.5 + 0.5 * n.y) ** 0.85, open = near ? near(p.x, p.y, p.z, i) : 1, side = 1 + SIDE * (n.x * lamp[0] + n.z * lamp[1]), dark = 1 - up * open;
        for (let k = 0; k < 3; k++) light.array[i * 4 + k] = root(base[k] * up * open * Math.max(0.25, side) * (1 + (COOL[k] - 1) * dark) / RANGE); light.array[i * 4 + 3] = root(base[3] * open * Math.max(0, 0.5 + 0.5 * side - 0.5 * n.y * n.y) / RANGE);
        days.array[i * 4] = root(day[0] * up * open / FULL); ['morning', 'noon'].forEach((t, k) => { const s = SUNS[t]; days.array[i * 4 + k + 1] = root(day[k + 1] * clamp((n.x * s[0] + n.y * s[1] + n.z * s[2]) / s[1], 0, sunny ? 1.08 : 1.7) * (sunny ? 0.92 * sunny(p.x, p.y, p.z, i, s) : open) / FULL); });
      }
      light.needsUpdate = days.needsUpdate = true;
    },
    // Gives a mesh the attributes that lay() fills.
    ready(g) { const count = g.attributes.position.count; for (const name of ['light', 'day']) g.setAttribute(name, new THREE.BufferAttribute(new Uint8Array(count * 4), 4, true)); return g; },
  };
  return it;
}

// Firelight on blue snow would pass through violet on its way to orange: so the snow first turns grey where the fire gives a part of the light, and then warm. By day it gives next to nothing.
export function createSnowMaterial() {
  const m = lit(new THREE.MeshBasicMaterial({ vertexColors: true }), RANGE), first = m.onBeforeCompile;
  m.onBeforeCompile = s => {
    first(s); s.uniforms.fire = glowing;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float grain, glow; varying float vGlow; varying vec3 vGrit, vFrom; varying float vGrain;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGrain = grain; vGlow = glow; vGrit = position * length(modelMatrix[0].xyz); vFrom = normalize(vec3(0.45, 0.75, 0.3) * mat3(modelMatrix));');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vGrit, vFrom; varying float vGrain, vGlow; uniform float fire;
float grit1(vec3 p) { p = fract(p * 0.3183099 + 0.1) * 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float grit(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(grit1(i), grit1(i + vec3(1, 0, 0)), f.x), mix(grit1(i + vec3(0, 1, 0)), grit1(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(grit1(i + vec3(0, 0, 1)), grit1(i + vec3(1, 0, 1)), f.x), mix(grit1(i + vec3(0, 1, 1)), grit1(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float grits(vec3 p) { return grit(p) + 0.5 * grit(p * 2.3); }`)
      .replace('e.rgb += e.a * flicker', `{ float g = vGlow * fire, own = dot(e.rgb, vec3(0.25, 0.6, 0.15)), part = g / (g + own + 0.001), w = smoothstep(0.12, 0.70, part); e.rgb = mix(e.rgb, own * vec3(0.92, 1.03, 0.98), smoothstep(0.0, 0.35, part)) + g * mix(vec3(0.58, 0.74, 0.66), vec3(1.0, 0.64, 0.29), w); } { vec3 q = vGrit * ${FINE.toFixed(1)}; float seen = vGrain * (1.0 - smoothstep(0.4, 1.2, fwidth(q.x) + fwidth(q.y) + fwidth(q.z))); if (seen > 0.01) e.rgb *= max(0.3, 1.0 + ${GRAIN.toFixed(2)} * seen * (grits(q) - grits(q + vFrom * 0.55))); }
e.rgb += e.a * flicker`);
  };
  return m;
}
