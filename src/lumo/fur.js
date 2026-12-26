// Lumo's short, dense fur: the body drawn a few times more, each time a little further out, with only the hairs that are that long.
// Costs one more drawing of the (lighter) body for each layer, so it is made when first needed and shown only from close by.
// Hairs only stand out round the edge of him. Where he faces you they sink under the skin and are left out (moved behind the far end of the view, which cuts them away), and the skin's own finish paints the tufts there (TUFT, used by `velvet` in src/finish).
// Order: the longest hairs first and the skin last. The graphics card skips skin behind hair, but never hair behind skin, because hair has holes.
import * as THREE from 'three';
import { thin } from '../detail.js';
import { fray } from '../fray.js';

// Safe to change. LAYERS: more is smoother and slower. LONG: how long the fur is, in metres (clothes lie at 0.0042). HAIR: how wide a tuft is.
export const LAYERS = 1, LONG = 0.0036, HAIR = 0.0017;
// How long the hair is at a point `at` of the body, 0 to 1.
export const TUFT = at => `vec3 q = ${at} / ${HAIR.toFixed(5)}; q += 0.35 * sin(q.yzx * 0.7); vec3 cell = floor(q), at = fract(q) - 0.5; float much = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
  float hair = (0.35 + 0.65 * much) * (1.0 - 0.75 * dot(at, at) * 1.6);`;

const HAIRS = `
if (vCoat < 0.04) discard;
{ ${TUFT('vSkin')} float soft = max(0.10, fwidth(hair)); diffuseColor.a = smoothstep(-soft, soft, hair - layer * 0.92); if (diffuseColor.a < 0.06) discard;
  diffuseColor.rgb *= 0.93 + 0.12 * layer; }
#include <map_fragment>`;

// skin: makes the material of the body. finish: colours the fur like the skin under it (src/finish).
export function createFur({ meshes, lines }, skin, finish) {
  const body = meshes.body, all = [], grown = { value: 0 }, line = lines.body.material, drawn = line.onBeforeCompile, name = line.customProgramCacheKey();
  // His outline runs along the tips of the hairs, so the edge inside it is ragged and the line itself stays clean.
  line.onBeforeCompile = (s, r) => { drawn.call(line, s, r); s.uniforms.grown = grown; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float coat; uniform float grown;').replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed += normal * coat * grown * ${(LONG * 0.55).toFixed(5)};`); };
  line.customProgramCacheKey = () => name + ' fur';
  function make() {
    const g = new THREE.BufferGeometry(); for (const n in body.geometry.attributes) g.setAttribute(n, body.geometry.attributes[n]); g.setIndex(thin(body.geometry, 0.008));
    // How long the fur is: none on the eyes, the mouth and the soles, and short around them.
    const P = g.attributes.position, coat = new Float32Array(P.count), spots = ['eyeL', 'eyeR', 'mouth'].map(n => { const b = new THREE.Box3().setFromBufferAttribute(meshes[n].geometry.attributes.position); return [b.getCenter(new THREE.Vector3()), n === 'mouth' ? 0.012 : 0.034]; }), p = new THREE.Vector3(), smooth = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
    for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P, i); let k = smooth(0.002, 0.014, p.y); for (const [at, r] of spots) k = Math.min(k, smooth(r, r + 0.030, p.distanceTo(at))); coat[i] = k; }
    g.setAttribute('coat', new THREE.BufferAttribute(coat, 1)); body.geometry.setAttribute('coat', g.attributes.coat);
    for (let i = 1; i <= LAYERS; i++) {
      const m = skin(body.userData.look), first = m.onBeforeCompile, key = m.customProgramCacheKey(), layer = { value: (i - 0.5) / LAYERS }; m.color.copy(body.material.color); fray(m, true);
      m.onBeforeCompile = (s, r) => {
        first.call(m, s, r); s.uniforms.layer = layer; s.uniforms.grown = grown;
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float layer; varying vec3 vSkin; attribute float coat; uniform float grown; float sunken; varying float vCoat;')
          // Longer hairs lean back, from the nose to the tail.
          .replace('#include <skinning_vertex>', `vSkin = position; vCoat = coat; { vec3 back = vec3(0.0, -0.45, -0.9); back -= normal * dot(back, normal);
            vec3 seen = (modelViewMatrix * bindMatrixInverse * skinMatrix * bindMatrix * vec4(position, 1.0)).xyz; float faces = -dot(normalize(transformedNormal), normalize(seen)), sunk = smoothstep(0.42, 0.66, faces); sunken = sunk;
            transformed += -normal * sunk * 0.006 + (normal * layer + back * layer * layer * 0.7) * coat * grown * ${LONG.toFixed(5)}; }\n#include <skinning_vertex>`)
          .replace('#include <fog_vertex>', 'if (sunken > 0.6) gl_Position.z = 2.0 * gl_Position.w;\n#include <fog_vertex>');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float layer; varying vec3 vSkin; varying float vCoat;').replace('#include <map_fragment>', HAIRS);
      };
      m.customProgramCacheKey = () => key + ' fur';
      const o = new THREE.SkinnedMesh(g, m); o.name = 'fur' + i; o.frustumCulled = false; o.visible = false; o.renderOrder = -i; o.userData.look = body.userData.look; o.bind(body.skeleton, body.bindMatrix); body.parent.add(o); all.push(o); finish.add(o, { made: 'pile', look: body.userData.look });
    }
  }
  // on: how long the fur is, 0 (not drawn) to 1.
  // make: ahead of time, so that the first look at him doesn't stutter.
  return { make() { if (!all.length) make(); }, show(on) { grown.value = +on; if (on && !all.length) make(); for (const o of all) { o.visible = on > 0; if (on) o.material.color.copy(body.material.color); } }, get layers() { return all; } };
}
