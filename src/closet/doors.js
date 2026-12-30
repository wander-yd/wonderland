// 推開和關上更衣間的衣櫃，鏡子跟着門走。
// Slides the door of the wardrobe in the dressing room open and shut, with its mirror on it.
//
//   const closet = createCloset({ moving, mirrors, heard })
//   closet.set(open), closet.open, closet.now     now: where the hand holds the door, [x, y, z]
import { furniture, FLOOR_Y } from '../layout.js';
import { doorsOf } from './shapes.js';
import { smooth } from '../maths.js';

// 可以改：SECONDS 是門滑開要幾秒。
const SECONDS = 0.95;
export function createCloset({ moving, mirrors = null, heard = () => {} }) {
  const f = furniture.find(q => q.k === 'wardrobe'), { north, slide } = doorsOf(f), y = FLOOR_Y[f.f], at = [f.r[0] + f.r[2] + 0.04, y + 1.04, north[1] - 0.036], now = [...at]; let k = 0, from = 0, t = 1, open = false;
  const lay = () => { moving.get('closet').shift(0, 0, slide * k); mirrors?.slide('dressing', 0, slide * k); now[2] = at[2] + slide * k; };
  return {
    now, get open() { return open; }, get k() { return k; },
    set(to = !open) { if (to === open) return; open = to; from = k; t = 0; heard('slide', at); },
    step(dt) { if (t === 1) return; t = Math.min(1, t + dt / SECONDS); k = from + ((open ? 1 : 0) - from) * smooth(t); lay(); if (t === 1 && !open) heard('knock', at); },
  };
}
