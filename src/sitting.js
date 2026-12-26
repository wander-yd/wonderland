// 坐下和起身：按 F、按按鈕，或直接點椅子。
// Sitting down and getting up, by key, by the button that appears near a seat, or by pointing at the seat.
import { t } from './words.js';
import { FLOOR_Y } from './layout.js';
import { seatBox, seatsNear } from './reach.js';
import { lieOn } from './roll.js';

const lying = s => s.pose === 'lie' || s.lean > 55, wordFor = s => lying(s) ? '躺下' : s.pose === 'lounge' ? '半躺' : '坐下';

// rolls(): told the first time you lie on something you can roll about on.
export function createSitting({ button, rest, player, world, sound, focus, rolls }) {
  let rolled = false, offered = '';
  function toggle(s) { if (rest.seat ? rest.stand() : rest.sit(s)) sound.sit(); if (rest.seat?.pad && !rest.up && !rolled) { rolled = true; rolls(); } }
  button.addEventListener('click', () => { toggle(); focus(); });
  const onFeet = () => !rest.seat && !player.moves.air && !player.moves.prone;
  return {
    toggle,
    // The seat has to be in front of you, or right beside you, before its button says more than its key.
    faces() { const s = rest.near; if (rest.seat || !s || s.pad) return true; const dx = s.at[0] - player.x, dz = s.at[1] - player.z, d = Math.hypot(dx, dz); return d < 0.5 || (dx * Math.sin(player.facing) + dz * Math.cos(player.facing)) / d > 0; },
    offer(prompts) {
      const s = rest.seat ?? rest.near, text = !s ? '' : rest.seat ? (rest.share === 1 ? t('起身') : '') : t(wordFor(s));
      if (text === offered) return; offered = text; button.hidden = !text; if (text) { button.firstElementChild.textContent = text; prompts.pic(button.id, rest.seat ? 'jump' : lying(s) ? 'prone' : 'seat'); }
    },
    spots: () => onFeet() ? seatsNear(world, player).map(s => ({ id: s, zh: wordFor(s), box: seatBox(s), seat: s, ...s.pad && { top: FLOOR_Y[s.f] + s.h, spot: (x, z) => lieOn(s, { x, z }) }, use: toggle })) : [],
  };
}
