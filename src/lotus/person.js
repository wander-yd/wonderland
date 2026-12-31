// Lotus 的資料：身高、房間和怎麼載入。
// Facts about Lotus, and how to get her.
import measures from './measures.js';

export default {
  id: 'lotus', zh: 'Lotus', cm: 158,
  // 可以改：eye 是你扮演這位時，眼睛離地幾公尺。
  eye: 1.44,
  room: 'lotus',
  dresses: true,                        // keeps what she wears herself (home.js), so the closet does not put it on her at the start
  skirt: true,                          // sits on her knees on the desktop (src/desk/pet.js)
  outfit: 'uniform',      // their own clothes, in the closet and in pictures (src/wardrobe/pictures)
  face: { x: 90, y: 66, r: 27, ring: '#2f4fa3' },      // where the face is in that picture, half its width, and the colour of its ring on the small map
  // 可以改：習慣，0 是從不，100 是常常。每一項是什麼，看 src/life/habits.js。
  habits: { lively: 40, look: 30, think: 30, read: 75, drink: 45, stretch: 10, yawn: 10, hair: 55, sway: 20, stroll: 35, window: 65, fire: 20, social: 35, games: 25, room: 0, greet: 50, follow: 0 },
  // 可以改：對話時一開始的前綴，打在一句話前面就是這位在說。玩家在選單改過的優先。
  says: ['l:', 'lotus:'],
  // 可以改：念出對話時的聲音（src/voice/voices.js 的名單）、高低 high 和快慢 fast，1 是原本的樣子。
  speaks: { voice: 'lively' },
  measures,
  make: (ground, calm, o) => import('./lotus.js').then(m => m.createLotus(ground, calm, o)),
  home: env => import('./home.js').then(m => m.createHome(env)),
};
