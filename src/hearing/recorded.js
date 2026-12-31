// 小聲音的錄音：開關、水、杯子、翻書、門和抽屜、沖水、火柴、水壺、窗簾。
// The small sounds that are files in sounds/small. A chain on a lamp clicks like the switch.
//   RECORDED[name] = { file, level, top, of }      level: how loud, right beside it. top, of: as in src/small-sounds.js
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
};
