// 頭髮落在臉上的影子，像動畫那樣有清楚的邊，方向跟着房間的光。
// The shadow of the hair on the face, with a drawn edge as in animation. It leans away from the light of the room.
//
//   const fringe = createFringe(fig)      null for a figure without a face or without hair before it
//   fringe.detail(level)                  'low': no shadow
//
// It is the hair before the face once more, moved a little and drawn in a skin shadow over the finished picture, only where the face is seen (src/face/marks.js).
// Only the front of the hair is used: that is quicker, and nobody throws a shadow on somebody standing behind them.
import * as THREE from 'three';
import { mark, FACE } from './marks.js';
// 可以改：COLOUR 是影子的顏色（紅、綠、藍，1 是不變暗）。DOWN 是影子往下多長，ASIDE 是往旁邊最多多長，單位是公尺。FAR 是離多遠就不畫，那時影子只剩一點點寬，看不出來。
export const COLOUR = [0.91, 0.81, 0.82], DOWN = 0.011, ASIDE = 0.007, FAR = 5;
const FACES = new Set(['face', 'portrait']), LOCKS = new Set(['hair', 'front', 'slit', 'braid', 'bangs', 'sidehair', 'fronthair']), marks = new WeakMap(), at = new THREE.Vector3();

// Whether what is drawn into has a stencil buffer. A mirror has none, and there the shadow would lie on all of the hair.
function marked(renderer) {
  const t = renderer.getRenderTarget(); if (t) return t.stencilBuffer;
  if (!marks.has(renderer)) marks.set(renderer, !!renderer.getContextAttributes()?.stencil); return marks.get(renderer);
}
// The triangles of the hair that lie before the face: from its middle forwards, as wide as it is, above the chin. All in the pose it was modelled in.
export function before(hair, face) {
  face.computeBoundingBox(); const { min, max } = face.boundingBox, p = hair.attributes.position, middle = (min.z + max.z) / 2, I = hair.index, few = [];
  const ok = i => p.getZ(i) > middle && p.getY(i) > min.y && p.getX(i) > min.x && p.getX(i) < max.x;
  for (let i = 0; i < I.count; i += 3) { const t = [I.getX(i), I.getX(i + 1), I.getX(i + 2)]; if (t.some(ok)) few.push(...t); } return few;
}
export function createFringe({ group, sun }) {
  const all = group.children.filter(o => o.isSkinnedMesh), faces = all.filter(o => FACES.has(o.name)), list = []; if (!faces.length) return null;
  for (const hair of all) {
    if (!LOCKS.has(hair.name)) continue; const few = before(hair.geometry, faces[0].geometry); if (!few.length) continue;
    const g = new THREE.BufferGeometry(), look = hair.userData.look ?? {}; for (const [k, a] of Object.entries(hair.geometry.attributes)) if (['position', 'uv', 'skinIndex', 'skinWeight'].includes(k)) g.setAttribute(k, a); g.setIndex(few);
    const m = new THREE.MeshBasicMaterial({ map: look.cut ? hair.material.map : null, alphaTest: look.cut ? 0.45 : 0, side: THREE.DoubleSide, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.MultiplyBlending, premultipliedAlpha: true,
      stencilWrite: true, stencilRef: FACE, stencilFuncMask: FACE, stencilWriteMask: FACE, stencilFunc: THREE.EqualStencilFunc, stencilZPass: THREE.ZeroStencilOp });      // it takes the mark away, so locks that lie over each other don't darken twice
    m.onBeforeCompile = s => {
      s.uniforms.sun = sun; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 sun;')
        .replace('#include <project_vertex>', `#include <project_vertex>\nmvPosition.xy += (viewMatrix * vec4(-sun.x * ${ASIDE.toFixed(4)}, ${(-DOWN).toFixed(4)}, -sun.z * ${ASIDE.toFixed(4)}, 0.0)).xy; gl_Position = projectionMatrix * mvPosition;`);
      s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `outgoingLight = vec3(${COLOUR.map(v => v.toFixed(3)).join(', ')});\n#include <opaque_fragment>`).replace('#include <colorspace_fragment>', '');      // a share of what is there, not a colour
    };
    m.customProgramCacheKey = () => 'fringe';
    const s = new THREE.SkinnedMesh(g, m); s.name = 'fringe'; s.frustumCulled = false; s.renderOrder = 0.4; s.bind(hair.skeleton, hair.bindMatrix);      // before the brows that show through the hair
    s.onBeforeRender = (r, scene, camera) => { const near = at.setFromMatrixPosition(s.matrixWorld).distanceTo(camera.position) < FAR * camera.projectionMatrix.elements[5]; g.setDrawRange(0, near && hair.visible && marked(r) ? Infinity : 0); }; list.push(s);
  }
  if (!list.length) return null;
  for (const o of all) if (FACES.has(o.name)) mark(o.material, FACE, true); else if (LOCKS.has(o.name) || o.name === 'inner') mark(o.material, FACE, false);
  group.add(...list);
  return { list, detail(level) { for (const s of list) s.visible = level !== 'low'; } };
}
