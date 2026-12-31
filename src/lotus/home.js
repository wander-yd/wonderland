// Lotus 在家時：在房間哪裏、光照在身上多亮，和她自己的衣服。
// Lotus at home: her place in each look of her room, and the figures she has for the outfits she was modeled in. The rest is src/people/home.js.
import { FLOOR_Y } from '../layout.js';
import { roomAt } from '../world.js';
import { clearBlock } from '../place.js';
import { createHome as homeOf } from '../people/home.js';
import { createLotus, OUTFITS } from './lotus.js';
import person from './person.js';
import { renewer } from '../maker/renew.js';
import { note, recall } from '../wardrobe/pieces.js';
import { ready as brought } from '../wardrobe/brought.js';
import { ready as prints } from '../wardrobe/own-prints.js';
import { read, write } from '../kept.js';

const PLAIN = OUTFITS[0].id;
const worn = () => recall(read('lotus-wears')) ?? PLAIN, remember = wears => write('lotus-wears', note(wears));

export const createHome = async env => {
  await brought; await prints;                                       // she may have gone to bed in imported clothes, or with a picture of the player's on them
  return homeOf({
    ...person, placeIn: ({ lotus: p }) => p && { ...p, step: p.pose === 'kneel' ? -0.17 : p.step, by: p.step ?? 0.4 },      // by: how far in front of it somebody else has room
    light: { own: [1, 0.97, 0.95], sit: 0.8, stand: 1.15 }, ball: { r: 0.95, up: 0.75 }, lighter: ['hair', 'jacket', 'shoe', 'bow'], sees: room => room.id === 'lotus', own,
  }, env);
};

function own(h) {
  const { arrange, roam, play, away } = h; let wears = worn(), folded = 0, asked = 0;
  // The outfits she was modeled in are a figure each, made the first time she wears it. All share one place, one look and one way of moving.
  // Everything else in the closet goes over the first of them.
  const all = new Set(), closet = new Map(), shapeFor = id => OUTFITS.some(o => o.id === id) ? id : PLAIN, figure = id => closet.get(id) ?? closet.set(id, make(id).catch(e => { closet.delete(id); throw e; })).get(id);
  const dressed = async id => { const l = await figure(shapeFor(id)); return await l.wear(id) ? l : null; };
  async function make(outfit) { const its = h.look, l = await createLotus(h.ground, h.calm, { outfit, shape: its }); l.look = its; all.add(l); return h.add(l); }
  const put = l => { if (h.her?.face && l.face && l !== h.her) l.face.feel = h.her.face.feel; h.her = l; h.detail(h.level); };       // an expression lasts through a change of clothes
  return {
    first: () => dressed(wears).catch(e => { if (wears === PLAIN) throw e; wears = PLAIN; return dressed(wears); }),
    get wears() { return wears; },
    // Changes her clothes. She is drawn again at the same place, sitting or standing as she was.
    async wear(id) {
      const turn = ++asked; if (id === wears && h.her.closet.wears === id || !recall(note(id))) return; let next = await dressed(id); while (next && next.look !== h.look) next = await dressed(id); if (!next || turn !== asked) return;
      if (next !== h.her) h.group.visible = false; wears = next.closet.wears; remember(wears); if (next !== h.her) { put(next); if (h.place) h.settle(); }
    },
    // Another look: all her figures are made again, the one she wears first.
    remake: renewer(async l => {
      const was = h.look, had = new Map(closet); h.look = l; closet.clear();
      try { for (;;) { const w = wears, next = await dressed(w); if (w === wears) return next; } } catch (e) { h.look = was; closet.clear(); for (const [k, v] of had) closet.set(k, v); throw e; }
    }, next => { for (const l of all) if (l.look !== h.look) { h.drop(l); all.delete(l); } put(next); h.fresh(); if (h.place && !h.mine) h.settle(); }),

    free: on => clearBlock(h.world, 'lotus', on),
    spot: () => h.abroad ? { ...h.her.body } : { ...h.door, x: h.place.x + Math.sin(h.place.facing) * h.place.by, y: FLOOR_Y[1], z: h.place.z + Math.cos(h.place.facing) * h.place.by },
    // Her wings: folded where there is no room for them, half folded indoors.
    arrange() { h.her.keepFolded(h.place.tight); arrange(); },
    roam(on) { folded = h.place?.tight ?? 0; if (!on && h.place) h.her.keepFolded(folded); return roam(on); },
    away(on) { folded = 0; away(on); },
    play(dt, now) { const { player: p } = now, out = ['forest', 'petyard'].includes(roomAt(p.x, p.y + 0.5, p.z).id); folded += ((out ? 0 : 0.7) - folded) * (1 - Math.exp(-dt * 3)); h.her.keepFolded(folded); play(dt, now); },
  };
}
