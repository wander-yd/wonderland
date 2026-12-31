// 小聲音的錄音：開關、水、杯子、翻書、門和抽屜、沖水、火柴、水壺、窗簾、踩水、踩落葉、碰到樹叢。
// The small sounds that are files in sounds/small. A chain on a lamp clicks like the switch.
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
  chain: { file: 'switch', level: 0.2, top: 1900 },
  tap: { file: 'tap', level: 0.063, top: 2500, of: 'water' },
  plug: { file: 'plug', level: 0.1, of: 'water' },
  gas: { file: 'gas', level: 0.7, top: 2500, of: 'flame' },
  cloth: { file: 'cloth', level: 0.089, top: 1800 },
  whistle: { file: 'whistle', level: 0.11, top: 1400 },
  curtain: { file: 'curtain', level: 0.09 },
  lid: { file: 'lid', level: 0.11 },
  wood: { file: 'wood', level: 0.12 },
  log: { file: 'log', level: 0.14, of: 'flame' },
  hiss: { file: 'hiss', level: 0.099, of: 'flame' },
  latch: { file: 'latch', level: 0.077 },
  knock: { file: 'knock', level: 0.05 },
  slide: { file: 'slide', level: 0.12, top: 3500 },
  seal: { file: 'seal', level: 0.08 },
  shove: { file: 'shove', level: 0.088, top: 3500 },
  door: { file: 'door', level: 0.14, top: 5000 },
  throw: { file: 'throw', level: 0.055, of: 'ball' },
  strike: { file: 'match', level: 0.11, top: 3500, of: 'flame' },
  puff: { file: 'puff', level: 0.053, of: 'flame' },
  wade: { file: 'wade', level: 0.063, of: 'water', many: 6, every: 0.8, long: 0.75 },
  leaves: { file: 'leaves', level: 0.048, many: 4, every: 0.7, long: 0.62 },
  rustle: { file: 'rustle', level: 0.038, top: 1700, many: 4, every: 1.05, long: 1 },
  shed: { file: 'shed', level: 0.121, many: 4, every: 0.95, long: 0.93 },
  // cutting (src/cutting/heard.js): the knife on the board, a slice that falls, the blade on a carrot, through it, the last part that splits, and through a mushroom
  chop: { file: 'chop', level: 0.129, top: 3200, many: 14, every: 0.21, long: 0.19 },
  slice: { file: 'slice', level: 0.042, top: 3200, many: 8, every: 0.10, long: 0.07 },
  blade: { file: 'blade', level: 0.042, top: 3200, many: 8, every: 0.05, long: 0.022 },
  carrot: { file: 'carrot', level: 0.050, top: 3200, many: 13, every: 0.07, long: 0.042 },
  split: { file: 'split', level: 0.088, top: 3200, many: 8, every: 0.08, long: 0.05 },
  mushroom: { file: 'mushroom', level: 0.048, top: 3200, many: 24, every: 0.08, long: 0.06 },
};
