// 爐頭：開火、關火。
// The burners of the stove. The hand turns the knob in front; one can point at the burner or at its knob. What they do is in src/kitchen/stove.js.
import { within, box, FAR } from '../reach.js';

export default ({ stove, cook }) => ({
  id: 'stove', icon: 'fire', text: q => q.on ? '關火' : '開火', use: q => stove.toggle(q), hand: q => q.hand, sound: q => q.on ? 'click' : 'gas', reset: () => stove.reset(),
  near: ({ body, rest }) => rest.seat || body.y > 0.5 ? [] : stove.list.filter(q => !cook?.covered(q) && Math.hypot(q.hand[0] - body.x, q.hand[2] - body.z) < 0.95 && body.x < q.hand[0]).map(q => ({ it: q, at: q.hand })),
  spots: ({ body, rest }) => rest.seat || body.y > 0.5 || !within(body, stove.list[0].at, FAR.lamp) ? [] : stove.list.filter(q => !cook?.covered(q)).flatMap(q => [
    { id: q.id, it: q, box: q.carries === 'pot' ? box([q.at[0], q.at[1], q.at[2]], 0.13, 0.02) : box([q.at[0], q.at[1] + (q.carries ? 0.1 : 0.01), q.at[2]], 0.13, q.carries ? 0.1 : 0.03) }, { id: 'knob:' + q.id, it: q, box: box(q.hand, 0.045) }]),
});
