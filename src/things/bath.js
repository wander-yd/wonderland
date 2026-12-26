// 浴缸：放水、把水放掉。
// The tubs. The water is in src/bath/water.js.
import { spoutOf } from '../bath/tub.js';
import { within, box, FAR } from '../reach.js';

const tapOf = b => { const { at: [x, z] } = spoutOf(b.f); return [x, b.y + b.f.h + 0.08, z]; };
export default ({ player, rest, baths }) => {
  const near = () => Math.abs(player.vy) > 0.5 || !!rest.seat && rest.share < 1 ? null : baths.near(player, rest.seat);
  return {
    id: 'bath', icon: 'water', near, text: b => b.want ? '把水放掉' : '放水', use: b => baths.toggle(b),
    spots() { const mine = near(); return baths.list.filter(b => b === mine || !rest.seat && Math.abs(player.y - b.y) < 0.3 && within(player, tapOf(b), FAR.lie)).map(b => ({ id: 'tap:' + b.id, it: b, box: box(tapOf(b), 0.12, 0.14) })); },
  };
};
