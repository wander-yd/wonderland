// 跳、蹲、趴的按鈕和按鍵。扮演 Lumo 時，它們變成升高和下降。
// Jumping, crouching and lying down, by key or by the round buttons on a touch screen. From a seat they all get you up.
// Held, the first one jumps higher, and the second one sits you down on the floor (src/floor.js). Lumo goes up and down for as long as the first two are held.
import { say } from './words.js';
import { icon } from './icons.js';

export const MOVES = ['jump', 'crouch', 'prone'];                       // also their names in keys.js

// soars(): you fly about without a body (src/observe), so the first two only go up and down. find(id): the button. stand(): gets you up. flew(): told the first time you fly. low(): sits down on the floor.
export function createMoveButtons({ find, input, player, rest, stand, focus, flew, low = () => false, soars = () => false }) {
  const buttons = Object.fromEntries(MOVES.map(n => [n, find(n)])); let tapped = false, sat = false, wait = 0, flies = null; const up = () => soars() || !!player.flight;      // tapped: the jump has begun when the finger came down
  function move(what) { if (input.still || soars()) return; input.used = true; if (rest.seat) stand(); else if (player.flight) { if (what === 'prone') player.flight.lie(); } else if (what === 'jump') player.moves.jump(); else player.moves.take(what); }
  for (const n in buttons) buttons[n].addEventListener('click', e => { if (sat && n === 'crouch' && e.detail) { sat = false; return focus(); } if (n !== 'jump' || !e.detail || !tapped) move(n); tapped = false; focus(); });
  // 可以改：手指按住「蹲下」多久（毫秒）就坐到地上。
  const LONG = 450; { const b = buttons.crouch, off = () => clearTimeout(wait); b.addEventListener('pointerdown', () => { sat = false; off(); if (!up() && !rest.seat && !input.still) wait = setTimeout(() => { sat = low(); }, LONG); }); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(k, off); }
  for (const [n, way] of [['jump', 1], ['crouch', -1]]) { const b = buttons[n], off = () => { input.held = 0; }; b.addEventListener('pointerdown', e => { if (way > 0) { tapped = true; move(n); } else if (!up()) return; if (rest.seat) return; try { b.setPointerCapture(e.pointerId); } catch { /* gone already */ } input.held = way; }); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(k, off); b.addEventListener('contextmenu', e => e.preventDefault()); }
  function name() {
    if (flies === up()) return; flies = up(); if (flies && !soars()) flew();
    for (const [n, zh, rises, pic] of [['jump', '跳', '升高', 'jump'], ['crouch', '蹲下', '下降', 'sink']]) { say(buttons[n], flies ? rises : zh, 'aria-label'); buttons[n].querySelector('svg')?.replaceWith(icon(flies ? pic : n)); }
  }
  return { move, step() { for (const n of ['crouch', 'prone']) buttons[n].setAttribute('aria-pressed', player.flight ? n === 'prone' && player.flight.lying : player.moves.stance === n); name(); } };
}
