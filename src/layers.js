// 疊在一起的平面（地毯、畫、積雪）誰在上面，免得畫面閃爍。
// Surfaces that lie in the same plane, or nearly: snow on a rail, a rug on a floor, a board against a wall. The graphics chip can't tell which of
// the two is in front, so the picture would flicker there. Every surface that lies on another therefore has a layer, and is drawn as if it stood
// STEP further out for each one. Nothing really moves, so there are no cracks at the edges and the baked light stays right.
// tools/layers.mjs works out the layers and writes src/layers-data.js; it is part of "npm run bake". tests/layers.mjs checks that no two surfaces are left closer than STEP.
import { HUNG, MOST } from './veil.js';

export const STEP = 0.001;                                             // metres

// runs: [skip, how many vertices, layer, skip, how many, layer, …]. Gives four numbers for each vertex: which way it faces, and its layer.
// hung: { from, to }, the vertices of lamps on a cord, which draw in to a line when they are in the way (src/veil.js).
export function spread(runs, normals, hung = []) {
  const out = new Int8Array(normals.length / 3 * 4); let at = 0;
  for (let i = 0; i < runs.length; i += 3) { at += runs[i]; for (const end = at + runs[i + 1]; at < end; at++) { for (let k = 0; k < 3; k++) out[at * 4 + k] = Math.round(normals[at * 3 + k] * 127); out[at * 4 + 3] = runs[i + 2]; } }
  for (const { from, to } of hung) for (let v = from; v < to; v++) out[v * 4 + 3] += HUNG;
  return out;
}
export const veil = { value: new Float32Array(MOST * 3) };                  // x, z and how thin, for each lamp in the way

// The layer comes to the card as a share of 127: whole numbers as they are make Windows translate the program twice (src/bytes.js, halves). A shape without layers has 1 there.
const ON = 'float on = layer.w > 0.999 ? 1.0 : floor(layer.w * 127.0 + 0.5);';
// Teaches a material to draw layers. Moving a whole plane towards the eye by d, seen from h away, brings its depth nearer by d / (h - d);
// the little bit extra is for things far away, where the chip's depth is coarse.
export function layered(material) {
  const first = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.onBeforeCompile = function (s, r) {
    first?.call(this, s, r);
    s.uniforms.veil = veil;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 layer; uniform vec3 veil[${MOST}];`).replace('#include <project_vertex>', `${ON}
      if (on > ${HUNG / 2}.0) { on -= ${HUNG}.0; for (int i = 0; i < ${MOST}; i++) if (distance(position.xz, veil[i].xy) < 0.3) transformed.xz = mix(transformed.xz, veil[i].xy, veil[i].z); }
      #include <project_vertex>
      if (on != 0.0) { float h = -dot(normalize(mat3(modelViewMatrix) * layer.xyz), mvPosition.xyz), d = on * ${STEP}, side = h < 0.0 ? -1.0 : 1.0; h = side * max(abs(h), 0.02);
        gl_Position.z += projectionMatrix[3][2] * d / (h - d) - side * on * 5e-7 * gl_Position.w; }`);
  };
  material.customProgramCacheKey = () => key + ' layers'; return material;
}
