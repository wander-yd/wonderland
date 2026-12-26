// Wander 的資料：身高、位子和怎麼載入。
// Facts about Wander, and how to get him.
export default {
  id: 'wander', zh: 'Wander', cm: 167,
  // 可以改：eye 是你扮演這位時，眼睛離地幾公尺。
  eye: 1.5,
  // 可以改：在家時坐的位子。x、z 要對準 layout.js 裏的一個座位，facing 是面向哪裏（0 是南，Math.PI 是北）。step 是起身後站在位子前面幾公尺。
  place: { x: 9.53, y: 0, z: 9.26, facing: Math.PI, step: 0.55 },      // on the sofa across from Daisy
  calm: 0,                              // how lively he breathes and sways when the device asks for little movement; 0.3 for the others
  make: (ground, calm, o) => import('./wander.js').then(m => m.createWander(ground, calm, o)),
  home: env => import('./home.js').then(m => m.createHome(env)),
};
