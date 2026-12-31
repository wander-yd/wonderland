// 人身上每一塊怎麼塗：亮面、暗面、邊緣一道暖光、一點亮光。布、皮膚、頭髮都從這裏開始。
// How a part of a figure is painted: flat, with one shaded side, a thin light along the upper edges and one highlight. Cloth, skin and hair all start from here, on the figures' own models (figure.js)
// and in the closet alike (src/wardrobe/closet.js); what they are made of comes on top (src/finish/finish.js).
// What makes one part unlike another are only numbers, and they stand beside the program (src/own.js): so all parts share a few.
//
//   toned(m, { sun, face, deep }, look)      makes the material m draw like that, and says what its program is. m.userData.own: its numbers
//     look: what the model's file asks for (figure.js), or a piece that was cut in code, which has an inside: { inner } is its colour, as a share of the light
//     deep: { value }, how much further off it is drawn than `push` says, in metres
//   WHITE                                    the picture of a part that has none, so that both kinds are one program
import * as THREE from 'three';
import { numbers } from '../own.js';
import { bathe } from '../around.js';

export const OWN = numbers('own', { tint: 3, edge: 1, rim: 3, soft: 1, inner: 3, lined: 1, push: 1, puff: 1, shine: 1, gloss: 1 }), INSIDE = `diffuseColor.rgb = diffuse * ${OWN.is.inner};`;
export const WHITE = new THREE.DataTexture(new Uint8Array(4).fill(255), 1, 1); WHITE.colorSpace = THREE.SRGBColorSpace; WHITE.needsUpdate = true;
const o = OWN.is, NONE = { value: 0 }, to = (v, n) => +v.toFixed(n);

// Drawn a little further off than it is, so that it never comes through what is worn over it.
export const push = far => `{ float far = ${far} + deep; if (far != 0.0) { vec4 at = projectionMatrix * vec4(mvPosition.xyz * (1.0 + far / length(mvPosition.xyz)), 1.0); gl_Position.z = at.z / at.w * gl_Position.w; } }`;

export function toned(m, { sun, face = false, deep = NONE }, { shade = [1, 1, 1], edge = 0, soft = 0.06, rim = [0, 0, 0], inner = null, push: far = 0, puff = 0, shine = 0, gloss = 0.8, cut = false }) {
  const own = m.userData.own = OWN.of({ tint: shade, edge: to(edge, 3), soft: to(edge + soft, 3), rim, inner: inner ?? [0, 0, 0], lined: inner ? 1 : 0, push: to(far, 4), puff: to(puff, 5), shine: to(shine, 1), gloss: shine ? to(gloss, 2) : 0 });
  m.map ??= WHITE;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { sun, deep, own });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vN, vE; uniform float deep; ${OWN.head}`).replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed += normal * ${o.puff};`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n${push(o.push)}\nvN = inverseTransformDirection(transformedNormal, viewMatrix); vE = normalize(cameraPosition - (modelMatrix * vec4(transformed, 1.0)).xyz);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vN, vE; uniform vec3 sun; ${OWN.head}`)
      .replace('#include <map_fragment>', '#include <map_fragment>' + (cut ? '\ndiffuseColor.a = clamp((diffuseColor.a - 0.45) / max(fwidth(diffuseColor.a), 0.0001) + 0.5, 0.0, 1.0);' : ''))
      .replace('#include <color_fragment>', `#include <color_fragment>
vec3 N = normalize(vN); bool inside = !gl_FrontFacing && ${o.lined} > 0.5; if (inside) ${INSIDE} else {
  if (!gl_FrontFacing) N = -N; diffuseColor.rgb *= mix(${o.tint}, vec3(1.0), smoothstep(${o.edge}, ${o.soft}, dot(N, sun)));
  if (dot(${o.rim}, vec3(1.0)) > 0.0) diffuseColor.rgb += ${o.rim} * smoothstep(0.02, 0.08, diffuseColor.r) * smoothstep(0.62, 0.80, 1.0 - abs(dot(N, normalize(vE)))) * smoothstep(-0.15, 0.45, N.y + 0.35 * dot(N, sun));      // a thin warm light along the upper edges
  if (${o.gloss} > 0.0) diffuseColor.rgb += (diffuseColor.rgb + 0.03) * smoothstep(0.35, 0.55, pow(max(dot(N, normalize(sun + vE)), 0.0), ${o.shine})) * ${o.gloss}; }`);
    bathe(s, sun, { face });
  };
  m.customProgramCacheKey = () => 'tone' + (cut ? ' cut' : ''); return m;
}
