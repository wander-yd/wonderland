// 切菜的聲音：碰到皮、切進去、裂開、碰到砧板、切片倒下。每一種有很多小段，不會連着放同一段；一直重複時會慢慢變小聲。
// What is heard of what the knife does. The pieces are in src/hearing/recorded.js.
//   const heard = createHeard({ play });   play(name, at, loud, { after, turn }): sound.at      heard.on(what, e)      heard.step(dt)
import { clamp } from '../maths.js';

// 可以改：一直切的時候，QUIETER 秒內慢慢變小聲，最多小 LESS 分貝；停下 REST 秒就回到原來。
export const QUIETER = 30, LESS = 8, REST = 10;
const SKIN = 0.028, AGAIN = 0.013;                                       // seconds after the skin, and between two small sounds of the way through
// How long somebody has been at it: goes on counting while the pauses are short, starts again after a rest.
export function createPatience() { let steady = 0, last = -99; const level = t => t - last > REST ? 1 : 10 ** (-LESS * Math.min(1, steady / QUIETER) / 20); return { level, heard(t) { const gap = t - last; steady = gap > REST ? 0 : gap < 3 ? steady + gap : steady; last = t; return level(t); } }; }

export function createHeard({ play, at }) {
  const patience = createPatience(), fast = v => clamp(0.35 + v / 11, 0.35, 1); let time = 0, quiet = 0;
  const say = (name, loud, o) => play(name, at, loud * patience.level(time), o), root = e => e.kind === 'carrot', DOES = {
    touch: e => root(e) && say('blade', fast(e.speed)),
    skin: e => { quiet = time + SKIN; say(e.kind, 1.2 * fast(e.speed)); },
    through: e => { if (time < quiet) return; quiet = time + AGAIN; say(e.kind, fast(e.speed) * (0.8 + 0.4 * e.deep)); },
    // The knock on the board is asked for when the last part begins to split, because that always takes equally long.
    give: e => { patience.heard(time); if (root(e)) say('split', fast(e.speed)); say('chop', fast(e.speed) * (root(e) ? 1 : 0.72), { after: e.board }); },
    lands: b => say('slice', root(b) ? 1 : 0.45, { turn: root(b) ? 1 : 0.7 }),
    laid: () => say('chop', 0.13, { turn: 0.84 }),
  };
  return { on: (what, e) => DOES[what]?.(e), step(dt) { time += dt; } };
}
