// 燈：開燈、關燈。
// The lamps, by the switch on the wall or the chain of the lamp. it: { id: which lamps go together, as in layout.js, hand, how }.
import { lampsNear } from '../reach.js';

const one = ({ s, hand, how }) => ({ id: s, hand, how });
export default ({ rooms, lamps }) => ({
  id: 'lamp', icon: 'lamp', text: ({ id }) => lamps.on(id) ? '關燈' : '開燈', use: ({ id }) => lamps.set(id, !lamps.on(id)),
  hand: it => it.hand, sound: ({ how }) => how === 'chain' ? 'chain' : 'click',
  near: ({ body, rest }) => rest.seat || Math.abs(body.vy) > 0.5 ? [] : lamps.reach(body).map(({ at, ...o }) => ({ it: one(o), at })),
  spots: ({ body }) => lampsNear(body, rooms.list).map((o, i) => ({ id: o.s + i, it: one(o), box: o.box })),
});
