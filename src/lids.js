// 眨眼：把閉眼的那一小塊圖貼到臉上。
// Blinking. The picture with closed eyes differs from the open one only round the eyes, so only that part of it is kept, and laid over the face.
import * as THREE from 'three';
import { loadPicture } from './picture.js';

// Where the eyes are: the size of the picture, then left, top, width and height of the part, in its points. After a face changes, tools/lids.py works them out again.
// Whoever is not in the list, such as a face from the character creator, blinks with the whole picture.
const EYES = {
  'wander/shut.webp': [1024, 1223, 72, 392, 880, 280],
  'lotus/shut.webp': [1536, 1707, 104, 528, 1328, 752],
  'daisy-home/shut.webp': [1536, 1536, 216, 880, 1104, 248],
  'daisy-new/shut.webp': [1536, 1536, 232, 920, 1072, 192],
  'metachan/shut.webp': [1280, 1422, 88, 520, 1104, 464],
};

export async function loadLids(url) {
  const at = EYES[url.split('/').slice(-2).join('/')], map = await loadPicture(url, at?.slice(2)); map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = 4;
  const box = map.userData.part ? new THREE.Vector4(at[2] / at[0], at[3] / at[1], at[4] / at[0], at[5] / at[1]) : new THREE.Vector4(0, 0, 1, 1), closed = { value: 0 };
  return {
    map, shut(on) { closed.value = on ? 1 : 0; },
    // Teaches the material of a face to blink.
    put(m) {
      const first = m.onBeforeCompile, key = m.customProgramCacheKey(); m.lids = map;                      // so that whoever collects the pictures of a material finds it
      m.onBeforeCompile = (s, r) => {
        first.call(m, s, r); Object.assign(s.uniforms, { lids: { value: map }, eyes: { value: box }, closed });
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D lids; uniform vec4 eyes; uniform float closed;')
          .replace('#include <map_fragment>', '#include <map_fragment>\n{ vec2 at = (vMapUv - eyes.xy) / eyes.zw; vec4 lid = texture2D(lids, at); if (closed > 0.5 && at == clamp(at, 0.0, 1.0)) diffuseColor = vec4(diffuse, opacity) * lid; }');
      };
      m.customProgramCacheKey = () => key + ' lids';
    },
  };
}
