// 每位角色換衣服時，模型的哪些部分要留着。
// Who wears what: for each figure its measures, and which parts of its model stay on under other clothes: head, hair and hands, and what belongs to the person.
import { BODIES } from './bodies.js';
import { OUTFITS } from './outfits.js';
import { openCloset } from './closet.js';
import { restHands } from './reach.js';
import { createGuard } from '../wander/guard.js';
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
// fit: { size, back } when the player gave them another build: the measures now, and how high something was before.
// motion: moves the figure; its hands are told how thick the clothes are (reach.js), and its arms keep out of them (src/wander/guard.js).
export function dressUp(fig, who, own, fit = null, motion = null) {
  const size = fit?.size ?? BODIES[who], keep = !fit ? KEEP[who] : m => { const t = KEEP[who](m); return typeof t === 'function' ? (b, x, y, z) => t(b, x, fit.back(b, y), z) : t; };
  const closet = openCloset(Object.assign(fig, { finish: createFinish(fig, who) }), { size, head: size.head, skin: size.skin, keep, outfits: OUTFITS, own }); if (!motion) return closet;
  const { wear } = closet, guard = motion.guard = createGuard(fig, motion.size), look = () => { const worn = []; fig.group.traverse(o => { if (o.isSkinnedMesh && o.visible) worn.push(o); }); guard.measure(worn); };
  closet.wear = async what => { const before = JSON.stringify(closet.wears), on = await wear(what); if (on && JSON.stringify(closet.wears) !== before) look(); return on; }; look();
  return restHands(closet, motion, who, OUTFITS);
}
export { OUTFITS };
