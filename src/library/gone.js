// Notes that the player deleted a model or a piece of clothing, so that it is deleted in their account too.
// Without this note a missing file counts as cleared by the browser and comes back. Only matters once a library was synced.
export const GONE = 'wonderland:gone';
export function gone(id) {
  try { if (!localStorage.getItem('wonderland:library')) return; const all = JSON.parse(localStorage.getItem(GONE)) ?? []; localStorage.setItem(GONE, JSON.stringify([...new Set([...all, id])])); } catch { /* storage is off */ }
}
