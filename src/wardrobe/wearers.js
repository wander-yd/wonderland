// Who wears what: for each figure its measures, and which parts of its model stay on under other clothes: head, hair and hands, and what belongs to the person.
import { BODIES } from './bodies.js';
import { OUTFITS } from './outfits.js';
import { openCloset } from './closet.js';
import { createFinish } from '../finish/finish.js';

const HEAD = new Set(['face', 'ear', 'hair', 'inner', 'slit']), onHead = b => /^(head|neck|hair|ahoge)/.test(b), hand = b => /^(hand|lowerArm)/.test(b);
const KEEP = {
  // His extension is part of him, not of his jacket.
  wander: m => HEAD.has(m.name) || m.name === 'flow' || m.name === 'skin' || (m.name === 'neck' ? (b, x, y) => y > 1.381 : m.name === 'flat' && onHead),
  lotus: m => HEAD.has(m.name) || ['flat', 'neck'].includes(m.name) || m.name === 'skin' && hand,
  daisy: m => ['face', 'ear', 'scalp', 'nape', 'hairback', 'front', 'under', 'hair', 'flat', 'braid', 'gold', 'leather'].includes(m.name) || m.name === 'silver' && ((b, x, y) => y > 1.40) || m.name === 'lace' && ((b, x, y, z) => y > 1.36 && z > 0) || m.name === 'body' && ((b, x, y) => hand(b) && y < 0.99 || y > 1.385 && Math.abs(x) < 0.066),
  metachan: m => HEAD.has(m.name) || ['flat', 'neck', 'halo', 'glow', 'wing', 'hands'].includes(m.name),
};
// Also gives the figure its finish (src/finish), which follows the closet's detail level.
export const dressUp = (fig, who, own) => openCloset(Object.assign(fig, { finish: createFinish(fig, who) }), { size: BODIES[who], head: BODIES[who].head, skin: BODIES[who].skin, keep: KEEP[who], outfits: OUTFITS, own });
export { OUTFITS };
