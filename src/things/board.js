// 砧板：站到前面開始切菜，再按一次放下刀。
// The chopping board by the stove. Working at it is in src/cutting/work.js; what gets you away again goes before everything else, like getting up from a seat (main.js).
import { box, within } from '../reach.js';
import { PLACE, BASKET } from '../cutting/cutting.js';

export default ({ work }) => ({
  id: 'board', icon: 'knife', text: () => '切菜', use: kind => work.begin(typeof kind === 'string' && kind !== 'board' ? kind : undefined),
  near: ({ you }) => you && work.may() && work.near(0.75) ? [{ it: 'board', at: [PLACE.x, PLACE.y, PLACE.z] }] : [],
  spots: ({ you, body }) => !you || !work.may() || !work.near(1.6) ? [] : [{ id: 'board', it: 'board', box: box([PLACE.x, PLACE.y + 0.02, PLACE.z], 0.2, 0.04) }, { id: 'willow', it: 'board', box: box([BASKET.x, PLACE.y + 0.05, BASKET.z], 0.11, 0.07) }],
});
