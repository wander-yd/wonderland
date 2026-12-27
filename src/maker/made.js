// 玩家新增的人物、存下的造型，還有能複製給別人的代碼。這裏只有資料，沒有畫面。
// People that players make, and the looks they save. Only facts, no pictures and no house, so figures and tests can use it.
//
//   made     { id: 'new-…', name, from }                 a new person. from: whose files they are built on. How they look and what they wear is kept as for everybody: look:<id> and wears:<id>
//   saved    { id: 'saved-…', who, name, look, wears }   a look somebody can change into: the look as in look.js, the clothes as in wears:<id>
//   origin(id)                       whose files somebody is built on; for those who live here that is themselves
//   pack({ name, from, look, wears }), unpack(text)      the same as a line of text, to keep or to give to somebody. unpack gives null for anything else
//
// Only names of parts, sliders and colours are kept, never the points of a model. So a body or a hairstyle that is made again shows in every saved look.
// What this version does not know stays stored and is only left out when it is put on.
import { shelf, newId } from '../shelf.js';
import { PEOPLE, person } from '../people/all.js';

// 可以改：名字最多幾個字。
export const LONGEST = 24;
export const nameFrom = text => String(text ?? '').replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, LONGEST).trim();
const data = v => v && typeof v === 'object' && !Array.isArray(v), lives = id => PEOPLE.some(p => p.id === id);

export const made = shelf('made', e => typeof e?.id === 'string' && /^new-[\w-]+$/.test(e.id) && lives(e.from) ? { ...e, name: nameFrom(e.name) || '…' } : null);
export const saved = shelf('saved', e => typeof e?.id === 'string' && typeof e.who === 'string' && data(e.look) ? { ...e, name: nameFrom(e.name) || '…', wears: typeof e.wears === 'string' ? e.wears : null } : null);
export const origin = id => made.get(id)?.from ?? id;
export const addSaved = (who, name, look, wears) => { const e = { id: newId('saved'), who, name, look, wears }; saved.put(e); return e; };

// ---- as text
const FRONT = 'WL1.', MOST = 8000;
const to64 = s => { let b = ''; for (const c of new TextEncoder().encode(s)) b += String.fromCharCode(c); return btoa(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const from64 = s => new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));
export const pack = ({ name, from, look, wears }) => FRONT + to64(JSON.stringify({ n: name, f: from, l: look, w: wears }));
export function unpack(text) {
  // Mail and chats break long lines.
  const s = String(text ?? '').replace(/\s+/g, ''); if (!s.startsWith(FRONT) || s.length > MOST) return null;
  try { const { n, f, l, w } = JSON.parse(from64(s.slice(FRONT.length))); return lives(f) && data(l) ? { name: nameFrom(n), from: f, look: l, wears: typeof w === 'string' ? w : null } : null; } catch { return null; }
}
// A look made for a body built on one of us, on a body built on another: what went without saying is said. Their own body stays, because only the base bodies can be chosen.
export function carry(look, from, to) {
  if (from === to) return look; const { v, ...rest } = look, p = person(from); return { hair: from, face: from, skin: p.measures.head.skin, cm: p.cm, ...rest };
}
