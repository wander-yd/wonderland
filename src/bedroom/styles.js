// Wander 臥室有哪些佈置，以及記住選了哪個。
// The ways Wander's bedroom can look, as they stand round the compass.
// The first one is what you get until you choose. Same exports as src/room/styles.js.
// 可以改：第一個是預設的佈置，把想要的移到最前面就好。id 要和檔名一樣。已經選過的人，瀏覽器記住的優先。
export const styles = [{ id: 'maps', zh: '沒畫完的地圖' }, { id: 'cabin', zh: '木屋臥室' }];
export const load = id => Promise.all([import(`./${id}.js`), import(`./${id}-light.js`)]).then(([room, light]) => ({ ...room, light, dim: () => import(`./${id}-off.js`) }));

const KEY = 'wonderland:bedroom';
export function chosen(store = globalThis.localStorage) {
  try { const v = store.getItem(KEY); return styles.some(s => s.id === v) ? v : styles[0].id; } catch { return styles[0].id; }
}
export function choose(id, store = globalThis.localStorage) { try { store.setItem(KEY, id); } catch { /* storage is switched off */ } }

// The compass hangs on the west wall, on your right as you come in.
export const COMPASS = { at: [12.075, 1.5, 8.16], r: 0.13 };
// The preview for the menu, taken from the southwest corner, and the spot just inside the door where the menu puts you.
export const picture = id => new URL(`./pictures/${id}.webp`, import.meta.url).href;
export const DOORWAY = { at: [13.2, 3, 8.15], facing: 0.75 };
