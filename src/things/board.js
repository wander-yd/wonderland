// 砧板：站到前面開始切菜，再按一次放下刀。
// The chopping board by the stove. Working at it is in src/cutting/work.js; what gets you away again goes before everything else, like getting up from a seat (main.js).
import { box } from '../reach.js';
import { clamp } from '../maths.js';
import { PLACE, BASKET } from '../cutting/cutting.js';

// The nearest spot of its front edge: from its middle it would be further away than the drawer under it and the knobs of the stove, and those would win.
const edge = body => [PLACE.x - 0.28, PLACE.y, clamp(body.z, PLACE.z - 0.2, PLACE.z + 0.15)];

export default ({ work }) => ({
  id: 'board', icon: 'knife', text: () => '切菜', use: kind => work.begin(typeof kind === 'string' && kind !== 'board' ? kind : undefined),
  near: ({ you, body }) => you && work.may() && work.near(0.75) ? [{ it: 'board', at: edge(body), work: work.near(0.3) }] : [],
  spots: ({ you, body }) => !you || !work.may() || !work.near(1.6) ? [] : [{ id: 'board', it: 'board', box: box([PLACE.x, PLACE.y + 0.02, PLACE.z], 0.2, 0.04) }, { id: 'willow', it: 'board', box: box([BASKET.x, PLACE.y + 0.05, BASKET.z], 0.11, 0.07) }],
});
