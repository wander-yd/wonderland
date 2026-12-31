// 有表情時，被頭髮擋住的眉毛和眼睛會淡淡地透出來；平時藏着。
// Brows and eyes that show faintly through the hair while there is an expression, as in drawn animation. At rest nothing of this is there, and nothing is drawn.
//
//   const through = createThrough(fig, art)      art: SIZE and BAND, and OVER, paintOver and eyesMoved of a painted face such as wander.js, or over() of parts.js
//   through.show(much, s)                        much: 0 hidden, 1 as clear as it gets. s: the face, as for paint()
//
// It is the face once more, a little nearer to the eye, with a picture that has only brows and eyes. The hair marks where it is in the stencil buffer, and only there this is drawn,
// so it changes nothing on the bare face. It takes the light of the room like the face itself.
import * as THREE from 'three';
import { HEAD } from '../people/usual.js';
import { mark, unmark, HAIR } from './marks.js';
// 可以改：CLEAR 是眉眼透出來有多清楚，0 看不見，1 像沒有頭髮一樣。
export const CLEAR = 0.5;
const NEARER = 0.055;       // how far in front of the face hair may be, in metres

// A painted face paints them on a picture of its own.
function painted(art) {
  const g = Object.assign(document.createElement('canvas'), { width: art.SIZE[0] * art.OVER, height: (art.BAND[1] - art.BAND[0]) * art.OVER }).getContext('2d'), map = new THREE.CanvasTexture(g.canvas); map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.generateMipmaps = false; map.minFilter = THREE.LinearFilter; let drawn = null;
  map.repeat.y = art.SIZE[1] / (art.BAND[1] - art.BAND[0]); map.offset.y = -art.BAND[0] / (art.BAND[1] - art.BAND[0]);
  return { map, draw(s) { if (!drawn || art.eyesMoved(drawn, s, 0.02)) { art.paintOver(g, s); drawn = { ...s }; map.needsUpdate = true; } }, dispose() { map.dispose(); } };
}

export function createThrough(fig, art) {
  const { group } = fig, face = group.children.find(o => o.isSkinnedMesh && o.name === 'face'), skin = face.material, { map, draw, dispose } = art.over ? { map: skin.map } : painted(art);
  // Hair sets the mark, and whatever else of them lies in front of it, a hand or a hood, takes it away again. Only while something shows through.
  const parts = group.children.filter(o => o.isSkinnedMesh && o.name !== 'fringe').map(o => [o.material, HEAD.has(o.name) && !['face', 'ear'].includes(o.name)]), marks = on => { for (const [m, hair] of parts) if (on) mark(m, HAIR, hair); else unmark(m, HAIR); };
  const m = new THREE.MeshBasicMaterial({ map, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, stencilWrite: true, stencilRef: HAIR, stencilFuncMask: HAIR, stencilWriteMask: 0, stencilFunc: THREE.EqualStencilFunc }); m.color = skin.color;       // the same colour, so the same light
  m.onBeforeCompile = (s, r) => { skin.onBeforeCompile(s, r); art.over?.(s); s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>\n{ vec4 nearer = projectionMatrix * vec4(mvPosition.xyz * (1.0 - ${NEARER} / max(0.2, length(mvPosition.xyz))), 1.0); gl_Position.z = nearer.z / nearer.w * gl_Position.w; }`); };
  m.customProgramCacheKey = () => skin.customProgramCacheKey() + ' through hair';
  // Only the part of the face that has brows and eyes: the same points, fewer triangles.
  const whole = face.geometry, part = new THREE.BufferGeometry(), { uv } = whole.attributes, inside = i => { const y = uv.getY(i) * art.SIZE[1]; return y > art.BAND[0] && y < art.BAND[1]; }, few = [];
  for (const [k, a] of Object.entries(whole.attributes)) part.setAttribute(k, a);
  for (let i = 0, n = whole.index?.count ?? uv.count; i < n; i += 3) { const t = [0, 1, 2].map(j => whole.index ? whole.index.getX(i + j) : i + j); if (t.some(inside)) few.push(...t); } part.setIndex(few);
  const mesh = new THREE.SkinnedMesh(part, m); mesh.name = 'through'; mesh.frustumCulled = false; mesh.renderOrder = 0.5; mesh.visible = false; mesh.bind(face.skeleton, face.bindMatrix); group.add(mesh);
  return {
    mesh,
    show(much, s) {
      if (mesh.visible !== much > 0) marks(mesh.visible = much > 0); if (!much) return; m.opacity = CLEAR * much; draw?.(s);
    },
    dispose() { if (mesh.visible) marks(false); mesh.removeFromParent(); m.dispose(); dispose?.(); },
  };
}
