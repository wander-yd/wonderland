// 影音休息室的電視：換節目。
// The television of the lounge, from the seats before it or standing at it.
import { within, FAR } from '../reach.js';
import { roomAt } from '../world.js';

// screens(): { TV, OVER }, where the television and the screen overhead are, or nothing when the room has another look. What is used is the name of one of them.
export default ({ menu, tv, screens, watch }) => ({
  id: 'tv', icon: 'tv', text: () => tv.mode === 'tube' ? '看 YouTube' : '換節目', use(it) { if (tv.mode === 'tube') return void watch.open(it); tv.next(); menu.refresh(); },
  near({ body, rest }) { const s = screens()?.TV, over = tv.over && !rest.up && rest.seat?.above && rest.seat.tv && screens()?.OVER; if (over) return [{ it: 'OVER', at: over.at }]; return s && (rest.seat ? !!rest.seat.tv && !rest.up : body.y < 0.5 && body.x > 3.9 && body.x < 5 && body.z < 3.4) ? [{ it: 'TV', at: s.at }] : []; },
  spots({ body }) {
    const all = screens(); if (!all || roomAt(body.x, body.y + 0.5, body.z).id !== 'game') return [];
    return ['TV', 'OVER'].filter(k => all[k] && (k === 'TV' || tv.over) && within(body, all[k].at, FAR.tv)).map(k => { const { at: [x, y, z], w, h, up = [0, 1, 0] } = all[k], u = Math.abs(up[0]) * h / 2 + 0.06, v = up[1] * h / 2; return { id: 'tv:' + k, it: k, box: [x - u, y - v, z - w / 2, x + u, y + v, z + w / 2] }; });
  },
});
