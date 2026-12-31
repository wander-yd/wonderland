// 每位角色換衣服時，模型的哪些部分要留着。
// Dresses a figure: its measures and the parts of its model that stay on under other clothes come from the person's own measures.js.
import { person } from '../people/all.js';
import { BODIES } from './bodies.js';
import { OUTFITS } from './outfits.js';
import { openCloset } from './closet.js';
import { restHands } from './reach.js';
import { createGuard } from '../people/guard.js';
import { createPalms } from '../people/palms.js';
import { createFinish } from '../finish/finish.js';
import { createShoulder } from '../people/shoulder.js';
import { createSoak } from '../people/soak.js';
import { createFringe } from '../face/fringe.js';

// Also gives the figure its finish (src/finish) and the shadow of the hair on the face (src/face/fringe.js), which follow the closet's detail level.
// fit: { size, back } when the player gave them another build: the measures now, and how high something was before.
// joins: false for a model that joined shoulders (src/people/shoulder.js) were not made for.
// motion: moves the figure; its hands are told how thick the clothes are (reach.js), and its arms keep out of them (src/people/guard.js).
export function dressUp(fig, who, own, fit = null, motion = null, { joins = true } = {}) {
  const size = fit?.size ?? BODIES[who], { keep: stays } = person(who).measures, keep = !fit ? stays : m => { const t = stays(m); return typeof t === 'function' ? (b, x, y, z) => t(b, x, fit.back(b, y), z) : t; };
  const closet = openCloset(Object.assign(fig, { finish: createFinish(fig, who) }), { size, head: size.head, skin: size.skin, keep, outfits: OUTFITS, own }), fringe = createFringe(fig), { detail } = closet; fig.soak = createSoak(fig, fig.finish.soaked);
  if (fringe) closet.detail = l => { detail(l); fringe.detail(l); }; if (!motion) return closet;
  motion.palms = createPalms(motion, { meshes: () => fig.group.children.filter(o => o.isSkinnedMesh), names: mesh => mesh.skeleton.bones.map(b => b.name.replace(/_(half|swing|mid)$/, '')) });
  const { joined } = person(who).measures; if (joins && joined?.outfit === own && !fit) { const s = motion.shoulder = createShoulder(fig, motion, joined), { detail: levelled } = closet; s.wear(true); closet.detail = l => { levelled(l); s.detail(l); }; }
  const { wear } = closet, sews = on => motion.shoulder?.wear(on && closet.own), guard = motion.guard = createGuard(fig, motion.size), look = () => { sews(false); const worn = []; fig.group.traverse(o => { if (o.isSkinnedMesh && o.visible) worn.push(o); }); guard.measure(worn); motion.palms.forget(); sews(true); };
  closet.wear = async what => { const before = JSON.stringify(closet.wears), on = await wear(what); if (on && JSON.stringify(closet.wears) !== before) look(); return on; }; look();
  return restHands(closet, motion, who, OUTFITS);
}
export { OUTFITS };
