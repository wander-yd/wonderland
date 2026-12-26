// How the shared rooms are decorated. 'plain' is every day; the others hang something up (src/festive/hang.js).
const KEY = 'wonderland:decor';
export const styles = [{ id: 'plain', zh: '平時' }, { id: 'christmas', zh: '聖誕' }];
const known = id => styles.some(s => s.id === id);
export function chosen() { try { const id = localStorage.getItem(KEY); return known(id) ? id : 'christmas'; } catch { return 'christmas'; } }
export function choose(id) { try { localStorage.setItem(KEY, id); } catch { /* storage is off */ } }
export { known };
