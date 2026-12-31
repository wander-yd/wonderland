// Wander 的資料：身高、位子和怎麼載入。
// Facts about Wander, and how to get him.
import measures from './measures.js';

export default {
  id: 'wander', zh: 'Wander', cm: 167,
  // 可以改：eye 是你扮演這位時，眼睛離地幾公尺。
  eye: 1.5,
  // 可以改：在家時坐的位子。x、z 要對準 layout.js 裏的一個座位，facing 是面向哪裏（0 是南，Math.PI 是北）。step 是起身後站在位子前面幾公尺。
  place: { x: 9.53, y: 0, z: 9.26, facing: Math.PI, step: 0.55 },      // on the sofa across from Daisy
  calm: 0,                              // how lively he breathes and sways when the device asks for little movement; 0.3 for the others
  outfit: 'jacket',      // their own clothes, in the closet and in pictures (src/wardrobe/pictures)
  face: { x: 94, y: 47, r: 26, ring: '#7d74ad' },      // where the face is in that picture, half its width, and the colour of its ring on the small map
  den: 'bedroom',                       // the room that is theirs to go to, by its id in layout.js
  // 可以改：習慣，0 是從不，100 是常常。每一項是什麼，看 src/life/habits.js。
  habits: { lively: 45, look: 60, think: 75, read: 35, drink: 30, stretch: 20, yawn: 15, hair: 5, sway: 5, stroll: 75, window: 55, fire: 25, social: 15, games: 40, room: 60, greet: 40, follow: 10 },
  // 可以改：對話時一開始的前綴，打在一句話前面就是這位在說。玩家在選單改過的優先。
  says: ['w:', 'wander:'],
  // 可以改：念出對話時的聲音（src/voice/voices.js 的名單）、高低 high 和快慢 fast，1 是原本的樣子。
  speaks: { voice: 'gentle' },
  // The model in the house, and the one that is being tried: src/wander-new, see src/maker/version.js.
  versions: [['first', '原本的'], ['new', '新的（試用）']],
  measures,
  make: (ground, calm, o) => import('./wander.js').then(m => m.createWander(ground, calm, o)),
  home: env => import('./home.js').then(m => m.createHome(env)),
};
