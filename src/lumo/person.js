// Lumo 的資料：眼睛高度和怎麼載入。
// Facts about Lumo, and how to get him. He is not built like the others (src/people/all.js): he flies, and has a mind of his own (mind.js).
export default {
  id: 'lumo', zh: 'Lumo', flies: true,
  // 可以改：eye 是你扮演 Lumo 時，眼睛離地幾公尺；up 是坐着時眼睛比座面高多少，1 是跟 Wander 一樣。
  eye: 1.2, up: 0.45,
  home: ({ scene, lens, tracer, world, also }) => import('./visit.js').then(m => m.createVisit(scene, lens, tracer, world, also)),
};
