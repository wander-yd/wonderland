// 手把：左搖桿走路，右搖桿轉視角，按鈕做鍵盤做的事。哪個按鈕做什麼，寫在 keys.js 的 PADS。
// A gamepad. The left stick walks, as slowly or as fast as you push it, the right one looks round. Every button does what a key does: it sends the press of that key (pad:<name>, keys.js), so nothing else in the house has to know about gamepads.
// While something with buttons is open, the cross goes from one to the next, the lower button presses it and the right one goes back.
// Costs nothing until one is there: the browser tells when somebody presses a button on it.
import { PADS, holding, padNow } from './keys.js';

// 可以改：DEAD 是搖桿要推多少才算（0 到 1），有的手把放開了也不會完全回到中間；太小會自己走。LOOK 是推到底時每秒轉幾弧度，左右和上下。ZOOM 是按住時拉近拉遠的速度。
export const DEAD = 0.18, LOOK = [2.6, 1.7], ZOOM = 2.4;
const FULL = 0.95, HELD = 0.4, AGAIN = 0.13, LB = 4, RB = 5, STICK = 10, CROSS = { 12: [0, -1], 13: [0, 1], 14: [-1, 0], 15: [1, 0] };      // HELD, AGAIN: seconds until the cross goes on by itself, and between two steps

// Both directions together, so that the way round is even: nothing in the middle, then from 0 to 1.
export function stickOf(x = 0, y = 0) { const d = Math.hypot(x, y); if (!(d > DEAD)) return [0, 0]; const k = Math.min(1, (d - DEAD) / (FULL - DEAD)) / d; return [x * k, y * k]; }
export const kindOf = id => /054c|sony|playstation|dualshock|dualsense/i.test(id) ? 'sony' : /057e|nintendo|joy-con|pro controller/i.test(id) ? 'nintendo' : 'xbox';
// The nearest of `all` ([x, y] middles) on that side of `at`; -1 when there is none.
export function nextTo(at, all, [dx, dy]) { let best = -1, least = Infinity; all.forEach(([x, y], i) => { const ahead = (x - at[0]) * dx + (y - at[1]) * dy, aside = Math.abs((x - at[0]) * dy) + Math.abs((y - at[1]) * dx), cost = ahead + aside * 2.5; if (ahead > 4 && cost < least) { least = cost; best = i; } }); return best; }

// send(name, down): presses or lets go of a key. boxes(): what is open and has buttons, the uppermost first, or null. small(): whether that is the little menu beside somebody, which the button that opened it shuts as well. back(): one step out of it. shut(): all of it.
// book(): what you read, or null: { boxes, leaf, wake }. The sticks rest meanwhile. leaf(by) turns a page, and is missing where there is none to turn; wake() shows the buttons, if they are away.
export function createGamepad({ input, camera, send, boxes = () => null, book = () => null, small = () => false, back = () => {}, shut = () => {}, pads = () => navigator.getGamepads?.() ?? [], target = globalThis }) {
  const names = Object.entries(PADS); let there = 0, was = [], held = new Set(), fast = false, wait = 0;
  target.addEventListener('gamepadconnected', () => { there++; }); target.addEventListener('gamepaddisconnected', () => { there = Math.max(0, there - 1); letGo(); });
  // A hand on the keyboard, the mouse or the screen: the picture shows keys again.
  for (const k of ['keydown', 'pointerdown']) target.addEventListener(k, e => { if (e.isTrusted) hands(null); }, true);
  const hands = kind => { if (kind === padNow()) return; holding(kind); globalThis.document?.body?.classList.toggle('pad', !!kind); };
  function letGo() { for (const n of held) send(n, false); held.clear(); input.pad = [0, 0]; input.padRuns = fast = false; was = []; }
  const seen = e => (e.closest('label') ?? e).getBoundingClientRect(), usable = e => { const r = seen(e); return !e.disabled && !e.closest('[aria-hidden=true]') && r.width > 0 && r.height > 0; }, middle = e => { const r = seen(e); return [r.x + r.width / 2, r.y + r.height / 2]; };
  function go(all, dir) {
    const list = all.flatMap(b => [...b.querySelectorAll('button,input,a[href],textarea')]).filter(usable), now = list.find(e => e === document.activeElement); if (!list.length) return;
    if (now?.type === 'range' && dir[0]) { now[dir[0] > 0 ? 'stepUp' : 'stepDown'](Math.max(1, Math.round((now.max - now.min) / (now.step || 1) / 20))); now.dispatchEvent(new Event('input', { bubbles: true })); return; }
    const to = now ? list[nextTo(middle(now), list.map(middle), dir)] : list.find(e => e.checked) ?? list[0]; if (to) { to.focus(); to.scrollIntoView?.({ block: 'nearest' }); }
  }
  return {
    get on() { return there > 0; },
    step(dt) {
      if (!there) return; const p = [...pads()].find(p => p?.connected && p.axes.length >= 2 && (p.mapping === 'standard' || p.buttons.length >= 10)); if (!p || globalThis.document?.hidden) { if (held.size || input.pad.some(v => v)) letGo(); return; }
      const down = p.buttons.map(b => b.pressed || b.value > 0.5), hit = n => down[n] && !was[n], read = book(), walk = read ? [0, 0] : stickOf(p.axes[0], p.axes[1]), look = read ? [0, 0] : stickOf(p.axes[2], p.axes[3]);
      if (down.some(Boolean) || walk.some(v => v) || look.some(v => v)) hands(kindOf(p.id)); if (walk.some(v => v)) input.used = true;
      input.pad = walk; if (hit(STICK)) fast = !fast; if (!walk.some(v => v)) fast = false; input.padRuns = fast;
      // Gently near the middle, for small turns.
      if (look.some(v => v)) { const k = Math.hypot(...look); camera.look(look[0] * k * LOOK[0] * dt, look[1] * k * LOOK[1] * dt); }
      const open = read?.boxes ?? boxes();
      if (open) {
        for (const n of held) { send(n, false); held.delete(n); }
        const inside = open.some(b => b.contains(document.activeElement)), leaf = !read?.leaf ? 0 : (hit(RB) ? 1 : 0) - (hit(LB) ? 1 : 0) || (inside ? 0 : (hit(15) ? 1 : 0) - (hit(14) ? 1 : 0)); if (leaf) read.leaf(leaf);
        const cross = Object.keys(CROSS).find(n => down[n] && (inside || !read?.leaf || !CROSS[n][0])); if (read && (cross || hit(0))) read.wake();
         if (!cross) wait = 0; else if (hit(cross)) { go(open, CROSS[cross]); wait = HELD; } else if ((wait -= dt) <= 0) { go(open, CROSS[cross]); wait = AGAIN; }
        if (hit(0)) { const e = document.activeElement; if (open.some(b => b.contains(e))) e.click(); else go(open, [0, 1]); } if (hit(1) || hit(PADS.use) && small()) back(); if (hit(PADS.menu)) shut();
      } else {
        const by = (down[RB] ? 1 : 0) - (down[LB] ? 1 : 0); if (by) camera.zoomBy(-by * ZOOM * dt);
        for (const [name, n] of names) { if (hit(n)) { held.add(name); send(name, true); } else if (!down[n] && held.delete(name)) send(name, false); }
      }
      was = down;
    },
  };
}
