// 小聲音的錄音：開關、水、杯子、翻書、開門、沖水、火柴、吹蠟燭、踩水、踩落葉、碰到樹叢。
// The small sounds that are files in sounds/small. A name that is also in src/small-sounds.js takes the place of the one worked out there.
//   RECORDED[name] = { file, level, top, of, many, every, long }      level: how loud, right beside it. top, of: as in src/small-sounds.js. many, every, long: so many pieces in the file, the first 0.03 s after the start, one every so many seconds, each so long; none follows itself
// tools/sound.cjs measures all of them in the browser: none may be harsh.
// 可以改：level 是每種聲音有多大聲。top 是最高的音（Hz），越小越悶、越柔和。
export const RECORDED = {
  click: { file: 'switch', level: 0.248, top: 1900 },
  gurgle: { file: 'drain', level: 0.553, of: 'water' },
  flush: { file: 'flush', level: 0.387, of: 'water' },
  cup: { file: 'cup', level: 0.385 },
  tea: { file: 'tea', level: 0.231, top: 2500, of: 'water' },
  page: { file: 'page', level: 0.113, top: 1900 },
  door: { file: 'door', level: 0.467 },
  cloth: { file: 'cloth', level: 0.529 },
  strike: { file: 'match', level: 0.151, of: 'flame' },
  puff: { file: 'puff', level: 0.098, of: 'flame' },
  wade: { file: 'wade', level: 0.063, of: 'water', many: 6, every: 0.8, long: 0.75 },
  leaves: { file: 'leaves', level: 0.048, many: 4, every: 0.7, long: 0.62 },
  rustle: { file: 'rustle', level: 0.038, top: 1700, many: 4, every: 1.05, long: 1 },
  shed: { file: 'shed', level: 0.121, many: 4, every: 0.95, long: 0.93 },
  cue: { file: 'pool-cue', level: 0.229 },
  ball: { file: 'pool-ball', level: 0.14, top: 3000 },
  balls: { file: 'pool-break', level: 0.13, top: 2600 },
  pocket: { file: 'pool-pocket', level: 0.218 },
  dart: { file: 'dart', level: 0.169 },
  stick: { file: 'stick', level: 0.45, top: 1900 },
  plunger: { file: 'plunger', level: 0.17, top: 5000 },
  claw: { file: 'claw', level: 0.3 },
  chute: { file: 'chute', level: 0.182 },
};
