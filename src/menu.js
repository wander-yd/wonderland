// 選單本身。任何檔案都可以用 menu.add() 加一行；放在哪裏寫在 places.js。
// The one menu for everything that can be switched. Any part of the house says what it has:
//
//   menu.add({ is: 'time', kind: 'pick', zh: '時間', options: [['day', '白天'], …], get: () => id, set: async id => {} });
//
// is: its own name, which src/places.js puts on a page (or on two). Rows of one kind, such as ten sliders, may share a name. Nobody chooses a page here.
// Kinds, and no others:
//   pick      up to four fixed words side by side             list      a row that opens all its choices: for more than four, or a list that grows. pic: with pictures
//   pictures  cards in a grid (tall or small)                 words     many words in a grid
//   switch, slider (show: () => '110%' prints its value), colours, button, text (only for what can't be undone, went wrong, or is owed), own (build(act, page) returns [element, read])
// Write names in Chinese; the menu shows them in the chosen language (words.js). In options, [value, name, true] or own: true is a name to leave as it is. Other names to find it by: src/words/also.js.
// finds: () => [{ zh, run }] for what is inside an own row. quiet: true keeps the choices of a row out of the search, where their names say nothing by themselves (近, 中, 遠).
// Rows call `set` when touched and read `get` again after every change, so other ways of switching stay in step: call menu.refresh() from those.
// Over the picture instead of on a page: place: 'stage' (buttons) or 'status' (a short text), with on: (page, part) => bool. bare: true leaves out the name, where the page says it already.
//
// It is one strip at the bottom, on a phone on its side at the left: the pages of a part at the top, one page, and the parts below. Nothing slides sideways.
import { t, say, language, inAll } from './words.js';
import { icon } from './icons.js';
import { PARTS, BEHIND, TOOLS } from './places.js';
import { find } from './search.js';
import { ALSO } from './words/also.js';

const make = (tag, set = {}, ...kids) => { const e = Object.assign(document.createElement(tag), set); e.append(...kids); return e; };
let serial = 0;

// Brings a card or a name into the middle of its own line, without moving the page.
export const sideways = e => { const line = e.parentElement; if (line.scrollWidth > line.clientWidth) line.scrollLeft += e.getBoundingClientRect().left + e.offsetWidth / 2 - line.getBoundingClientRect().left - line.clientWidth / 2; };

// A line that slides, for the box where you write: with a finger, with the wheel, or with the round buttons at its ends when there is a mouse. The menu itself has none.
export function sliding(line) {
  const by = d => line.scrollBy({ left: d * line.clientWidth * 0.75, behavior: 'smooth' }), end = (d, name) => { const b = make('button', { type: 'button', className: 'end ' + name, tabIndex: -1, onclick: () => by(d) }, icon(name)); b.setAttribute('aria-hidden', 'true'); return b; };
  const box = make('div', { className: 'slide' }, line, end(-1, 'back'), end(1, 'next')), look = () => { const left = line.scrollLeft > 4, right = line.scrollLeft < line.scrollWidth - line.clientWidth - 4; box.classList.toggle('to-left', left); box.classList.toggle('to-right', right); };
  line.classList.add('strip'); line.addEventListener('scroll', look, { passive: true });
  line.addEventListener('wheel', e => { if (line.scrollWidth <= line.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; e.preventDefault(); line.scrollLeft += e.deltaY; }, { passive: false });
  new ResizeObserver(look).observe(line); return box;
}

const listOf = item => (typeof item.options === 'function' ? item.options() : item.options).map(o => Array.isArray(o) ? { id: o[0], zh: o[1], own: o[2] } : o), called = o => o.own ? o.zh : t(o.zh);
// Words side by side or in a grid, one of them chosen.
function words(item, act, name, className, done = () => {}) {
  const row = make('div', { className: className + (item.small ? ' small' : '') }), box = make('fieldset', { className: item.place || item.bare ? 'bare' : '' }, say(make('legend'), item.zh), row); let was = '', ids = [], inputs = [];
  return [box, () => {
    const all = listOf(item), now = JSON.stringify(all.map(o => [o.id, called(o)])), v = item.get?.();
    if (now !== was) { was = now; ids = all.map(o => o.id); inputs = all.map(o => make('input', { type: 'radio', name, value: String(o.id), onchange: () => act(() => item.set(o.id)), onclick: e => { if (e.detail) done(); }, onkeydown: e => { if (e.code === 'Enter') { e.preventDefault(); done(); } } })); row.replaceChildren(...all.map((o, i) => make('label', {}, inputs[i], make('span', { textContent: called(o) })))); }
    ids.forEach((id, i) => { inputs[i].checked = id === v; });
  }];
}
const KINDS = {
  pictures(item, act, name) {
    const cards = make('div', { className: 'cards' + (item.small ? ' small' : '') + (item.tall ? ' tall' : '') + (item.faces ? ' faces' : '') }), box = make('fieldset', { className: 'whole' + (item.bare ? ' bare' : '') }, say(make('legend'), item.zh), cards); let inputs = [], ids = [], pics = [], drawn = '';
    // own: the name is somebody's own, leave it as it is. run: a card that does something instead of being chosen; the arrow keys pass it by.
    // A picture that changes is put into its card, so that a card stays the same one under a finger or the keyboard.
    const face = o => o.icon ? make('i', { className: 'plus' }, icon(o.icon)) : item.faces ? make('i', { style: `background-image:url("${o.pic}")` + (o.face ? `;background-size:${o.face[0]};background-position:${o.face[1]}` : '') }) : make('img', { loading: 'lazy', src: o.pic, alt: '', draggable: false });
    const fill = () => { const list = listOf(item), key = list.map(o => [called(o), o.id, !!o.run]).join(); if (key === drawn) { list.forEach((o, i) => { if (o.pic !== pics[i]) { pics[i] = o.pic; inputs[i].nextElementSibling.replaceWith(face(o)); } }); return; } pics = list.map(o => o.pic); const held = inputs.findIndex(i => i === document.activeElement), id = ids[held]; drawn = key; ids = list.map(o => o.id); inputs = list.map(o => o.run ? make('button', { type: 'button', ariaLabel: called(o), onclick: () => act(o.run) }) : make('input', { type: 'radio', name, value: o.id, onchange: () => act(() => item.set(o.id)) })); cards.replaceChildren(...list.map((o, i) => make('label', {}, inputs[i], face(o), make('span', { textContent: called(o) })))); if (held >= 0) (inputs[ids.indexOf(id)] ?? inputs[Math.min(held, inputs.length - 1)])?.focus({ preventScroll: true }); };
    return [box, () => { fill(); const v = item.get(); for (const i of inputs) if (i.type === 'radio') i.checked = i.value === v; }];
  },
  pick: (item, act, name) => { const [box, read] = words(item, act, name, 'pick'); box.classList.add('inline'); return [box, read]; },
  words: (item, act, name) => { const [box, read] = words(item, act, name, 'tiles'); box.classList.add('whole'); return [box, read]; },
  list(item, act, name, page, menu) {
    const now = make('i'), b = make('button', { type: 'button', className: 'go', onclick: () => menu.pick(item, b) }, say(make('b'), item.zh), now);
    return [b, () => { const v = item.get(), o = listOf(item).find(o => o.id === v); now.textContent = o ? called(o) : ''; }];
  },
  colours(item, act, name) {                       // options: [value, name]; '' is no colour of its own. The last dot mixes any other
    const inputs = item.options.map(([v]) => make('input', { type: 'radio', name, onchange: () => act(() => item.set(v)) }));
    const well = make('input', { type: 'color', onchange: () => act(() => item.set(well.value)) }), drop = make('span', { className: 'any' }), any = say(make('label', {}, say(well, '自己調', 'aria-label'), drop), '自己調', 'title');
    return [make('fieldset', { className: 'whole beside' }, say(make('legend'), item.zh), make('div', { className: 'colours' }, ...item.options.map(([v, zh], i) => { const dot = make('span'); if (v) dot.style.background = v; else dot.className = 'none'; say(inputs[i], zh, 'aria-label'); return say(make('label', {}, inputs[i], dot), zh, 'title'); }), any)), () => { const v = item.get(), own = !!v && !item.options.some(([o]) => o === v); item.options.forEach(([o], i) => { inputs[i].checked = o === v; }); any.classList.toggle('on', own); drop.style.background = own ? v : ''; if (v) well.value = v; }];
  },
  switch(item, act, name, page) { const i = make('input', { type: 'checkbox', onchange: () => act(() => item.set(i.checked)) }); i.setAttribute('role', 'switch'); return [make('label', { className: 'line' }, ...(item.icon ? [icon(item.icon)] : []), say(make('span'), page === 'top' && item.short || item.zh), i), () => { i.checked = !!item.get(); }]; },
  slider(item, act) {
    const i = make('input', { type: 'range', oninput: () => act(() => item.set(+i.value)) });
    const value = make('output'), line = make('label', { className: 'line' }, say(make('span'), item.zh), i); if (item.show) line.append(value);
    return [line, () => { const [min, max, step] = item.range?.() ?? [0, 100, 1]; Object.assign(i, { min, max, step }); i.value = item.get(); if (item.show) { value.textContent = item.show(); i.setAttribute('aria-valuetext', value.textContent); } }];
  },
  button: (item, act) => [say(make('button', { type: 'button', className: item.main ? 'main' : '', onclick: () => act(item.run) }), item.zh), () => {}],
  own: (item, act, name, page) => item.build(act, page),                    // rows of another kind: build(act, page) returns [element, read], and act(f) runs f and reads every row again
  text(item) { const p = make('p'); return [p, () => { if (item.html) p.innerHTML = item.html(); else p.textContent = t(item.get()); }]; },
};

// All pages by their ids: { zh, rows, part, up }. up: the page that ‹ leads back to.
const PAGES = {}; for (const [part, [, , pages]] of [...Object.entries(PARTS), ...Object.entries(TOOLS)]) for (const [id, [zh, ...rows]] of Object.entries(pages)) PAGES[id] = { zh, rows, part };
for (const [id, [zh, ...rows]] of Object.entries(BEHIND)) PAGES[id] = { zh, rows, up: Object.keys(PAGES).find(p => PAGES[p].rows.includes('>' + id)) ?? 'top' };
for (const id in BEHIND) PAGES[id].part = PAGES[PAGES[id].up].part;

// changed(open, page, part): called when the menu opens or shuts, and when another page is shown. moved(): when it covers more or less of the picture.
// also(): [{ zh, run }], what can be found by name besides the rows: the buttons on the picture.
export function createMenu({ panel, button, changed = () => {}, moved = () => {}, also = () => [] }) {
  const rows = [], pages = {}, chips = {}, tabs = {}, last = {}, went = []; const came = {}, upOf = id => came[id] ?? PAGES[id].up;      // a page behind two others goes back to the one it was opened from
  let at = 'top', from = null, choosing = null;      // from: where a tool was opened, { page } or { page: null } for the house. choosing: { item, read } while all choices of a list are open
  const bar = make('div', { className: 'tabs' }), chip = make('div', { className: 'chips' }), status = make('div', { className: 'status' }), sorry = make('p', { className: 'sorry', hidden: true }), none = make('p', { className: 'none', hidden: true }), stage = make('div', { id: 'stage' });
  const shut = make('button', { type: 'button', className: 'shut', onclick: () => tool() ? menu.back() : menu.open(false) }), body = make('div', { className: 'body' }, sorry, none), seek = say(say(make('input', { type: 'text', className: 'find', autocomplete: 'off', spellcheck: false, enterKeyHint: 'search' }), '找……', 'placeholder'), '找東西', 'aria-label');
  panel.tabIndex = -1; bar.setAttribute('role', 'tablist'); chip.setAttribute('role', 'tablist'); for (const e of [sorry, status]) e.setAttribute('role', 'status');
  const press = (zh, run, ...kids) => { const b = make('button', { type: 'button', onclick: run }, ...kids, say(make('span'), zh)); b.setAttribute('role', 'tab'); return b; }, tool = () => PAGES[at].part in TOOLS;
  // The arrow keys go from one to the next.
  const arrows = box => box.addEventListener('keydown', e => { const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.code], all = [...box.children].filter(b => !b.hidden), next = by && all[all.indexOf(document.activeElement) + by]; if (next) { e.preventDefault(); next.click(); next.focus(); } });
  arrows(bar); arrows(chip); panel.append(make('header', {}, seek, chip, shut), body, bar, status); panel.after(stage);
  const act = async f => { sorry.hidden = true; try { await f(); } catch (e) { console.warn(e); sorry.textContent = t('沒換成，請再試一次'); sorry.hidden = false; } menu.refresh(); };
  const over = { stage, status }, seen = id => rows.some(r => r.page === id && r.fits());
  const behind = (id, zh) => { const b = make('button', { type: 'button', className: 'back', onclick: () => menu.back() }, icon('back'), zh); b.dataset.for = id; return b; };
  // How high it is, for everything that has to stay clear of it: at once with every change, so that nothing lies on it for a moment.
  const rise = () => { const r = panel.getBoundingClientRect(), side = matchMedia('(max-height:480px)').matches; document.documentElement.style.setProperty('--tray', side ? '0px' : innerHeight - r.top + 'px'); };
  const all = make('div', { className: 'page', id: 'page-choices', hidden: true }), found = make('div', { className: 'page', id: 'page-found', hidden: true }); found.setAttribute('role', 'status'); let watch = null;        // the back gesture of a phone goes one step back in here, not out of the house
  function put(row, page, i) {                      // in the order of places.js, also for the keyboard
    row.page = page; row.order = i; row.el.dataset.is = row.item.is; const later = rows.filter(r => r.page === page && r.order > i).sort((a, b) => a.order - b.order)[0]; pages[page].insertBefore(row.el, later?.el ?? null); rows.push(row);
  }
  const menu = {
    get isOpen() { return !panel.hidden; }, get at() { return at; }, get part() { return PAGES[at].part; }, rows,
    // why(page, part): a few words for a page that has nothing for whoever you are.
    why: () => '',
    add(item) {
      const make = page => { const [el, read] = KINDS[item.kind](item, act, 'menu-' + serial++, page, menu), row = { item, el, read: () => { if (!el.hidden) read(); }, fits: () => !item.when || !!item.when() }; return row; };
      if (item.place) { const row = make(null); row.over = true; over[item.place].append(row.el); rows.push(row); show(row); return row.read; }
      const spots = Object.entries(PAGES).flatMap(([id, p]) => p.rows.flatMap((r, i) => r === item.is ? [[id, i]] : [])); if (!spots.length) throw new Error(`"${item.is ?? item.zh}" has no place in src/places.js`);
      const mine = spots.map(([id, i]) => { const row = make(id); put(row, id, i); show(row); return row; }); return () => mine.forEach(r => r.page === at && r.read());
    },
    refresh() {
      const held = panel.contains(document.activeElement) ? document.activeElement : null, { part } = PAGES[at], up = upOf(at), empty = !seen(at);
      if (empty && up) return menu.show(up); if (empty && tool()) return menu.back();
      for (const r of rows) show(r); for (const id in chips) { chips[id].hidden = PAGES[id].part !== part; chips[id].classList.toggle('off', !chips[id].hidden && !seen(id)); }
      none.hidden = !empty || !!choosing || !found.hidden; if (!none.hidden) none.textContent = t(menu.why(at, part) || '這一頁現在用不了。'); choosing?.read(); if (menu.isOpen) rise();
      // What had the keyboard is gone: what is chosen on this page gets it, or else the arrow keys would walk you.
      if (held && held !== panel && menu.isOpen && !held.offsetParent) ([...body.querySelectorAll(':checked')].find(i => i.offsetParent) ?? [chips[up ?? at], tabs[part], shut].find(b => b?.offsetParent)).focus({ preventScroll: true });
    },
    // A page, a part, which opens where it was left, or a tool.
    show(id) {
      id = PAGES[id] ? id : last[id] ?? Object.keys((PARTS[id] ?? TOOLS[id])?.[2] ?? {})[0]; if (!id) return; if (PAGES[id].up && id !== at && PAGES[at].rows.includes('>' + id)) { came[id] = at; const b = pages[id].querySelector(':scope > .back'); if (b) b.lastChild.textContent = t(PAGES[at].zh); } const { part } = PAGES[id], up = upOf(id), other = id !== at; if (part in TOOLS && !tool()) from = { page: menu.isOpen ? at : null };
      at = id; if (!(part in TOOLS)) last[part] = up && PAGES[up].part === part ? up : id; choosing = null; seek.value = ''; look();
      for (const [all, now] of [[tabs, part], [chips, up ?? id]]) for (const k in all) { all[k].setAttribute('aria-selected', k === now); all[k].tabIndex = k === now ? 0 : -1; } if (tabs[part]) tabs[part].setAttribute('aria-controls', 'page-' + id);
      panel.classList.toggle('tool', part in TOOLS); panel.dataset.part = part; seek.hidden = part !== 'top'; chip.hidden = part === 'top'; shut.replaceChildren(part in TOOLS ? t('完成') : icon('close')); shut.setAttribute('aria-label', t(part in TOOLS ? '完成' : '關閉'));
      menu.refresh(); if (at !== id) return; if (other) pages[id].scrollTop = 0; menu.centre(); if (other && menu.isOpen) changed(true, at, part);
    },
    // What is chosen is in sight.
    centre() { const page = choosing ? all : pages[at], on = page.querySelector('.cards :checked,.tiles :checked')?.closest('label'); if (!menu.isOpen || !on?.offsetParent) return; const a = page.getBoundingClientRect(), b = on.getBoundingClientRect(); if (b.bottom > a.bottom) page.scrollTop += b.bottom - a.bottom + 14; },
    // All choices of a list on a page of their own; after a choice it goes back.
    pick(item, opener) {
      const [box, read] = item.pic ? KINDS.pictures({ ...item, bare: true }, act, 'menu-' + serial++) : words({ ...item, bare: true }, act, 'menu-' + serial++, 'tiles', () => setTimeout(() => choosing?.item === item && menu.back())); if (item.pic) box.addEventListener('click', e => { if (e.target.type === 'radio' && e.detail) setTimeout(() => choosing?.item === item && menu.back()); }); box.classList.add('whole');
      choosing = { item, read, opener }; const back = behind(at, t(item.zh)); all.replaceChildren(back, box); look(); menu.refresh(); all.scrollTop = 0; menu.centre(); (box.querySelector(':checked') ?? back).focus({ preventScroll: true });
    },
    // One step back: out of the search, the choices, a page behind another, a tool. False where there is nothing to go back to.
    back() {
      if (seek.value) { seek.value = ''; look(); menu.refresh(); seek.focus({ preventScroll: true }); return true; }
      if (choosing) { const { opener } = choosing; choosing = null; look(); menu.refresh(); opener?.focus({ preventScroll: true }); return true; }
      const up = upOf(at), was = at; if (up) { menu.show(up); (pages[up].querySelector(`[data-to="${was}"]`) ?? chips[up])?.focus({ preventScroll: true }); return true; }
      if (tool()) { const { part } = PAGES[at], page = from?.page; if (page) { menu.show(page); pages[page].querySelector(`[data-to="${part}"]`)?.focus({ preventScroll: true }); } else menu.open(false); return true; } return false;
    },
    open(on = true) {
      if (on === menu.isOpen) return; panel.hidden = !on; document.body.classList.toggle('menu', on); button.setAttribute('aria-expanded', on); button.setAttribute('aria-pressed', on);
      if (on) menu.show(at); else button.focus({ preventScroll: true }); changed(on, at, PAGES[at].part); if (!on) { choosing = null; seek.value = ''; if (tool()) at = 'top'; look(); } gesture();
    },
    // Everything that can be found by name now, with what a press does.
    entries() {
      const out = [], name = zh => [...new Set(inAll(zh))], enter = (names, zh, page, run, part = '') => out.push({ names, zh: names[0], is: zh, also: ALSO[zh] ?? '', in: t(PAGES[page]?.zh ?? part), run }), lit = (row, value, zh) => { const e = zh ? [...row.el.querySelectorAll('button')].find(b => b.textContent.trim() === zh) ?? row.el : value === undefined ? row.el : [...row.el.querySelectorAll('input')].find(i => i.value === String(value))?.closest('label') ?? row.el; e.scrollIntoView({ block: 'nearest' }); e.classList.add('lit'); setTimeout(() => e.classList.remove('lit'), 1600); (e.matches('button,input') ? e : e.querySelector('input,button'))?.focus({ preventScroll: true }); }, met = new Set();
      for (const { zh, run } of also()) enter(name(zh), zh, null, () => { menu.open(false); run(); });
      for (const row of rows) {
        const { item, page } = row; if (!page || !item.is || met.has(item) || !row.fits()) continue; met.add(item); const go = value => { menu.show(page); lit(row, value); };
        if (item.zh && item.kind !== 'text') enter(name(item.zh), item.zh, page, () => go());
        for (const o of item.finds?.() ?? []) enter(o.own ? [o.zh] : name(o.zh), o.zh, page, async () => { menu.show(page); await act(o.run); lit(row, undefined, o.own ? o.zh : t(o.zh)); });
        if (!item.quiet && ['pictures', 'pick', 'list', 'words'].includes(item.kind)) for (const o of listOf(item)) enter(o.own ? [o.zh] : name(o.zh), o.zh, page, async () => { menu.show(page); await act(() => o.run ? o.run() : item.set(o.id)); if (at === page) lit(row, o.id); });
      }
      for (const [id, p] of Object.entries(PAGES)) if ((seen(id) || !p.up && menu.why(id, p.part)) && !(p.part in TOOLS)) enter(name(p.zh), p.zh, p.up, () => menu.show(id), PARTS[p.part][0]); for (const [id, [zh, , p]] of Object.entries(TOOLS)) if (Object.keys(p).some(seen)) enter(name(zh), zh, 'mine', () => menu.show(id)); return out;
    },
    find: text => find(text, menu.entries()),
  };
  // Which of the pages is seen: the one that is open, all choices of a list, or what the search found.
  function look() { const q = seek.value.trim() !== ''; for (const k in pages) pages[k].hidden = k !== at || !!choosing || q; all.hidden = !choosing || q; found.hidden = !q; none.hidden = true; }
  const show = r => { const { item, el } = r; el.hidden = r.over ? !(item.on(at, PAGES[at].part) && r.fits()) : !r.fits(); if (r.over || r.page === at) r.read(); };
  function search() {
    look(); if (found.hidden) return menu.refresh(); const hits = menu.find(seek.value); went.splice(0, went.length, ...hits);
    found.replaceChildren(...(hits.length ? hits.map(h => make('button', { type: 'button', className: 'go', onclick: () => use(h) }, make('b', { textContent: h.zh }), make('i', { textContent: h.in ?? '' }))) : [make('p', { textContent: t('找不到。換個說法試試。') })]));
  }
  const use = h => { seek.value = ''; look(); h.run(); };
  seek.addEventListener('input', search); seek.addEventListener('keydown', e => { if (e.code === 'Escape') return; e.stopPropagation(); if (e.code === 'Enter' && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); if (seek.value.trim() && went[0]) use(went[0]); } if (e.code === 'ArrowDown') { e.preventDefault(); found.querySelector('button')?.focus(); } });
  arrows(found); found.addEventListener('keydown', e => { if (e.code === 'ArrowUp' && document.activeElement === found.firstElementChild) { e.preventDefault(); seek.focus(); } }, true);
  // Opened by the key it takes the keyboard, so that the next Tab is in it; walking goes on.
  const step = () => { if (!menu.isOpen) { menu.show('top'); menu.open(true); panel.focus({ preventScroll: true }); } else if (!menu.back()) menu.open(false); };
  function gesture() { if (menu.isOpen && !watch && globalThis.CloseWatcher && matchMedia('(pointer:coarse)').matches) try { watch = new CloseWatcher(); watch.onclose = () => { watch = null; if (!menu.back()) menu.open(false); gesture(); }; } catch { watch = null; } else if (!menu.isOpen) { watch?.destroy(); watch = null; } }

  for (const [id, p] of Object.entries(PAGES)) { pages[id] = make('div', { className: 'page', id: 'page-' + id, hidden: true }); pages[id].setAttribute('role', 'tabpanel'); say(pages[id], p.zh, 'aria-label'); body.append(pages[id]); if (p.up) { const b = behind(id, say(make('span'), p.zh)); pages[id].append(b); } else if (p.part !== 'top') { chips[id] = press(p.zh, () => menu.show(id)); chips[id].setAttribute('aria-controls', 'page-' + id); chip.append(chips[id]); } }
  // The rows that lead to a page behind, or to a tool, as long as that has something to show.
  for (const [id, p] of Object.entries(PAGES)) p.rows.forEach((r, i) => { if (r[0] !== '>') return; const to = r.slice(1), [zh, pic] = TOOLS[to] ?? [PAGES[to].zh], b = make('button', { type: 'button', className: 'go', onclick: () => menu.show(to) }, ...(TOOLS[to] ? [icon(pic)] : []), say(make('b'), zh)); b.dataset.to = to; const inside = TOOLS[to] ? Object.keys(TOOLS[to][2]) : [to]; put({ item: { is: r }, door: true, el: b, read() {}, fits: () => inside.some(seen) }, id, i); });
  body.append(all, found); for (const [id, [zh, pic]] of Object.entries(PARTS)) { tabs[id] = press(zh, () => { if (PAGES[at].part === id && !choosing && !PAGES[at].up) return; menu.show(id); }, icon(pic)); bar.append(tabs[id]); }
  button.addEventListener('click', () => { if (menu.isOpen) return menu.open(false); menu.show('top'); menu.open(true); });
  // Pushed down by its top edge, it shuts.
  let y = null; const top = panel.firstElementChild; top.addEventListener('pointerdown', e => { y = e.pointerType === 'mouse' ? null : e.clientY; }); top.addEventListener('pointermove', e => { if (y !== null && e.clientY - y > 46) { y = null; menu.open(false); } }); for (const n of ['pointerup', 'pointercancel']) top.addEventListener(n, () => { y = null; });
  new ResizeObserver(() => { if (panel.hidden) return; rise(); moved(); }).observe(panel);
  addEventListener('keydown', e => { if (e.code === 'Escape' && !e.repeat) { e.preventDefault(); step(); } });
  // Letters still walk while the menu is open; keys that work the controls do not.
  for (const box of [panel, stage]) box.addEventListener('keydown', e => { if (e.target !== panel && /^(Arrow|Space|Home|End|Page)/.test(e.code)) e.stopPropagation(); });
  language.follow(() => { const q = seek.value; menu.show(at); if (q) { seek.value = q; search(); } }); menu.show(at); return menu;
}
