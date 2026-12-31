// 幾根手指同時在畫面上時：哪一根拿刀，哪一根轉畫面，哪兩根其實是想放大。這裏沒有畫面，所以可以用程式檢查。
// Several fingers at once: which one has the knife, which one turns the view, and which two want to make the picture bigger. No picture in here.
// The finger that works has the knife. One that only rests, or touches by accident, takes nothing away from it and cuts nothing.
//   const f = createFingers({ press, move, lift, turn, tap, work }); f.down(id, x, y, t, onBoard); f.move(id, x, y, t); f.up(id, t); f.cancel(id); f.any      pixels and seconds
//   work(dx, dy): how much of a movement is cutting, in pixels.   lift(t, up): up is false when another finger takes over.
// 可以改：START 第二根手指要切多少像素才接過刀；MORE 原來那根也還在切時，要比它多幾倍；LEAP 接過刀時最多補上多少像素（太多刀會跳）；STILL 移多少以內算停著（手指會輕輕抖）；REST 停了幾秒之後再動，算是新的一刀；TAP 和 SMALL 按多短、移多少以內算點一下。
export const START = 10, MORE = 1.3, LEAP = 16, STILL = 3, REST = 0.15, TAP = 0.25, SMALL = 14;

export function createFingers({ press, move, lift, turn, tap, work }) {
  // Each finger: where it came down and when (lx, ly, born), how far it has been from there, where its stroke began (x0, y0, t0), where it settled last and when it really moved (sx, sy, t);
  // sum: how much it has worked, was: before the moment (at) that is being told now, for the fingers are told one after another; from: how much when its stroke began, seen: how much the one with the knife had worked then. had: it had the knife once. idle: it does nothing until it is lifted.
  // knife, eye: the fingers that cut and turn. pair: two that both rested when the second one came down.
  const all = new Map(), s = { knife: null, eye: null, pair: null }, role = f => f.board ? 'knife' : 'eye', has = f => all.get(s[role(f)]);
  const before = (o, t) => !o ? 0 : Math.abs(t - o.at) < 0.006 ? o.was : o.sum;
  const anew = (f, t, x = f.x, y = f.y, now = t) => { f.x0 = x; f.y0 = y; f.t0 = t; f.from = f.sum; f.seen = before(has(f), now); };
  function take(f, t) {
    const o = has(f); s[role(f)] = f.id; f.had = true; if (o) anew(o, t); if (!f.board) return; if (o) lift(t, false);
    const ex = f.x - f.x0, ey = f.y - f.y0, k = Math.min(1, LEAP / (Math.hypot(ex, ey) || 1)); press(f.x - ex * k, f.y - ey * k, t - (t - f.t0) * k); if (ex || ey) move(f.x, f.y, t);
  }
  function leave(f, t, up) { const r = role(f); if (s[r] !== f.id) return false; s[r] = null; for (const o of all.values()) if (o !== f) anew(o, t); if (f.board) lift(up ? t : Infinity, up); return true; }
  const drop = (f, t = f.t) => { f.idle = true; leave(f, t, false); };
  // Two that rested, and now both go apart or together: that is meant for the picture, so neither does anything until it is lifted.
  function apart(t) {
    const [a, b] = s.pair, A = [a.x - a.px, a.y - a.py], B = [b.x - b.px, b.y - b.py], la = Math.hypot(...A), lb = Math.hypot(...B), least = Math.min(la, lb), most = Math.max(la, lb);
    if (least < START || least < 0.4 * most) { if (most > 60) s.pair = null; return; } s.pair = null; if (A[0] * B[0] + A[1] * B[1] < -0.3 * la * lb) { drop(a, t); drop(b, t); }
  }
  Object.defineProperty(s, 'any', { get: () => all.size > 0 });
  return Object.assign(s, {
    down(id, x, y, t, board) {
      const f = { id, board, x, y, lx: x, ly: y, born: t, far: 0, x0: x, y0: y, t0: t, sx: x, sy: y, t, at: t, sum: 0, was: 0, from: 0, seen: 0, had: false, idle: false }, other = [...all.values()].filter(o => !o.idle && o.far < SMALL).at(-1);
      all.set(id, f); anew(f, t); s.pair = other ? [other, f] : null; if (other) for (const o of s.pair) { o.px = o.x; o.py = o.y; } if (!has(f)) take(f, t);
    },
    move(id, x, y, t) {
      const f = all.get(id); if (!f) return; const dx = x - f.x, dy = y - f.y, ex = x - f.sx, ey = y - f.sy, mine = s[role(f)] === id; f.x = x; f.y = y; f.far = Math.max(f.far, Math.hypot(x - f.lx, y - f.ly));
      if (Math.hypot(ex, ey) > STILL) { const w = f.board ? work(ex, ey) : Math.hypot(ex, ey); if (t - f.at >= 0.006) { f.at = t; f.was = f.sum; } if (!mine && (f.sum === f.from || t - f.t > REST)) anew(f, t - 0.016, f.sx, f.sy, t); f.sum += w; f.sx = x; f.sy = y; f.t = t; if (!w && !mine) anew(f, t); }
      if (s.pair?.includes(f)) apart(t); if (f.idle) return; if (mine) { if (f.board) move(x, y, t); else if (s.knife === null && f.far > STILL) turn(dx, dy); return; }
      const o = has(f), did = f.sum - f.from; if (did > START && (!o || did > MORE * (o.sum - f.seen))) take(f, t);
    },
    up(id, t) {
      const f = all.get(id); if (!f) return; const o = has(f); all.delete(id); if (s.pair?.includes(f)) s.pair = null; if (leave(f, t, true)) return;
      if (f.board && !f.idle && !f.had && t - f.born < TAP && f.far < SMALL && (!o || t - o.t > TAP)) tap();      // a tap beside a finger that rests
    },
    cancel(id) { const f = all.get(id); if (!f) return; drop(f); all.delete(id); if (s.pair?.includes(f)) s.pair = null; },
    // Everything is let go, and does nothing until it is lifted: all is cut, or the page went away.
    rest() { for (const f of all.values()) drop(f); s.pair = null; }, clear() { this.rest(); all.clear(); },
  });
}
