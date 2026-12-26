// 影音休息室的電視：換節目。
// The television of the lounge, from the seats before it or standing at it.
import { within, FAR } from '../reach.js';
import { roomAt } from '../world.js';

// screen(): where the television hangs, or nothing when the room has another look.
export default ({ menu, tv, screen }) => ({
  id: 'tv', icon: 'tv', text: () => '換節目', use() { tv.next(); menu.refresh(); },
  near({ body, rest }) { const s = screen(); return s && (rest.seat ? !!rest.seat.tv && !rest.up : body.y < 0.5 && body.x > 3.9 && body.x < 5 && body.z < 3.4) ? [{ it: 'tv', at: s.at }] : []; },
  spots({ body }) { const s = screen(); return s && roomAt(body.x, body.y + 0.5, body.z).id === 'game' && within(body, s.at, FAR.tv) ? [{ id: 'tv', it: 'tv', box: [s.at[0] - 0.06, s.at[1] - s.h / 2, s.at[2] - s.w / 2, s.at[0] + 0.06, s.at[1] + s.h / 2, s.at[2] + s.w / 2] }] : []; },
});
