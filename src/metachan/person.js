// Metachan 的資料：身高、房間和怎麼載入。
// Facts about Metachan, and how to get her.
export default {
  id: 'metachan', zh: 'Metachan', cm: 175,
  // 可以改：eye 是你扮演這位時，眼睛離地幾公尺。
  eye: 1.6,
  room: 'reserved',
  // Her own row in the menu, when it is about her. h: she at home (home.js).
  rows: [{ kind: 'pick', zh: '翅膀', options: [[false, '收起'], [true, '張開']], first: false, get: h => h.open, set: (h, v) => h.wings(v) }],
  make: (ground, calm, o) => import('./metachan.js').then(m => m.createMetachan(ground, calm, o)),
  home: env => import('./home.js').then(m => m.createHome(env)),
};
