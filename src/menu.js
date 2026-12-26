// The one menu for everything that can be switched. Any part of the house adds its own rows:
//
//   menu.add({ tab: 'rooms', kind: 'pictures', zh: 'Daisy 的臥室', options: [{ id, zh, pic }], get: () => id, set: async id => {}, go: () => {} });
//
// Kinds: pictures (cards with a preview), pick (a few words side by side), switch, slider, button, text, list (what it does, and the ways to do it).
// Rows call `set` when touched and read `get` again after every change, so other ways of switching stay in step: call menu.refresh() from those.
const TABS = [['rooms', '佈置'], ['closet', '衣櫃'], ['picture', '畫面'], ['sound', '聲音'], ['walk', '走動'], ['guide', '操作']];
const make = (tag, set = {}, ...kids) => { const e = Object.assign(document.createElement(tag), set); e.append(...kids); return e; };
let serial = 0;

const KINDS = {
  pictures(item, act, name) {
    const inputs = item.options.map(o => make('input', { type: 'radio', name, value: o.id, onchange: () => act(() => item.set(o.id)) }));
    const box = make('fieldset', {}, make('legend', { textContent: item.zh }), make('div', { className: item.tall ? 'cards tall' : 'cards' }, ...item.options.map((o, i) => make('label', {}, inputs[i], make('img', { loading: 'lazy', src: o.pic, alt: '', draggable: false }), make('span', { textContent: o.zh })))));
    if (item.go) box.append(make('button', { type: 'button', textContent: '去看看', onclick: item.go }));
    return [box, () => { const v = item.get(); for (const i of inputs) { const news = !i.checked && i.value === v; i.checked = i.value === v; if (news && i.offsetParent) i.parentElement.scrollIntoView({ block: 'nearest', inline: 'center' }); } }];
  },
  pick(item, act, name) {                          // options may be a function, for a list that grows
    const row = make('div', { className: 'pick' }), all = () => typeof item.options === 'function' ? item.options() : item.options; let options = [], inputs = [];
    return [make('fieldset', {}, make('legend', { textContent: item.zh }), row), () => {
      const news = all(), v = item.get();
      if (JSON.stringify(news) !== JSON.stringify(options)) { options = news; row.classList.toggle('many', news.length > 3); inputs = news.map(([o]) => make('input', { type: 'radio', name, onchange: () => act(() => item.set(o)) })); row.replaceChildren(...news.map(([, zh], i) => make('label', {}, inputs[i], make('span', { textContent: zh })))); }
      options.forEach(([o], i) => { inputs[i].checked = o === v; });
    }];
  },
  switch(item, act) { const i = make('input', { type: 'checkbox', onchange: () => act(() => item.set(i.checked)) }); i.setAttribute('role', 'switch'); return [make('label', { className: 'line' }, make('span', { textContent: item.zh }), i), () => { i.checked = item.get(); }]; },
  slider(item, act) {
    const i = make('input', { type: 'range', oninput: () => act(() => item.set(+i.value)) });
    return [make('label', { className: 'line' }, make('span', { textContent: item.zh }), i), () => { const [min, max, step] = item.range?.() ?? [0, 100, 1]; Object.assign(i, { min, max, step }); i.value = item.get(); }];
  },
  list: item => [make('dl', {}, ...item.rows.map(([what, ways]) => make('div', {}, make('dt', { textContent: what }), ...ways.map(w => make('dd', { textContent: w }))))), () => {}],
  button: item => [make('button', { type: 'button', textContent: item.zh, onclick: item.run }), () => {}],
  text(item) { const p = make('p'); if (item.html) p.innerHTML = item.html; return [p, () => { if (item.get) p.textContent = item.get(); }]; },
};

export function createMenu({ panel, button, changed = () => {} }) {
  const rows = [], pages = {}, tabs = {}, bar = make('div', { className: 'tabs' }), sorry = make('p', { className: 'sorry', hidden: true }); let at = 'rooms';
  bar.setAttribute('role', 'tablist'); sorry.setAttribute('role', 'status');
  for (const [id, zh] of TABS) {
    pages[id] = make('div', { className: 'page', id: 'page-' + id, hidden: true }); pages[id].setAttribute('role', 'tabpanel'); pages[id].setAttribute('aria-label', zh);
    tabs[id] = make('button', { type: 'button', textContent: zh, onclick: () => menu.show(id) }); tabs[id].setAttribute('role', 'tab'); tabs[id].setAttribute('aria-controls', 'page-' + id); bar.append(tabs[id]);
  }
  bar.append(make('button', { type: 'button', className: 'shut', textContent: '關閉', onclick: () => menu.open(false) }));
  bar.addEventListener('keydown', e => { const k = TABS.findIndex(t => t[0] === at) + (e.code === 'ArrowRight') - (e.code === 'ArrowLeft'); if (/^Arrow(Left|Right)$/.test(e.code) && TABS[k]) { menu.show(TABS[k][0]); tabs[at].focus(); } });
  panel.append(bar, sorry, ...Object.values(pages));
  const act = async f => { sorry.hidden = true; try { await f(); } catch (e) { console.warn(e); sorry.textContent = '沒換成，請再試一次'; sorry.hidden = false; } menu.refresh(); };
  const menu = {
    get isOpen() { return !panel.hidden; },
    add(item) { const [el, read] = KINDS[item.kind](item, act, 'menu-' + serial++), row = { item, el, read: () => { el.hidden = item.when ? !item.when() : false; if (!el.hidden) read(); } }; pages[item.tab].append(el); rows.push(row); row.read(); return row.read; },
    refresh() { for (const r of rows) r.read(); },
    show(id) { at = id; for (const k in pages) { pages[k].hidden = k !== id; tabs[k].setAttribute('aria-selected', k === id); tabs[k].tabIndex = k === id ? 0 : -1; } menu.refresh(); pages[id].querySelector('.cards :checked')?.parentElement.scrollIntoView({ block: 'nearest', inline: 'center' }); },
    open(on = true) {
      if (on === menu.isOpen) return; panel.hidden = !on; document.body.classList.toggle('menu', on); button.setAttribute('aria-expanded', on);
      if (on) menu.show(at); else button.focus({ preventScroll: true }); changed(on);
    },
  };
  button.addEventListener('click', () => menu.open(!menu.isOpen));
  addEventListener('keydown', e => { if (e.code === 'Escape' && !e.repeat) menu.open(!menu.isOpen); });
  // Letters still walk while the menu is open; keys that work the controls do not.
  panel.addEventListener('keydown', e => { if (/^(Arrow|Space|Home|End|Page)/.test(e.code)) e.stopPropagation(); });
  menu.show(at); return menu;
}
