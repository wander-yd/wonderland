// Daisy 的資料：身高、位子和怎麼載入。
// Facts about Daisy, and how to get her.
export default {
  id: 'daisy', zh: 'Daisy', cm: 160,
  // 可以改：eye 是你扮演這位時，眼睛離地幾公尺。
  eye: 1.48,
  // The right-hand place on the sofa north of the fire: on the rug, clear of Lumo's spot by the hearth. step: how far in front of it she stands.
  // 可以改：在家時坐的位子。x、z 要對準沙發，h 是座面高度，facing 是面向哪裏（0 是南，Math.PI 是北）。
  place: { x: 9.53, y: 0.02, z: 6.2, facing: 0, h: 0.45, back: 0.36, wide: 0.6, front: 0.24, step: 0.5 },
  make: (ground, calm, o) => import('./daisy.js').then(m => m.createDaisy(ground, calm, o)),
  home: env => import('./home.js').then(m => m.createHome(env)),
};
