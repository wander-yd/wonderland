// 坐下和起身：按 F、按按鈕，或直接點椅子。
// Sitting down and getting up, by the key and the button for whatever is in front of you (use.js), or by pointing at the seat.
import { FLOOR_Y } from './layout.js';
import { seatBox, seatsNear } from './reach.js';
import { lieOn } from './roll.js';
import { edges } from './bedside.js';

const lying = s => s.pose === 'lie' || s.lean > 55, wordFor = s => lying(s) ? '躺下' : s.pose === 'lounge' ? '半躺' : '坐下';

// held(): the body of the person whose hand you hold, or null. Then a bed is first something to sit on side by side; from its edge you can lie down.
// rolls(): told the first time you lie on something you can roll about on.
// place(bed): where in this bed you lie; with somebody whose hand you hold it is half of it (life.js).
export function createSitting({ rest, player, world, sound, rolls, held = () => null, place = s => s }) {
  let rolled = false;
  function toggle(s) { const was = rest.seat; if (was ? rest.stand() : rest.sit(s)) sound.sit(was ?? rest.seat); if (rest.seat?.pad && !rest.up && !rolled) { rolled = true; rolls(); } }
  const lie = () => { const { seat } = rest; if (rest.then(place(seat.bed))) sound.sit(seat); };
  // The half of the edge for you, so that neither has to walk round the other.
  function edgeOf(s) {
    const mate = s.pose === 'lie' && !s.pad && held(); if (!mate) return s; const two = edges(world, player, s), far = (p, q) => Math.hypot(p.x - q.at[0], p.z - q.at[1]); if (!two.length) return s;
    return far(player, two[0]) + far(mate, two[1]) <= far(player, two[1]) + far(mate, two[0]) ? two[0] : two[1];
  }
  const onFeet = () => !rest.seat && !player.moves.air && !player.moves.prone;
  return {
    toggle,
    // For use.js: the seats you could take, and what gets you up again. pad: you lie down where you stand.
    near: () => rest.seats().map(({ s: bed }) => [bed, edgeOf(bed)]).map(([bed, s]) => ({ id: bed, at: s.pad ? [player.x + Math.sin(player.facing) * 0.6, player.y, player.z + Math.cos(player.facing) * 0.6] : [s.at[0], FLOOR_Y[s.f] + s.h, s.at[1]], zh: wordFor(s), icon: lying(s) ? 'prone' : 'seat', use: () => toggle(s) })),
    up: () => rest.seat?.bed && rest.seat.pose !== 'lie' && rest.share === 1 && !rest.up && !rest.seat.bed.taken ? { id: 'lie', zh: '躺下', icon: 'prone', use: lie } : rest.seat ? { id: 'up', zh: rest.share === 1 ? '起身' : '', icon: 'jump', use: () => toggle() } : null,
    spots: () => onFeet() ? seatsNear(world, player).map(s => ({ s, on: edgeOf(s) })).map(({ s, on }) => ({ id: s, zh: wordFor(on), box: seatBox(s), seat: s, ...s.pad && { top: FLOOR_Y[s.f] + s.h, spot: (x, z) => lieOn(s, { x, z }) }, use: at => toggle(on === s ? at : on) })) : [],
  };
}
