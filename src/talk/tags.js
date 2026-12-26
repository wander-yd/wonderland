// 看一句話開頭的幾個字，決定是誰在說。
// Who says a line, from the few letters in front of it, as in Tupperbox and PluralKit. No page and no house: only text.
//
//   w:你好        Wander says 你好. A tag is what comes before the text; [text] is a tag round it, written with the word "text" in the middle.
//   你好          no tag: whoever is given as usual
//   \你好         once as yourself, the one you are playing; \\你好 also forgets who spoke last
//
// Capitals and the wide signs of a Chinese keyboard count as the plain ones: W：你好 is w:你好. The longest tag that fits wins.

// Every sign stays one sign, so places in the plain text are places in the text itself.
export const plain = s => s.replace(/[\uff01-\uff5e]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/\u3000/g, ' ').replace(/[A-Z]/g, c => c.toLowerCase());
const letter = c => /[a-z0-9]/.test(c ?? '');
const halves = tag => { const s = plain(tag), i = s.indexOf('text'); return i < 0 ? [s, ''] : [s.slice(0, i), s.slice(i + 4)]; };

// What is left of the text without this tag, or null when it doesn't have it. A tag that is only letters needs a gap after it, or "w" would take every "what".
export function without(text, tag) {
  const [a, b] = halves(tag), s = plain(text), end = s.length - b.length; if (!a && !b || end < a.length || !s.startsWith(a) || !s.endsWith(b)) return null;
  if (letter(a.at(-1)) && letter(s[a.length]) || letter(b[0]) && letter(s[end - 1])) return null; return text.slice(a.length, end).trim();
}

// tags: { id: ['w:', ...] }. me: who you are playing. usual: who speaks without a tag. how: 'tag', 'usual', 'me' or 'forget'.
export function speaker(text, { tags, me, usual = me }) {
  const said = text.trim(), slashes = /^\\{1,2}/.exec(plain(said))?.[0].length; if (slashes) return { who: me, text: said.slice(slashes).trim(), how: slashes > 1 ? 'forget' : 'me' };
  let best = { who: usual, text: said, how: 'usual' }, long = 0;
  for (const [id, list] of Object.entries(tags)) for (const tag of list) { const rest = without(said, tag), n = halves(tag).join('').length; if (rest !== null && n > long) { long = n; best = { who: id, text: rest, how: 'tag' }; } }
  return best;
}

// What somebody typed as their tags, with spaces between.
export const listOf = typed => [...new Map(typed.replace(/\u3000/g, ' ').split(' ').map(s => s.slice(0, 24)).filter(s => halves(s).join('') && !plain(s).startsWith('\\')).map(s => [plain(s), s])).values()];
// Somebody else who has one of these already: [id, tag], or null.
export function taken(tags, id, list) { for (const [other, theirs] of Object.entries(tags)) if (other !== id) for (const tag of list) if (theirs.some(s => plain(s) === plain(tag))) return [other, tag]; return null; }
