// 燈：開燈、關燈。
// The lamps, by the lamp itself or by a switch on the wall. it: which lamps go together, as in layout.js.
import { lampsNear } from '../reach.js';

export default ({ rooms, lamps }) => ({
  id: 'lamp', icon: 'lamp', text: s => lamps.on(s) ? '關燈' : '開燈', use: s => lamps.set(s, !lamps.on(s)),
  near: ({ body, rest }) => rest.seat || Math.abs(body.vy) > 0.5 ? [] : lamps.reach(body).map(({ s, at }) => ({ it: s, at })),
  spots: ({ body }) => lampsNear(body, rooms.list).map(({ s, box }, i) => ({ id: s + i, it: s, box })),
});
