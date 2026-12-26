// 照在每個人身上的光：多亮、什麼顏色、從哪一邊來。
// The light around a person: how much of it there is, its colour, and what comes from which side.
// So the side towards the fire turns warm, the one towards a window cool, and against the light a rim shows.
//
//   measure(tracer, p, felt)   what reaches p. felt: from createFelt()
//   tone(felt, own, keep, low) the one colour that a whole figure is drawn in
//   lean(sun, felt, k)         hands the sides over to the figure whose shade follows `sun`. k: how far to go, 1 at once
//   bathe(shader, sun)         makes a material of that figure use them, ink(shader, sun) its outline. Call it last in onBeforeCompile
//
// Everything is worked out for one point of the body a few times a second, and the materials only add it up. So it costs next to nothing.
import * as THREE from 'three';
import { sources, flame, FIRE } from './light.js';
import { feel as feelSky } from './sky/sky.js';
import { roomAt } from './world.js';

// Change these to taste. SIDES: how different the sides are, 0 to 1. RIM: how bright the edge gets against the light. LINE: how much light the outline takes.
// STEPS: from how much light on a side becomes brighter, and by how much. DARK: how much darker the side without light is. EDGE: how soft the steps are.
// FLOOR: the part of the light that the floor gives back from below, warm from wood and pale from snow.
export const SIDES = 0.8, RIM = 1.1, LINE = 2.2, STEPS = [[-0.18, 0.28], [0.14, 0.26], [0.44, 0.26]], DARK = 0.34, EDGE = 0.035, FLOOR = { wood: [0.34, 0.24, 0.16], snow: [0.5, 0.52, 0.58] };
const SKY = [0.22, 0.3, 0.46], MOST = 0.85, way = new THREE.Vector3(), all = new THREE.Color();

// sum: the light from all round. dir: where most of it comes from. side: for red, green and blue, which way it leans and how much.
export const createFelt = () => ({ sum: new THREE.Color(), dir: new THREE.Vector3(0, 1, 0), side: [0, 1, 2].map(() => new THREE.Vector3()) });

// base: the light that is everywhere. up: how far it comes from above.
export function measure(tracer, p, felt, { base = [0.05, 0.05, 0.06], up = 0.05 } = {}) {
  const outside = ['forest', 'petyard'].includes(roomAt(...p).id); if (outside) base = SKY;
  const { sum, dir, side } = felt; sum.setRGB(...base); dir.set(0, up, 0); for (const s of side) s.set(0, 0, 0);
  const add = (e, c) => { sum.r += e * c[0]; sum.g += e * c[1]; sum.b += e * c[2]; dir.addScaledVector(way, e); for (let k = 0; k < 3; k++) side[k].addScaledVector(way, e * c[k]); };
  const one = (s, c) => { const e = tracer.lamp(p, null, s); if (e) { way.set(s.x - p[0], s.y - p[1], s.z - p[2]).normalize(); add(e, c); } };
  for (const s of sources) one(s, s.c); one(flame, FIRE);
  feelSky(tracer, p, sum, dir, side);
  const floor = FLOOR[outside ? 'snow' : 'wood'], c = [sum.r, sum.g, sum.b];
  for (let k = 0; k < 3; k++) { side[k].y -= c[k] * floor[k]; side[k].divideScalar(Math.max(0.02, c[k])); const l = side[k].length(); if (l > MOST) side[k].multiplyScalar(MOST / l); }
  dir.normalize(); return felt;
}
export const grey = c => Math.max(0.02, c.r * 0.3 + c.g * 0.59 + c.b * 0.11);
// own: the colour of their light when nothing pulls at it. keep: how much of that stays, 0 to 1. low, gain: how bright they are in the dark, and how fast that grows.
export function tone(sum, own, keep, low, gain, most = 1, to = all) { const g = grey(sum); return to.copy(sum).multiplyScalar(1 / g).lerp(own, keep).multiplyScalar(Math.min(most, low + gain * g)); }

const sides = sun => sun.side ??= { value: new THREE.Matrix3().set(0, 0, 0, 0, 0, 0, 0, 0, 0) };
export function lean(sun, { side }, k = 1) {
  if (!side) return; const [r, g, b] = side, e = sides(sun).value.elements, put = (i, v) => { e[i] += (v - e[i]) * k; };      // one row for each colour, so that side * N asks all three at once
  [r, g, b].forEach((v, row) => { put(row, v.x); put(row + 3, v.y); put(row + 6, v.z); });
}
// The shader has N, the way the surface faces, and vE, the way to the eye, unless rim is false.
// The light is laid on like paint: how bright a side is goes in steps with a short edge between them, and only its colour changes softly.
// face: no steps and less difference, so that no blot falls on a face, or on Lumo, who is as round as one.
export function bathe(s, sun, { rim = true, face = false } = {}) {
  s.uniforms.side = sides(sun); s.uniforms.plainly = { value: face ? 1 : 0 };
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform mat3 side; uniform float plainly;')
    .replace('#include <opaque_fragment>', `{ vec3 g = side * N; float l = dot(g, vec3(0.3, 0.59, 0.11)), step3 = ${STEPS.map(([at, by]) => `${by.toFixed(2)} * smoothstep(${(at - EDGE).toFixed(3)}, ${(at + EDGE).toFixed(3)}, l)`).join(' + ')} - ${DARK.toFixed(2)};
  g = mix(step3, l * 0.6, plainly) + (g - l) * mix(1.0, 0.5, plainly); outgoingLight *= 1.0 + ${SIDES.toFixed(2)} * g;` + (rim ? `
  vec3 eye = normalize(vE); float edge = 1.0 - abs(dot(N, eye)); outgoingLight += (outgoingLight + 0.04 * diffuse) * max(side * (0.6 * N - eye), 0.0) * smoothstep(0.62, 0.74, edge) * ${RIM.toFixed(2)};` : '') + ' }\n#include <opaque_fragment>');
}
// The drawn outline keeps its colour and takes a little of the light too: lighter and warmer towards the fire, darker on the other side.
export function ink(s, sun) {
  s.uniforms.side = sides(sun);
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat3 side; varying vec3 vInk;')
    .replace('#include <project_vertex>', `#include <project_vertex>\n{ vec3 g = side * inverseTransformDirection(transformedNormal, viewMatrix); vInk = 1.0 + ${LINE.toFixed(2)} * max(g, 0.0) + 0.6 * min(g, 0.0); }`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vInk;').replace('#include <opaque_fragment>', 'outgoingLight *= vInk;\n#include <opaque_fragment>');
}
// How wide a line is drawn at this distance: finer close by, a little wider far away, so that it neither gets heavy nor disappears.
export const REACH = 'clamp(length((modelViewMatrix * vec4(position, 1.0)).xyz) / projectionMatrix[1][1] * 0.98, 0.45, 1.6)';
