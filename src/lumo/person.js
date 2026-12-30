// Lumo 的資料：眼睛高度和怎麼載入。
// Facts about Lumo, and how to get him. He is not built like the others (src/people/all.js): he flies, and has a mind of his own (mind.js).
export default {
  id: 'lumo', zh: 'Lumo', flies: true,
  // 可以改：eye 是你扮演 Lumo 時，眼睛離地幾公尺；up 是坐着時眼睛比座面高多少，1 是跟 Wander 一樣。
  eye: 1.2, up: 0.45,
  outfit: 'own',      // their own clothes, in the closet and in pictures (src/wardrobe/pictures)
  face: { x: 60, y: 136, r: 54, ring: '#ef7f9f' },      // where the face is in that picture, half its width, and the colour of its ring on the small map
  // 可以改：習慣，0 是從不，100 是常常。每一項是什麼，看 src/life/habits.js。
  habits: { sleep: 50, lie: 50, hover: 50, visit: 50, follow: 0 },
  // 可以改：對話時一開始的前綴，打在一句話前面就是這位在說。玩家在選單改過的優先。
  says: ['lu:', 'lumo:'],
  measures: { finish: { body: 'velvet', tufts: 'velvet', gillAL: 'feather', gillAR: 'feather', gillBL: 'feather', gillBR: 'feather', gillCL: 'feather', gillCR: 'feather', gillDL: 'feather', gillDR: 'feather', padsflL: 'pad', padsflR: 'pad', padshlL: 'pad', padshlR: 'pad' } },
  home: ({ scene, lens, tracer, world, also }) => import('./visit.js').then(m => m.createVisit(scene, lens, tracer, world, also)),
};
