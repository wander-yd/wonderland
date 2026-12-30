// 蠟燭：點亮、吹熄。
// The candles. They are switches in src/layout.js too, so what is lit is remembered with the lamps (src/lamps/lamps.js), but one lights or blows them out where they stand.
import { switches } from '../layout.js';
import { roomAt } from '../world.js';
import { within, box, FAR } from '../reach.js';

const all = switches.flatMap(({ s, candles = [] }) => candles.map((at, i) => ({ id: s, key: s + i, at, hand: [at[0], at[1] - 0.02, at[2]] })));
const mine = (q, body) => roomAt(q.at[0], (q.at[1] > 3 ? 3 : 0) + 1, q.at[2]).id === roomAt(body.x, body.y + 0.5, body.z).id;
export default ({ lamps }) => ({
  id: 'candle', icon: 'fire', text: ({ id }) => lamps.on(id) ? '吹熄蠟燭' : '點蠟燭', use: ({ id }) => lamps.set(id, !lamps.on(id)), hand: q => q.hand,
  sound: ({ id }) => lamps.on(id) ? 'puff' : 'strike', act: ({ id }) => lamps.on(id) ? 'blow' : 'reach',
  near: ({ body, rest }) => rest.seat ? [] : all.filter(q => mine(q, body) && Math.hypot(body.x - q.at[0], body.z - q.at[2]) < 1.2).map(q => ({ it: q, at: q.at })),
  spots: ({ body, rest }) => rest.seat ? [] : all.filter(q => mine(q, body) && within(body, q.at, FAR.lamp)).map(q => ({ id: 'candle:' + q.key, it: q, box: box([q.at[0], q.at[1] - 0.03, q.at[2]], 0.1, 0.1) })),
});
