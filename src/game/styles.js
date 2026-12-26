// 遊戲室有哪些佈置，以及記住選了哪個。
// The ways the game room can look, in the order the little plaque turns through them.
// The first one is what you get until you choose. Same exports as src/room/styles.js.
// 可以改：第一個是預設的佈置，把想要的移到最前面就好。id 要和檔名一樣。已經選過的人，瀏覽器記住的優先。
export const styles = [{ id: 'billiards', zh: '撞球室' }, { id: 'arcade', zh: '電子遊樂場' }, { id: 'esports', zh: '電競房' }, { id: 'lounge', zh: '影音休息室' }, { id: 'tabletop', zh: '桌遊室' }];
export const load = id => Promise.all([import(`./${id}.js`), import(`./${id}-light.js`)]).then(([room, light]) => ({ ...room, light, dim: () => import(`./${id}-off.js`) }));

const KEY = 'wonderland:game-room';
export function chosen(store = globalThis.localStorage) {
  try { const v = store.getItem(KEY); return styles.some(s => s.id === v) ? v : styles[0].id; } catch { return styles[0].id; }
}
export function choose(id, store = globalThis.localStorage) { try { store.setItem(KEY, id); } catch { /* storage is switched off */ } }
export const after = id => styles[(styles.findIndex(s => s.id === id) + 1) % styles.length];

// The plaque hangs over the low bookcase, next to the way through to the pet corner.
export const PLAQUE = { at: [3.52, 1.42, 5.23], w: 0.76, h: 0.21 };
export const inReach = p => p.y < 0.5 && p.x > 0.1 && p.x < 5.05 && p.z < 5.2 && Math.hypot(p.x - PLAQUE.at[0], p.z - PLAQUE.at[2]) < 1.5;
// The preview for the menu, and the spot by the opening to the living room.
export const picture = id => new URL(`./pictures/${id}.webp`, import.meta.url).href;
export const DOORWAY = { at: [4.5, 0, 4.4], facing: -2.4 };
