// 腳步聲：踩在雪、木地板、軟的地方（地毯、墊子）上是什麼聲音，還有四種踩雪聲。
// What a step sounds like on each floor. One file holds many pieces, the first 0.03 s after the start and one every so many seconds.
//   stepOn(floor, snow) = { file, level, tone, parts }      parts: what is heard one after the other in one step, [{ first, many, every, long, after }], after: seconds since the foot came down
// In snow a step has two parts, the heel and then the ball of the foot, each chosen by itself, so that 8 and 8 make 64 steps. No piece follows itself.
// A step comes three times a second. So none may hiss, start with a bang or be much louder than the floor in the house: tools/sound.cjs measures all of them.
const pieces = (first, many, every, long, after = 0) => ({ first, many, every, long, after });
const SNOW = [pieces(0, 8, 0.25, 0.11), pieces(8, 8, 0.25, 0.18, 0.08)], HARD = [pieces(0, 6, 0.35, 0.3)];

// 可以改：踩雪聲的名單，第一個是預設。level 是多大聲。zh 是設定裏的名字。
export const SNOWS = [
  { id: 'powder', zh: '粉粉的', file: 'small/snow-powder', level: 0.093 },
  { id: 'real', zh: '真雪', file: 'small/snow-real', level: 0.093 },
  { id: 'deep', zh: '深雪', file: 'small/snow-deep', level: 0.093 },
  { id: 'made', zh: '算出來的', file: 'small/snow-made', level: 0.093 },
];
// 可以改：level 是多大聲。tone 是最高的音（Hz），越小越悶、越柔和。
const FLOORS = {
  wood: { file: 'steps-soft', level: 3, tone: 5000, parts: HARD },
  stone: { file: 'steps-soft', level: 2.2, tone: 2400, parts: HARD },
  soft: { file: 'steps-soft', level: 1.6, tone: 700, parts: HARD },
};
export const snowOf = id => SNOWS.find(s => s.id === id) ?? SNOWS[0];
export const stepOn = (floor, snow) => FLOORS[floor] ?? { tone: 20000, parts: SNOW, ...snowOf(snow) };
// The highest pitch of the snow, in Hz, for the slider: 0 dull, 1 everything.
export const snowTone = v => v >= 1 ? 20000 : 500 * 2 ** (v * 4.6);
// Which piece comes next: any but the last one. r: a chance number, 0 to 1.
export const nextPiece = (many, last, r) => { const n = Math.min(many - 2, Math.floor(r * (many - 1))); return last >= 0 && last < many && n >= last ? n + 1 : n; };
