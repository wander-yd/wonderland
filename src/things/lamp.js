// 燈：開燈、關燈。
// The lamps, by the lamp itself or by a switch on the wall. it: which lamps go together, as in layout.js.
import { lampsNear } from '../reach.js';

export default ({ player, rest, rooms, lamps }) => ({
  id: 'lamp', icon: 'lamp', text: s => lamps.on(s) ? '關燈' : '開燈', use: s => lamps.set(s, !lamps.on(s)),
  near: () => rest.seat || Math.abs(player.vy) > 0.5 ? null : lamps.near(player)?.s,
  spots: () => lampsNear(player, rooms.list).map(({ s, box }, i) => ({ id: s + i, it: s, box })),
});
