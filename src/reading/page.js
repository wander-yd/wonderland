// 看書的畫面：我的書、翻頁、目錄、字和紙。
// The shelf and the open book, over the picture of the house. It opens from the books on the low table (src/things/book.js).
// Turning is as in the Reading App: a tap on the left 30 % goes back, on the right 30 % forward, in the middle the buttons go or come. A stroke, a wheel and the arrow keys turn too.
import { t, say } from '../words.js';
import { readData, write } from '../kept.js';
import { clamp } from '../maths.js';
import { createBooks } from './books.js';
import { createLeaves } from './leaves.js';

// 可以改：SIZES 是字有幾種大小，SIDE 是左右兩邊各多寬的地方按了會翻頁，SWIPE 是手指要滑多遠才算翻頁，REST 是滾輪停多久（毫秒）之後才能再翻一頁。
const SIZES = [15, 17, 19, 22, 25, 29], SIDE = 0.3, SWIPE = 36, REST = 160, KEY = 'reading';
const PICKS = [['gap', '行距', [['1.3', '窄'], ['1.5', '中'], ['1.8', '寬']]], ['paper', '紙', [['cream', '米黃'], ['white', '白'], ['dark', '深色']]], ['page', '書頁', [['room', '看得見屋子'], ['whole', '佔滿畫面']]]];
const make = (tag, set = {}, ...kids) => { const e = Object.assign(document.createElement(tag), set); e.append(...kids); return e; }, button = (zh, run, set = {}) => say(make('button', { type: 'button', onclick: run, ...set }), zh);

// panel: the empty element in index.html. opened(): the picture gives up keys and menus. leave(): it gets them back. heard(name): a small sound.
export function createReading({ panel, books = createBooks(), opened = () => {}, leave = () => {}, heard = () => {} }) {
  const look = { size: 2, gap: '1.5', paper: 'cream', page: 'room', ...readData(KEY) }; look.size = clamp(look.size | 0, 0, SIZES.length - 1); for (const [k, , options] of PICKS) if (!options.some(o => o[0] === look[k])) look[k] = options[k === 'gap' ? 1 : 0][0];
  const list = make('ul'), says = make('p', { role: 'status' }), input = make('input', { type: 'file', id: 'own-books', accept: '.epub,application/epub+zip', multiple: true, hidden: true }), add = button('加入 EPUB', () => input.click(), { className: 'add' }), away = button('關閉', () => close());
  const shelf = say(make('section', { className: 'shelf' }, make('header', {}, say(make('h2'), '我的書'), away), list, says, add, input), '我的書', 'aria-label'); 
  const text = make('div', { className: 'text' }), frame = make('div', { className: 'frame' }, text), where = make('span'), share = make('span', { ariaLive: 'polite' }), sheet = say(make('article', { className: 'sheet', tabIndex: -1 }, frame, make('footer', {}, where, share)), '書頁', 'aria-label');
  const toc = make('div', { className: 'pop toc', hidden: true }), more = make('div', { className: 'pop', hidden: true }), contents = button('目錄', () => pop(toc)), letters = button('字和紙', () => pop(more)), back = button('回到剛才', () => { const f = from; from = null; back.hidden = true; focus(); if (f) leaves.go(f.chapter, f.share); }, { hidden: true });
  const bar = make('nav', {}, button('合上', () => shut()), contents, letters, back), open = say(make('main', { hidden: true, tabIndex: -1 }, sheet, bar, toc, more), '看書', 'aria-label'); for (const e of [shelf, open]) { e.setAttribute('role', 'dialog'); e.setAttribute('aria-modal', 'true'); } panel.append(shelf, open);
  const titleOf = r => books.own(r) ? r.title : t('古文小集'), authorOf = r => books.own(r) ? r.author : t('張岱、陶淵明、蘇軾等'), focus = () => sheet.focus({ preventScroll: true });
  let row = null, from = null, turn = 0, gone = -1e3, down = null, rolled = -1e3, watch = null;
  const leaves = createLeaves({ sheet, frame, text, sorry: zh => make('p', { textContent: t(zh ?? '這一章打不開') }), turned(p) {
    if (!p.aside) { Object.assign(row, { href: p.href, progression: p.share, share: p.whole, lastRead: new Date().toISOString() }); books.note(row); }
    where.textContent = leaves.book.toc[p.line]?.label || titleOf(row); share.textContent = `${Math.round((row.share ?? 0) * 100)}%`;
  } });

  // The shelf.
  function draw() {
    list.replaceChildren(...books.list().map(r => { const one = make('button', { type: 'button', className: 'one', onclick: () => begin(r) }, make('b', { textContent: titleOf(r) }), make('small', { textContent: authorOf(r) || '\u3000' }), make('i', { textContent: r.share == null ? '' : `${Math.round(r.share * 100)}%` })); const e = make('li', {}, one); if (books.own(r)) { const off = make('button', { type: 'button', textContent: t('移除'), onclick: () => drop(r) }); off.setAttribute('aria-label', t('移除「{name}」', { name: r.title })); e.append(off); } return e; }));
  }
  const rowOf = r => list.children[books.list().indexOf(r)]?.firstChild;
  async function drop(r) {
    if (performance.now() - gone < 600) return; gone = performance.now(); const at = books.list().indexOf(r), undo = await books.remove(r); draw(); (list.children[Math.min(at, list.children.length - 1)]?.firstChild ?? add).focus({ preventScroll: true });
    says.replaceChildren(t('已移除「{name}」', { name: r.title }), ...(undo ? [make('button', { type: 'button', textContent: t('還原'), onclick: async e => { e.target.disabled = true; await undo(); says.textContent = ''; draw(); (rowOf(r) ?? away).focus(); } })] : []));
  }
  input.addEventListener('change', async () => {
    const files = [...input.files]; input.value = ''; if (!files.length) return; add.disabled = true;
    try {
      const { rows, wrong, kept } = await books.add(files, name => { says.textContent = t('正在打開「{name}」', { name }); }); draw();
      says.textContent = [...wrong.map(([name, why]) => t('「{name}」：{why}', { name, why: t(why ?? '這本書打不開') })), ...(kept ? [] : [t('這些書這次存不住，關閉頁面後要再加一次')])].join('\n');
      if (rows.length === 1 && !shelf.hidden) rowOf(rows[0])?.focus();
    } catch (e) { console.warn('The books were not added:', e); says.textContent = t('沒加成，請再試一次'); } finally { add.disabled = false; }
  });

  // The open book.
  async function begin(r) {
    const mine = ++turn; says.textContent = t('正在打開「{name}」', { name: titleOf(r) }); let b;
    try { b = await books.open(r); } catch (e) { if (mine === turn) { console.warn(e); says.textContent = t('「{name}」：{why}', { name: titleOf(r), why: t(e.zh ?? '這本書打不開') }); } return; }
    if (mine !== turn) return b.close(); says.textContent = ''; row = r; from = null; back.hidden = true; shelf.hidden = true; open.hidden = false; bar.classList.remove('off'); where.textContent = titleOf(r); share.textContent = ''; contents.hidden = !b.toc.length;
    toc.replaceChildren(...b.toc.map(q => { const e = make('button', { type: 'button', textContent: q.label, onclick: () => { pop(null); leaves.go(leaves.chapterOf(q.href), 0, q.id); } }); e.style.paddingInlineStart = `${12 + Math.min(q.deep, 4) * 18}px`; return e; })); dress(); focus(); heard('page'); await leaves.begin(b, r);
  }
  function shut() { turn++; leaves.end(); pop(null); open.hidden = true; shelf.hidden = false; dress(); draw(); (rowOf(row) ?? away).focus(); }
  function pop(which) {
    if (!which && document.activeElement?.closest?.('.pop')) focus();
    for (const [e, b] of [[toc, contents], [more, letters]]) { e.hidden = e !== which || !e.hidden; b.setAttribute('aria-expanded', !e.hidden); }
    if (!toc.hidden) { const k = leaves.place?.line; [...toc.children].forEach((e, i) => { if (i === k) { e.setAttribute('aria-current', 'true'); e.scrollIntoView({ block: 'center' }); } else e.removeAttribute('aria-current'); }); }
  }
  // Letters and paper.
  const sized = by => { look.size = clamp(look.size + by, 0, SIZES.length - 1); dress(true); }, less = button('小', () => sized(-1)), big = button('大', () => sized(1));
  const line = (zh, ...kids) => make('fieldset', {}, say(make('legend'), zh), make('div', { className: 'side' }, ...kids)), picks = [];
  more.append(line('字', less, big), ...PICKS.map(([k, zh, options]) => line(zh, ...options.map(([v, name]) => { const b = button(name, () => { look[k] = v; dress(true); }); picks.push([b, k, v]); return b; }))));
  function dress(keep) {
    panel.style.setProperty('--size', `${SIZES[look.size]}px`); panel.style.setProperty('--gap', look.gap); panel.className = open.hidden ? '' : `${look.paper} ${look.page}`; less.disabled = !look.size; big.disabled = look.size === SIZES.length - 1;
    for (const [b, k, v] of picks) b.setAttribute('aria-pressed', look[k] === v); if (keep) write(KEY, look); leaves.set();
  }
  const leaf = by => { pop(null); leaves.turn(by); };

  // Fingers, the mouse and keys.
  // A second finger is a pinch, not a turn; a stroke may end beside the page.
  sheet.addEventListener('pointerdown', e => { down = e.isPrimary && e.button === 0 ? { x: e.clientX, y: e.clientY } : null; }); addEventListener('pointercancel', () => { down = null; }); sheet.addEventListener('dragstart', e => e.preventDefault());
  addEventListener('pointerup', e => {
    if (!down || !e.isPrimary) return; const dx = e.clientX - down.x, dy = e.clientY - down.y; down = null;
    if (Math.abs(dx) > SWIPE && Math.abs(dx) > Math.abs(dy)) return leaf(dx < 0 ? 1 : -1); if (Math.hypot(dx, dy) > 12 || !sheet.contains(e.target) || e.target.closest('a')) return;
    if (!toc.hidden || !more.hidden) return pop(null); const r = sheet.getBoundingClientRect(), x = (e.clientX - r.left) / r.width; if (x < SIDE) leaf(-1); else if (x > 1 - SIDE) leaf(1); else bar.classList.toggle('off');
  });
  text.addEventListener('click', e => { const a = e.target.closest('a'); if (!a) return; e.preventDefault(); const c = leaves.chapterOf(a.dataset.to); if (c < 0) return; from = leaves.place; back.hidden = false; bar.classList.remove('off'); leaves.go(c, 0, a.dataset.at); });
  sheet.addEventListener('wheel', e => { e.preventDefault(); if (e.ctrlKey) return; const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY, goes = e.timeStamp - rolled < REST; if (goes || Math.abs(d) >= 8) rolled = e.timeStamp; if (!goes && Math.abs(d) >= 8) leaf(d > 0 ? 1 : -1); }, { passive: false });
  // Before anybody else hears a key: nobody walks while you read, and nothing opens unseen behind the page. main.js makes this first for that reason.
  addEventListener('keydown', e => {
    if (panel.hidden) return; e.stopImmediatePropagation(); if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') { e.preventDefault(); if (!e.repeat) step(); return; }
    const by = !open.hidden && { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1, ' ': e.shiftKey ? -1 : 1 }[e.key]; if (by && !(e.key === ' ' && e.target.closest?.('button'))) { e.preventDefault(); leaf(by); }
  }, true);
  addEventListener('resize', () => leaves.set()); document.fonts?.ready.then(() => leaves.set());

  // One step back: the small page, the book, the shelf. On a phone the button Back does it too.
  function step() { if (!toc.hidden || !more.hidden) pop(null); else if (!open.hidden) shut(); else close(); }
  function gesture() { if (!panel.hidden && !watch && globalThis.CloseWatcher && matchMedia('(pointer:coarse)').matches) try { watch = new CloseWatcher(); watch.onclose = () => { watch = null; step(); gesture(); }; } catch { watch = null; } else if (panel.hidden) { watch?.destroy(); watch = null; } }
  function close() { turn++; panel.hidden = true; gesture(); document.body.classList.remove('reading'); says.textContent = ''; leave(); }
  return {
    get on() { return !panel.hidden; }, 
    // For a gamepad (src/gamepad.js): what its cross goes through, one page on or back, the buttons shown again, one step back, and everything shut.
    get pages() { if (panel.hidden) return null; const wake = () => bar.classList.remove('off'); return open.hidden ? { boxes: [shelf], wake } : !toc.hidden || !more.hidden ? { boxes: [toc.hidden ? more : toc], wake } : { boxes: [bar], leaf, wake }; },
    back: step, close() { if (!open.hidden) shut(); close(); },
    get covers() { return !panel.hidden && !open.hidden && look.page === 'whole'; }, books,
    async open() { if (!panel.hidden) return; opened(); panel.hidden = false; document.body.classList.add('reading'); shelf.hidden = false; open.hidden = true; dress(); draw(); away.focus({ preventScroll: true }); gesture(); try { await books.fresh(); draw(); } catch (e) { console.warn('No books:', e); } },
  };
}
