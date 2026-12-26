// Lotus 房間有哪些佈置，以及記住選了哪個。
// The ways Lotus's room can look, in the order the little picture turns through them.
// The first one is what you get until you choose.
// 可以改：第一個是預設的佈置，把想要的移到最前面就好。id 要和檔名一樣。已經選過的人，瀏覽器記住的優先。
export const styles = [{ id: 'study', zh: '黑鳳蝶書房' }, { id: 'water', zh: '蓮花水光' }, { id: 'snow', zh: '初雪' }];
export const load = id => Promise.all([import(`./${id}.js`), import(`./${id}-light.js`)]).then(([room, light]) => ({ ...room, light, dim: () => import(`./${id}-off.js`) }));

const KEY = 'wonderland:lotus-room';
export function chosen(store = globalThis.localStorage) {
  try { const v = store.getItem(KEY); return styles.some(s => s.id === v) ? v : styles[0].id; } catch { return styles[0].id; }
}
export function choose(id, store = globalThis.localStorage) { try { store.setItem(KEY, id); } catch { /* storage is switched off */ } }
export const after = id => styles[(styles.findIndex(s => s.id === id) + 1) % styles.length];

// The picture with three butterflies hangs just inside the door, on the right.
export const PICTURE = { at: [4.35, 1.5, 8.27], w: 0.66, h: 0.3 };
export const inReach = p => p.y > 2.9 && p.y < 3.4 && p.x > 3.93 && p.x < 5.03 && p.z > 8.2 && Math.hypot(p.x - PICTURE.at[0], p.z - PICTURE.at[2]) < 1.35;
// The preview for the menu, and the spot just inside the door that it was taken from.
export const picture = id => new URL(`./pictures/${id}.webp`, import.meta.url).href;
export const DOORWAY = { at: [4.4, 3, 8.95], facing: -0.85 };
