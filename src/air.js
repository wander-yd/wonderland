// 空氣裏的光：畫風是油畫筆觸時，火、燈和窗旁邊的一點光暈。
// Dust and smoke in the big room catch the light of the fire, two lamps and, seen from inside, the window. How much the eye sees between itself and a wall is
// worked out exactly, so it takes no steps and no second picture. The fourth number is how strong each one is.
// The brush only (painted.js).
//   air.lamp(switch, on), air.detail(wanted), air.uniforms(shader), air.fragment
import * as THREE from 'three';
import { lamps, fire, FLOOR_Y } from './layout.js';

const vec = c => `vec3(${c.map(v => v.toFixed(3)).join(', ')})`;
// 可以改：光暈的強度（最後一個數字）和顏色。
const hall = lamps.filter(l => l.f === 0 && ['living', 'living-floor'].includes(l.s)).slice(0, 2);
const GLOW = [{ at: [fire.at[0] + 0.2, 0.75, fire.at[2]], k: 0.016, c: [1, 0.42, 0.13] }, ...hall.map(l => ({ s: l.s, at: [l.at[0], l.at[1] + FLOOR_Y[l.f], l.at[2]], k: 0.006, c: [1, 0.74, 0.46] })), { at: [9.6, 1.6, 12.4], k: 0.009, c: [0.42, 0.56, 1] }];
const spots = GLOW.map(g => new THREE.Vector4(...g.at, g.k)), on = { value: 1 };
export const air = {
  // A lamp that is off lights nothing.
  lamp(s, lit) { GLOW.forEach((g, i) => { if (g.s === s) spots[i].w = lit ? g.k : 0; }); },
  detail(wanted) { on.value = wanted ? 1 : 0; },
  uniforms(s) { s.uniforms.airAt = { value: spots }; s.uniforms.airOn = on; },
  // Needs vAt, the place in the house, and flicker and dayPane.
  fragment: `uniform vec4 airAt[${GLOW.length}]; uniform float airOn;
float air(vec3 d, float n, vec4 q) { vec3 o = cameraPosition - q.xyz; float b = dot(o, d), c = sqrt(max(0.05, dot(o, o) - b * b)); return q.w * (atan((n + b) / c) - atan(b / c)) / c; }
vec3 hazy(vec3 p) { if (airOn < 0.5) return vec3(0.0); vec3 d = p - cameraPosition; float n = max(length(d), 0.001); d /= n;
  return ${GLOW.map((g, i) => `air(d, n, airAt[${i}]) * ${vec(g.c)}${i === 0 ? ' * flicker' : i === GLOW.length - 1 ? ' * dayPane * step(cameraPosition.z, 12.0)' : ''}`).join(' + ')}; }
`,
};
