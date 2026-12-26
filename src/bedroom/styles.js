// The ways Wander's bedroom can look, in the order the compass turns through them.
// The first one is what you get until you choose. Same exports as src/room/styles.js.
export const styles = [{ id: 'maps', zh: '沒畫完的地圖' }, { id: 'cabin', zh: '木屋臥室' }];
export const load = id => Promise.all([import(`./${id}.js`), import(`./${id}-light.js`)]).then(([room, light]) => ({ ...room, light, dim: () => import(`./${id}-off.js`) }));

const KEY = 'wonderland:bedroom';
export function chosen(store = globalThis.localStorage) {
  try { const v = store.getItem(KEY); return styles.some(s => s.id === v) ? v : styles[0].id; } catch { return styles[0].id; }
}
export function choose(id, store = globalThis.localStorage) { try { store.setItem(KEY, id); } catch { /* storage is switched off */ } }
export const after = id => styles[(styles.findIndex(s => s.id === id) + 1) % styles.length];

// The compass hangs on the west wall, on your right as you come in.
export const COMPASS = { at: [12.075, 1.5, 8.16], r: 0.13 };
export const inReach = p => p.y > 2.9 && p.y < 3.4 && p.x > 12 && p.z > 7.4 && Math.hypot(p.x - COMPASS.at[0], p.z - COMPASS.at[2]) < 1.05;
// The preview for the menu, taken from the southwest corner, and the spot just inside the door where the menu puts you.
export const picture = id => new URL(`./pictures/${id}.webp`, import.meta.url).href;
export const DOORWAY = { at: [13.2, 3, 8.15], facing: 0.75 };
