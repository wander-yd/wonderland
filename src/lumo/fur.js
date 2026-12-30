// Lumo 身體邊緣的短絨毛。
// Lumo's short, dense fur. Tufts only stand out round the edge of him, so that is where they are made: inside his drawn outline, as a ragged border of hair.
// Nothing is drawn a second time for it. The outline is a slightly larger body seen from behind; here it is lifted by the length of the hair, and its inner part takes the colour of the skin.
// Where he faces you, the skin's own finish paints the tufts (TUFT, used by `velvet` in src/finish).
import * as THREE from 'three';
import { HEAP } from '../finish/soaked.js';

// Safe to change. LONG: how far the hair stands out, in metres. LINE: how wide the line outside it is. HAIR: how wide a tuft is.
export const LONG = 0.0026, LINE = 0.0009, HAIR = 0.0017, SLEEK = 0.55, CLUMP = 2.6;
// How long the hair is at a point `at` of the body, 0 to 1.
export const TUFT = at => `vec3 q = ${at} / ${HAIR.toFixed(5)}; q += 0.35 * sin(q.yzx * 0.7); vec3 cell = floor(q), at = fract(q) - 0.5; float much = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
  float hair = (0.35 + 0.65 * much) * (1.0 - 0.75 * dot(at, at) * 1.6);`;


// lines.body: his outline (lumo.js), which already stands 1.3 mm out.
// wets: the numbers of src/finish/soaked.js. Wet hair lies down: SLEEK of its length is left, in tufts CLUMP times as wide.
// 可以改：濕毛剩下多少紅、綠、藍。
export const FUR = [0.76, 0.54, 0.59];
export function createFur({ meshes, lines }, wets = null) {
  const g = meshes.body.geometry, m = lines.body.material, first = m.onBeforeCompile, key = m.customProgramCacheKey(), grown = { value: 0 }, plum = m.color.clone(); let made = false;
  m.onBeforeCompile = (s, r) => {
    first.call(m, s, r); s.uniforms.grown = grown; s.uniforms.soaked = wets?.soaked ?? { value: new THREE.Vector4(0, 0, 0, 0) }; s.uniforms.crown = wets?.crown ?? { value: new THREE.Vector2(1, 0) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float coat; attribute vec3 color; uniform float grown; uniform vec4 soaked; uniform vec2 crown; varying vec3 vSkin, vFur, vN, vE; varying float vCoat, vDamp;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvSkin = position; vFur = color; vCoat = coat * grown; vDamp = max(soaked.x * (1.0 - smoothstep(soaked.y - 0.030, soaked.y + 0.030, position.y)), soaked.z * smoothstep(-0.02, 0.20, position.y)); transformed += normal * vCoat * mix(1.0, ${SLEEK.toFixed(2)}, vDamp) * ${(LONG + LINE - 0.0013).toFixed(5)}; ${HEAP}`)
      .replace('#include <project_vertex>', '#include <project_vertex>\nvN = transformedNormal; vE = mvPosition.xyz;');
    // deep: how far a point lies inside the outer edge of the outline, in metres, from how much it faces you and how fast that changes across the picture.
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSkin, vFur, vN, vE; varying float vCoat, vDamp;').replace('#include <alphamap_fragment>', `if (vCoat > 0.02) {
  float c = dot(normalize(vN), normalize(vE)), cc = c * c, deep = cc * length(dFdx(vE.xy)) / max(length(vec2(dFdx(cc), dFdy(cc))), 1e-4); float hair; { ${TUFT('vSkin').replace('float hair', 'hair')} } if (vDamp > 0.01) { float dry = hair; { ${TUFT(`vSkin / ${CLUMP.toFixed(1)}`).replace('float hair', 'hair')} } hair = mix(dry, hair, vDamp); }
  float edge = ${LINE.toFixed(5)} + ${LONG.toFixed(5)} * mix(1.0, ${SLEEK.toFixed(2)}, vDamp) * (1.0 - hair) * 0.9, soft = max(0.00012, 0.7 * length(dFdx(vE.xy)));
  vec3 lamp = diffuse / vec3(${plum.toArray().map(v => v.toFixed(5)).join()}); diffuseColor.rgb = mix(diffuseColor.rgb, lamp * (vFur * 1.10 + 0.02) * mix(vec3(1.0), vec3(${FUR.join()}), vDamp), smoothstep(-soft, soft, deep - edge) * smoothstep(0.1, 0.5, vCoat)); }
#include <alphamap_fragment>`);
  };
  m.customProgramCacheKey = () => key + ' fur';
  function make() {
    made = true;
    // coat: how long the hair is (none on the eyes, the mouth and the soles, and short around them).
    const P = g.attributes.position, coat = new Float32Array(P.count), spots = ['eyeL', 'eyeR', 'mouth'].map(n => { const b = new THREE.Box3().setFromBufferAttribute(meshes[n].geometry.attributes.position); return [b.getCenter(new THREE.Vector3()), n === 'mouth' ? 0.012 : 0.034]; }), p = new THREE.Vector3(), smooth = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
    for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P, i); let k = smooth(0.002, 0.014, p.y); for (const [at, r] of spots) k = Math.min(k, smooth(r, r + 0.030, p.distanceTo(at))); coat[i] = k; }
    g.setAttribute('coat', new THREE.BufferAttribute(coat, 1));
  }
  // on: how long the fur is, 0 (only the line) to 1. make: ahead of time, so that the first look at him doesn't stutter.
  return { make() { if (!made) make(); }, show(on) { grown.value = +on; if (on && !made) make(); } };
}
