// 大家在做什麼就有什麼聲音：翻書、倒茶、放下杯子、坐下，還有 Lumo 睡著時呼嚕。
// The sounds of what everyone does, you too. It watches; nobody has to call it.
//
//   const doings = createDoings({ people, pet, play, purr })
//   people()       [{ id, acts, at: { x, y, z }, seat, you }], acts: src/life/acts.js
//   pet()          { x, y, z, asleep, touched } or nothing.      purr(at, loud)  at: null when he is quiet
//   doings.step(dt)

// 可以改：每個動作開始後第幾秒發出哪個聲音；every 是隔幾秒再來一次。
export const CUES = {
  read: [{ name: 'page', at: 5.55, every: 7 }],
  brew: [{ name: 'tea', at: 3 }, { name: 'cup', at: 8 }],
  drink: [{ name: 'cup', at: 12.4 }],
};
const OFTEN = 0.1, HIGH = 1.1;
// Which of its sounds fall between two moments of a gesture.
export const between = (name, from, to) => (CUES[name] ?? []).filter(({ at, every }) => every ? Math.floor((to - at) / every) > Math.floor((from - at) / every) && to >= at : from < at && to >= at).map(c => c.name);

export function createDoings({ people, pet, play, purr }) {
  const was = new Map(); let wait = 0;
  return { step(dt) {
    if ((wait -= dt) > 0) return; wait = OFTEN;
    for (const { id, acts, at, seat = null, you } of people()) {
      const last = was.get(id), now = { name: acts?.name ?? null, t: acts?.time ?? 0, seat }; was.set(id, now); if (!last) continue;
      const here = [at.x, at.y + HIGH, at.z]; if (now.name && now.t !== last.t) for (const s of between(now.name, last.name === now.name && last.t < now.t ? last.t : 0, now.t)) play(s, here);
      if (!you && now.seat !== last.seat) play('cloth', here);
    }
    const p = pet(), calm = p && (p.asleep || p.touched); purr(calm ? [p.x, p.y, p.z] : null, calm ? p.purr ?? (p.touched ? 1 : 0.6) : 0);
  } };
}
