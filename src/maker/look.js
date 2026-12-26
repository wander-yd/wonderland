// What a character can be made of, and what the player chose for each. An empty look is the character as they are.
//
//   { base: 'a', hair: 'lotus', face: 'daisy', eyes: 'lotus', mouth: 'a', dye: '#8fb7d9', cm: 170, head: 1.05, shoulders: 1, waist: 1, arms: 1, legs: 1, build: 1 }
//
// Only what differs from the character's own is kept.
const KEY = 'wonderland:look:';
export const PEOPLE = { wander: { zh: 'Wander', cm: 167 }, lotus: { zh: 'Lotus', cm: 158 }, daisy: { zh: 'Daisy', cm: 160 }, metachan: { zh: 'Metachan', cm: 175 } };
export const CM = [140, 195];
// The sliders: how far each may go, as a share of what the body has by itself. General build only.
export const SHARES = { head: { zh: '頭的大小', least: 0.85, most: 1.2 }, shoulders: { zh: '肩寬', least: 0.85, most: 1.2 }, waist: { zh: '腰圍', least: 0.88, most: 1.2 }, arms: { zh: '手臂長度', least: 0.88, most: 1.12 }, legs: { zh: '腿長', least: 0.85, most: 1.15 }, build: { zh: '體型', least: 0.88, most: 1.2 } };
export const DYES = [['', '原本的'], ['#2b2a33', '黑'], ['#6b4a3a', '棕'], ['#c9a26a', '金'], ['#e9e6ee', '銀白'], ['#b8475a', '紅'], ['#d98aa8', '粉'], ['#7d6bb0', '紫'], ['#5b86bd', '藍'], ['#5f9a86', '綠']];

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// Leaves out what is not known, out of range or no change.
export function tidy(who, look, { bases, heads }) {
  const out = {}, own = PEOPLE[who]; if (!own || !look || typeof look !== 'object') return out;
  if (bases.includes(look.base)) out.base = look.base;
  for (const k of ['hair', 'face', 'eyes', 'mouth']) if (heads[k].includes(look[k]) && look[k] !== (k === 'eyes' || k === 'mouth' ? out.face ?? who : who)) out[k] = look[k];
  if (DYES.some(d => d[0] && d[0] === look.dye)) out.dye = look.dye;
  if (Number.isFinite(look.cm)) { const cm = clamp(Math.round(look.cm), ...CM); if (cm !== own.cm) out.cm = cm; }
  for (const k in SHARES) if (Number.isFinite(look[k])) { const v = Math.round(clamp(look[k], SHARES[k].least, SHARES[k].most) * 100) / 100; if (v !== 1) out[k] = v; }
  return out;
}
export const same = (a, b) => { const k = o => JSON.stringify(Object.entries(o).sort()); return k(a) === k(b); };
export const plain = look => !look || !Object.keys(look).length;
export function kept(who) { try { return JSON.parse(localStorage.getItem(KEY + who)) ?? {}; } catch { return {}; } }
export function keep(who, look) { try { if (plain(look)) localStorage.removeItem(KEY + who); else localStorage.setItem(KEY + who, JSON.stringify(look)); } catch { /* storage is off */ } }
