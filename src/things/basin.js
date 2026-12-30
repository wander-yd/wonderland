// 洗手盆和廚房的水龍頭：開水、關水。
// The taps of the washbasins and the kitchen. The water is in src/bath/taps.js.
import { within, box, FAR } from '../reach.js';

export default ({ taps }) => ({
  id: 'basin', icon: 'water', text: q => q.on ? '關水' : '開水', use: q => taps.toggle(q), hand: q => q.hand, sound: () => 'tap', reset: () => taps.reset(),
  near: ({ body, rest }) => rest.seat ? [] : taps.list.filter(q => Math.abs(body.y - q.y) < 0.5 && Math.hypot(body.x - q.hand[0], body.z - q.hand[2]) < 1.05).map(q => ({ it: q, at: q.hand })),
  spots: ({ body, rest }) => rest.seat ? [] : taps.list.filter(q => within(body, q.mouth, FAR.lamp)).map(q => ({ id: 'basin:' + q.id, it: q, box: box([(q.hand[0] + q.mouth[0]) / 2, q.mouth[1] - 0.06, (q.hand[2] + q.mouth[2]) / 2], 0.13, 0.13) })),
});
