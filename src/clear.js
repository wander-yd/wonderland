// 走路或轉視角時，讓按鈕、小地圖和房間名字暫時淡出。
// Clears the picture while you walk or look round: the buttons at the top, the floor plan, the name of the room and what you can do with someone near.
// They come back when you stand still, for a tap or click on the picture, or when the mouse goes to their corner. Buttons you need on the way (#rest, #swap, #moves) always stay, small (prompts.js).
const KEY = 'wonderland:buttons', AFTER = 0.3, BACK = 0.9, HOLD = 4;      // seconds: moving before they go, still before they come back, how long a tap keeps them
export const WAYS = [['auto', '自動'], ['always', '一直顯示'], ['hidden', '隱藏']];

// clear.moving: whether you walk or look round now.
// busy(): something is open that needs its own buttons, so nothing is cleared.
export function createClear({ view, player, camera, busy = () => false }) {
  let mode = 'auto', on = false, moving = false, going = 0, still = BACK, hold = 0, was = null, down = null; try { const m = localStorage.getItem(KEY); if (WAYS.some(([id]) => id === m)) mode = m; } catch { /* storage is off */ }
  const set = now => { if (now !== on) { on = now; document.body.classList.toggle('clear', on); } };
  view.addEventListener('pointerdown', e => { down = e.button > 0 ? null : { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp }; });
  view.addEventListener('pointerup', e => { if (down?.id === e.pointerId && e.timeStamp - down.at < 350 && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 8) hold = HOLD; });
  view.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !e.buttons && e.clientX > innerWidth - 280 && e.clientY < 240) hold = Math.max(hold, 1.2); });
  return {
    get on() { return on; }, get moving() { return moving; }, get mode() { return mode; },
    choose(m) { mode = m; hold = 0; going = 0; still = BACK; try { localStorage.setItem(KEY, m); } catch { /* storage is off */ } },
    step(dt) {
      const now = [camera.yaw, camera.pitch, camera.zoom], turned = !!was && now.some((v, i) => Math.abs(v - was[i]) > 0.02 * dt); was = now; moving = player.speed > 0.3 || turned;
      if (busy()) { going = 0; still = BACK; return set(false); }
      if (moving) { going += dt; still = 0; } else { still += dt; if (still > 0.25) going = 0; }
      hold = Math.max(0, hold - dt);
      if (mode === 'always' || hold) set(false); else if (mode === 'hidden') set(true); else if (going > AFTER) set(true); else if (still >= BACK) set(false);
    },
  };
}
