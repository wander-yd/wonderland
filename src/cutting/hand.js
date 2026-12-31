// 手指怎麼動，刀就怎麼動：兩種切法。這裏沒有畫面，所以可以用程式檢查。
// How a finger or a mouse moves the knife, in two ways to choose from. Pixels in, strokes of the knife out. No picture in here.
//   const hand = createHand(cut); hand.way = 'pull'; hand.press(x, y, t); hand.move(x, y, t); hand.lift(t); hand.step(dt)      t in seconds
import { clamp } from '../maths.js';
import { TAP, SMALL } from './fingers.js';

// 可以改：zh 名字；WAY 刀走一趟，手指要走幾個像素（越小刀越快）；SIDE 左右移多少像素才開始改厚薄；MOST 來回推時一秒最多切幾刀；BACK 來回推時刀往上比往下快幾倍；COAST 切到一半放手時，刀照原來的速度再走幾秒：走得到底就自己切完，走不到就停下來。
export const WAYS = { pull: { zh: '一刀一刀', icon: 'slice' }, rub: { zh: '來回推', icon: 'saw' } };
export const WAY = { pull: 62, rub: 95 }, SIDE = 16, MOST = 3, BACK = 1.5, COAST = 0.13;

export function createHand(cut, { metres = 0.0007 } = {}) {
  // run: how far the hand has gone down without turning back, in strokes; back: how far up since then; base: how many cuts were made, or were certain, when it began to go down; over: the knife has done the cut of this stroke by itself, so what is left of the stroke does not begin the next one.
  const s = { cut, way: 'pull', metres, down: false, x: 0, y: 0, x0: 0, y0: 0, t0: 0, t: 0, far: 0, owed: 0, speed: 0, up: false, run: 0, back: 0, base: 0, over: false };
  const begin = () => { s.run = 0; s.back = 0; s.base = s.cut.due(); s.over = false; };
  // A whole stroke of the hand is always one cut. If the knife was still busy with the one before, it does this one by itself. So up to four strokes a second none is lost, none counts twice, and the knife never stops half way under a hand that has done all.
  const lost = part => s.way === 'pull' && s.run > part * s.cut.need() && s.cut.due() <= s.base;
  return Object.assign(s, {
    press(x, y, t) { Object.assign(s, { down: true, x, y, x0: x, y0: y, t0: t, t, far: 0, owed: 0, speed: 0, up: false }); begin(); s.cut.hold(true); },
    move(x, y, t) {
      if (!s.down) return; const dx = x - s.x, dy = y - s.y, dt = Math.max(0.004, t - s.t); s.x = x; s.y = y; s.t = t; s.far = Math.max(s.far, Math.hypot(x - s.x0, y - s.y0));
      if (s.way === 'pull') {
        const d = dy / WAY.pull; s.speed += (Math.min(14, Math.abs(d) / dt) - s.speed) * 0.5; const side = x - s.x0; s.cut.side(-Math.sign(side) * Math.max(0, Math.abs(side) - SIDE) * s.metres);
        if (d < 0) { if (!s.back && lost(0.92)) s.cut.tap(); s.back -= d; } else if (d > 0) { if (s.back > 0.1) begin(); s.run += d; } if (d > 0 && s.cut.alone && s.cut.due() > s.base) s.over = true; if (d < 0 || d > 0 && !s.over) s.cut.pull(d, s.speed); if (d > 0 && lost(1)) s.cut.tap();
      } else s.owed = Math.min(0.35, s.owed + Math.hypot(dx, dy) / WAY.rub);        // what is more than the knife can do is dropped, never kept for later
    },
    // up: the finger was really lifted; false when another finger takes the knife over.
    lift(t, up = true) {
      if (!s.down) return; const c = s.cut, short = up && t - s.t0 < TAP && s.far < SMALL, miss = Math.min(c.taps || c.alone ? Infinity : c.left() - c.owed, c.need() - s.run), on = s.way === 'pull' && s.run > 0 && s.back < 0.05 && t - s.t < 0.06 && c.due() <= s.base && s.speed * COAST >= miss;
      const more = short || on || !s.back && lost(0.92); s.down = false; c.hold(false); s.owed = 0; if (more) c.tap();
    },
    step(dt) {
      if (!s.down || s.way !== 'rub' || !s.owed) return; const c = s.cut, d = Math.min(s.owed, MOST * c.round(BACK) * dt); s.owed -= d; const v = d / dt;
      if (c.at === 'rising') s.up = true; else if (c.q >= c.top() - 1e-6) s.up = false;
      if (s.up) c.pull(-Math.min(d * BACK, Math.max(0, c.top() - c.q))); else c.pull(d, v);
    },
  });
}
