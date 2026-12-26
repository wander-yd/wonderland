// 穿厚衣服時，手放在哪裏才不會陷進布料。
// Where hands rest over thick clothes, so they lie on the cloth instead of in it. It only changes a few numbers of the wearer's manner (src/wander/motion.js)
// at the moment they put something on; nothing is worked out while they move.
//
// In centimetres: [how much higher on the lap when seated, how much higher over the knees when crouching, how much further from the chest in a gesture, how many degrees the arms hang outwards, how much further apart the hands lie on the lap].
// The first three were measured by trying one height after another until no finger went through the cloth. A hand sinks in: raise the number. It floats: lower it.
const REACH = {
  wander: { jacket: [4, 12, 4], hoodie: [2, 12, 0], uniform: [2, 10, 0], gown: [9, 24, 0, 6], dress: [7, 18, 0], knit: [3, 12, 0], coat: [7, 18, 2], yukata: [6, 18, 4], pyjamas: [3, 12, 0], reading: [7, 18, 6], apron: [5, 12, 0] },
  lotus: { jacket: [1, 10, 0], hoodie: [2, 8, 0, 0, 5], uniform: [2, 0, 0], gown: [5, 16, 0, 6], dress: [3, 12, 0, 0, 4], knit: [0, 10, 0], coat: [3, 12, 0], yukata: [1, 10, 0], pyjamas: [0, 10, 0], reading: [2, 12, 0], apron: [4, 10, 0] },
  daisy: { jacket: [3, 12, 0, 8], hoodie: [0, 8, 0], uniform: [0, 10, 0, 8], gown: [7, 18, 0, 11], dress: [5, 14, 0, 8], knit: [2, 12, 0, 8], coat: [5, 14, 6, 8], yukata: [5, 0, 0, 8], pyjamas: [2, 13, 0, 8], reading: [4, 14, 0, 8], apron: [5, 10, 0, 8] },
  metachan: { jacket: [0, 18, 6], hoodie: [2, 14, 6, 0, 4], uniform: [0, 6, 4], gown: [0, 22, 6], dress: [0, 14, 0], knit: [0, 16, 6], coat: [5, 20, 6], yukata: [5, 2, 6], pyjamas: [0, 16, 6], reading: [4, 18, 6], apron: [5, 14, 6] },
};
const USUAL = [4, 12, 2, 4];                     // for clothes somebody brought along
// Which pieces matter for which number: what lies on the lap and the knees, what is on the chest, what is round the hips.
const LAP = ['outer', 'bottom'], SLOTS = [LAP, LAP, ['outer', 'top'], LAP, ['outer', 'top']];

// worn: an outfit's id, or pieces { slot: outfit }.
export function reach(who, worn, outfits) {
  const row = id => outfits[id]?.brought ? USUAL : REACH[who]?.[id] ?? [], pieces = typeof worn === 'object' && worn;
  if (!pieces) return [0, 1, 2, 3, 4].map(i => row(worn)[i] ?? 0);
  // A top that is a robe is on the lap as well.
  const robe = outfits[pieces.top]?.also?.top?.includes('bottom') ? ['top'] : [];
  return SLOTS.map((slots, i) => Math.max(0, ...[...slots, ...(slots === LAP ? robe : [])].map(s => row(pieces[s])[i] ?? 0)));
}
// Follows every change of clothes of this closet.
export function restHands(closet, { manner }, who, outfits) {
  const { wear } = closet, own = { ...manner };
  const settle = worn => { if (closet.own && who === 'lotus' && worn === 'gown') { Object.assign(manner, own, { kneeUp: 0.16, hang: own.hang + 6 }); return; }      // her own gown, whose skirt has bones and lies flat on the lap
    const [lap, knee, chest, hang, apart] = reach(who, worn, outfits); Object.assign(manner, { lapUp: own.lapUp + lap / 100, lapThick: lap / 100, lapOut: own.lapOut + apart / 100, kneeUp: knee / 100, chestOut: chest / 100, hang: own.hang + hang }); if ('kneelUp' in own) manner.kneelUp = own.kneelUp + lap / 100; };
  closet.wear = async what => { const on = await wear(what); if (on) settle(closet.wears); return on; };
  settle(closet.wears); return closet;
}
