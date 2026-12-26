// The light around a person: how much of it there is, its colour, and what comes from which side.
// So the side towards the fire turns warm, the one towards a window cool, and against the light a rim shows.
//
//   measure(tracer, p, felt)   what reaches p. felt: from createFelt()
//   tone(felt, own, keep, low) the one colour that a whole figure is drawn in
//   lean(sun, felt, k)         hands the sides over to the figure whose shade follows `sun`. k: how far to go, 1 at once
//   bathe(shader, sun)         makes a material of that figure use them. Call it last in onBeforeCompile
//
// Everything is worked out for one point of the body a few times a second, and the materials only add it up. So it costs next to nothing.
import * as THREE from 'three';
import { sources, flame, FIRE } from './light.js';
import { feel as feelSky } from './sky/sky.js';
import { roomAt } from './world.js';

// Change these to taste. SIDES: how different the sides are, 0 to 1. AWAY: how much of that the dark side gets, so that faces stay readable. RIM: how bright the edge gets against the light.
// FLOOR: the part of the light that the floor gives back from below, warm from wood and pale from snow.
export const SIDES = 0.75, AWAY = 0.7, RIM = 1.1, FLOOR = { wood: [0.34, 0.24, 0.16], snow: [0.5, 0.52, 0.58] };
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
export function bathe(s, sun, rim = true) {
  s.uniforms.side = sides(sun);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform mat3 side;')
    .replace('#include <opaque_fragment>', `{ vec3 g = side * N; outgoingLight *= 1.0 + ${SIDES.toFixed(2)} * (max(g, 0.0) + ${AWAY.toFixed(2)} * min(g, 0.0));` + (rim ? `
  vec3 eye = normalize(vE); float edge = 1.0 - abs(dot(N, eye)); outgoingLight += (outgoingLight + 0.04 * diffuse) * max(side * (0.6 * N - eye), 0.0) * smoothstep(0.55, 0.80, edge) * ${RIM.toFixed(2)};` : '') + ' }\n#include <opaque_fragment>');
}
