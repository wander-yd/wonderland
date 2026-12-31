// 書頁：把一章排成一頁一頁，翻頁，字變大或手機轉方向後找回剛才那個字。
// The pages of the open book. A chapter is laid out in columns as wide as a page and moved sideways.
//
//   const leaves = createLeaves({ sheet, frame, text, turned })     sheet: the book, frame: what shows of the text
//   leaves.begin(book, at)      at: { href, progression } or nothing        leaves.end()
//   leaves.turn(1 or -1)        leaves.go(chapter, share, id)       leaves.set()    lays it out again
//   leaves.place                { chapter, share, aside, whole, line }: whole is the share of the whole book, line which line of the contents this is
//   turned(place)               after every turn
import { BookError } from './epub.js';
import { clamp } from '../maths.js';

// 可以改：GAP 是左右兩頁之間空多少，TWO 是書頁至少多寬才排成兩頁，單位是畫面上的點。
const GAP = 52, TWO = 720;
export function createLeaves({ sheet, frame, text, turned, sorry }) {
  // at: which chapter; now, pages: within it. laid: it stands on the page. aim: where it was opened, until a page is turned. mark: the first letter on the page, which other sizes have to find again.
  let book = null, at = 0, now = 0, pages = 1, step = 1, laid = false, aim = null, mark = null, letters = [], turn = 0;
  // The text itself is moved, so everything is measured from its left edge.
  const range = document.createRange(), pageAt = left => Math.floor((left - text.getBoundingClientRect().left + 1) / step), pageOf = e => pageAt(e.getBoundingClientRect().left), named = id => text.querySelector(`[data-id="${CSS.escape(id)}"]`), chapterOf = href => book.chapters.findIndex(c => c.href === href);
  const pageOfLetter = (node, i) => { range.setStart(node, i); range.setEnd(node, Math.min(node.length, i + 1)); const r = range.getClientRects(); return r.length ? pageAt(r[r.length - 1].left) : null; };
  const first = (n, ok) => { let lo = 0, hi = n; while (lo < hi) { const m = (lo + hi) >> 1; if (ok(m)) hi = m; else lo = m + 1; } return lo; };
  // Letters follow each other from page to page, so halving finds the first one here.
  function letter() {
    const here = (node, i) => (pageOfLetter(node, i) ?? now) >= now, node = letters[first(letters.length, k => here(letters[k], letters[k].data.trimEnd().length - 1))]; if (!node) return null;
    const i = first(node.length, k => here(node, k)); return pageOfLetter(node, i) === now ? { node, i } : null;
  }
  // The chapter after this one, or before it. Notes and the like are passed by.
  const next = by => { let c = at + by; while (book.chapters[c]?.aside) c += by; return book.chapters[c] ? c : -1; };
  function place() {
    const c = book.chapters, size = q => q.aside ? 0 : q.size, sum = l => l.reduce((s, q) => s + size(q), 0), aside = !!c[at].aside; let line = -1;
    book.toc.forEach((q, i) => { const k = chapterOf(q.href), e = k === at && q.id && named(q.id); if (k < at || k === at && (!e || pageOf(e) <= now)) line = i; });
    return { chapter: at, href: c[at].href, share: now / pages, aside, whole: now === pages - 1 && next(1) < 0 ? 1 : (sum(c.slice(0, at)) + size(c[at]) * now / pages) / sum(c), line };
  }
  function to(n, slide = false) { now = clamp(n, 0, pages - 1); text.classList.toggle('slide', slide); text.style.transform = `translateX(${-now * step}px)`; mark = letter(); turned(place()); }
  // late: only a picture came, or the chapter is new.
  function set(late = false) {
    if (!laid) return; const w = frame.clientWidth, h = frame.clientHeight, two = w > TWO, column = two ? (w - GAP) / 2 : w; if (!w) return; sheet.classList.toggle('two', two);
    text.classList.remove('slide'); step = w + GAP; Object.assign(text.style, { width: `${w}px`, columnGap: `${GAP}px`, columnWidth: `${column}px`, columnCount: two ? 2 : 1 }); text.style.setProperty('--high', `${h}px`);
    for (const e of text.querySelectorAll('table')) { e.classList.remove('wide'); e.classList.toggle('wide', e.scrollWidth > e.parentElement.clientWidth + 1 || e.offsetWidth > column + 1); }
    pages = Math.max(1, Math.ceil((text.scrollWidth + GAP - 2) / step));
    const was = late && aim ? null : mark, there = aim?.id && named(aim.id); to((was && pageOfLetter(was.node, was.i)) ?? (there ? pageOf(there) : Math.floor((aim?.share ?? now / pages) * pages + 1e-6))); if (was) mark = was;
  }
  async function go(chapter, share = 0, id = '') {
    if (!book || !book.chapters[chapter]) return; const mine = ++turn; let got;
    try { got = await book.chapters[chapter].content(); } catch (e) { if (!(e instanceof BookError)) console.warn(e); got = sorry(e instanceof BookError ? e.message : null); }
    if (mine !== turn) return; at = chapter; aim = { share, id }; mark = null; laid = true; text.replaceChildren(got);
    for (const i of text.querySelectorAll('img')) { i.draggable = false; i.classList.toggle('alone', !i.parentElement.textContent.trim() || i.parentElement === text); if (!i.complete) i.onload = i.onerror = () => { if (mine === turn) set(true); }; }       // a picture that comes late moves the pages
    letters = []; const w = document.createTreeWalker(text, NodeFilter.SHOW_TEXT); while (w.nextNode()) if (w.currentNode.data.trim()) letters.push(w.currentNode);
    set(true);
  }
  // Tab brings a link into sight, and the browser would push the text aside for it.
  text.addEventListener('focusin', e => { frame.scrollLeft = 0; const n = pageOf(e.target); if (n !== now) { aim = null; to(n); } });
  return {
    go, chapterOf, get book() { return book; }, get place() { return laid ? place() : null; },
    set() { if (aim) aim = { ...aim, id: '' }; set(); },
    begin(b, { href, progression = 0 } = {}) { book = b; laid = false; text.replaceChildren(); const c = chapterOf(href); return go(c < 0 ? Math.max(0, b.chapters.findIndex(q => !q.aside)) : c, c < 0 ? 0 : progression); },
    end() { turn++; laid = false; book?.close(); book = null; letters = []; mark = null; text.replaceChildren(); },
    turn(by) { if (!laid) return; if (now + by >= 0 && now + by < pages) { aim = null; return to(now + by, true); } const c = next(by); if (c >= 0) go(c, by < 0 ? 1 - 1e-6 : 0); },
  };
}
