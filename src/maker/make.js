// The one door every character goes through before their figure is built: turns their files into what the player made of them.
import { BODIES } from '../wardrobe/bodies.js';
import { plain } from './look.js';
import { rebuild } from './body.js';
import { dressHead } from './heads.js';

const same = v => v;
// pieces: the files, the first with the bones; they are changed. Returns what the figure's own code has to know:
// k: how much larger than modelled. manner(M). across, along: how much wider and longer the lower body is. blink: other pictures for the eyes. hair: whose hair it is, if not their own.
// fit: what dressUp() needs to cut clothes to this body.
export async function make(who, pieces, look) {
  if (plain(look)) return { k: 1, manner: same, across: 1, along: 1, blink: null, hair: null, fit: null };
  const { blink, hair } = Object.keys(look).some(k => /^(hair|face|eyes|mouth|dye)/.test(k)) ? await dressHead(who, pieces, look) : {}, body = rebuild(who, pieces, look);
  return { k: body.k, manner: body.manner, across: body.across, along: body.along, blink, hair, fit: { size: body.size, back: body.back } };
}
export const measures = (who, made) => made.fit?.size ?? BODIES[who];
