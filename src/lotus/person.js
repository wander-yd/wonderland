// Lotus 的資料：身高、房間和怎麼載入。
// Facts about Lotus, and how to get her.
export default {
  id: 'lotus', zh: 'Lotus', cm: 158,
  // 可以改：eye 是你扮演這位時，眼睛離地幾公尺。
  eye: 1.44,
  room: 'lotus',
  make: (ground, calm, o) => import('./lotus.js').then(m => m.createLotus(ground, calm, o)),
  home: env => import('./home.js').then(m => m.createHome(env)),
};
