// 比一個像素還細的線：畫成一個像素寬，但按比例變淡，跑動時就不會斷斷續續地閃。
// Lines thinner than a point of the picture. The graphics chip draws such a line only where it happens to cross the spots it looks at, so it breaks into
// dashes, and the dashes jump as soon as you move. So nothing is drawn thinner than LEAST: it gets that width, and is as much fainter as it got wider.
// How faint goes by how many of the four samples of a point it fills (alphaToCoverage), so nothing has to be sorted and lines on top of each other don't add up.
// Used by the outlines of the characters. Where a line is wide enough, nothing changes. tools/flicker.cjs measures it.
import * as THREE from 'three';

// 可以改：LEAST 是線至少畫幾個像素寬。小於 1 會開始閃，越大越糊。
export const LEAST = 1;

export const trial = { off: false };                                     // off: every line as thin as it is, to compare with (tools/flicker.cjs)
const spot = new THREE.Vector4();
// How many points high the picture is that is being drawn: the screen, a mirror or a portrait. Where faintness can't be shown, on a see-through canvas or
// without samples, the number is so large that every line keeps its own width.
const tall = r => ({ get value() { const to = r.getRenderTarget(), gl = r.getContext(); return trial.off || r.getClearAlpha() < 1 || !(to ? to.samples : gl.getContextAttributes()?.antialias) ? 1e6 : r.getCurrentViewport(spot).w; } });

// slim(wide, far): how wide to draw something of this width, both in metres. vSlim is how much of it is really there.
const HEAD = `uniform float tall; varying float vSlim;
  float slim(float wide, float far) { float drawn = max(wide, ${LEAST.toFixed(2)} * 2.0 * far / (projectionMatrix[1][1] * tall)); vSlim = wide / drawn; return drawn; }`;
// The colour goes in whole, and what is already in the picture stays as solid as it was: the page behind it must not shine through.
const FAINT = { alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };

// Makes a material the outline of a figure: its back sides, pushed out along the normals. width: GLSL, in metres of the model. Call it after onBeforeCompile and the key are set.
export function finely(m, width) {
  const first = m.onBeforeCompile, key = m.customProgramCacheKey; Object.assign(m, FAINT);
  m.onBeforeCompile = function (s, r) {
    first.call(this, s, r); s.uniforms.tall = tall(r);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n{ float big = length(modelViewMatrix[0].xyz); transformed += normal * slim(${width} * big, length((modelViewMatrix * vec4(position, 1.0)).xyz)) / big; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSlim;').replace('#include <opaque_fragment>', 'diffuseColor.a = vSlim;\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = function () { return key.call(this) + ' finely ' + width; }; return m;
}
