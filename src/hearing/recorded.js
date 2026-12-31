// 小聲音的錄音：開關、水、杯子、翻書、開門、沖水、火柴、吹蠟燭。
// The small sounds that are files in sounds/small. A name that is also in src/small-sounds.js takes the place of the one worked out there.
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
  door: { file: 'door', level: 0.467 },
  cloth: { file: 'cloth', level: 0.529 },
  strike: { file: 'match', level: 0.151, of: 'flame' },
  puff: { file: 'puff', level: 0.098, of: 'flame' },
};
