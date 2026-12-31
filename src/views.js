// 右上角「視角」按鈕打開的小清單：跟在後面、第一人稱、平面圖。
// The round button 視角: a small list of the ways to look at the house. One more way is one more line here, and never another round button.
import { t, say } from './words.js';
import { icon } from './icons.js';
import { capOf, follow } from './keys.js';

const make = (tag, set = {}, ...kids) => { const e = Object.assign(document.createElement(tag), set); e.append(...kids); return e; };

// list: [{ zh, icon, key, on: () => bool, run }], key from keys.js. The ones that shut others out come first; one with toggle: true is only switched. done(): afterwards.
export function createViews({ button, box, list, done = () => {} }) {
  const rows = list.map(v => { const b = say(make('button', { type: 'button', onclick: () => { v.run(); open(false); done(); } }, icon(v.icon)), v.zh, 'aria-label'); b.append(say(make('span'), v.zh)); if (v.key) { const k = make('kbd'); k.dataset.key = v.key; follow(() => { k.textContent = t(capOf(v.key)); }); b.append(k); } return [b, v]; });
  box.append(...rows.map(([b]) => b)); const read = () => { for (const [b, v] of rows) b.setAttribute('aria-pressed', !!v.on()); };
  function open(on = box.hidden) { box.hidden = !on; button.setAttribute('aria-expanded', on); button.setAttribute('aria-pressed', on); if (on) { read(); rows[0][0].focus({ preventScroll: true }); } }
  button.addEventListener('click', () => { open(); if (box.hidden) done(); });
  addEventListener('pointerdown', e => { if (!box.hidden && !box.contains(e.target) && !button.contains(e.target)) open(false); }, true);
  // Esc shuts it before it opens the menu; the arrow keys go through it instead of walking you.
  addEventListener('keydown', e => { if (box.hidden) return; const by = { ArrowDown: 1, ArrowUp: -1 }[e.code]; if (e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); open(false); button.focus({ preventScroll: true }); } else if (by) { e.preventDefault(); e.stopImmediatePropagation(); const n = rows.length, i = rows.findIndex(([b]) => b === document.activeElement); rows[(i + by + n) % n][0].focus({ preventScroll: true }); } }, true);
  return { list, open, read };
}
