// 哪裏有水在流：浴缸和洗手盆。
// Where water runs just now, for src/sound.js: [{ at, much }], much from 0 to 1.
export const running = (baths, taps) => [
  ...baths.list.flatMap(b => b.on ? [{ at: b.hand, much: 1 }] : !b.in_ && b.level > 0 ? [{ at: b.drain, much: 0.4 }] : []),
  ...taps.list.filter(q => q.on).map(q => ({ at: q.mouth, much: 0.55 })),
];
