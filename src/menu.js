// 選單本身。任何檔案都可以用 menu.add() 加一行。
// The one menu for everything that can be switched. Any part of the house adds its own rows:
//
//   menu.add({ tab: 'rooms', kind: 'pictures', zh: 'Daisy 的臥室', options: [{ id, zh, pic }], get: () => id, set: async id => {}, go: () => {} });
//
// Kinds: pictures (cards with a preview; tall or small ones side by side), colours, pick (a few words side by side), switch, slider, button, buttons (many small ones; get() is the one in use), text, list (what it does, and the ways to do it), own.
// Write rows in Chinese; the menu shows them in the chosen language (words.js). In a pick, [value, name, true] is a name to leave as it is.
// A slider can print its value: show: () => '110%'.
// Rows call `set` when touched and read `get` again after every change, so other ways of switching stay in step: call menu.refresh() from those.
// Where a row goes: in the page, or with place: 'head' at the top where it stays while the page scrolls, 'stage' over the picture, or 'status' (a text) beside the title.
// strip: true keeps the names of a pick or its pictures on one line on a phone, to be pushed sideways.
import { t, say, language } from './words.js';
import { icon } from './icons.js';

// id, name, icon. A list as the fourth makes a group: its pages share one tab and are chosen at the top.
// 可以改：分頁的順序、名字和圖示。第一個英文字是代號，別的檔案用它找分頁，不要改。
const TABS = [
  ['walk', '角色', 'person'], ['maker', '捏角色', 'pencil'], ['acts', '動作', 'dance'], ['pose', '姿勢', 'joints'], ['rooms', '佈置', 'house'],
  ['settings', '設定', 'sliders', [['general', '一般'], ['picture', '畫面'], ['sound', '聲音'], ['guide', '操作']]],
];
const PAGES = TABS.flatMap(([id, zh, , group]) => group ?? [[id, zh]]), tabOf = id => TABS.find(([own, , , group]) => own === id || group?.some(([p]) => p === id))[0];
const make = (tag, set = {}, ...kids) => { const e = Object.assign(document.createElement(tag), set); e.append(...kids); return e; };
let serial = 0;

// Brings a card or a name into the middle of its own line, without moving the page.
const sideways = e => { const line = e.parentElement; if (line.scrollWidth > line.clientWidth) line.scrollLeft += e.getBoundingClientRect().left + e.offsetWidth / 2 - line.getBoundingClientRect().left - line.clientWidth / 2; };

const KINDS = {
  pictures(item, act, name) {
    const cards = make('div', { className: 'cards' + (item.small ? ' small' : '') + (item.tall ? ' tall' : '') }), box = make('fieldset', {}, say(make('legend'), item.zh), cards), all = () => typeof item.options === 'function' ? item.options() : item.options; let inputs = [], drawn = '';
    // Options may be a function, for a list that grows. own: the name is somebody's own, leave it as it is.
    const fill = () => { const list = all(), key = list.map(o => [t(o.zh), o.id, o.pic]).join(); if (key === drawn) return; drawn = key; inputs = list.map(o => make('input', { type: 'radio', name, value: o.id, onchange: () => act(() => item.set(o.id)) })); cards.replaceChildren(...list.map((o, i) => make('label', {}, inputs[i], make('img', { loading: 'lazy', src: o.pic, alt: '', draggable: false }), make('span', { textContent: o.own ? o.zh : t(o.zh) })))); };
    if (item.strip) cards.classList.add('strip');
    if (item.go) { const go = say(make('button', { type: 'button', className: 'go-see', onclick: item.go }), '去看看'); box.classList.add('visit'); cards.before(go); }
    return [box, () => { fill(); const v = item.get(); for (const i of inputs) { const news = !i.checked && i.value === v; i.checked = i.value === v; if (news && i.offsetParent) sideways(i.parentElement); } }];
  },
  pick(item, act, name) {                          // options may be a function, for a list that grows
    const row = make('div', { className: 'pick' }), box = make('fieldset', {}, say(make('legend'), item.zh), row), all = () => typeof item.options === 'function' ? item.options() : item.options; let options = [], inputs = [];
    if (item.strip) row.classList.add('strip'); if (item.place) box.classList.add('bare');
    return [box, () => {
      const news = all().map(([o, zh, name]) => [o, name ? zh : t(zh)]), v = item.get();
      if (JSON.stringify(news) !== JSON.stringify(options)) { options = news; box.classList.toggle('inline', news.length < 3 && !item.place); row.classList.toggle('many', !!item.strip || news.length > 4 || news.length > 3 && news.some(([, text]) => text.length > 7)); inputs = news.map(([o]) => make('input', { type: 'radio', name, onchange: () => act(() => item.set(o)) })); row.replaceChildren(...news.map(([, text], i) => make('label', {}, inputs[i], make('span', { textContent: text })))); }
      options.forEach(([o], i) => { const chosen = !inputs[i].checked && o === v; inputs[i].checked = o === v; if (chosen && item.strip) sideways(inputs[i].parentElement); });
    }];
  },
  colours(item, act, name) {                       // options: [value, name]; '' is no colour of its own. The last dot mixes any other
    const inputs = item.options.map(([v]) => make('input', { type: 'radio', name, onchange: () => act(() => item.set(v)) }));
    const well = make('input', { type: 'color', onchange: () => act(() => item.set(well.value)) }), drop = make('span', { className: 'any' }), any = say(make('label', {}, say(well, '自己調', 'aria-label'), drop), '自己調', 'title');
    return [make('fieldset', {}, say(make('legend'), item.zh), make('div', { className: 'colours' }, ...item.options.map(([v, zh], i) => { const dot = make('span'); if (v) dot.style.background = v; else dot.className = 'none'; say(inputs[i], zh, 'aria-label'); return say(make('label', {}, inputs[i], dot), zh, 'title'); }), any)), () => { const v = item.get(), own = !!v && !item.options.some(([o]) => o === v); item.options.forEach(([o], i) => { inputs[i].checked = o === v; }); any.classList.toggle('on', own); drop.style.background = own ? v : ''; if (v) well.value = v; }];
  },
  switch(item, act) { const i = make('input', { type: 'checkbox', onchange: () => act(() => item.set(i.checked)) }); i.setAttribute('role', 'switch'); return [make('label', { className: 'line' }, say(make('span'), item.zh), i), () => { i.checked = item.get(); }]; },
  slider(item, act) {
    const i = make('input', { type: 'range', oninput: () => act(() => item.set(+i.value)) });
    const value = make('output'), line = make('label', { className: 'line' }, say(make('span'), item.zh), i); if (item.show) line.append(value);
    return [line, () => { const [min, max, step] = item.range?.() ?? [0, 100, 1]; Object.assign(i, { min, max, step }); i.value = item.get(); if (item.show) { value.textContent = item.show(); i.setAttribute('aria-valuetext', value.textContent); } }];
  },
  list: item => [make('dl', {}, ...item.rows.map(([what, ways]) => make('div', {}, say(make('dt'), what), ...ways.map(w => say(make('dd'), w))))), () => {}],
  button: item => [say(make('button', { type: 'button', className: item.main ? 'main' : '', onclick: item.run }), item.zh), () => {}],
  buttons(item, act) {                             // options: a function, [value, name] or [value, name, true] as in a pick
    const row = make('div', { className: 'many' }); let was = ''; return [make('fieldset', {}, say(make('legend'), item.zh), row), () => {
      const all = item.options().map(([o, zh, name]) => [o, name ? zh : t(zh)]), now = JSON.stringify(all), v = item.get?.(); if (now !== was) { was = now; row.replaceChildren(...all.map(([o, text]) => make('button', { type: 'button', textContent: text, onclick: () => act(() => item.run(o)) }))); } all.forEach(([o], i) => row.children[i].setAttribute('aria-pressed', o === v));
    }];
  },
  own: (item, act) => item.build(act),                    // rows of another kind: build(act) returns [element, read], and act(f) runs f and reads every row again
  text(item) { const p = make('p'); return [p, () => { if (item.html) p.innerHTML = item.html(); else p.textContent = t(item.get()); }]; },
};

// How much of a phone held upright the menu covers. The handle on top goes from one to the next.
const SHEET = [30, innerHeight < 720 ? 58 : 52, 88], TALL = matchMedia('(max-width:600px) and (orientation:portrait)');

// changed(open, page): called when the menu opens or shuts, and when another page is shown. moved(): when it covers more or less of the picture.
export function createMenu({ panel, button, changed = () => {}, moved = () => {} }) {
  const rows = [], pages = {}, heads = {}, tabs = {}, subs = {}, last = {}; let at = PAGES[0][0], high = SHEET[1];
  const bar = make('div', { className: 'tabs' }), title = make('h2'), status = make('div', { className: 'status' }), sorry = make('p', { className: 'sorry', hidden: true }), stage = make('div', { id: 'stage' }), shut = say(make('button', { type: 'button', className: 'shut', onclick: () => menu.open(false) }, icon('close')), '關閉', 'aria-label');
  const grab = say(make('button', { type: 'button', className: 'grab' }), '選單高度', 'aria-label'), top = make('header', {}, grab, title, status, shut);
  bar.setAttribute('role', 'tablist'); sorry.setAttribute('role', 'status'); status.setAttribute('role', 'status');
  const tab = (id, controls, zh, ...kids) => { const b = make('button', { type: 'button', onclick: () => menu.show(id) }, ...kids, say(make('span'), zh)); b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', controls); return b; };
  // The arrow keys go from one tab to the next.
  const arrows = (box, all) => box.addEventListener('keydown', e => { const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.code], next = by && all[all.findIndex(b => b === document.activeElement) + by]; if (next) { e.preventDefault(); next.click(); next.focus(); } });
  for (const [id, zh] of PAGES) {
    heads[id] = make('div', { className: 'head', hidden: true }); pages[id] = make('div', { className: 'page', id: 'page-' + id, hidden: true }, heads[id]); pages[id].setAttribute('role', 'tabpanel'); say(pages[id], zh, 'aria-label');
  }
  for (const [id, zh, pic, group] of TABS) {
    last[id] = group ? group[0][0] : id; tabs[id] = tab(id, 'page-' + last[id], zh, icon(pic)); bar.append(tabs[id]); if (!group) continue;
    for (const [page] of group) { const line = make('div', { className: 'subs' }), all = group.map(([p, name]) => { const b = tab(p, 'page-' + p, name); b.setAttribute('aria-selected', p === page); b.tabIndex = p === page ? 0 : -1; return b; }); line.setAttribute('role', 'tablist'); line.append(...all); heads[page].append(line); heads[page].hidden = false; subs[page] = all[group.findIndex(g => g[0] === page)]; line.addEventListener('keydown', e => { const by = { ArrowRight: 1, ArrowLeft: -1 }[e.code], next = by && group[group.findIndex(g => g[0] === page) + by]; if (next) { e.preventDefault(); menu.show(next[0]); subs[next[0]].focus(); } }); }
  }
  arrows(bar, Object.values(tabs));
  panel.append(bar, make('div', { className: 'body' }, top, sorry, ...Object.values(pages))); panel.after(stage);
  const act = async f => { sorry.hidden = true; try { await f(); } catch (e) { console.warn(e); sorry.textContent = t('沒換成，請再試一次'); sorry.hidden = false; } menu.refresh(); };

  // The sheet follows the finger and stays at the nearest height; pushed far down it shuts. A tap goes one higher, or back.
  const setHigh = v => { high = v; document.documentElement.style.setProperty('--sheet', v + '%'); panel.classList.toggle('full', TALL.matches && v > 70); moved(); };
  let pull = null;
  top.addEventListener('pointerdown', e => { if (!TALL.matches || e.button > 0 || e.target.closest('.shut')) return; pull = { id: e.pointerId, y: e.clientY, high, far: false }; top.setPointerCapture(e.pointerId); });
  top.addEventListener('pointermove', e => { if (pull?.id !== e.pointerId) return; const by = pull.y - e.clientY; if (Math.abs(by) > 6) pull.far = true; if (pull.far) setHigh(Math.max(8, Math.min(92, pull.high + by / innerHeight * 100))); });
  // The finger's click comes after the menu has moved, and would press whatever is under it by then.
  top.addEventListener('touchend', e => { if (TALL.matches && !e.target.closest('.shut') && e.cancelable) e.preventDefault(); });
  for (const n of ['pointerup', 'pointercancel']) top.addEventListener(n, e => {
    if (pull?.id !== e.pointerId) return; const { far, high: was } = pull; pull = null; if (!far) return n === 'pointerup' && step();
    if (high < 18) { setHigh(was); return menu.open(false); } setHigh(SHEET.reduce((a, b) => Math.abs(b - high) < Math.abs(a - high) ? b : a));
  });
  const step = () => setHigh(high === SHEET[1] ? SHEET[2] : SHEET[1]);
  grab.addEventListener('keydown', e => { if (/^(Enter|Space)$/.test(e.code)) { e.preventDefault(); step(); } });

  const page = () => pages[at], places = { head: r => heads[r.tab], stage: () => stage, status: () => status };
  let back = null;                                                     // the back gesture of a phone shuts the menu, not the house
  const menu = {
    get isOpen() { return !panel.hidden; }, get at() { return at; },
    add(item) {
      const [el, read] = KINDS[item.kind](item, act, 'menu-' + serial++), loose = item.place === 'stage' || item.place === 'status';
      const row = { item, el, read: () => { el.hidden = loose && at !== item.tab || !!item.when && !item.when(); if (!el.hidden) read(); } };
      (places[item.place]?.(item) ?? pages[item.tab]).append(el); if (item.place === 'head') heads[item.tab].hidden = false; rows.push(row); row.read(); return row.read;
    },
    // One more round button beside the one that shuts the menu.
    top(pic, zh, run) { shut.before(say(make('button', { type: 'button', className: 'shut', onclick: run }, pic), zh, 'aria-label')); },
    refresh() { for (const r of rows) r.read(); },
    show(id) {
      id = last[id] ?? id; const other = id !== at, tab = tabOf(id); at = last[tab] = id; for (const k in pages) pages[k].hidden = k !== id;
      for (const k in tabs) { tabs[k].setAttribute('aria-selected', k === tab); tabs[k].tabIndex = k === tab ? 0 : -1; } tabs[tab].setAttribute('aria-controls', 'page-' + id);
      title.textContent = t(TABS.find(([k]) => k === tab)[1]); menu.refresh(); if (other && menu.isOpen) changed(true, at); menu.centre();
    },
    // What is chosen shows on every line that can be pushed sideways.
    centre() { if (menu.isOpen) for (const i of page().querySelectorAll('.cards :checked, .strip :checked')) if (i.offsetParent) sideways(i.parentElement); },
    open(on = true) {
      if (on === menu.isOpen) return; panel.hidden = !on; document.body.classList.toggle('menu', on); button.setAttribute('aria-expanded', on);
      if (on) menu.show(at); else button.focus({ preventScroll: true }); changed(on, at);
      if (on && globalThis.CloseWatcher && matchMedia('(pointer:coarse)').matches) try { back = new CloseWatcher(); back.onclose = () => { back = null; menu.open(false); }; } catch { back = null; } else if (!on) { back?.destroy(); back = null; }
    },
  };
  button.addEventListener('click', () => menu.open(!menu.isOpen));
  addEventListener('keydown', e => { if (e.code === 'Escape' && !e.repeat) { e.preventDefault(); menu.open(!menu.isOpen); } });
  // Letters still walk while the menu is open; keys that work the controls do not.
  for (const box of [panel, stage]) box.addEventListener('keydown', e => { if (/^(Arrow|Space|Home|End|Page)/.test(e.code)) e.stopPropagation(); });
  language.follow(() => { menu.show(at); }); setHigh(high); return menu;
}
