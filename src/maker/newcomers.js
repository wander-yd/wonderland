// 新增的人物：取名字、選從誰開始捏、扮演、改名和刪掉。只有扮演的時候才在屋裏。
// New people on the page 你是誰: a name, whom they start from, and from then on everything of 外形 and 衣服 is theirs. The four who live here stay as they are.
// They are only in the house while you are them, like an uploaded model, so they need no place, habits or room. Characters with visits in their person.js come the same way. What is kept of them is in made.js.
import { createHome } from '../people/home.js';
import { PEOPLE, person, pictureOf } from '../people/all.js';
import { t, say } from '../words.js';
import { sliding } from '../menu.js';
import { roomAt } from '../world.js';
import { note, recall, missing } from '../wardrobe/pieces.js';
import { kept as clothesOf, keep as dress } from '../wardrobe/page.js';
import { kept as lookOf, keep as shape } from './look.js';
import { FACE } from './snap.js';
import { newId } from '../shelf.js';
import { made, saved, origin, nameFrom, next, unpack, LONGEST } from './made.js';

const el = (tag, set = {}, ...kids) => { const e = Object.assign(document.createElement(tag), set); e.append(...kids); return e; };
// A card with nothing but a plus.
export const PLUS = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 240"><rect width="180" height="240" fill="#e9e1d6"/><path d="M90 88v64M58 120h64" stroke="#8d7b6c" stroke-width="9" stroke-linecap="round"/></svg>');
// A line to type in. Letters typed here never walk the player, and Enter is done.
export function typing(label, { enter = null, leave = () => {}, long = LONGEST } = {}) {
  const i = say(say(el('input', { type: 'text', maxLength: long, autocomplete: 'off', spellcheck: false }), label, 'aria-label'), label, 'placeholder');
  i.addEventListener('keydown', e => { if (e.code === 'Escape') return; e.stopPropagation(); if (e.code === 'Enter' && !e.isComposing) { i.blur(); enter?.(); } }); i.addEventListener('change', leave); return i;
}

// env: { scene, lens, tracer, world, player, stepped }. people: the list of everybody that the creator and the closet share; a new person is added at its end.
export function addNewcomers({ menu, cast, env, quality, maker, wardrobe, snaps, people, quick = false, forget = () => {}, welcome = () => {} }) {
  const lost = [], here = new Map(), guest = id => here.get(id); let form = false, from = PEOPLE[0].id, says = '', busy = false, news = null;

  // At home nowhere: they are drawn while you are them, and not otherwise.
  async function come(e) {
    const own = person(e.from), one = guest(e.id); let folded = 0, left = false;
    const h = await createHome({
      id: e.id, zh: e.name, make: (ground, calm, o) => own.make(ground, calm, { ...o, shape: e.own ? o.shape : { ...o.shape, alone: true } }), light: { own: [1, 0.97, 0.95], sit: 0.85, stand: 1.2, given: true }, ball: { r: 1.1, up: 0.8 }, lighter: ['hair'], sees: () => false,
      own: h => { const { play, drop, add } = h; return {
        // Wings, for whoever has them: half folded indoors.
        play(dt, now) { const { player: p } = now; if (h.her.keepFolded) { folded += ((['forest', 'petyard'].includes(roomAt(p.x, p.y + 0.5, p.z).id) ? 0 : 0.7) - folded) * (1 - Math.exp(-dt * 3)); h.her.keepFolded(folded); } play(dt, now); },
        // A new figure keeps the expression.
        drop(old, next) { if (old.face) { if (next?.face) next.face.feel = old.face.feel; old.face.dispose(); } drop(old); },
        // One that was still being made comes too late.
        add(her) { add(her); if (left) drop(her); return her; }, gone() { left = true; h.drop(h.her); one.quiet?.(); },
      }; },
    }, { ...env, calm: quick ? own.calm ?? 0.3 : 1, look: maker.look(e.id) });
    one.quiet = quality.follow(level => h.detail(level)); one.arrived(h); await one.dressed; return h;
  }
  function enter(e) {
    const own = person(e.from), one = {}, ready = new Promise(k => { one.arrived = k; }); here.set(e.id, one); one.row = [e.id, e.name, ready, false]; people.push(one.row);
    cast.add({ id: e.id, zh: e.name, eye: own.eye, up: own.up, come: () => come(e), pic: () => snaps.of(e.id) ?? pictureOf(e.from), face: () => snaps.of(e.id) ? FACE : own.face }); maker.join(e.id, ready); one.dressed = wardrobe.join(one.row);
  }
  async function leave(id) {
    await cast.remove(id); if (cast.who === id || !here.has(id)) return !here.has(id); const i = people.indexOf(guest(id).row); people.splice(i, 1); here.delete(id); maker.leave(id); wardrobe.leave(id); forget(id); return true;
  }
  // Taken out in another tab. While somebody is just being switched it tries again.
  const vanish = id => { if (here.has(id) && !made.get(id)) leave(id).then(ok => { if (!ok) setTimeout(vanish, 1000, id); }); };
  // The list may also change in another tab.
  function follow() {
    for (const e of made.list()) if (!here.has(e.id)) enter(e); else if (guest(e.id).row[1] !== e.name) { guest(e.id).row[1] = e.name; cast.rename(e.id, e.name); }
    for (const id of [...here.keys()]) if (!person(id) && !made.get(id)) vanish(id); menu.refresh();
  }

  // They start as the one you chose is now, or as a code says.
  async function create(name, text) {
    const code = text ? unpack(text) : null; if (text && !code) { says = '這串代碼打不開，請整串複製再貼一次'; return; }
    const base = code?.from ?? from, asked = form; await wardrobe.dressed[people.findIndex(p => p[0] === base)]; if (asked && !form) return;
    const id = newId('new'), look = code ? code.look : maker.look(base), wears = code ? code.wears : note(wardrobe.wears(base)), on = recall(wears) && wears;
    shape(id, maker.sound(base, look)); if (on) dress(id, on); made.put({ id, name: nameFrom(name) || code?.name || next(n => t('新人物 {n}', { n }), made.list().map(m => m.name)), from: base }); form = false; says = ''; menu.refresh();
    if (missing(wears)) { news = id; setTimeout(() => { if (news === id) news = null; menu.refresh(); }, 9000); }
    if (!await cast.play(id)) return; welcome(id);
  }
  async function remove() {
    const id = cast.who, e = made.get(id), looks = saved.list().filter(s => s.who === id), was = { e, look: lookOf(id), wears: clothesOf(id), looks, pictures: [id, ...looks.map(s => s.id)].map(k => [k, snaps.of(k)]) };
    if (!await leave(id)) return; made.remove(id); for (const s of looks) saved.remove(s.id); shape(id, {}); dress(id, null); snaps.drop(...was.pictures.map(p => p[0])); lost.push(was);
  }
  async function back() { const { e, look, wears, looks, pictures } = lost.pop(); shape(e.id, look); if (wears) dress(e.id, wears); for (const [k, p] of pictures) snaps.put(k, p); for (const s of looks) saved.put(s); made.put(e); await cast.play(e.id); }

  // ---- the rows, under the cards of everybody
  const row = item => menu.add({ tab: 'walk', order: -1, ...item }), mine = () => !!made.get(cast.who), button = (zh, run, className = '') => say(el('button', { type: 'button', className, onclick: run }), zh);
  row({ kind: 'own', when: () => form, build(act) {
    const name = typing('人物的名字', { enter: () => go.focus() }), code = typing('有造型代碼的話，貼在這裏', { long: 9000 }), note = el('p'), hint = say(el('p'), '這位現在的樣子就是起點，原本那位不會變。'); code.addEventListener('input', () => act(() => { says = ''; }));
    const cards = el('div', { className: 'cards tall' }), inputs = PEOPLE.map(p => { const i = el('input', { type: 'radio', name: 'start-from', value: p.id, onchange: () => act(() => { from = p.id; }) }); cards.append(el('label', {}, i, el('img', { src: pictureOf(p.id), alt: '', draggable: false }), el('span', { textContent: p.zh }))); return i; });
    const go = button('做出來', () => act(async () => { if (busy) return; busy = true; go.setAttribute('aria-disabled', true); try { await create(name.value, code.value.trim()); if (!form) name.value = code.value = ''; } finally { busy = false; go.removeAttribute('aria-disabled'); } }), 'main'), start = el('fieldset', {}, say(el('legend'), '從誰開始'), sliding(cards));
    note.setAttribute('role', 'alert');
    return [el('div', { className: 'whole newcomer starts' }, start, el('div', { className: 'row' }, name, go, button('取消', () => act(() => { form = false; says = ''; }))), note, hint, code), () => { for (const i of inputs) i.checked = i.value === from; start.hidden = hint.hidden = !!code.value.trim(); note.textContent = says ? t(says) : ''; note.hidden = !says; }];
  } });
  menu.add({ place: 'status', on: () => true, kind: 'text', when: () => !!news && news === cast.who, get: () => '這個造型有些匯入的衣服或圖案不在這個瀏覽器裏，所以沒有用上。' });
  // Your own new person: another name, or away with them.
  row({ kind: 'own', when: () => !form && mine(), build(act) {
    const name = typing('人物的名字', { leave: () => act(() => { const zh = nameFrom(name.value), e = made.get(cast.who); if (zh && e) made.put({ ...e, name: zh }); name.value = made.get(cast.who)?.name ?? ''; }) });
    return [el('div', { className: 'whole newcomer' }, el('div', { className: 'row' }, name, button('捏外形', () => menu.show('look')), button('換衣服', () => menu.show('wear')), button('刪掉這個人物', () => act(remove)))), () => { if (document.activeElement !== name) name.value = made.get(cast.who)?.name ?? ''; }];
  } });
  row({ kind: 'own', when: () => !form && lost.length > 0, build(act) { const b = el('button', { type: 'button', onclick: () => act(back) }); return [b, () => { b.textContent = lost.length ? t('救回「{name}」', { name: lost.at(-1).e.name }) : ''; }]; } });

  // Characters of the house who only come while you are them.
  for (const p of PEOPLE) if (p.visits) enter({ id: p.id, name: p.zh, from: p.id, own: true });
  made.follow(follow); follow();
  return { get forming() { return form; }, open(on = true) { form = on; says = ''; if (on) { from = origin(cast.who); if (!person(from)) from = PEOPLE[0].id; } menu.refresh(); }, create, remove, back };
}
