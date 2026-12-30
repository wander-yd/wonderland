// 選單本身。任何檔案都可以用 menu.add() 加一行。
// The one menu for everything that can be switched. Any part of the house adds its own rows:
//
//   menu.add({ tab: 'room-daisy', kind: 'pictures', zh: 'Daisy 的臥室', options: [{ id, zh, pic }], get: () => id, set: async id => {}, go: () => {} });
//
// Kinds: pictures (cards with a preview; tall or small ones side by side), colours, pick (a few words side by side), switch, slider, button, buttons (many small ones; get() is the one in use), text, own.
// Write rows in Chinese; the menu shows them in the chosen language (words.js). In a pick, [value, name, true] is a name to leave as it is.
// A slider can print its value: show: () => '110%'.
// Rows call `set` when touched and read `get` again after every change, so other ways of switching stay in step: call menu.refresh() from those.
// Where a row goes: in the page, or with place: 'stage' over the picture, or 'status' (a short text) over the strip. bare: true leaves out its name, where the page says it already. order: a lower number goes higher up.
//
// It is one strip at the bottom, the same on a computer and a phone: the pages of a part at the top, one page, and the parts at the bottom.
// A line that is too long slides sideways. A page without rows to show has no button.
import { t, say, language } from './words.js';
import { icon } from './icons.js';
import { capOf } from './keys.js';

// id, name, icon, pages [id, name, key]. Rooms add theirs with menu.page(). The settings have their own round button at the top right.
// 可以改：分頁的順序、名字和圖示。第一個英文字是代號，別的檔案用它找分頁，不要改。
const TABS = [
  ['people', '角色', 'person', [['walk', '你是誰', 'C'], ['home', '大家的日常'], ['chat', '對話', 'Enter'], ['voice', '念出對話']]],
  ['moves', '動作', 'dance', [['acts', '常用'], ['greet', '打招呼'], ['mood', '表情'], ['daily', '日常'], ['dance', '跳舞和運動'], ['low', '坐和躺'], ['mine', '我的'], ['pose', '自己擺', capOf('pose')], ['live', '鏡頭動捕']]],
  ['wear', '衣服', 'hanger', [['clothes', '整套'], ['pieces', '單件'], ['paint', '顏色和花紋']]],
  ['look', '外形', 'pencil', [['saved', '造型'], ['body', '身材'], ['base', '素體和膚色'], ['hair', '頭髮'], ['face', '臉型'], ['eyes', '眼睛'], ['mouth', '嘴巴']]],
  ['rooms', '房間', 'house', []],
  ['settings', '設定', 'sliders', [['general', '一般'], ['picture', '畫面'], ['sound', '聲音'], ['guide', '操作']]],
];
const make = (tag, set = {}, ...kids) => { const e = Object.assign(document.createElement(tag), set); e.append(...kids); return e; };
let serial = 0;

// Brings a card or a name into the middle of its own line, without moving the page.
export const sideways = e => { const line = e.parentElement; if (line.scrollWidth > line.clientWidth) line.scrollLeft += e.getBoundingClientRect().left + e.offsetWidth / 2 - line.getBoundingClientRect().left - line.clientWidth / 2; };

// A line that slides: with a finger, with the wheel, or with the round buttons at its ends when there is a mouse.
const lines = new Map();
export function sliding(line) {
  const by = d => line.scrollBy({ left: d * line.clientWidth * 0.75, behavior: 'smooth' }), end = (d, name) => { const b = make('button', { type: 'button', className: 'end ' + name, tabIndex: -1, onclick: () => by(d) }, icon(name)); b.setAttribute('aria-hidden', 'true'); return b; };
  const box = make('div', { className: 'slide' }, line, end(-1, 'back'), end(1, 'next')), look = () => { const left = line.scrollLeft > 4, right = line.scrollLeft < line.scrollWidth - line.clientWidth - 4; box.classList.toggle('to-left', left); box.classList.toggle('to-right', right); };
  line.classList.add('strip'); line.addEventListener('scroll', look, { passive: true });
  line.addEventListener('wheel', e => { if (line.scrollWidth <= line.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; e.preventDefault(); line.scrollLeft += e.deltaY; }, { passive: false });
  lines.set(line, look); return box;
}

const KINDS = {
  pictures(item, act, name) {
    const cards = make('div', { className: 'cards' + (item.small ? ' small' : '') + (item.tall ? ' tall' : '') }), box = make('fieldset', { className: 'whole' + (item.bare ? ' bare' : '') }, say(make('legend'), item.zh), sliding(cards)), all = () => typeof item.options === 'function' ? item.options() : item.options; let inputs = [], ids = [], pics = [], drawn = '';
    // Options may be a function, for a list that grows. own: the name is somebody's own, leave it as it is. run: a card that does something instead of being chosen; the arrow keys pass it by.
    // A picture that changes is put into its card, so that a card stays the same one under a finger or the keyboard.
    const fill = () => { const list = all(), key = list.map(o => [t(o.zh), o.id, !!o.run]).join(); if (key === drawn) { list.forEach((o, i) => { if (o.pic !== pics[i]) inputs[i].nextElementSibling.src = pics[i] = o.pic; }); return; } pics = list.map(o => o.pic); const held = inputs.findIndex(i => i === document.activeElement), id = ids[held]; drawn = key; ids = list.map(o => o.id); inputs = list.map(o => o.run ? make('button', { type: 'button', ariaLabel: t(o.zh), onclick: () => act(o.run) }) : make('input', { type: 'radio', name, value: o.id, onchange: () => act(() => item.set(o.id)) })); cards.replaceChildren(...list.map((o, i) => make('label', {}, inputs[i], make('img', { loading: 'lazy', src: o.pic, alt: '', draggable: false }), make('span', { textContent: o.own ? o.zh : t(o.zh) })))); if (held >= 0) (inputs[ids.indexOf(id)] ?? inputs[Math.min(held, inputs.length - 1)])?.focus({ preventScroll: true }); };
    if (item.go) { const go = say(make('button', { type: 'button', className: 'go-see', onclick: item.go }), '去看看'); box.classList.add('visit'); box.append(go); }
    return [box, () => { fill(); const v = item.get(); for (const i of inputs) if (i.type === 'radio') { const news = !i.checked && i.value === v; i.checked = i.value === v; if (news && i.offsetParent) sideways(i.parentElement); } }];
  },
  pick(item, act, name) {                          // options may be a function, for a list that grows. More than three slide on one line
    item.strip ??= !item.place && item.options.length > 3; const row = make('div', { className: 'pick' }), box = make('fieldset', {}, say(make('legend'), item.zh), item.strip ? sliding(row) : row), all = () => typeof item.options === 'function' ? item.options() : item.options; let options = [], inputs = [];
    if (item.strip) box.classList.add('whole', 'beside'); if (item.place || item.bare) box.classList.add('bare');
    return [box, () => {
      const news = all().map(([o, zh, name]) => [o, name ? zh : t(zh)]), v = item.get();
      if (JSON.stringify(news) !== JSON.stringify(options)) { options = news; box.classList.toggle('inline', news.length < 3 && !item.place); row.classList.toggle('many', !!item.strip || news.length > 4 || news.length > 3 && news.some(([, text]) => text.length > 7)); inputs = news.map(([o]) => make('input', { type: 'radio', name, onchange: () => act(() => item.set(o)) })); row.replaceChildren(...news.map(([, text], i) => make('label', {}, inputs[i], make('span', { textContent: text })))); }
      options.forEach(([o], i) => { const chosen = !inputs[i].checked && o === v; inputs[i].checked = o === v; if (chosen && item.strip) sideways(inputs[i].parentElement); });
    }];
  },
  colours(item, act, name) {                       // options: [value, name]; '' is no colour of its own. The last dot mixes any other
    const inputs = item.options.map(([v]) => make('input', { type: 'radio', name, onchange: () => act(() => item.set(v)) }));
    const well = make('input', { type: 'color', onchange: () => act(() => item.set(well.value)) }), drop = make('span', { className: 'any' }), any = say(make('label', {}, say(well, '自己調', 'aria-label'), drop), '自己調', 'title');
    return [make('fieldset', { className: 'whole beside' }, say(make('legend'), item.zh), sliding(make('div', { className: 'colours' }, ...item.options.map(([v, zh], i) => { const dot = make('span'); if (v) dot.style.background = v; else dot.className = 'none'; say(inputs[i], zh, 'aria-label'); return say(make('label', {}, inputs[i], dot), zh, 'title'); }), any))), () => { const v = item.get(), own = !!v && !item.options.some(([o]) => o === v); item.options.forEach(([o], i) => { inputs[i].checked = o === v; }); any.classList.toggle('on', own); drop.style.background = own ? v : ''; if (v) well.value = v; }];
  },
  switch(item, act) { const i = make('input', { type: 'checkbox', onchange: () => act(() => item.set(i.checked)) }); i.setAttribute('role', 'switch'); return [make('label', { className: 'line' }, say(make('span'), item.zh), i), () => { i.checked = item.get(); }]; },
  slider(item, act) {
    const i = make('input', { type: 'range', oninput: () => act(() => item.set(+i.value)) });
    const value = make('output'), line = make('label', { className: 'line' }, say(make('span'), item.zh), i); if (item.show) line.append(value);
    return [line, () => { const [min, max, step] = item.range?.() ?? [0, 100, 1]; Object.assign(i, { min, max, step }); i.value = item.get(); if (item.show) { value.textContent = item.show(); i.setAttribute('aria-valuetext', value.textContent); } }];
  },
  button: item => [say(make('button', { type: 'button', className: item.main ? 'main' : '', onclick: item.run }), item.zh), () => {}],
  buttons(item, act) {                             // options: a function, [value, name] or [value, name, true] as in a pick
    const row = make('div', { className: 'many' }); let was = ''; return [make('fieldset', { className: 'whole beside' }, say(make('legend'), item.zh), sliding(row)), () => {
      const all = item.options().map(([o, zh, name]) => [o, name ? zh : t(zh)]), now = JSON.stringify(all), v = item.get?.(); if (now !== was) { was = now; row.replaceChildren(...all.map(([o, text]) => make('button', { type: 'button', textContent: text, onclick: () => act(() => item.run(o)) }))); } all.forEach(([o], i) => row.children[i].setAttribute('aria-pressed', o === v));
    }];
  },
  own: (item, act) => item.build(act),                    // rows of another kind: build(act) returns [element, read], and act(f) runs f and reads every row again
  text(item) { const p = make('p'); return [p, () => { if (item.html) p.innerHTML = item.html(); else p.textContent = t(item.get()); }]; },
};

// changed(open, page, part): called when the menu opens or shuts, and when another page is shown. moved(): when it covers more or less of the picture.
// me(): { name, pic } of who you are, for the round picture at the start of the strip. gear: the button that opens the settings.
export function createMenu({ panel, button, gear, me = () => null, changed = () => {}, moved = () => {} }) {
  const rows = [], pages = {}, chips = {}, tabs = {}, last = {}, tabOf = {}; let at = 'acts';
  const bar = make('div', { className: 'tabs' }), chip = make('div', { className: 'chips' }), status = make('div', { className: 'status' }), sorry = make('p', { className: 'sorry', hidden: true }), stage = make('div', { id: 'stage' }), shut = say(make('button', { type: 'button', className: 'shut', onclick: () => menu.open(false) }, icon('close')), '關閉', 'aria-label');
  const face = make('i'), named = make('b'), who = say(make('button', { type: 'button', className: 'me', onclick: () => menu.show('people') }, face, named), '換角色', 'title'), body = make('div', { className: 'body' }, sorry);
  bar.setAttribute('role', 'tablist'); chip.setAttribute('role', 'tablist'); sorry.setAttribute('role', 'status'); status.setAttribute('role', 'status');
  const press = (id, zh, key, ...kids) => { const b = make('button', { type: 'button', onclick: () => menu.show(id) }, ...kids, say(make('span'), zh)); if (key) b.append(make('kbd', { textContent: key })); b.setAttribute('role', 'tab'); return b; };
  // The arrow keys go from one to the next.
  const arrows = box => box.addEventListener('keydown', e => { const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.code], all = [...box.children].filter(b => !b.hidden), next = by && all[all.indexOf(document.activeElement) + by]; if (next) { e.preventDefault(); next.click(); next.focus(); } });
  arrows(bar); arrows(chip);
  panel.append(make('header', {}, who, sliding(chip), shut), body, bar, status); panel.after(stage);
  const act = async f => { sorry.hidden = true; try { await f(); } catch (e) { console.warn(e); sorry.textContent = t('沒換成，請再試一次'); sorry.hidden = false; } menu.refresh(); };
  const places = { stage: () => stage, status: () => status }, seen = id => rows.some(r => r.item.tab === id && r.loose === false && !r.el.hidden), pagesOf = tab => Object.keys(pages).filter(id => tabOf[id] === tab);
  // How high it is, for everything that has to stay clear of it: at once with every change, so that nothing lies on it for a moment.
  const rise = () => document.documentElement.style.setProperty('--tray', innerHeight - panel.getBoundingClientRect().top + 'px');
  let back = null;                                                     // the back gesture of a phone shuts the menu, not the house
  const menu = {
    get isOpen() { return !panel.hidden; }, get at() { return at; }, get part() { return tabOf[at]; },
    page(tab, id, zh, key) {
      pages[id] = make('div', { className: 'page', id: 'page-' + id, hidden: true }); pages[id].setAttribute('role', 'tabpanel'); say(pages[id], zh, 'aria-label'); body.append(pages[id]); tabOf[id] = tab; last[tab] ??= id;
      chips[id] = press(id, zh, key); chips[id].setAttribute('aria-controls', 'page-' + id); chip.append(chips[id]);
    },
    // tab: the page. on: () => true where a row over the picture belongs to several pages.
    add(item) {
      const [el, read] = KINDS[item.kind](item, act, 'menu-' + serial++), loose = item.place === 'stage' || item.place === 'status';
      const row = { item, el, loose, read: () => { el.hidden = loose && !(item.on ? item.on(at, tabOf[at]) : at === item.tab) || !!item.when && !item.when(); if (!el.hidden) read(); } };
      if (item.order) el.style.order = item.order; (places[item.place]?.() ?? pages[item.tab]).append(el); rows.push(row); row.read(); return row.read;
    },
    refresh() {
      const held = panel.contains(document.activeElement) ? document.activeElement : null;
      for (const r of rows) r.read(); const tab = tabOf[at]; if (!seen(at)) { const other = pagesOf(tab).find(seen); if (other) return menu.show(other); }
      const all = pagesOf(tab).filter(seen); for (const id in chips) chips[id].hidden = tabOf[id] !== tab || !all.includes(id) && id !== at; panel.classList.toggle('alone', all.length < 2);
      const you = me(); if (you) { face.style.backgroundImage = `url("${you.pic}")`;  named.textContent = you.name; } if (menu.isOpen) { rise(); for (const [line, look] of lines) if (line.offsetParent) look(); }
      // What had the keyboard is gone: what is chosen on this page gets it, or else the arrow keys would walk you.
      if (held && menu.isOpen && !held.offsetParent) ([...pages[at].querySelectorAll(':checked')].find(i => i.offsetParent) ?? (chips[at].offsetParent ? chips[at] : tabs[tab] ?? shut)).focus({ preventScroll: true });
    },
    // A page, or a part, which opens where it was left.
    show(id) {
      id = pages[id] ? id : last[id]; const other = id !== at, tab = tabOf[id]; at = last[tab] = id; for (const k in pages) pages[k].hidden = k !== id;
      for (const [all, now] of [[tabs, tab], [chips, id]]) for (const k in all) { all[k].setAttribute('aria-selected', k === now); all[k].tabIndex = k === now ? 0 : -1; } tabs[tab]?.setAttribute('aria-controls', 'page-' + id); gear?.setAttribute('aria-pressed', menu.isOpen && tab === 'settings');
      menu.refresh(); if (at !== id) return; if (other && menu.isOpen) changed(true, at, tab); menu.centre();
    },
    // What is chosen shows on every line that slides.
    centre() { if (menu.isOpen) for (const i of panel.querySelectorAll('.strip :checked, .chips [aria-selected=true]')) if (i.offsetParent) sideways(i.closest('label') ?? i); },
    open(on = true) {
      if (on === menu.isOpen) return; panel.hidden = !on; document.body.classList.toggle('menu', on); button.setAttribute('aria-expanded', on); button.setAttribute('aria-pressed', on);
      if (on) menu.show(at); else { gear?.setAttribute('aria-pressed', false); button.focus({ preventScroll: true }); } changed(on, at, tabOf[at]);
      if (on && globalThis.CloseWatcher && matchMedia('(pointer:coarse)').matches) try { back = new CloseWatcher(); back.onclose = () => { back = null; menu.open(false); }; } catch { back = null; } else if (!on) { back?.destroy(); back = null; }
    },
  };
  for (const [id, zh, pic, own] of TABS) { for (const p of own) menu.page(id, ...p); if (id !== 'settings') { tabs[id] = press(id, zh, '', icon(pic)); bar.append(tabs[id]); } }
  button.addEventListener('click', () => { if (menu.isOpen) return menu.open(false); if (tabOf[at] === 'settings') menu.show('moves'); menu.open(true); });
  gear?.addEventListener('click', () => { if (menu.isOpen && tabOf[at] === 'settings') return menu.open(false); menu.show('settings'); menu.open(true); });
  // Pushed down by its top edge, it shuts.
  let from = null; const top = panel.firstElementChild; top.addEventListener('pointerdown', e => { from = e.pointerType === 'mouse' ? null : e.clientY; }); top.addEventListener('pointermove', e => { if (from !== null && e.clientY - from > 46) { from = null; menu.open(false); } }); for (const n of ['pointerup', 'pointercancel']) top.addEventListener(n, () => { from = null; });
  new ResizeObserver(() => { if (panel.hidden) return; rise(); moved(); for (const [line, look] of lines) if (line.offsetParent) look(); }).observe(panel);
  addEventListener('keydown', e => { if (e.code === 'Escape' && !e.repeat) { e.preventDefault(); button.click(); } });
  // Letters still walk while the menu is open; keys that work the controls do not.
  for (const box of [panel, stage]) box.addEventListener('keydown', e => { if (/^(Arrow|Space|Home|End|Page)/.test(e.code)) e.stopPropagation(); });
  language.follow(() => { menu.show(at); }); menu.show(at); return menu;
}
