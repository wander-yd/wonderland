// 坐下和起身：按 F、按按鈕，或直接點椅子。
// Sitting down and getting up, by the key and the button for whatever is in front of you (use.js), or by pointing at the seat.
import { FLOOR_Y } from './layout.js';
import { seatBox, seatsNear } from './reach.js';
import { lieOn } from './roll.js';

const lying = s => s.pose === 'lie' || s.lean > 55, wordFor = s => lying(s) ? '躺下' : s.pose === 'lounge' ? '半躺' : '坐下';

// rolls(): told the first time you lie on something you can roll about on.
export function createSitting({ rest, player, world, sound, rolls }) {
  let rolled = false;
  function toggle(s) { const was = rest.seat; if (was ? rest.stand() : rest.sit(s)) sound.sit(was ?? rest.seat); if (rest.seat?.pad && !rest.up && !rolled) { rolled = true; rolls(); } }
  const onFeet = () => !rest.seat && !player.moves.air && !player.moves.prone;
  return {
    toggle,
    // For use.js: the seats you could take, and what gets you up again. pad: you lie down where you stand.
    near: () => rest.seats().map(({ s }) => ({ id: s, at: s.pad ? [player.x + Math.sin(player.facing) * 0.6, player.y, player.z + Math.cos(player.facing) * 0.6] : [s.at[0], FLOOR_Y[s.f] + s.h, s.at[1]], zh: wordFor(s), icon: lying(s) ? 'prone' : 'seat', use: () => toggle(s) })),
    up: () => rest.seat ? { id: 'up', zh: rest.share === 1 ? '起身' : '', icon: 'jump', use: () => toggle() } : null,
    spots: () => onFeet() ? seatsNear(world, player).map(s => ({ id: s, zh: wordFor(s), box: seatBox(s), seat: s, ...s.pad && { top: FLOOR_Y[s.f] + s.h, spot: (x, z) => lieOn(s, { x, z }) }, use: toggle })) : [],
  };
}
