// 廚房的櫃子、抽屜和焗爐：打開、關上。
// The cupboards, drawers and the oven of the kitchen. How they move is in src/kitchen/opening.js.
import { within, FAR } from '../reach.js';

// 可以改：每種東西的按鈕寫什麼，先是打開，再是關上。
const TEXT = { door: ['打開櫃子', '關上櫃子'], drawer: ['拉開抽屜', '推回抽屜'], oven: ['打開焗爐', '關上焗爐'] };
const HAND = 1.05, grow = ({ lo, hi }) => [...lo, ...hi];
export default ({ cupboards }) => ({
  id: 'cupboard', icon: 'drawer', text: q => TEXT[q.kind][q.open ? 1 : 0], use: q => cupboards.set(q), hand: q => q.now, stay: 0.45, deep: 1.2, reset: () => cupboards.reset(),
  sound: q => q.kind === 'drawer' ? 'slide' : 'latch',
  // The higher ones first: of two drawers right above each other, that is the one a hand finds; whoever crouches finds the lower one.
  near: ({ body, rest }) => rest.seat || body.y > 0.5 || !cupboards.ready ? [] : cupboards.list.filter(q => Math.hypot(q.now[0] - body.x, q.now[2] - body.z) < HAND && (body.x - q.line[0][0]) * q.way[0] + (body.z - q.line[0][2]) * q.way[2] > 0).sort((a, b) => (b.hand[1] - a.hand[1]) * (body.moves?.stance === 'crouch' ? -1 : 1)).map(q => ({ it: q, at: q.now })),
  spots: ({ body, rest }) => rest.seat || body.y > 0.5 || !cupboards.ready ? [] : cupboards.list.filter(q => within(body, [q.now[0], 0.8, q.now[2]], FAR.lamp)).map(q => ({ id: 'cupboard:' + q.id, it: q, box: grow(q.open ? q.wide : q) })),
});
