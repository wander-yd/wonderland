// 屋裏某個位置有多少光、什麼顏色、從哪邊來。照到人身上的樣子在 around.js。
// How much light reaches a spot in this house, its colour, and what comes from which side: from the lamps, the fire and the sky.
//   measure(tracer, p, felt)   what reaches p. felt: from createFelt() in around.js
import * as THREE from 'three';
import { sources, flame, camp, FIRE } from './light.js';
import { feel as feelSky } from './sky/sky.js';
import { roomAt } from './world.js';

// FLOOR: the part of the light that the floor gives back from below, warm from wood and pale from snow.
export const FLOOR = { wood: [0.34, 0.24, 0.16], snow: [0.5, 0.52, 0.58] };
const SKY = [0.22, 0.3, 0.46], MOST = 0.85, way = new THREE.Vector3();

// base: the light that is everywhere. up: how far it comes from above.
export function measure(tracer, p, felt, { base = [0.05, 0.05, 0.06], up = 0.05 } = {}) {
  const outside = ['forest', 'petyard'].includes(roomAt(...p).id); if (outside) base = SKY;
  const { sum, dir, side } = felt; sum.setRGB(...base); dir.set(0, up, 0); for (const s of side) s.set(0, 0, 0);
  const add = (e, c) => { sum.r += e * c[0]; sum.g += e * c[1]; sum.b += e * c[2]; dir.addScaledVector(way, e); for (let k = 0; k < 3; k++) side[k].addScaledVector(way, e * c[k]); };
  const one = (s, c) => { const e = tracer.lamp(p, null, s); if (e) { way.set(s.x - p[0], s.y - p[1], s.z - p[2]).normalize(); add(e, c); } };
  for (const s of sources) if (!s.near) one(s, s.c); one(flame, FIRE); if (camp.p > 0.01 && camp.sees(p)) one(camp, FIRE);
  feelSky(tracer, p, sum, dir, side);
  const floor = FLOOR[outside ? 'snow' : 'wood'], c = [sum.r, sum.g, sum.b];
  for (let k = 0; k < 3; k++) { side[k].y -= c[k] * floor[k]; side[k].divideScalar(Math.max(0.02, c[k])); const l = side[k].length(); if (l > MOST) side[k].multiplyScalar(MOST / l); }
  dir.normalize(); return felt;
}
