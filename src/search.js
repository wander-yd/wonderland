// 選單裏打字找東西：把打的字和每樣東西的名字、別的叫法比一比。
// Finding something in the menu by what it is called. Other names for things are in src/words/also.js.
//
//   find('睡覺', [{ zh: '躺下', names: ['躺下', 'Lie down'], also: '睡覺 休息 sleep' }, …]) gives the best ones first
const tidy = s => s.toLowerCase().normalize('NFKC').replace(/[\s'’「」，。、.!?！？]+/g, ' ').trim();
const inside = (text, q) => /[a-z]/.test(q) ? ` ${text}`.includes(' ' + q) : text.includes(q);      // 'lie' is not in 'butterflies'
// How well one entry fits: its own name first, then the other names, then a word that is somewhere in what was typed.
function fits(q, { names, also = '', in: place = '' }) {
  const own = names.map(tidy), other = tidy(also).split(' ').filter(Boolean); if (own.includes(q)) return 7; if ([...q].length > 1 && own.some(n => n.startsWith(q))) return 6; if (other.includes(q)) return 5; if (own.some(n => inside(n, q))) return 4; if (other.some(w => w.startsWith(q))) return 3; if (other.some(w => inside(w, q))) return 2;
  const within = w => w.length > (/[a-z]/.test(w) ? 2 : 1) && (/[a-z]/.test(w) ? ` ${q} `.includes(` ${w} `) : q.includes(w)); return own.some(within) ? 1.8 : other.some(within) ? 1.5 : tidy(place ?? '').split(' ').includes(q) ? 1 : 0;
}
// One slip in a longer word: a letter too many, too few, wrong, or two the other way round.
function slip(a, b) {
  if (Math.abs(a.length - b.length) > 1 || a === b) return a === b; let i = 0; while (i < a.length && a[i] === b[i]) i++; const x = a.slice(i), y = b.slice(i);
  return x.slice(1) === y || x === y.slice(1) || x.slice(1) === y.slice(1) || x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2);
}
const nearly = (q, { names, also = '' }) => /^[a-z]{4,}$/.test(q) && `${names.map(tidy).join(' ')} ${tidy(also)}`.split(' ').some(w => w.length > 3 && /^[a-z]+$/.test(w) && slip(q, w)) ? 0.5 : 0;
export function find(text, entries, most = 6) {
  const q = tidy(text); if (!q) return []; const seen = new Set();
  return entries.map((e, i) => ({ e, i, s: fits(q, e) || nearly(q, e) })).filter(r => r.s).sort((a, b) => b.s - a.s || a.i - b.i).map(r => r.e).filter(e => { const key = e.names[0] + '|' + (e.in ?? ''); return !seen.has(key) && seen.add(key); }).slice(0, most);
}
