// 浴缸：放水、把水放掉。
// The tubs. The water is in src/bath/water.js.
import { spoutOf } from '../bath/tub.js';
import { within, box, FAR } from '../reach.js';

const tapOf = b => { const { at: [x, z] } = spoutOf(b.f); return [x, b.y + b.f.h + 0.08, z]; };
export default ({ baths }) => {
  const mine = ({ body, rest }) => Math.abs(body.vy) > 0.5 || !!rest.seat && rest.share < 1 ? null : baths.near(body, rest.seat);
  return {
    id: 'bath', icon: 'water', text: b => b.want ? '把水放掉' : '放水', use: b => baths.toggle(b),
    near(who) { const b = mine(who); return b ? [{ it: b, at: tapOf(b) }] : []; },
    spots(who) { const own = mine(who), { body, rest } = who; return baths.list.filter(b => b === own || !rest.seat && Math.abs(body.y - b.y) < 0.3 && within(body, tapOf(b), FAR.lie)).map(b => ({ id: 'tap:' + b.id, it: b, box: box(tapOf(b), 0.12, 0.14) })); },
  };
};
