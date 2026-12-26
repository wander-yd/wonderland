// 節日裝飾有哪些選擇，以及記住選了哪個。
// How the shared rooms are decorated. 'plain' is every day; the others hang something up (src/festive/hang.js).
const KEY = 'wonderland:decor';
export const styles = [{ id: 'plain', zh: '平時' }, { id: 'christmas', zh: '聖誕' }];
const known = id => styles.some(s => s.id === id);
// 可以改：最後的兩個 'christmas' 是第一次來時的裝飾，改成 'plain' 就是平時的樣子。
export function chosen() { try { const id = localStorage.getItem(KEY); return known(id) ? id : 'christmas'; } catch { return 'christmas'; } }
export function choose(id) { try { localStorage.setItem(KEY, id); } catch { /* storage is off */ } }
export { known };
