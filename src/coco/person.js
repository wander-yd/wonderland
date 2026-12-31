// Coco 的資料：身高和怎麼載入。
// Facts about Coco, and how to load the figure.
import measures from './measures.js';

export default {
  id: 'coco', zh: 'Coco', cm: 153,
  // 可以改：eye 是你扮演這位時，眼睛離地幾公尺。
  eye: 1.45,
  visits: true,      // only in the house while somebody plays them, so no place and no room
  outfit: 'cardigan',      // their own clothes, in the closet and in pictures (src/wardrobe/pictures)
  face: { x: 90, y: 60, r: 26, ring: '#7f9a56' },      // where the face is in that picture, half its width, and the colour of its ring on the small map
  // 可以改：習慣，0 是從不，100 是常常。每一項是什麼，看 src/life/habits.js。
  habits: { lively: 35, look: 45, think: 55, read: 70, drink: 50, stretch: 20, yawn: 40, hair: 30, sway: 35, stroll: 40, window: 60, fire: 35, social: 30, games: 40, room: 0, greet: 50, follow: 0 },
  // 可以改：對話時一開始的前綴，打在一句話前面就是這位在說。玩家在選單改過的優先。
  says: ['c:', 'coco:'],
  measures,
  make: (ground, calm, o) => import('./coco.js').then(m => m.createCoco(ground, calm, o)),
};
