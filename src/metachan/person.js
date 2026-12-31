// Metachan 的資料：身高、房間和怎麼載入。
// Facts about Metachan, and how to get her.
import measures from './measures.js';

export default {
  id: 'metachan', zh: 'Metachan', cm: 175,
  // 可以改：eye 是你扮演這位時，眼睛離地幾公尺。
  eye: 1.6,
  room: 'reserved',
  // Her own row in the menu, when it is about her. h: she at home (home.js).
  rows: [{ is: 'wings', kind: 'pick', quiet: true, zh: '翅膀', options: [[false, '收起'], [true, '張開']], first: false, get: h => h.open, set: (h, v) => h.wings(v) }],
  outfit: 'dress',      // their own clothes, in the closet and in pictures (src/wardrobe/pictures)
  face: { x: 88, y: 38, r: 26, ring: '#c79a1e' },      // where the face is in that picture, half its width, and the colour of its ring on the small map
  // 可以改：習慣，0 是從不，100 是常常。每一項是什麼，看 src/life/habits.js。
  habits: { lively: 35, look: 35, think: 35, read: 40, drink: 55, stretch: 5, yawn: 0, hair: 15, sway: 10, stroll: 40, window: 70, fire: 25, social: 35, games: 30, room: 0, greet: 60, follow: 0 },
  // 可以改：對話時一開始的前綴，打在一句話前面就是這位在說。玩家在選單改過的優先。
  says: ['m:', 'metachan:'],
  // 可以改：念出對話時的聲音（src/voice/voices.js 的名單）、高低 high 和快慢 fast，1 是原本的樣子。
  speaks: { voice: 'calm', high: 0.95 },
  measures,
  make: (ground, calm, o) => import('./metachan.js').then(m => m.createMetachan(ground, calm, o)),
  home: env => import('./home.js').then(m => m.createHome(env)),
};
