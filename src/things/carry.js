// 可以拿走的東西：杯子、書、水果。拿起來、放下。怎麼拿在手上，在 src/carry/carry.js。
// What can be taken along. Only you do so; the residents have cups and books of their own.
import { KINDS } from '../carry/carry.js';
import { within, FAR } from '../reach.js';

const HALF = 0.06;
export default ({ carry }) => {
  // All of it, however it is turned, or it doesn't light up under the pointer.
  const box = it => {
    const [x, y, z] = carry.middle(it), c = Math.abs(Math.cos(it.at[3])), s = Math.abs(Math.sin(it.at[3])), h = Math.max(0.025, it.lies() / 2 + 0.005), a = it.flat ? it.long : it.thick, [w, d] = it.kind === 'book' ? [(a * c + it.deep * s) / 2, (a * s + it.deep * c) / 2] : [HALF, HALF];
    return [x - w, y - h, z - d, x + w, y + h, z + d];
  };
  const places = who => { const p = carry.place(who.body); return p ? [{ it: { id: 'put', put: p, held: carry.held }, at: p.at }] : []; };
  const offers = who => !who.you || !carry ? [] : carry.held ? places(who) : carry.within(who.body).map(it => ({ it, at: carry.middle(it) }));
  return {
    id: 'carry', icon: it => KINDS[(it.held ?? it).kind].icon, text: it => it.put?.home ? '放回原位' : KINDS[(it.held ?? it).kind].zh[it.put ? 1 : 0], sound: it => KINDS[(it.held ?? it).kind].sound,
    near: offers, side: () => 'R', grip: 0.55, stay: 0.24, deep: 1.35, palm: it => { const o = it.held ?? it; return o.kind === 'fruit' || o.kind === 'book' && (it.put ? !it.put.home || o.homeFlat : o.flat) ? 'down' : 'in'; },
    hand(it) { const o = it.held ?? it; if (it.put) carry.ready(it.put); const [x, y, z] = it.put?.at ?? it.at; return [x, y + (o.kind === 'fruit' ? o.high * 0.8 : it.put && !it.put.home && o.kind === 'book' ? o.thick : o.lies() * 0.5), z]; },
    round: () => carry.round,
    use(it) { if (it.put) carry.put(it.put); else carry.take(it); },
    spots: who => !who.you || !carry ? [] : offers(who).filter(o => within(who.body, o.at, FAR.sit)).map(({ it, at: [x, y, z] }) => ({ id: 'carry:' + it.id, it, box: it.put ? [x - 0.1, y - 0.02, z - 0.1, x + 0.1, y + 0.12, z + 0.1] : box(it) })),
    reset: () => carry?.reset(),
  };
};
