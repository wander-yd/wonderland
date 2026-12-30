// 「造型」頁：把現在的外形和衣服存起來，之後一按就換回來；也能複製成代碼。
// The page 造型: looks that somebody keeps, each the whole of how they look and what they wear. A card puts one on; they can be named, written over, thrown out, and copied as a line of text.
// Everybody has their own, those who live here too. What is kept, and the text, are in made.js.
import { t, say } from '../words.js';
import { pictureOf } from '../people/all.js';
import { note, recall } from '../wardrobe/pieces.js';
import { same } from './look.js';
import { saved, origin, addSaved, nameFrom, next, pack, unpack, carry } from './made.js';
import { PLUS, typing } from './newcomers.js';

const el = (tag, set = {}, ...kids) => { const e = Object.assign(document.createElement(tag), set); e.append(...kids); return e; };
export function addSaves({ menu, maker, wardrobe, snaps, step, settled }) {
  const chosen = new Map(), who = () => maker.wearing(), list = () => saved.list().filter(s => s.who === who()); let says = null, adding = false, shown = ''; const lost = [];
  const plain = id => pictureOf(origin(id)), wears = id => note(wardrobe.wears(id));
  // Clothes and pictures a player brought in may be missing here. If nothing else is left of them, they keep what they have on.
  const clothes = s => { const w = recall(s.wears); return w && note(w) === '{}' && s.wears !== '{}' ? null : w; }, brought = s => /"(mine|print)-|^mine-/.test(s.wears ?? ''), missing = s => { try { const all = JSON.parse(s.wears), w = recall(s.wears) ?? {}; return Object.keys(all).some(k => /^mine-/.test(all[k]) && w[k] !== all[k]) || Object.keys(all.paint ?? {}).some(k => /^print-/.test(all.paint[k]) && w.paint?.[k] !== all.paint[k]); } catch { return false; } };
  // The same as what they are now. Clothes that are not in this closet any more are left as they were.
  const on = s => same(maker.sound(s.who, s.look), maker.look(s.who)) && (!clothes(s) || note(clothes(s)) === wears(s.who));
  // The one the rows below the cards are about: the last that was put on or saved, or else the one that looks like now.
  const now = () => { const all = list(), s = all.find(s => s.id === chosen.get(who())) ?? all.find(on); if (s) chosen.set(who(), s.id); return s; };
  const tell = (zh, values) => { says = zh ? [zh, values] : null; menu.refresh(); };
  const keep = () => ({ look: maker.look(who()), wears: wears(who()) });
  const called = () => next(n => t('造型 {n}', { n }), list().map(s => s.name));

  function add() { const id = who(), { look, wears } = keep(), s = addSaved(id, called(), look, wears); chosen.set(id, s.id); photograph(s); tell(); }
  // At once, or when the last change shows.
  const photograph = s => { snaps.drop(s.id); if (maker.busy || wardrobe.busy || !snaps.take(s.id, maker.home(s.who))) settled(s.who); };
  function over() { const s = now(); lost.push({ s, picture: snaps.of(s.id), over: true }); saved.put({ ...s, ...keep() }); photograph(s); tell(); }
  function wear(id) { const s = saved.get(id); if (!s) return; chosen.set(s.who, id); tell(missing(s) && '這個造型有些匯入的衣服或圖案不在這個瀏覽器裏，所以沒有用上。'); step(s.who); return put(s.who, s.look, clothes(s)); }
  // Without a step of its own to undo: whoever calls this has made one.
  function put(id, look, what) { if (maker.canShape(id)) maker.set(id, look); return what && note(what) !== wears(id) ? wardrobe.dress(id, what) : null; }
  function remove() { const s = now(); lost.push({ s, picture: snaps.of(s.id) }); chosen.delete(s.who); saved.remove(s.id); snaps.drop(s.id); tell(); }
  function back() { const { s, picture } = lost.splice(lost.findLastIndex(l => l.s.who === who()), 1)[0]; saved.put(s); if (picture) snaps.put(s.id, picture); else snaps.drop(s.id); tell(); }
  async function copy() {
    const s = now(), text = pack({ name: s.name, from: origin(s.who), look: s.look, wears: s.wears }); shown = '';
    try { await navigator.clipboard.writeText(text); tell(!on(s) ? '已複製「{name}」存好的樣子，後來的改動不在代碼裏。' : brought(s) ? '已複製「{name}」的代碼。匯入的衣服和自己的圖案不在代碼裏，別人收到時會少了這些。' : '已複製「{name}」的代碼。貼到記事本或訊息裏，之後可以用代碼加回來。', { name: s.name }); } catch { shown = text; tell('這個瀏覽器不讓網頁自動複製，請把下面這串全部選取再複製：'); }
  }
  function read(text) {
    const c = unpack(text); if (!c) { tell('這串代碼打不開，請整串複製再貼一次'); return false; }
    const id = who(), s = addSaved(id, c.name || called(), maker.sound(id, carry(c.look, c.from, origin(id))), c.wears); adding = false; wear(s.id); return true;
  }

  // ---- the page
  const row = item => menu.add({ tab: 'saved', ...item, when: () => !!who() && maker.canShape(who()) && (!item.when || item.when()) }), button = (zh, run, className = '') => say(el('button', { type: 'button', className, onclick: run }), zh);
  menu.add({ tab: 'saved', kind: 'text', when: () => !who(), get: () => '自己上傳的模型不能在這裏換衣服和外形。' });
  row({ kind: 'pictures', tall: true, bare: true, zh: '存下的造型', options: () => who() ? [...list().map(s => ({ id: s.id, zh: s.name, own: true, pic: snaps.of(s.id) ?? plain(s.who) })), { id: 'add', zh: '＋ 存起來', pic: PLUS, run: add }] : [], get: () => { const s = now(); return s && on(s) ? s.id : null; }, set: wear });
  row({ kind: 'text', when: () => !list().length, get: () => '把現在的外形和整套衣服存成一個造型，之後按一下就能換回來。' });
  row({ kind: 'own', when: () => !!now(), build(act) {
    const name = typing('造型的名字', { leave: () => act(() => { const s = now(), zh = nameFrom(name.value); if (s && zh) saved.put({ ...s, name: zh }); name.value = now()?.name ?? ''; }) }), again = el('button', { type: 'button', onclick: () => act(over) });
    return [el('div', { className: 'whole newcomer' }, el('div', { className: 'row' }, name, again, button('複製代碼', () => act(copy)), button('刪掉', () => act(remove)))), () => { const s = now(); if (!s) return; if (document.activeElement !== name) name.value = s.name; again.hidden = on(s); again.textContent = t('把改動存進「{name}」', { name: s.name }); }];
  } });
  row({ kind: 'own', build(act) {
    const code = typing('貼上造型代碼', { long: 9000, enter: () => act(take) }), out = el('textarea', { readOnly: true, rows: 3, onfocus: () => out.select() }), text = el('p'), open = button('用代碼加入', () => act(() => { adding = true; says = null; shown = ''; setTimeout(() => { code.focus({ preventScroll: true }); box.scrollIntoView({ block: 'nearest' }); }); })), save = el('button', { type: 'button', onclick: () => act(back) }), box = el('div', { className: 'row' }, code, button('加入', () => act(take), 'main'), button('取消', () => act(() => { adding = false; says = null; })));
    const take = () => { if (read(code.value)) code.value = ''; }; text.setAttribute('role', 'status'); say(out, '造型代碼', 'aria-label'); out.addEventListener('keydown', e => { if (e.code !== 'Escape') e.stopPropagation(); });
    return [el('div', { className: 'whole newcomer' }, text, out, box, el('div', { className: 'row' }, open, save)), () => {
      text.hidden = !says; const news = says ? t(...says) : ''; if (news !== text.textContent) { text.textContent = news; if (news) setTimeout(() => (shown ? out : text).scrollIntoView({ block: 'nearest' })); } out.hidden = !shown; out.value = shown; box.hidden = !adding; open.hidden = adding; const last = lost.findLast(l => l.s.who === who()); save.hidden = !last; save.textContent = last ? t(last.over ? '回到改之前的「{name}」' : '救回「{name}」', { name: last.s.name }) : '';
    }];
  } });
  saved.follow(() => menu.refresh());
  // pictured: a look that came without a picture gets one as soon as somebody has it on. Says whether nothing is left to do.
  return { add, over, wear, put, remove, back, copy, read, now, pictured(id) { const s = saved.list().find(s => s.who === id && s.id === chosen.get(id)); return !s || !!snaps.of(s.id) || !on(s) || snaps.take(s.id, maker.home(id)); } };
}
