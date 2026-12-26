// Coco 的資料：身高、位子和怎麼載入。
// Facts about Coco, and how to load the figure.
import measures from './measures.js';

export default {
  id: 'coco', zh: 'Coco', cm: 153,
  // 可以改：eye 是你扮演這位時，眼睛離地幾公尺。
  eye: 1.42,
  // 可以改：在家時坐的位子。x、z 要對準一個座位，h 是座面高度，facing 是面向哪裏（0 是南，Math.PI 是北）。
  place: { x: 8.93, y: 0.02, z: 6.2, facing: 0, h: 0.45, back: 0.36, wide: 0.6, front: 0.24, step: 0.5 },
  outfit: 'cardigan',      // their own clothes, in the closet and in pictures (src/wardrobe/pictures)
  face: { x: 90, y: 60, r: 26, ring: '#7f9a56' },      // where the face is in that picture, half its width, and the colour of its ring on the small map
  // 可以改：習慣，0 是從不，100 是常常。每一項是什麼，看 src/life/habits.js。
  habits: { lively: 35, look: 45, think: 55, read: 70, drink: 50, stretch: 20, yawn: 40, hair: 30, sway: 35, stroll: 40, window: 60, fire: 35, social: 30, games: 40, room: 0, greet: 50, follow: 0 },
  measures,
  make: (ground, calm, o) => import('./coco.js').then(m => m.createCoco(ground, calm, o)),
  home: env => import('./home.js').then(m => m.createHome(env)),
};
