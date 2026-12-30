// 選單的「對話」頁，還有把對話接到木屋裏：泡泡、說話的動作和嘴巴。
// The conversation in the house: whoever says a line has it over their head and moves as in a talk. And its page in the menu, with everybody's tags.
import { t, say, language } from '../words.js';
import { createTalk, USUAL } from './talk.js';
import { createBox, faceOf, ringOf } from './box.js';
import { createBubbles, secondsFor } from './bubbles.js';
import { EVERYBODY } from '../people/all.js';
import { addVoice } from '../voice/page.js';

const make = (tag, set = {}, ...kids) => { const e = Object.assign(document.createElement(tag), set); e.append(...kids); return e; };

// portrait(p): the picture of somebody in the cast. own(): whether you see yourself. off(): nothing may lie on the picture. opened(on): the box opens or shuts. sound: src/sound.js, for lines that are read aloud (src/voice).
export function addTalk({ sound, find, menu, cast, life, lens, world, player, camera, portrait, own, off, over, opened, leave }) {
  const people = () => cast.list().map(p => ({ id: p.id, zh: p.zh, pic: p.load || p.come ? portrait(p) : null, at: p.face?.(), says: EVERYBODY.find(q => q.id === p.id)?.says })), talk = createTalk({ people, me: () => cast.own });
  function head(id, v) {
    if (id !== cast.who) return cast.list().find(p => p.id === id)?.body?.visible ? life.head(id, v) : null; if (!own()) return null;
    const h = cast.now?.here, b = h?.motion?.rig?.bones?.head; if (b) return b.getWorldPosition(v); return h?.figure?.motion || !h?.group ? v.set(player.x, player.y + camera.eye, player.z) : v.copy(h.group.position);
  }
  const bubbles = createBubbles({ box: find('bubbles'), lens, world, head, ring: ringOf, off, over }), box = createBox({ panel: find('say'), button: find('chat'), talk, people, opened, leave });
  talk.follow(line => { if (!talk.bubbles) bubbles.hush(); if (!line) return; if (talk.bubbles) bubbles.say(line); if (!aloud.voice.say(line)) life.say(line.who, secondsFor(line.text) * 0.6); });

  const { add: row } = menu;
  row({ is: 'signs', kind: 'own', build() {
    const list = make('div', { className: 'signs' }), note = make('p', { className: 'sorry', hidden: true }), box = make('fieldset', { className: 'whole bare' }, say(make('legend'), '每個人的前綴'), list, note); note.setAttribute('role', 'status'); let drawn = '', fields = [];
    const put = (p, i) => { const has = talk.tag(p.id, i.value); note.hidden = !has; if (has) note.textContent = t('{name} 已經用了「{tag}」，換一個吧。', { name: people().find(q => q.id === has[0])?.zh ?? has[0], tag: has[1] }); };
    return [box, () => {
      const all = people(), key = JSON.stringify([all.map(p => [p.id, p.zh, p.pic?.slice(-24)]), language.now]); if (key !== drawn) {
        drawn = key; fields = all.map(p => { const i = make('input', { type: 'text', maxLength: 60, autocomplete: 'off', autocapitalize: 'none', spellcheck: false, onchange: () => { put(p, i); menu.refresh(); } }); i.setAttribute('aria-label', t('{name} 的前綴', { name: p.zh })); i.addEventListener('keydown', e => { e.stopPropagation(); if (e.code === 'Enter' && !e.isComposing && e.keyCode !== 229) i.blur(); }); return [p.id, i]; });
        list.replaceChildren(...all.map((p, n) => make('label', {}, faceOf(p.id, 34, p), make('span', { textContent: p.zh }), fields[n][1])));
      }
      const { tags } = talk; for (const [id, i] of fields) if (document.activeElement !== i) i.value = tags[id].join(' ');
    }];
  } });
  row({ is: 'usual', kind: 'pick', zh: '沒寫前綴時', options: USUAL, get: () => talk.mode, set: v => { talk.mode = v; } });
  row({ is: 'bubbles', kind: 'switch', zh: '頭上的對話泡泡', get: () => talk.bubbles, set: v => { talk.bubbles = v; } });
  // A line that is read aloud comes some seconds later: the words show again and the mouth moves when it is heard. Whoever is out of sight is still heard from where they are.
  const at = lens.position.clone(), aloud = addVoice({ menu, talk, sound, people, me: () => cast.own, begins(line, seconds) { if (talk.bubbles) bubbles.say(line); life.say(line.who, seconds); }, mouth(id) {
    if (id === cast.who) return null; const h = life.head(id, at); if (h) return h.toArray(); const b = cast.list().find(p => p.id === id)?.body; return b ? [b.position.x, b.position.y + 1.4, b.position.z] : null;
  } });
  let sure = 0; row({ is: 'lines-forget', kind: 'own', zh: '刪除所有說過的話', build: act => { const b = make('button', { type: 'button', onclick: () => act(() => { if (!sure) { sure = setTimeout(() => { sure = 0; menu.refresh(); }, 4000); return; } clearTimeout(sure); sure = 0; talk.clear(); bubbles.hush(); }) }); return [b, () => { b.textContent = t(sure ? '再按一次就刪除' : '刪除所有說過的話'); b.disabled = !talk.lines.length; }]; } });
  return { talk, box, bubbles, aloud, step: dt => bubbles.step(dt) };
}
