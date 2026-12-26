// 穿厚衣服時，手放在哪裏才不會陷進布料。
// Where hands rest over thick clothes, so they lie on the cloth instead of in it. It only changes a few numbers of the wearer's manner (src/people/motion.js)
// at the moment they put something on; nothing is worked out while they move.
//
// The numbers are in the reach of each person's measures.js. In centimetres: [how much higher on the lap when seated, how much higher over the knees when crouching, how much further from the chest in a gesture, how many degrees the arms hang outwards, how much further apart the hands lie on the lap].
// The first three were measured by trying one height after another until no finger went through the cloth. A hand sinks in: raise the number. It floats: lower it.
import { person } from '../people/all.js';

const USUAL = [4, 12, 2, 4];                     // for clothes somebody brought along
// Which pieces matter for which number: what lies on the lap and the knees, what is on the chest, what is round the hips.
const LAP = ['outer', 'bottom'], SLOTS = [LAP, LAP, ['outer', 'top'], LAP, ['outer', 'top']];

// worn: an outfit's id, or pieces { slot: outfit }.
export function reach(who, worn, outfits) {
  const row = id => outfits[id]?.brought ? USUAL : person(who)?.measures.reach[id] ?? [], pieces = typeof worn === 'object' && worn;
  if (!pieces) return [0, 1, 2, 3, 4].map(i => row(worn)[i] ?? 0);
  // A top that is a robe is on the lap as well.
  const robe = outfits[pieces.top]?.also?.top?.includes('bottom') ? ['top'] : [];
  return SLOTS.map((slots, i) => Math.max(0, ...[...slots, ...(slots === LAP ? robe : [])].map(s => row(pieces[s])[i] ?? 0)));
}
// Follows every change of clothes of this closet.
export function restHands(closet, { manner }, who, outfits) {
  const { wear } = closet, own = { ...manner };
  const settle = worn => { const lies = closet.own && person(who)?.measures.lies?.[worn]; if (lies) { Object.assign(manner, own, lies, { hang: own.hang + lies.hang }); return; }      // their own outfit, hanging from its own bones
    const [lap, knee, chest, hang, apart] = reach(who, worn, outfits); Object.assign(manner, { lapUp: own.lapUp + lap / 100, lapThick: lap / 100, lapOut: own.lapOut + apart / 100, kneeUp: knee / 100, chestOut: chest / 100, hang: own.hang + hang }); if ('kneelUp' in own) manner.kneelUp = own.kneelUp + lap / 100; };
  closet.wear = async what => { const on = await wear(what); if (on) settle(closet.wears); return on; };
  settle(closet.wears); return closet;
}
