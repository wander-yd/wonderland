// 拉開和拉上窗簾、床簾，並記住哪些拉上了。
// Draws the curtains and pushes them aside, and remembers which are drawn. Their shapes, and what a line of them holds, are in cloth.js.
//
//   const curtains = createCurtains({ moving, blinds, heard })     blinds: src/curtains/sun.js, which keeps the sun out
//   curtains.hang(room, lines, { moves, group })    those of a room's look; the last look's are taken down
//   curtains.set(q, shut)      q: one of curtains.list: { id, shut, k: how far drawn, sides, edges: where the two inner edges are now, floor, ... }
//   curtains.step(dt)
import { curtains as lines } from '../layout.js';
import { sidesOf, floorOf, place, FLAT } from './cloth.js';
import { readData, write } from '../kept.js';
import { smooth } from '../maths.js';

// 可以改：SECONDS 是拉上要幾秒。
const SECONDS = 1.7;
export const recall = store => { const o = readData('curtains', store); return Array.isArray(o) ? o.filter(v => typeof v === 'string') : []; };

export function createCurtains({ moving, blinds = null, heard = () => {}, store }) {
  const shut = new Set(recall(store)), list = [];
  // While they spread, the folds get flatter.
  const lay = q => { q.sides.forEach((e, i) => { const wide = 1 + (e.wide - 1) * q.k, flat = 1 - (1 - FLAT) * q.k; moving.get(e.id).size(...(q.along === 'z' ? [flat, 1, wide] : [wide, 1, flat])); q.edges[i] = e.end + (e.to - e.end) * q.k; }); blinds?.set(q, q.sides.map((e, i) => i ? [q.edges[i], e.from] : [e.from, q.edges[i]])); };
  function join(c, room) { const q = { ...c, room_: room, floor: floorOf(c), sides: sidesOf(c), shut: shut.has(c.id), t: 1, from: 0, edges: [0, 0] }; q.k = q.shut ? 1 : 0; list.push(q); blinds?.join(q); lay(q); }
  for (const c of lines) join(c, null);
  return {
    list,
    hang(room, now = [], pieces) {
      for (let i = list.length; i--;) if (list[i].room_ === room) { const [q] = list.splice(i, 1); blinds?.leave(q); for (const e of q.sides) moving.drop(e.id); }
      if (now.length) { moving.add([pieces]); for (const c of now) join(c, room); }
    },
    set(q, to = !q.shut) { if (q.shut === to) return; q.shut = to; q.from = q.k; q.t = 0; to ? shut.add(q.id) : shut.delete(q.id); write('curtains', [...shut], store); heard('curtain', place(q, (q.x[0] + q.x[1]) / 2, q.floor + q.y[1])); },
    reset() { for (const q of list) this.set(q, false); if (shut.size) { shut.clear(); write('curtains', [], store); } },
    step(dt) { for (const q of list) if (q.t < 1) { q.t = Math.min(1, q.t + dt / SECONDS); q.k = q.from + ((q.shut ? 1 : 0) - q.from) * smooth(q.t); lay(q); } },
  };
}
