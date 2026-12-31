// 攝影模式：把按鈕全部藏起來。
// Photo mode: one press hides everything but the picture. Walking, looking round and zooming go on, and so does a pose or the creator's camera.
// H, Esc or a click or tap on the picture brings everything back. A tap that drags is a look round, not a way out.
import { t } from './words.js';
import { capOf } from './keys.js';

// changed(): the menu no longer takes, or takes again, its part of the screen.
export function createPhoto({ view, tip, changed = () => {} }) {
  let on = false, down = null, late = 0, back = null; const touch = matchMedia('(pointer:coarse)').matches, fingers = new Set();
  function set(now) {
    if (now === on) return; on = now; document.body.classList.toggle('photo', on); clearTimeout(late); tip.classList.toggle('gone', !on); down = null;
    if (on) { tip.textContent = touch ? t('點一下畫面，按鈕就回來') : t('按 {photo} 或點一下畫面，按鈕就回來', { photo: t(capOf('photo')) }); late = setTimeout(() => tip.classList.add('gone'), 1800); view.focus({ preventScroll: true }); }
    if (on && touch && globalThis.CloseWatcher) try { back = new CloseWatcher(); back.onclose = () => { back = null; set(false); }; } catch { back = null; } else if (!on) { back?.destroy(); back = null; }
    changed();
  }
  // Heard before the menu hears it, so that Esc only leaves this.
  addEventListener('keydown', e => { if (on && e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) set(false); } }, true);
  view.addEventListener('pointerdown', e => { fingers.add(e.pointerId); down = on && fingers.size === 1 && !(e.button > 0) ? { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp } : null; });
  view.addEventListener('pointermove', e => { if (down?.id === e.pointerId && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) down = null; });
  view.addEventListener('pointerup', e => { fingers.delete(e.pointerId); if (down?.id === e.pointerId && e.timeStamp - down.at < 350) set(false); });
  view.addEventListener('touchend', e => { if (e.cancelable) e.preventDefault(); });      // or the same tap would press what has just come back under the finger
  view.addEventListener('pointercancel', e => { fingers.delete(e.pointerId); down = null; });
  return { get on() { return on; }, set, toggle() { set(!on); } };
}
