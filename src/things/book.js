// 茶几上的書：看自己的書。
// The books on the low table by the fire: they open your own shelf (src/reading/page.js). Standing there with F, or a click from the sofa.
import { within, box, FAR } from '../reach.js';

// 可以改：書放在哪裏（和 src/house.js 裏畫的一樣），離多近可以按 F，單位是公尺。
const AT = [9.19, 0.45, 7.4], NEAR = 1.3;
const walks = ({ wx = 0, wz = 0 }) => Math.hypot(wx, wz) > 0.5;
let reached = false;                                                          // a hand was on its way. Whoever walks off then has thought better of it
export default ({ reading }) => ({
  id: 'book', icon: 'book', text: () => '看書', sound: () => 'page', use: (it, who) => { if (who.you && !(reached && walks(who.body))) reading.open(); },
  hand: (it, { rest, body, you }) => { const to = rest.seat || walks(body) ? null : AT; if (you) reached = !!to; return to; },
  near: ({ body, rest }) => !rest.seat && Math.abs(body.y) < 0.5 && Math.hypot(body.x - AT[0], body.z - AT[2]) < NEAR ? [{ it: 'book', at: AT }] : [],
  spots: ({ body }) => within(body, AT, FAR.lamp) ? [{ id: 'book', it: 'book', box: box(AT, 0.16, 0.05, 0.12) }] : [],
});
