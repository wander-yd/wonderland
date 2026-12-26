// The one menu for everything that can be switched. Any part of the house adds its own rows:
//
//   menu.add({ tab: 'rooms', kind: 'pictures', zh: 'Daisy 的臥室', options: [{ id, zh, pic }], get: () => id, set: async id => {}, go: () => {} });
//
// Kinds: pictures (cards with a preview; tall or small ones side by side), colours, pick (a few words side by side), switch, slider, button, buttons (many small ones; get() is the one in use), text, list (what it does, and the ways to do it), own.
// Write rows in Chinese; the menu shows them in the chosen language (words.js). In a pick, [value, name, true] is a name to leave as it is.
// A slider can print its value: show: () => '110%'.
// Rows call `set` when touched and read `get` again after every change, so other ways of switching stay in step: call menu.refresh() from those.
import { t, say, language } from './words.js';

const TABS = [['rooms', '佈置'], ['maker', '捏角色'], ['acts', '動作'], ['pose', '姿勢'], ['picture', '畫面'], ['sound', '聲音'], ['walk', '走動'], ['guide', '操作']];
const make = (tag, set = {}, ...kids) => { const e = Object.assign(document.createElement(tag), set); e.append(...kids); return e; };
let serial = 0;

const KINDS = {
  pictures(item, act, name) {
    const cards = make('div', { className: 'cards' + (item.small ? ' small' : '') + (item.tall ? ' tall' : '') }), box = make('fieldset', {}, say(make('legend'), item.zh), cards), all = () => typeof item.options === 'function' ? item.options() : item.options; let inputs = [], drawn = '';
    // Options may be a function, for a list that grows. own: the name is somebody's own, leave it as it is.
    const fill = () => { const list = all(), key = list.map(o => [t(o.zh), o.id, o.pic]).join(); if (key === drawn) return; drawn = key; inputs = list.map(o => make('input', { type: 'radio', name, value: o.id, onchange: () => act(() => item.set(o.id)) })); cards.replaceChildren(...list.map((o, i) => make('label', {}, inputs[i], make('img', { loading: 'lazy', src: o.pic, alt: '', draggable: false }), make('span', { textContent: o.own ? o.zh : t(o.zh) })))); };
    if (item.go) box.append(say(make('button', { type: 'button', onclick: item.go }), '去看看'));
    return [box, () => { fill(); const v = item.get(); for (const i of inputs) { const news = !i.checked && i.value === v; i.checked = i.value === v; if (news && i.offsetParent) i.parentElement.scrollIntoView({ block: 'nearest', inline: 'center' }); } }];
  },
  pick(item, act, name) {                          // options may be a function, for a list that grows
    const row = make('div', { className: 'pick' }), all = () => typeof item.options === 'function' ? item.options() : item.options; let options = [], inputs = [];
    return [make('fieldset', {}, say(make('legend'), item.zh), row), () => {
      const news = all().map(([o, zh, name]) => [o, name ? zh : t(zh)]), v = item.get();
      if (JSON.stringify(news) !== JSON.stringify(options)) { options = news; row.classList.toggle('many', news.length > 4 || news.length > 3 && news.some(([, text]) => text.length > 7)); inputs = news.map(([o]) => make('input', { type: 'radio', name, onchange: () => act(() => item.set(o)) })); row.replaceChildren(...news.map(([, text], i) => make('label', {}, inputs[i], make('span', { textContent: text })))); }
      options.forEach(([o], i) => { inputs[i].checked = o === v; });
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
  button: item => [say(make('button', { type: 'button', onclick: item.run }), item.zh), () => {}],
  buttons(item, act) {                             // options: a function, [value, name] or [value, name, true] as in a pick
    const row = make('div', { className: 'many' }); let was = ''; return [make('fieldset', {}, say(make('legend'), item.zh), row), () => {
      const all = item.options().map(([o, zh, name]) => [o, name ? zh : t(zh)]), now = JSON.stringify(all), v = item.get?.(); if (now !== was) { was = now; row.replaceChildren(...all.map(([o, text]) => make('button', { type: 'button', textContent: text, onclick: () => act(() => item.run(o)) }))); } all.forEach(([o], i) => row.children[i].setAttribute('aria-pressed', o === v));
    }];
  },
  own: (item, act) => item.build(act),                    // rows of another kind: build(act) returns [element, read], and act(f) runs f and reads every row again
  text(item) { const p = make('p'); return [p, () => { if (item.html) p.innerHTML = item.html(); else p.textContent = t(item.get()); }]; },
};

// changed(open, tab): called when the menu opens or shuts, and when another tab is shown.
export function createMenu({ panel, button, changed = () => {} }) {
  const rows = [], pages = {}, tabs = {}, bar = make('div', { className: 'tabs' }), sorry = make('p', { className: 'sorry', hidden: true }); let at = 'rooms';
  bar.setAttribute('role', 'tablist'); sorry.setAttribute('role', 'status');
  for (const [id, zh] of TABS) {
    pages[id] = make('div', { className: 'page', id: 'page-' + id, hidden: true }); pages[id].setAttribute('role', 'tabpanel'); say(pages[id], zh, 'aria-label');
    tabs[id] = say(make('button', { type: 'button', onclick: () => menu.show(id) }), zh); tabs[id].setAttribute('role', 'tab'); tabs[id].setAttribute('aria-controls', 'page-' + id); bar.append(tabs[id]);
  }
  bar.append(say(make('button', { type: 'button', className: 'shut', onclick: () => menu.open(false) }), '關閉'));
  bar.addEventListener('keydown', e => { const k = TABS.findIndex(t => t[0] === at) + (e.code === 'ArrowRight') - (e.code === 'ArrowLeft'); if (/^Arrow(Left|Right)$/.test(e.code) && TABS[k]) { menu.show(TABS[k][0]); tabs[at].focus(); } });
  panel.append(bar, sorry, ...Object.values(pages));
  const act = async f => { sorry.hidden = true; try { await f(); } catch (e) { console.warn(e); sorry.textContent = t('沒換成，請再試一次'); sorry.hidden = false; } menu.refresh(); };
  const menu = {
    get isOpen() { return !panel.hidden; }, get at() { return at; },
    add(item) { const [el, read] = KINDS[item.kind](item, act, 'menu-' + serial++), row = { item, el, read: () => { el.hidden = item.when ? !item.when() : false; if (!el.hidden) read(); } }; pages[item.tab].append(el); rows.push(row); row.read(); return row.read; },
    refresh() { for (const r of rows) r.read(); },
    show(id) { const other = id !== at; at = id; for (const k in pages) { pages[k].hidden = k !== id; tabs[k].setAttribute('aria-selected', k === id); tabs[k].tabIndex = k === id ? 0 : -1; } menu.refresh(); pages[id].querySelector('.cards :checked')?.parentElement.scrollIntoView({ block: 'nearest', inline: 'center' }); if (other && menu.isOpen) changed(true, at); },
    open(on = true) {
      if (on === menu.isOpen) return; panel.hidden = !on; document.body.classList.toggle('menu', on); button.setAttribute('aria-expanded', on);
      if (on) menu.show(at); else button.focus({ preventScroll: true }); changed(on, at);
    },
  };
  button.addEventListener('click', () => menu.open(!menu.isOpen));
  addEventListener('keydown', e => { if (e.code === 'Escape' && !e.repeat) menu.open(!menu.isOpen); });
  // Letters still walk while the menu is open; keys that work the controls do not.
  panel.addEventListener('keydown', e => { if (/^(Arrow|Space|Home|End|Page)/.test(e.code)) e.stopPropagation(); });
  language.follow(() => { panel.style.setProperty('--using', JSON.stringify(t('・使用中'))); menu.refresh(); });
  menu.show(at); return menu;
}
