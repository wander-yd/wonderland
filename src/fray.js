// 毛邊：讓邊緣柔柔地淡出，不用排前後順序。
// Edges that fray: a part whose shader leaves `diffuseColor.a` below 1 lets what is behind it through, softly and without sorting.
// The screen's smoothing (4 samples a pixel) does it; without smoothing the edge is only cut out. The picture itself stays opaque.
import * as THREE from 'three';

export function fray(material, on) {
  material.alphaToCoverage = on; material.blending = on ? THREE.CustomBlending : THREE.NormalBlending;
  material.blendSrc = THREE.OneFactor; material.blendDst = THREE.ZeroFactor; material.blendSrcAlpha = THREE.ZeroFactor; material.blendDstAlpha = THREE.OneFactor;
}
