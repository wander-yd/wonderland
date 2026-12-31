// 誰注意到發生了什麼事，回應有多大：沒注意到、看一眼、揮手或點頭、起身過來。
// Who notices what happens round them, and how big their answer is. Only rules and chance: no house, no three.js.
// src/life/life.js tells what happens and carries the answers out; where they look is src/life/attention.js.
//
//   const notice = createNotice({ random, look, sign, goes });
//   notice.tell(kind, { id, act, far, cares, can, gone })    something happened that this one can see or hear. Returns the size of the answer: 0 not noticed, 1 a look, 2 a look and a small sign, 3 gets up
//     act     what their hands are at (a gesture of acts.js), or null. far: 0 right here, 1 as far away as it can be noticed
//     cares   what it means to this one, 1 for most. can: whether they could get up for it. gone: seconds since it last was like this
//   notice.tick(dt)               once a picture
//   look(id, kind, secs, wait, again)    they look there in a moment; returns whether they do. again: it was like this not long ago, so it may leave them cold
//   sign(id, kind)                the small answer; goes(id, kind): gets up for it, returns whether they could
//
// Something else to notice: a line in KINDS, a tell() where it happens, and what `sign` and `goes` do for it in life.js.
import { mix } from '../maths.js';

// 可以改：s 是這件事有多引人注意，look 是看幾秒（最短、最長），fresh 是隔多少秒沒見才算「又見面」，沒隔這麼久就只看一眼。
export const KINDS = { 'you come in': { s: 1.15, look: [1.4, 2.4], fresh: 600 } };
// 可以改：SIZES 是在意到多少才會 [看一眼, 揮手或點頭, 起身過來]，LUCK 是每次的運氣，最低和最高乘多少。TAKEN 是手上有事時，還剩多少注意力給身邊；MISS 是有多少機會一開始沒發現，過幾秒才抬頭（0.15 是一百次有十五次）。
export const SIZES = [0.2, 0.46, 0.82], LUCK = [0.65, 1.35], TAKEN = { read: 0.7, draw: 0.6, play: 0.55, snack: 0.8, drink: 0.9 }, MISS = { read: 0.15, draw: 0.2, play: 0.25 };
// 可以改：WAIT 是幾秒後抬頭，LATE 是手上有事的人再慢幾秒，BEFORE 是抬頭後幾秒才揮手或起身，CALM 是有人起身後幾秒內別人不再起身。
export const WAIT = [0.3, 0.9], LATE = [0.2, 1.2], BEFORE = [0.5, 1.3], CALM = 45;

export function createNotice({ random = Math.random, look, sign, goes }) {
  const between = ([a, b]) => mix(a, b, random()); let due = [], calm = 0;
  return {
    tell(kind, { id, act = null, far = 0, cares = 1, can = true, gone = Infinity }) {
      if (random() < (MISS[act] ?? 0)) return 0; const k = KINDS[kind], again = gone < k.fresh, much = k.s * cares * (TAKEN[act] ?? 1) * (1 - 0.25 * far) * between(LUCK), wait = between(WAIT) + (act in TAKEN ? between(LATE) : 0);
      let size = SIZES.filter(v => much >= v).length; if (size > 2 && !can) size = 2; if (again) size = Math.min(size, 1);
      if (size && !look(id, kind, between(k.look), wait, again)) size = 0;
      due = due.filter(d => d.id !== id); if (size > 1) due.push({ id, kind, size, much, wait: wait + between(BEFORE) }); return size;
    },
    tick(dt) {
      calm -= dt; for (const d of due) d.wait -= dt; const now = due.filter(d => d.wait <= 0); if (!now.length) return;
      // Whoever cares most gets up, and only that one. The others greet from where they are.
      const first = d => d.size > 2 && calm <= 0 && !due.some(o => o.size > 2 && o.kind === d.kind && o.much > d.much);
      for (const d of now) if (first(d) && goes(d.id, d.kind)) calm = CALM; else sign(d.id, d.kind);
      due = due.filter(d => d.wait > 0);
    },
  };
}
