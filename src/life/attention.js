// 注意力：誰在看誰、看多久，什麼時候移開視線。
// Whom everybody looks at, for how long, and when they look away again. Only rules and chance: no house, no three.js. src/life/life.js says who is near and turns the answer into a point.
//
//   const attention = createAttention({ random })
//   attention.tick(dt)                once a picture, before anybody's step
//   attention.step(id, dt, now)       what they look at now: { who } somebody, { point } a place, or null for straight ahead. aside: [side, down] in degrees, a look past it.
//     now: { others(), often, base, on, shut, asleep }
//       others()  whom they could look at, asked only when they choose: [[id, how much], ...]
//       often     0 to 1, how much they look round for others; base: what they are busy looking at, or null
//       on        { who, talks }: somebody they are doing something with; talks: it is their turn to speak
//       shut      busy with a book or paper: they look up only when something happens. asleep: for nothing
//   attention.notice(id, { key, who | point, why, by, strength, secs, wait })   something worth a look. point may be a function. by: who caused it; they are looked at next.
//             key: the same cause gets weaker each time and comes back over minutes. Returns whether it is noticed.
//   attention.speaks(id, by, secs)    somebody says something: whoever hears it looks at them until they are done, with short breaks
//   attention.met = (a, b) => {}      two have just met each other's eyes
//   attention.at(id), attention.seen(id)   whom they look at, and the last things they noticed: [{ key, why, who, by, time }]
import { mix } from '../maths.js';

// 可以改：每一對數字是最短和最長幾秒。LOOK 是看別人一眼，REST 是兩次之間（愛交際的人短、安靜的人長），HEAR 和 TELL 是聽人說話和自己說話時 [看着, 移開]，WAIT 是過多久才反應。
export const LOOK = [1.5, 3.2], REST = [[4, 9], [9, 20]], HEAR = [[2.4, 4.6], [0.7, 1.4]], TELL = [[1.3, 2.5], [1.1, 2.2]], WAIT = [0.3, 0.9];
// 可以改：移開視線時偏幾度（左右、往下），AFTER 是別人說完後還看幾秒（每個人不同，才不會一起轉開），TIRES 是同一件事每多一次剩下多少，FORGETS 是幾秒忘掉一次，AGAIN 是同兩個人幾秒內不再算「對上眼」。
const PAST = [[14, 26], [-5, 12]], AFTER = [0.2, 2.8], TIRES = 0.6, FORGETS = 80, AGAIN = 20, KEEPS = 8;
// What comes first when two things happen at once.
const RANK = { speaks: 5, happens: 3, comes: 2, looks: 1, glance: 0 };

export function createAttention({ random = Math.random } = {}) {
  const all = new Map(), pairs = new Map(), between = ([a, b]) => mix(a, b, random()); let time = 0, you = null;
  const of = id => { if (!all.has(id)) all.set(id, { now: null, rest: between(REST[0]) * random(), calls: [], turn: 0, away: null, tired: new Map(), seen: [] }); return all.get(id); };
  const past = () => [between(PAST[0]) * (random() < 0.5 ? -1 : 1), between(PAST[1])];
  // Looks at somebody and past them by turns. Starts with looking.
  function turns(s, dt, talks) {
    const [on, off] = talks ? TELL : HEAR; if ((s.turn -= dt) <= 0) { s.away = s.away || !s.turned ? null : past(); s.turned = true; s.turn = between(s.away ? off : on); } return s.away;
  }
  const fresh = s => { s.turn = 0; s.turned = false; s.away = null; };
  function begin(id, s, c) {
    s.now = { ...c, left: c.secs }; fresh(s); s.rest = Math.max(s.rest, 2);
    if (c.why !== 'glance') { s.seen.unshift({ key: c.key, why: c.why, who: c.who ?? null, by: c.by ?? null, time }); s.seen.length = Math.min(s.seen.length, KEEPS); }
    // Whoever is looked at feels it and looks back after a moment.
    if (c.why === 'glance' && c.who !== 'you') attention.notice(c.who, { key: `look:${id}`, who: id, why: 'looks', strength: 0.9, secs: between([1.2, 2.4]), wait: between([0.4, 1.1]) });
  }
  const attention = {
    met: null, get time() { return time; },
    at: id => id === 'you' ? you : all.get(id)?.gone ? null : all.get(id)?.eyes ?? null, seen: id => all.get(id)?.seen ?? [], why: id => all.get(id)?.now?.why ?? null,
    // Whom you have in front of you, or null.
    you(id) { if (id === you) return; you = id; if (id) attention.notice(id, { key: 'look:you', who: 'you', why: 'looks', secs: between([1.8, 3.4]), wait: between(WAIT) }); },
    notice(id, { key, who = null, point = null, why = 'happens', by = null, strength = 1, secs = between(LOOK), wait = between(WAIT), talks = false }) {
      const s = of(id); if (s.asleep && why !== 'speaks') return false; const t = s.tired.get(key) ?? { n: 0, at: time }; t.n = Math.max(0, t.n - (time - t.at) / FORGETS); t.at = time; s.tired.set(key, t);
      if (why !== 'speaks') { const much = strength * TIRES ** t.n; t.n++; if (random() > much) return false; }
      s.calls = s.calls.filter(c => c.key !== key); s.calls.push({ key, who, point, why, by, secs, wait, talks }); return true;
    },
    speaks(id, by, secs) { attention.notice(id, { key: `speaks:${by}`, who: by, why: 'speaks', secs: secs + between(AFTER) }); },
    // They say something themselves, to somebody.
    tells(id, to, secs) { attention.notice(id, { key: 'tells', who: to, why: 'speaks', secs, wait: 0.1, talks: true }); },
    tick(dt) {
      time += dt;
      for (const [a, s] of all) { const b = s.eyes; if (!b || attention.at(b) !== a || b !== 'you' && a > b) continue; const k = a < b ? `${a} ${b}` : `${b} ${a}`; if (time - (pairs.get(k) ?? -AGAIN) >= AGAIN) attention.met?.(a, b); pairs.set(k, time); }
    },
    step(id, dt, { others, often = 0.5, base = null, on = null, shut = false, asleep = false }) {
      const s = of(id); s.asleep = asleep; s.eyes = null; if (asleep) { s.now = null; s.calls = []; return null; }
      for (const c of s.calls) c.wait -= dt;
      const due = s.calls.filter(c => c.wait <= 0).sort((a, b) => RANK[b.why] - RANK[a.why])[0];
      if (due) { s.calls = s.calls.filter(c => c.wait > 0); if (!(on && due.why !== 'speaks' && due.why !== 'happens') && (!s.now || RANK[due.why] >= RANK[s.now.why])) begin(id, s, due); }
      const n = s.now;
      if (n) {
        if ((n.left -= dt) > 0) { const aside = n.why === 'speaks' ? turns(s, dt, n.talks) : null; if (!aside) s.eyes = n.who; return { who: n.who, point: n.point, aside, why: n.why }; }
        s.now = null; fresh(s); if (n.by && n.by !== n.who && n.by !== id) { begin(id, s, { key: n.key, who: n.by, why: 'comes', secs: between([1.2, 2.2]) }); return attention.step(id, 0, { others, often, base, on, shut }); }
        s.rest = between(REST[1].map((v, i) => mix(v, REST[0][i], often))) * (n.why === 'speaks' ? 0.4 : 1);      // after a talk one looks round sooner
      }
      if (on) { if (s.on !== on.who) { s.on = on.who; fresh(s); } const aside = turns(s, dt, on.talks); if (!aside) s.eyes = on.who; return { who: on.who, aside, why: 'with' }; }
      s.on = null;
      if (!shut && (s.rest -= dt) <= 0) {
        const list = others?.() ?? []; let k = random() * list.reduce((a, [, w]) => a + w, 0); const to = list.find(([, w]) => (k -= w) <= 0)?.[0]; s.rest = 1.5;
        if (to) { begin(id, s, { key: `glance:${to}`, who: to, why: 'glance', secs: between(LOOK) }); s.eyes = to; return { who: to, aside: null, why: 'glance' }; }
      }
      return base ? { point: base, base: true } : null;
    },
    // They can't see it any more.
    lost(id) { const s = of(id); s.now = null; s.eyes = null; s.rest = Math.max(s.rest, 1.5); },
    forget(id) { all.delete(id); },
  };
  return attention;
}
