// 窗簾和床簾：拉上、拉開。
// The curtains at windows and beds, drawn by the nearer half; the other half comes along. Those of a bed also by whoever lies in it.
import { FAR } from '../reach.js';
import { place } from '../curtains/cloth.js';

const TEXT = { window: ['拉上窗簾', '拉開窗簾'], bed: ['拉上床簾', '拉開床簾'] };
// 可以改：HAND 是手抓在多高，NEAR 是離布多近才拉得到，ALONG 是手跟着布走多遠（公尺）。
const HAND = 1.25, NEAR = 1.15, ALONG = 0.45;
const span = (q, i) => { const a = q.sides[i].from, b = q.edges[i]; return a < b ? [a, b] : [b, a]; }, along = (q, p) => q.along === 'z' ? [p.z, p.x] : [p.x, p.z];
const gap = (q, i, p) => { const [u, v] = along(q, p), [a, b] = span(q, i); return Math.hypot(Math.max(a - u, 0, u - b), q.at - v); }, nearest = (q, p) => gap(q, 0, p) <= gap(q, 1, p) ? 0 : 1;
const here = (q, p) => Math.abs(p.y - q.floor) < (q.bed ? 1 : 0.4), touch = (q, i, p) => { const [a, b] = span(q, i), [u] = along(q, p); return Math.max(a + 0.05, Math.min(b - 0.05, u)); }, high = q => q.floor + Math.max(q.y[0] + 0.3, HAND);
export default ({ curtains }) => {
  let held = null;                                                    // { q, i, point, u, edge }: the hand that goes along
  return {
    id: 'curtain', icon: 'curtain', text: q => TEXT[q.bed ? 'bed' : 'window'][q.shut ? 1 : 0], use: q => curtains.set(q), stay: 0.5, reset: () => curtains.reset(),
    hand(q, { body }) { const i = nearest(q, body), u = touch(q, i, body), point = place(q, u, high(q), 0.05); held = { q, i, point, u, edge: q.edges[i] }; return point; },
    step() { if (!held) return; const { q, i, point, u, edge } = held; if (q.t === 1 && q.edges[i] !== edge) { held = null; return; } place(q, u + Math.max(-ALONG, Math.min(ALONG, q.edges[i] - edge)), point[1], 0.05).forEach((v, k) => { point[k] = v; }); },
    near: ({ body, rest }) => curtains.list.filter(q => (!rest.seat || q.bed && rest.share === 1) && here(q, body)).map(q => [q, nearest(q, body)]).filter(([q, i]) => gap(q, i, body) < (q.reach ?? NEAR)).map(([q, i]) => ({ it: q, at: place(q, touch(q, i, body), high(q)) })),
    spots: ({ body }) => curtains.list.filter(q => here(q, body)).flatMap(q => [0, 1].filter(i => gap(q, i, body) < FAR.lamp).map(i => { const [a, b] = span(q, i), p = place(q, a, 0, -0.05), r = place(q, b, 0, 0.05); return { id: `curtain:${q.id}:${i}`, it: q, box: [Math.min(p[0], r[0]), q.floor + q.y[0], Math.min(p[2], r[2]), Math.max(p[0], r[0]), q.floor + q.y[1], Math.max(p[2], r[2])] }; })),
  };
};
