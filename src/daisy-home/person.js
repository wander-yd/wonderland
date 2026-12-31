// Daisy 的資料：身高、位子和怎麼載入。
// Facts about Daisy, and how to get her.
import measures from './measures.js';

export default {
  id: 'daisy', zh: 'Daisy', cm: 160,
  // 可以改：eye 是你扮演這位時，眼睛離地幾公尺。
  eye: 1.48,
  // The right-hand place on the sofa north of the fire: on the rug, clear of Lumo's spot by the hearth. step: how far in front of it she stands.
  // 可以改：在家時坐的位子。x、z 要對準沙發，h 是座面高度，facing 是面向哪裏（0 是南，Math.PI 是北）。
  place: { x: 9.53, y: 0.02, z: 6.2, facing: 0, h: 0.45, back: 0.36, wide: 0.6, front: 0.24, step: 0.5 },
  outfit: 'hoodie',      // their own clothes, in the closet and in pictures (src/wardrobe/pictures)
  face: { x: 88, y: 51, r: 25, ring: '#c2255c' },      // where the face is in that picture, half its width, and the colour of its ring on the small map
  // 可以改：習慣，0 是從不，100 是常常。每一項是什麼，看 src/life/habits.js。
  habits: { lively: 35, look: 30, think: 20, read: 30, drink: 60, stretch: 50, yawn: 60, hair: 10, sway: 30, stroll: 35, window: 20, fire: 70, social: 45, games: 55, room: 0, greet: 55, follow: 0 },
  // 可以改：對話時一開始的前綴，打在一句話前面就是這位在說。玩家在選單改過的優先。
  says: ['d:', 'daisy:'],
  // 可以改：念出對話時的聲音（src/voice/voices.js 的名單）、高低 high 和快慢 fast，1 是原本的樣子。
  speaks: { voice: 'clear', high: 0.9, fast: 0.9 },
  // 可以改：被摸的時候，每個地方依序做什麼；最後一個會一直重複。有哪些反應，看 src/life/touched.js 的 ANSWERS。
  touch: { head: ['settle', 'tilt', 'sigh', 'used'], face: ['back', 'sigh', 'used'], neck: ['back', 'sigh', 'used'], hand: ['give', 'glance', 'shrug', 'used'], arm: ['glance', 'dust', 'used'], shoulder: ['glance', 'dust', 'sigh', 'used'], chest: ['down', 'shrug', 'used'], belly: ['down', 'shrug', 'used'], back: ['over', 'sigh', 'used'], leg: ['low', 'shrug', 'used'], foot: ['low', 'used'] },
  measures,
  make: (ground, calm, o) => import('./daisy.js').then(m => m.createDaisy(ground, calm, o)),
  home: env => import('./home.js').then(m => m.createHome(env)),
};
