// 捏角色的總入口：角色出現之前，先照玩家的選擇改好模型。
// The one door every character goes through before their figure is built: turns their files into what the player made of them.
import { BODIES } from '../wardrobe/bodies.js';
import { person } from '../people/all.js';
import { plain } from './look.js';
import { rebuild } from './body.js';
import { dressHead, bare } from './heads.js';

const same = v => v;
// pieces: the files, the first with the bones; they are changed. Returns what the figure's own code has to know:
// k: how much larger than modelled. manner(M). across, along: how much wider and longer the lower body is. blink: other pictures for the eyes. hair: whose hair it is, if not their own.
// fit: what dressUp() needs to cut clothes to this body.
// look.alone: a new person built on this one, without what belongs to that character only (mark in their measures.js).
export async function make(who, pieces, wanted) {
  const { alone, ...look } = wanted ?? {};
  if (alone) for (const d of pieces) if (d.parts) d.parts = d.parts.filter(p => !person(who).measures.mark?.includes(p.name));
  if (plain(look)) return { k: 1, manner: same, across: 1, along: 1, blink: null, hair: null, fit: null };
  const { blink, hair } = Object.keys(look).some(k => /^(hair|face|eyes|mouth|dye|skin)/.test(k)) ? await dressHead(who, pieces, look) : {}, body = rebuild(who, pieces, look);
  return { k: body.k, manner: body.manner, across: body.across, along: body.along, blink, hair, fit: { size: { ...body.size, skin: look.skin ? bare(who, look.skin, body.size.skin) : body.size.skin }, back: body.back } };
}
export const measures = (who, made) => made.fit?.size ?? BODIES[who];
