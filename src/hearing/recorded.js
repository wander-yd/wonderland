// 小聲音的錄音：開關、水、杯子、翻書、開門。
// The small sounds that are files in sounds/small. A name that is also in src/small-sounds.js takes the place of the one worked out there.
//   RECORDED[name] = { file, level }      level: how loud, right beside it
// 可以改：level 是每種聲音有多大聲。
export const RECORDED = {
  click: { file: 'switch', level: 0.9 },
  gurgle: { file: 'drain', level: 0.8 },
  cup: { file: 'cup', level: 0.45 },
  tea: { file: 'tea', level: 0.9 },
  page: { file: 'page', level: 0.7 },
  door: { file: 'door', level: 0.6 },
  cloth: { file: 'cloth', level: 0.6 },
};
