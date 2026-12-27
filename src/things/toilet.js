// 馬桶：掀蓋、沖水、蓋上。坐下在 src/sitting.js。
// The toilets. F does what comes next: lid up, sit down, flush, lid down; the pointer picks the lid or the button. What they do is in src/bath/toilets.js.
import { within, box, FAR } from '../reach.js';

const TEXT = { open: '掀起馬桶蓋', flush: '沖水', shut: '蓋上馬桶蓋' };
export default ({ toilets }) => ({
  id: 'toilet', icon: 'toilet', text: ({ does }) => TEXT[does], reset: () => toilets.reset(),
  use: ({ q, does }) => does === 'flush' ? toilets.flush(q) : toilets.lid(q, does === 'open'),
  hand: ({ q, does }) => does === 'flush' ? q.button : does === 'open' ? q.edge : q.raised, sound: ({ does }) => does === 'flush' ? 'flush' : null,
  near: ({ body, rest }) => rest.seat ? [] : toilets.list.filter(q => Math.abs(body.y - q.y) < 0.5 && Math.hypot(body.x - q.bowl[0], body.z - q.bowl[2]) < 1.15).flatMap(q => { const does = toilets.next(q); return does === 'sit' ? [] : [{ it: { id: q.id, q, does }, at: q.bowl }]; }),
  spots: ({ body, rest }) => rest.seat ? [] : toilets.list.filter(q => within(body, q.bowl, FAR.lamp)).flatMap(q => [
    { id: 'lid:' + q.id, it: { id: q.id, q, does: q.open ? 'shut' : 'open' }, box: q.open ? box([q.raised[0], q.y + 0.6, q.raised[2] - 0.02], 0.18, 0.17, 0.03) : box([q.bowl[0], q.y + 0.42, q.bowl[2]], 0.19, 0.04, 0.22) },
    { id: 'flush:' + q.id, it: { id: q.id, q, does: 'flush' }, box: box(q.button, 0.07, 0.04) }]),
});
