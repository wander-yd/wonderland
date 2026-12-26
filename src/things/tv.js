// 影音休息室的電視：換節目。
// The television of the lounge, from the seats before it or standing at it.
import { within, FAR } from '../reach.js';

// screen(): where the television hangs, or nothing when the room has another look.
export default ({ player, rest, menu, rooms, tv, screen }) => ({
  id: 'tv', icon: 'tv', text: () => '換節目', use() { tv.next(); menu.refresh(); },
  near: () => !!screen() && (rest.seat ? !!rest.seat.tv && !rest.up : player.y < 0.5 && player.x > 3.9 && player.x < 5 && player.z < 3.4),
  spots() { const s = screen(); return s && rooms.inside('game') && within(player, s.at, FAR.tv) ? [{ id: 'tv', it: s, box: [s.at[0] - 0.06, s.at[1] - s.h / 2, s.at[2] - s.w / 2, s.at[0] + 0.06, s.at[1] + s.h / 2, s.at[2] + s.w / 2] }] : []; },
});
