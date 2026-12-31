// 小聲音的錄音：開關、水、杯子、翻書、開門、踩水、踩落葉、碰到樹叢。
// The small sounds that are files in sounds/small. A name that is also in src/small-sounds.js takes the place of the one worked out there.
//   RECORDED[name] = { file, level, many, every, long }      level: how loud, right beside it. many: so many pieces in the file, the first 0.03 s after the start, one every so many seconds, each so long; none follows itself
// 可以改：level 是每種聲音有多大聲。
export const RECORDED = {
  click: { file: 'switch', level: 0.9 },
  gurgle: { file: 'drain', level: 0.8 },
  cup: { file: 'cup', level: 0.45 },
  tea: { file: 'tea', level: 0.9 },
  page: { file: 'page', level: 0.7 },
  door: { file: 'door', level: 0.6 },
  cloth: { file: 'cloth', level: 0.6 },
  wade: { file: 'wade', level: 0.063, many: 6, every: 0.8, long: 0.75 },
  leaves: { file: 'leaves', level: 0.048, many: 4, every: 0.7, long: 0.62 },
  rustle: { file: 'rustle', level: 0.032, many: 4, every: 1.05, long: 1 },
  shed: { file: 'shed', level: 0.121, many: 4, every: 0.95, long: 0.93 },
};
