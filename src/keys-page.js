// 選單裏「換按鍵」這一頁：選一組按鍵，或自己換。
// The page 換按鍵 of the menu: which set of keys holds, and the player's own two. The keys themselves are in keys.js.
// A press on a key waits for the next one that is pressed. If that one had another job, the two change places. Esc leaves it as it was.
import { t, say, language } from './words.js';
import { KEYS, sets, follow, allowed, printed, usesCtrl } from './keys.js';

// 可以改：這一頁的分組和順序。每個動作都要在這裏，選單鍵（Esc）除外。
export const GROUPS = [
  ['移動', { ahead: '往前走', left: '往左走', back: '往後走', right: '往右走', run: '跑步', jump: '跳', crouch: '蹲下', floor: '坐在地上、蓋被子', prone: '趴下' }],
  ['看', { turnLeft: '往左轉視角', turnRight: '往右轉視角', view: '第一人稱', observe: '觀察模式', plan: '平面圖', names: '頭上的名字' }],
  ['和東西、和別人', { use: '用面前的東西', tool: '換鏟子的動作', wave: '揮手', talk: '聊天', hug: '擁抱、摸摸', along: '跟我來', hand: '牽手、放手', say: '替大家說話' }],
  ['表情', { smile: '微笑', surprise: '驚訝', sad: '難過', angry: '生氣', plain: '自然' }],
  ['其他', { pose: '擺姿勢', people: '換角色', photo: '拍照', guide: '所有按鍵', odd: '這裏怪怪的' }],
];
const NAMES = Object.assign({}, ...GROUPS.map(([, g]) => g));

// tabs: false in the Windows program, where Ctrl+W closes nothing.
export function addKeys({ menu, tabs = true }) {
  const make = (tag, set = {}, ...kids) => { const e = Object.assign(document.createElement(tag), set); e.append(...kids); return e; };
  let waits = null, told = '';                                         // waits: the name that gets the next key
  menu.add({ is: 'key-set', kind: 'pick', quiet: true, zh: '哪一組', options: [['usual', '原本'], ['ctrl', 'Ctrl 蹲'], ['mine', '自訂 1'], ['second', '自訂 2']], get: () => sets.now, set: id => { waits = null; told = ''; sets.choose(id); } });
  menu.add({ is: 'key-note', kind: 'text', when: () => tabs && usesCtrl(), get: () => '在瀏覽器裏，Ctrl+W 會關掉分頁。關之前會先問你。' });
  menu.add({ is: 'key-change', kind: 'own', when: () => sets.own, build(act) {
    const caps = {}, said = make('p', { className: 'swapped' }), box = make('div', { className: 'whole own-keys' }, said, make('div', { className: 'columns' }, ...GROUPS.map(([zh, group]) => make('section', { className: 'group' }, say(make('h3'), zh), ...Object.entries(group).map(([name, zh]) => {
      const b = caps[name] = make('button', { type: 'button', className: 'cap', onclick: () => act(() => { waits = waits === name ? null : name; told = ''; b.focus(); }), onblur: () => { if (waits === name) { waits = null; menu.refresh(); } } }); return make('div', { className: 'way' }, say(make('span', { className: 'what' }), zh), b);
    }))))); said.setAttribute('role', 'status');
    return [box, () => { for (const name in caps) { const b = caps[name], cap = t(printed(KEYS[name][0])), w = waits === name; b.textContent = w ? t('按一個鍵') : cap; b.classList.toggle('waits', w); b.setAttribute('aria-label', `${t(NAMES[name])}：${b.textContent}`); } said.textContent = told; said.hidden = !told; }];
  } });
  menu.add({ is: 'key-reset', kind: 'button', zh: '這一組變回原本', when: () => sets.own && sets.changed, run: () => { waits = null; told = ''; sets.reset(); } });
  // The next key. It comes before everything else, so that it does nothing but this.
  addEventListener('keydown', e => {
    if (!menu.isOpen || menu.at !== 'keys') waits = null; if (!waits || e.code === 'Tab') return; e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return;
    const name = waits; if (e.code !== 'Escape' && !allowed(e.code)) { told = t('這個鍵不能用，換一個'); return menu.refresh(); }
    waits = null; const other = e.code === 'Escape' ? null : sets.change(name, e.code); told = other ? t('「{a}」和「{b}」交換了按鍵', { a: t(NAMES[name]), b: t(NAMES[other]) }) : ''; menu.refresh();
  }, true);
  follow(() => menu.refresh()); language.follow(() => { told = ''; });
}
