// 浴缸：開水、關水、拔塞子、塞住。
// The tubs. F does what comes next: plug in and tap on, tap shut, plug out; the pointer picks the tap or the plug on its chain. The water is in src/bath/water.js.
import { within, box, FAR } from '../reach.js';

// 可以改：WIDE 是排水口旁邊多寬（公尺）也算指着塞子。
const WIDE = 0.13;
const TEXT = { fill: '放水', shut: '關水', open: '開水', pull: '拔塞子', stop: '塞上塞子' };
export default ({ baths }) => {
  const mine = ({ body, rest }) => Math.abs(body.vy) > 0.5 || !!rest.seat && rest.share < 1 ? null : baths.near(body, rest.seat), one = (b, does) => ({ id: b.id, b, does });
  // Filling an empty one takes two touches when the plug hangs over the rim: the plug first, then the tap.
  const steps = ({ b, does }) => does === 'fill' ? b.in_ ? ['open'] : ['stop', 'open'] : [does];
  // The plug can be pointed at on its chain at the rim, and in the drain, all the way up through the water above it.
  const plug = b => {
    const it = one(b, b.in_ ? 'pull' : 'stop'), [x, y, z] = b.drain, chain = box([b.chain[0], b.chain[1] - 0.02, b.chain[2]], 0.05, 0.06);
    return [{ id: 'plug:' + b.id, it, box: chain }, { id: 'drain:' + b.id, it, box: [x - WIDE, y - 0.05, z - WIDE, x + WIDE, Math.max(y + 0.05, b.y + b.up), z + WIDE], lit: b.in_ ? box(b.drain, 0.06, 0.05) : chain }];
  };
  return {
    id: 'bath', icon: 'water', text: ({ does }) => TEXT[does], reset: () => baths.reset(),
    use(it, who, k = 0) { const { b } = it; it.todo ??= steps(it); const does = it.todo[k]; if (does === 'open' || does === 'shut') baths.tap(b, does === 'open'); else if (does) baths.plug(b, does === 'stop'); },
    hand: it => (it.todo = steps(it)).map(s => s === 'open' || s === 'shut' ? it.b.hand : it.b.chain), sound: (it, k) => ['open', 'shut'].includes(it.todo[k]) ? 'tap' : it.todo[k] === 'pull' ? 'plug' : 'chain',
    near(who) { const b = mine(who); return b ? [{ it: one(b, baths.next(b)), at: b.hand }] : []; },
    spots(who) {
      const own = mine(who), { body, rest } = who;
      return baths.list.filter(b => b === own || !rest.seat && Math.abs(body.y - b.y) < 0.3 && within(body, b.hand, FAR.lie)).flatMap(b => [{ id: 'tap:' + b.id, it: one(b, b.on ? 'shut' : !b.in_ && b.level < 0.02 ? 'fill' : 'open'), box: box(b.hand, 0.12, 0.14) }, ...plug(b)]);
    },
  };
};
