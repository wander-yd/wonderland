// 每位角色的習慣：多常做什麼，0 到 100。
// What everyone feels like doing on their own, from 0 (never) to 100 (all the time), and the ways of being you can choose for them.
// Wander's come from the notes about him: quiet, curious, happy to wander about and think. The others' are guesses from their rooms. All of them are one tap away from being different.
export const SMALL = [['look', '四處看看'], ['think', '想事情'], ['read', '看書'], ['drink', '喝熱飲'], ['stretch', '伸懶腰'], ['yawn', '打呵欠'], ['hair', '撥頭髮'], ['sway', '輕輕搖擺']];
export const TRIPS = [['stroll', '在屋裡走走'], ['window', '到窗邊看雪'], ['fire', '去壁爐取暖'], ['social', '找其他人聊天'], ['games', '去遊戲室玩'], ['room', '回自己的房間']];
// Whose room 'room' means, by its id in layout.js. The others already live in theirs; for them it stays at 0 and has no slider.
export const ROOM = { wander: 'bedroom' };
export const YOU = [['greet', '跟你打招呼'], ['follow', '跟著你']];
export const LUMO = [['sleep', '睡覺'], ['lie', '趴著和坐著'], ['hover', '飛來飛去'], ['visit', '來找你'], ['follow', '跟著你']];

const order = ['lively', 'look', 'think', 'read', 'drink', 'stretch', 'yawn', 'hair', 'sway', 'stroll', 'window', 'fire', 'social', 'games', 'room', 'greet', 'follow'], person = (...v) => Object.fromEntries(order.map((k, i) => [k, v[i]]));
// 可以改：每一行是一位角色，數字的順序和下面的英文標題一樣。0 是從不，100 是常常。
export const HABITS = {
  //              lively look think read drink stretch yawn hair sway stroll window fire social games room greet follow
  wander: person(45, 60, 75, 35, 30, 20, 15, 5, 5, 75, 55, 25, 15, 40, 60, 40, 10),
  lotus: person(40, 30, 30, 75, 45, 10, 10, 55, 20, 35, 65, 20, 35, 25, 0, 50, 0),
  daisy: person(35, 30, 20, 30, 60, 50, 60, 10, 30, 35, 20, 70, 45, 55, 0, 55, 0),
  metachan: person(35, 35, 35, 40, 55, 5, 0, 15, 10, 40, 70, 25, 35, 30, 0, 60, 0),
  lumo: { sleep: 50, lie: 50, hover: 50, visit: 50, follow: 0 },
};
export const MODES = [
  ['own', '自己的個性', '照每個角色自己的習慣過日子。'], ['calm', '安靜', '留在自己的位子上，只有小動作。'], ['busy', '活潑', '常常起身走動、聊天，小動作也多。'],
  ['follow', '跟著你', '你去哪裡就跟到哪裡，你坐下也會找位子坐。'], ['custom', '自訂', '自己決定做哪些事、做多少。拉動時會先做一次給你看。'],
];
const KEY = 'wonderland:life', clamp = v => Math.min(100, Math.max(0, Math.round(v)));

// What is chosen for each of them, kept in this browser. first: the way of being before anything is chosen.
export function createHabits({ store = globalThis.localStorage, first = 'own' } = {}) {
  let all = {}; try { const v = JSON.parse(store.getItem(KEY)); if (v && typeof v === 'object') all = v; } catch { /* nothing kept, or storage is off */ }
  const keep = () => { try { store.setItem(KEY, JSON.stringify(all)); } catch { /* storage is off */ } }, of = id => all[id] ??= {}, known = m => MODES.some(([k]) => k === m), cache = new Map();
  const made = (id, mode) => {
    const own = HABITS[id]; if (mode === 'own') return own; if (mode === 'custom') return { ...own, ...of(id).custom };
    if (id === 'lumo') return { calm: { sleep: 80, lie: 70, hover: 12, visit: 15, follow: 0 }, busy: { sleep: 8, lie: 30, hover: 100, visit: 100, follow: 0 }, follow: { ...own, follow: 100 } }[mode];
    if (mode === 'calm') return { ...own, lively: 20, stroll: 0, window: 0, fire: 0, social: 0, games: 0, room: 0, follow: 0 };
    if (mode === 'busy') return Object.fromEntries(Object.entries(own).map(([k, v]) => [k, k === 'lively' ? 95 : k === 'follow' || k === 'room' && !ROOM[id] ? v : clamp(v * 0.5 + 45)]));
    return { ...own, lively: Math.max(50, own.lively), follow: 100 };
  };
  const h = {
    mode: id => known(all[id]?.mode) ? all[id].mode : first,
    choose(id, mode) { if (!known(mode)) return; if (mode === 'custom' && !of(id).custom) of(id).custom = { ...made(id, h.mode(id)) }; if (mode === 'follow' && h.mode(id) !== 'follow') of(id).before = h.mode(id); of(id).mode = mode; cache.clear(); keep(); },      // your own mix starts from how they were
    // Comes along with you, or goes back to how they were before that.
    along(id, on = h.mode(id) !== 'follow') { const was = all[id]?.before; h.choose(id, on ? 'follow' : known(was) && was !== 'follow' ? was : first === 'follow' ? 'own' : first); return on; },
    // All the numbers that count now.
    now(id) { if (!cache.has(id)) cache.set(id, made(id, h.mode(id))); return cache.get(id); },
    get: (id, what) => h.now(id)[what] ?? 0,
    set(id, what, v) { h.choose(id, 'custom'); of(id).custom[what] = clamp(v); cache.clear(); keep(); },
  };
  return h;
}
