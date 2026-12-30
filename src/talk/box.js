// 打字的地方：說過的話、每個人的小圓臉和前綴、輸入欄。
// Where you write: what was said, a round face with its tag for everybody, and the line itself. Enter opens it and says the line; Esc puts it away.
// The face that is lit is who will say what you are writing, and changes as you type a tag. A tap on another face does the same without a tag.
// The pencil beside a line takes it back into the field, to give it to somebody else, to change the words or to delete it.
import { t, say, language } from '../words.js';
import { icon } from '../icons.js';
import { keyOf } from '../keys.js';
import { sliding, sideways } from '../menu.js';
import { EVERYBODY, pictureOf } from '../people/all.js';

const make = (tag, set = {}, ...kids) => { const e = Object.assign(document.createElement(tag), set); e.append(...kids); return e; };
const WIDE = 180, SHOWN = 200;                 // how wide the pictures in src/wardrobe/pictures are; how many lines the box draws
// Somebody's round face, size pixels wide. pic: the picture of whoever has no line in people/all.js. at: where the face is in that, as face in a person.js.
export function faceOf(id, size, { pic, at } = {}) {
  const f = EVERYBODY.find(p => p.id === id)?.face ?? at, e = make('i', { className: 'face' }), k = f && size / (2 * f.r); e.setAttribute('aria-hidden', 'true');
  e.style.cssText = `width:${size}px;height:${size}px;border-color:${ringOf(id)};` + (f ? `background-image:url("${pic ?? pictureOf(id)}");background-size:${WIDE * k}px auto;background-position:${-(f.x - f.r) * k}px ${-(f.y - f.r) * k}px` : pic ? `background-image:url("${pic}");background-size:cover` : ''); return e;
}
export const ringOf = id => EVERYBODY.find(p => p.id === id)?.face.ring ?? '#5b6b62';

// people(): [{ id, zh, pic }]. opened(on): it opens or shuts. leave(): the keys go back to the picture.
export function createBox({ panel, button, talk, people, opened, leave }) {
  const log = make('ol', { className: 'log' }), faces = make('div', { className: 'faces' }), input = make('input', { type: 'text', maxLength: 500, autocomplete: 'off', enterKeyHint: 'send' }), send = make('button', { type: 'submit', className: 'send' }, icon('send')), drop = say(make('button', { type: 'button', className: 'drop', hidden: true }), '刪除'), full = say(make('p', { className: 'full', hidden: true }), '瀏覽器存不下，關掉網頁後就會不見。');
  const form = make('form', {}, drop, input, send), shut = say(make('button', { type: 'button', className: 'away' }, icon('close')), '關閉', 'aria-label'); let picked = null, editing = null, drawn = '';
  log.setAttribute('role', 'log'); log.tabIndex = 0; say(log, '說過的話', 'aria-label'); faces.setAttribute('role', 'group'); say(faces, '誰在說', 'aria-label'); say(send, '說', 'aria-label'); panel.append(shut, log, full, sliding(faces), form);

  const usual = () => editing ? picked ?? editing.who : picked ?? talk.usual, now = () => talk.read(input.value, usual());
  function look() {
    const all = people(), { tags } = talk, key = JSON.stringify([all.map(p => [p.id, p.zh, p.pic?.slice(-24)]), tags]), { who } = now();
    if (key !== drawn) { drawn = key; faces.replaceChildren(...all.map(p => { const b = make('button', { type: 'button', title: p.zh, onclick: () => pick(p.id) }, faceOf(p.id, 34, p), make('small', { textContent: tags[p.id][0] ?? p.zh })); b.dataset.who = p.id; b.setAttribute('aria-label', p.zh); return b; })); }
    for (const b of faces.children) { const on = b.dataset.who === who, news = on && b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); if (news && b.offsetParent) sideways(b); } input.placeholder = t('{name} 說…', { name: all.find(p => p.id === who)?.zh ?? who }); drop.hidden = !editing; full.hidden = talk.safe;
  }
  function row(l) {
    const e = make('li', {}, faceOf(l.who, 26, people().find(p => p.id === l.who)), make('div', {}, make('b', { textContent: people().find(p => p.id === l.who)?.zh ?? l.name }), make('time', { textContent: new Date(l.at).toLocaleTimeString(language.now, { hour: '2-digit', minute: '2-digit' }), title: new Date(l.at).toLocaleString(language.now) }), make('p', { textContent: l.text })), make('button', { type: 'button', className: 'edit', onclick: () => edit(l) }, icon('pencil')));
    e.lastElementChild.setAttribute('aria-label', t('改這句')); e.dataset.n = l.n; e.classList.toggle('now', l.n === editing?.n); return e;
  }
  const end = () => { log.scrollTop = log.scrollHeight; };
  function list() { if (panel.hidden) return; const low = log.scrollHeight - log.scrollTop - log.clientHeight < 40; log.replaceChildren(...talk.lines.slice(-SHOWN).map(row)); log.hidden = !talk.lines.length; if (low) end(); }
  // Somebody chosen by their face: from now on, or for this one line when it always goes back to who you play. The tag that was typed goes, or it would win.
  function pick(id) { const was = now(); if (was.how !== 'usual') input.value = was.text; if (!editing && talk.mode === 'last') { picked = null; talk.pick(id); } else picked = id; look(); input.focus(); }
  function edit(l) { editing = l; picked = null; input.value = l.text; list(); look(); input.focus(); }
  function done() { editing = picked = null; input.value = ''; list(); look(); }

  form.addEventListener('submit', e => {
    e.preventDefault(); if (editing) { const { who, text } = now(); talk.change(editing.n, { who, text }); return done(); }
    if (!input.value.trim()) return; talk.say(input.value, usual()); picked = null; input.value = ''; look(); end();
  });
  drop.addEventListener('click', () => { talk.remove(editing.n); done(); input.focus(); });
  input.addEventListener('input', look);
  // The Enter that ends a word in a Chinese keyboard is not the one that sends it. (229: Safari says so after the word has ended.)
  input.addEventListener('keydown', e => { if (e.code === 'Enter' && (e.isComposing || e.keyCode === 229)) e.preventDefault(); });
  panel.addEventListener('keydown', e => e.stopPropagation());                          // letters are letters here
  for (const b of [faces, send, drop]) b.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch' || b !== faces) e.preventDefault(); });      // the keyboard of a phone stays up; a finger can still slide the faces

  const box = {
    get isOpen() { return !panel.hidden; }, look,
    open(on = true) {
      if (on === !panel.hidden) { if (on) input.focus(); return; } panel.hidden = !on; document.body.classList.toggle('saying', on); button.setAttribute('aria-expanded', on); button.setAttribute('aria-pressed', on); opened(on);
      if (on) { list(); look(); end(); input.focus(); } else { if (editing) done(); leave(); }
    },
  };
  button.addEventListener('click', () => box.open(panel.hidden)); shut.addEventListener('click', () => box.open(false));
  addEventListener('keydown', e => {
    if (e.isComposing || e.keyCode === 229 || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Escape' && box.isOpen) { e.preventDefault(); e.stopImmediatePropagation(); if (editing) done(); else box.open(false); }
    else if (keyOf(e) === 'say' && !e.repeat && !e.target.closest?.('button,input,a,select,label')) { e.preventDefault(); box.open(true); }
  }, true);
  // Over the keyboard of a phone, which lies on the page and does not make it smaller.
  const phone = globalThis.visualViewport, lift = () => { panel.style.setProperty('--keyboard', Math.max(0, innerHeight - phone.height - phone.offsetTop) + 'px'); panel.style.setProperty('--room', phone.height + 'px'); };
  if (phone) { phone.addEventListener('resize', lift); phone.addEventListener('scroll', lift); lift(); }
  talk.follow(line => { if (line && !panel.hidden && !editing) { log.hidden = false; log.append(row(line)); if (log.children.length > SHOWN) log.firstChild.remove(); end(); } else list(); look(); }); language.follow(() => { drawn = ''; list(); look(); });
  return box;
}
