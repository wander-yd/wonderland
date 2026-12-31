// 照在每個人身上的光：多亮、什麼顏色、從哪一邊來。
// The light around a person: how much of it there is, its colour, and what comes from which side.
// So the side towards the fire turns warm, the one towards a window cool, and against the light a rim shows.
//
//   createFelt()               what a person feels of the light. In the house src/felt.js fills it in; another place can do that its own way
//   tone(felt, own, keep, low) the one colour that a whole figure is drawn in
//   lean(sun, felt, k)         hands the sides over to the figure whose shade follows `sun`. k: how far to go, 1 at once
//   bathe(shader, sun)         makes a material of that figure use them, ink(shader, sun) its outline. Call it last in onBeforeCompile
//   resting(sun)               what somebody has on them while they sit and their arms lie on them: { flat, dark, limbs } (src/people/seated/)
//
// Everything is worked out for one point of the body a few times a second, and the materials only add it up. So it costs next to nothing.
import * as THREE from 'three';
import { shades } from './painted.js';

// Change these to taste. SIDES: how different the sides are, 0 to 1. RIM: how bright the edge gets against the light. LINE: how much light the outline takes.
// STEPS: from how much light on a side becomes brighter, and by how much. DARK: how much darker the side without light is. EDGE: how soft the steps are.
export const SIDES = 0.8, RIM = 1.1, LINE = 2.2, STEPS = [[-0.18, 0.28], [0.14, 0.26], [0.44, 0.26]], DARK = 0.34, EDGE = 0.035;
// 可以改：SHADE 是手和前臂下面那塊柔和陰影的顏色（紅、綠、藍，1 是不變）。有多深寫在 src/people/seated/shade.js。
export const LIMBS = 6, SHADE = [0.72, 0.58, 0.60];
const all = new THREE.Color();

// sum: the light from all round. dir: where most of it comes from. side: for red, green and blue, which way it leans and how much.
export const createFelt = () => ({ sum: new THREE.Color(), dir: new THREE.Vector3(0, 1, 0), side: [0, 1, 2].map(() => new THREE.Vector3()) });

export const grey = c => Math.max(0.02, c.r * 0.3 + c.g * 0.59 + c.b * 0.11);
// own: the colour of their light when nothing pulls at it. keep: how much of that stays, 0 to 1. low, gain: how bright they are in the dark, and how fast that grows.
export function tone(sum, own, keep, low, gain, most = 1, to = all) { const g = grey(sum); return to.copy(sum).multiplyScalar(1 / g).lerp(own, keep).multiplyScalar(Math.min(most, low + gain * g)); }

// What rests on a body: flat, how much the attribute `pressed` counts, which moves cloth and palms out of what they lie on (seated/pressed.js; PRESSED: how far 1 is, in metres). A shape without it stays as it is.
// limbs: six round sticks, two forearms, two palms, two sets of fingers, each from limbs[2 i] to limbs[2 i + 1], w: how thick. dark: how much shade they give, 0 none. A surface that looks away from a stick, as the limb's own does, gets none.
export const PRESSED = 0.1, resting = sun => sun.resting ??= { flat: { value: 0 }, dark: { value: 0 }, limbs: { value: Array.from({ length: LIMBS * 2 }, () => new THREE.Vector4(0, -99, 0, 0)) } };
const pressed = (s, sun) => { s.uniforms.restFlat = resting(sun).flat; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 pressed; uniform float restFlat;').replace('#include <skinning_vertex>', `transformed += pressed.xyz * (${PRESSED.toFixed(3)} * restFlat);\n#include <skinning_vertex>`); };
const UNDER = `uniform vec4 restLimbs[${LIMBS * 2}]; uniform float restDark; varying vec3 vPlace;
float underLimbs(vec3 p, vec3 n) { float o = 0.0; for (int i = 0; i < ${LIMBS}; i++) { vec4 a = restLimbs[2 * i], b = restLimbs[2 * i + 1]; vec3 ba = b.xyz - a.xyz, pa = p - a.xyz; float h = clamp(dot(ba, pa) / max(dot(ba, ba), 1e-6), 0.0, 1.0), r = mix(a.w, b.w, h); vec3 d = ba * h - pa; float l2 = dot(d, d);
  if (l2 > r * r * 16.0 || r <= 0.0) continue; float l = sqrt(l2), f = max(0.0, dot(d, n) / l) * min(1.0, r * r / l2) * smoothstep(4.0, 2.0, l / r); o = o + f - o * f; } return smoothstep(0.08, 0.75, o); }`;
const sides = sun => sun.side ??= { value: new THREE.Matrix3().set(0, 0, 0, 0, 0, 0, 0, 0, 0) };
export function lean(sun, { side }, k = 1) {
  if (!side) return; const [r, g, b] = side, e = sides(sun).value.elements, put = (i, v) => { e[i] += (v - e[i]) * k; };      // one row for each colour, so that side * N asks all three at once
  [r, g, b].forEach((v, row) => { put(row, v.x); put(row + 3, v.y); put(row + 6, v.z); });
}
// The shader has N, the way the surface faces, and vE, the way to the eye, unless rim is false.
// The light is laid on like paint: how bright a side is goes in steps with a short edge between them, and only its colour changes softly.
// face: no steps and less difference, so that no blot falls on a face, or on Lumo, who is as round as one.
// rests: a person, on whom arms can lie.
// more: what a place wants to add to every figure, such as the shade of trees outdoors. Nothing in the house.
export const more = { add: null };
export function bathe(s, sun, { rim = true, face = false, rests = false } = {}) {
  s.uniforms.side = sides(sun); s.uniforms.plainly = { value: face ? 1 : 0 };
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform mat3 side; uniform float plainly;')
    .replace('#include <opaque_fragment>', `{ vec3 g = side * N; float l = dot(g, vec3(0.3, 0.59, 0.11)), step3 = ${STEPS.map(([at, by]) => `${by.toFixed(2)} * smoothstep(${(at - EDGE).toFixed(3)}, ${(at + EDGE).toFixed(3)}, l)`).join(' + ')} - ${DARK.toFixed(2)};
  g = mix(step3, l * 0.6, plainly) + (g - l) * mix(1.0, 0.5, plainly); outgoingLight *= (1.0 + ${SIDES.toFixed(2)} * g) * ${shades('l', 'plainly')};` + (rim ? `
  vec3 eye = normalize(vE); float edge = 1.0 - abs(dot(N, eye)); outgoingLight += (outgoingLight + 0.04 * diffuse) * max(side * (0.6 * N - eye), 0.0) * smoothstep(0.62, 0.74, edge) * ${RIM.toFixed(2)};` : '') + ' }\n#include <opaque_fragment>');
  if (rests) {
    const { dark, limbs } = resting(sun); pressed(s, sun); s.uniforms.restDark = dark; s.uniforms.restLimbs = limbs; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPlace;').replace('#include <project_vertex>', '#include <project_vertex>\nvPlace = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + UNDER).replace('#include <opaque_fragment>', `if (restDark > 0.0) outgoingLight *= mix(vec3(1.0), vec3(${SHADE.map(v => v.toFixed(2)).join(', ')}), restDark * underLimbs(vPlace, N));\n#include <opaque_fragment>`);
  }
  more.add?.(s);
}
// The drawn outline keeps its colour and takes a little of the light too: lighter and warmer towards the fire, darker on the other side.
export function ink(s, sun, { rests = false } = {}) {
  s.uniforms.side = sides(sun); if (rests) pressed(s, sun);
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat3 side; varying vec3 vInk;')
    .replace('#include <project_vertex>', `#include <project_vertex>\n{ vec3 g = side * inverseTransformDirection(transformedNormal, viewMatrix); vInk = 1.0 + ${LINE.toFixed(2)} * max(g, 0.0) + 0.6 * min(g, 0.0); }`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vInk;').replace('#include <opaque_fragment>', 'outgoingLight *= vInk;\n#include <opaque_fragment>');
}
// How wide a line is drawn at this distance: finer close by, a little wider far away, so that it neither gets heavy nor disappears.
export const REACH = 'clamp(length((modelViewMatrix * vec4(position, 1.0)).xyz) / projectionMatrix[1][1] * 0.98, 0.45, 1.6)';
