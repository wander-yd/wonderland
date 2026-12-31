// 影音休息室書架上的那疊影碟：挑一片，拿起來，放進電視下面的主機。
// The pile of discs on the case of the lounge: every YouTube video that was put on before. One that is chosen while you stand here is taken from the pile and
// put into the console (it: { id, disc }); chosen from anywhere else it just plays.
import { within, FAR } from '../reach.js';
import { DISCS, SLOT } from '../game/lounge.js';

const [x, y, z] = DISCS;
export default ({ menu, screens, watch }) => ({
  id: 'discs', icon: 'record', text: () => '挑一片來看', hand: ({ disc }) => disc ? [[x, y + 0.05, z + 0.07], SLOT] : null, holds: ({ disc }, k) => disc && k ? 'disc' : null, palm: ({ disc }) => disc ? 'in' : null, sound: ({ disc }, k) => disc ? k ? 'click' : 'book' : null, walk: ({ disc }) => disc ? 2.2 : 0,
  use({ disc }, who, k) { if (disc) { if (k) watch.play(disc); return; } if (!watch.discs.all.length) return void watch.open(); menu.show('discs'); menu.open(true); },
  near: ({ body, rest }) => !rest.seat && screens()?.TV && body.y < 0.5 && Math.hypot(body.x - x, body.z - z) < 1.1 ? [{ it: { id: 'discs' }, at: DISCS }] : [],
  spots: ({ body }) => screens()?.TV && within(body, DISCS, FAR.tv) ? [{ id: 'discs', it: { id: 'discs' }, box: [x - 0.12, y - 0.05, z - 0.12, x + 0.12, y + 0.07, z + 0.12] }] : [],
});
