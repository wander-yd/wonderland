// 壁爐：點火、滅火、加柴。
// The fire. In front of it one lights it or puts it out; at the logs beside it one takes a log and lays it on. What burns is in src/hearth/hearth.js.
import { fire } from '../layout.js';
import { within, box, FAR } from '../reach.js';

const [x, y, z] = fire.logs, FRONT = [x + 0.22, y + 0.12, z], [px, py, pz] = fire.pile, PILE = [px, py, pz], RAIL = [x + 0.3, y + 0.2, z + 0.42];
export default ({ hearth }) => ({
  id: 'fire', icon: 'fire', text: ({ id }) => id === 'log' ? '加柴' : hearth.lit ? '滅火' : '點火', reset: () => hearth.reset(),
  use({ id }, who, k) { if (id === 'fire') hearth.light(); else if (k !== 0) hearth.feed(); },
  hand: ({ id }) => id === 'fire' ? FRONT : [PILE, RAIL], sound: ({ id }, k) => id === 'fire' ? hearth.lit ? 'hiss' : 'strike' : k ? 'log' : 'wood', holds: ({ id }, k) => id === 'log' && k ? 'log' : null,
  near: ({ body, rest }) => rest.seat || Math.abs(body.y) > 0.5 ? [] : [['fire', FRONT, 1.45], ['log', PILE, 1.15]].filter(([, p, far]) => Math.hypot(body.x - p[0], body.z - p[2]) < far && body.x > 7).map(([id, at]) => ({ it: { id }, at })),
  spots: ({ body, rest }) => rest.seat || Math.abs(body.y) > 0.5 ? [] : [{ id: 'fire', it: { id: 'fire' }, box: [x - 0.18, y, z - 0.4, x + 0.2, y + 0.5, z + 0.4] }, { id: 'log', it: { id: 'log' }, box: [6.7, 0, 8.95, 7.17, 0.4, 9.4] }].filter(q => within(body, [q.box[3], 0.8, (q.box[2] + q.box[5]) / 2], FAR.lamp)),
});
