// 爐子上的紅鍋：站到前面開始煮湯，再按一次放下湯勺。
// The red pot on the stove. Working at it is in src/cooking/cook.js; what gets you away again goes before everything else, like getting up from a seat (main.js).
import { box } from '../reach.js';
import { clamp } from '../maths.js';
import { POT } from '../cooking/pot.js';

// The nearest spot of its rim, or the drawer and the knobs under it would be nearer.
const edge = body => [POT.x - 0.25, 1, clamp(body.z, POT.z - 0.08, POT.z + 0.14)];

export default ({ cook }) => ({
  id: 'pot', icon: 'pot', text: () => '煮湯', use: () => cook.begin(),
  near: ({ you, body }) => you && cook.may() && cook.near(0.6) ? [{ it: 'pot', at: edge(body), work: cook.near(0.3) }] : [],
  spots: ({ you }) => !you || !cook.may() || !cook.near(1.6) ? [] : [{ id: 'pot', it: 'pot', box: box([POT.x, POT.y + 0.08, POT.z], 0.13, 0.09) }],
});
