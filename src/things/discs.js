// 影音休息室書架上的那疊影碟：挑一片來看。
// The pile of discs on the case of the lounge: every YouTube video that was put on before.
import { within, FAR } from '../reach.js';
import { DISCS } from '../game/lounge.js';

const [x, y, z] = DISCS;
export default ({ menu, screens, watch }) => ({
  id: 'discs', icon: 'record', text: () => '挑一片來看', use() { if (!watch.discs.all.length) return void watch.open(); menu.show('discs'); menu.open(true); },
  near: ({ body, rest }) => !rest.seat && screens()?.TV && body.y < 0.5 && Math.hypot(body.x - x, body.z - z) < 1.1 ? [{ it: 'discs', at: DISCS }] : [],
  spots: ({ body }) => screens()?.TV && within(body, DISCS, FAR.tv) ? [{ id: 'discs', it: 'discs', box: [x - 0.12, y - 0.05, z - 0.12, x + 0.12, y + 0.07, z + 0.12] }] : [],
});
