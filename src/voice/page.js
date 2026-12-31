// 選單的「念出對話」頁：開關、每個人的聲音和滑桿、錄自己的聲音。
// Reading aloud, a page of the menu beside the conversation: the switch, whose voice is whose with its sliders, and recording a voice of one's own.
import { t, say, language } from '../words.js';
import { EVERYBODY } from '../people/all.js';
import { createVoices } from './voices.js';
import { createVoice, HIGH, FAST, BRIGHT, SIZE, MORE } from './voice.js';
import { check, decode, record, twice, LONG } from './sample.js';
import { lines } from './lines.js';

const make = (tag, set = {}, ...kids) => { const e = Object.assign(document.createElement(tag), set); e.append(...kids); return e; }, mega = n => Math.round(n / 1e6);
const button = (zh, onclick, className = '') => say(make('button', { type: 'button', onclick, className }), zh);

// people(): [{ id, zh }]. mouth(id): where their mouth is just now, [x, y, z] or null. begins(line, seconds): they start to say it.
export function addVoice({ menu, talk, people, me, sound, mouth, begins }) {
  const voices = createVoices(); let asking = false, here = false, who = null, last = 0;
  const told = () => { const now = performance.now(); if (voice.state === 'coming' && now - last < 250) return; last = now; menu.refresh(); };
  const voice = createVoice({ voices, told, usual: id => EVERYBODY.find(p => p.id === id)?.speaks, play: (wav, id, how) => sound.speak(wav, 48000, () => mouth(id), how), begins: (line, seconds, part) => { if (!line.trial) begins(line, seconds, part); } });
  voices.ready.then(told); voice.here().then(v => { here = v; told(); });
  talk.follow(line => { if (!line && !talk.lines.length) { voice.hush(); sound.quiet(); } });
  const one = () => people().some(p => p.id === who) ? who : who = me(), on = () => voice.on && !['coming', 'broken'].includes(voice.state), { add: row } = menu;
  // Its own sample line, or what they said last.
  const trial = () => talk.lines.findLast(l => l.who === one())?.text ?? t('聲音測試。今天外面下雪，屋子裡很暖。'), hear = how => { sound.quiet(); voice.try(one(), trial(), how); };

  row({ is: 'aloud', kind: 'switch', zh: '念出對話', get: () => voice.on || asking, set: async v => { if (!v) { asking = false; voice.end(); sound.quiet(); } else if (await voice.here()) voice.start(); else asking = true; menu.refresh(); } });
  row({ is: 'aloud-ask', kind: 'text', when: () => asking && !voice.on, get: () => t('第一次要從 Hugging Face 下載聲音模型，約 {n} MB，之後就留在這個瀏覽器。你打的字和錄音都不會傳出去。', { n: mega(SIZE) }) });
  row({ is: 'aloud-load', kind: 'button', main: true, zh: '下載並開啟', when: () => asking && !voice.on, run: async () => { asking = false; const go = voice.start(); menu.refresh(); here = await go; menu.refresh(); } });
  row({ is: 'aloud-note', kind: 'text', when: () => voice.on && ['coming', 'broken'].includes(voice.state), get: () => voice.state === 'broken' ? t('聲音模型開不起來：{why}。網路不通、空間不夠都有可能；手機和電腦版 app 還不能用，請用網頁版。', { why: voice.why }) : voice.got && voice.got < 1 ? t('下載中：{n}%', { n: Math.floor(voice.got * 100) }) : t('準備中…') });
  row({ is: 'aloud-again', kind: 'button', zh: '再試一次', when: () => voice.on && voice.state === 'broken', run: () => voice.start() });

  row({ is: 'voice-who', kind: 'list', quiet: true, zh: '誰', when: on, options: () => people().map(p => [p.id, p.zh, true]), get: one, set: id => { who = id; } });
  row({ is: 'voice-which', kind: 'list', quiet: true, zh: '用哪個聲音', when: on, options: () => [['', '不念'], ...voices.list().map(v => [v.id, v.zh, v.own])], get: () => voice.of(one()).voice, set: id => { voice.set(one(), { voice: id }); if (id) hear(); } });
  const slide = (k, zh, [low, high], show, step = 0.01) => row({ is: 'voice-how', kind: 'slider', zh, when: () => on() && !!voice.of(one()).voice, range: () => [low, high, step], get: () => voice.of(one())[k], set: v => voice.set(one(), { [k]: v }), show: () => show(voice.of(one())[k]) }), percent = v => Math.round(v * 100) + '%';
  slide('high', '高低', HIGH, percent); slide('fast', '快慢', FAST, percent); slide('bright', '亮度', BRIGHT, v => (v > 0 ? '+' : '') + v, 1);
  row({ is: 'voice-hear', kind: 'button', zh: '試聽', when: () => on() && !!voice.of(one()).voice, run: () => hear() });

  // A voice of one's own. The line to read is drawn anew each time and shown only then.
  let panel = null, sure = null;
  row({ is: 'voice-own', kind: 'button', zh: '加一個自己的聲音', when: () => on() && !panel, run: () => { panel = { step: 'start', words: '' }; menu.refresh(); } });
  row({ is: 'voice-make', kind: 'own', when: () => on() && !!panel, build() {
    const box = make('fieldset', { className: 'whole ownvoice' }); let drawn = '', tick = 0;
    const go = (step, more = {}) => { clearInterval(tick); Object.assign(panel, { step, wrong: null }, more); drawn = ''; menu.refresh(); }, close = () => { clearInterval(tick); panel?.mic?.cancel(); if (panel?.url) URL.revokeObjectURL(panel.url); panel = null; drawn = ''; menu.refresh(); };
    async function take(blob, words) { let r; try { r = check(await decode(blob)); } catch { r = { wrong: '這個檔案打不開，換一個聲音檔試試。' }; } if (!panel) return; if (r.wrong) return go(panel.up ? 'file' : 'start', { wrong: r.wrong, mic: null }); if (panel.url) URL.revokeObjectURL(panel.url); go('listen', { wav: r.wav, words, url: URL.createObjectURL(blob), mic: null }); }
    async function start() { const words = lines(language.now === 'en' ? 'en' : 'zh'); try { const mic = await record(); if (!panel) return mic.cancel(); go('record', { mic, words, up: false }); } catch { if (panel) go('start', { wrong: '用不了麥克風。請在瀏覽器裏允許這個網頁用麥克風。' }); } }
    async function save(name) { const { wav, words } = panel; go('learn'); try { const codes = await voice.learn(twice(wav)), { id, keeps } = await voices.add(name || t('我的聲音'), words, codes); voice.set(one(), { voice: id }); close(); if (!keeps) menu.refresh(); hear(); } catch (e) { console.warn(e); if (panel) go('listen', { wrong: '沒有學成，再試一次。' }); } }
    const views = {
      start: () => [say(make('p'), '按下錄音，螢幕上會出現兩句話，用平常說話的聲音念出來。錄音只留在這個瀏覽器，不會傳出去，隨時可以刪除。'), make('div', { className: 'many' }, button('錄音', start, 'main'), button('用現成的檔案', () => go('file', { up: true })), button('取消', close))],
      record: () => {
        const bar = make('meter', { min: 0, max: 1 }), stop = async () => { clearInterval(tick); const { mic, words } = panel; take(await mic.stop(), words); }, from = performance.now(); bar.setAttribute('aria-label', t('音量'));
        tick = setInterval(() => { if (!panel?.mic || !box.isConnected) { clearInterval(tick); return; } bar.value = panel.mic.level(); if (performance.now() - from > (LONG + 5) * 1000) stop(); }, 80); return [say(make('p'), '請念：'), make('blockquote', { textContent: panel.words }), bar, make('div', { className: 'many' }, button('念完了', stop, 'main'), button('取消', close))];
      },
      file: () => {
        const file = make('input', { type: 'file', accept: 'audio/*' }), words = make('textarea', { rows: 2, value: panel.words, maxLength: 200 }), yes = make('input', { type: 'checkbox' }); words.addEventListener('keydown', e => e.stopPropagation()); say(words, '檔案裏說了什麼，一字不漏打在這裏', 'placeholder'); file.setAttribute('aria-label', t('聲音檔'));
        const next = button('繼續', () => take(file.files[0], words.value.trim()), 'main'), look = () => { panel.words = words.value; next.disabled = !(file.files[0] && words.value.trim() && yes.checked); }; for (const e of [file, words, yes]) e.addEventListener('input', look); look();
        return [say(make('p'), '三到十五秒，只有一個人說話，沒有音樂。'), file, words, make('label', { className: 'line' }, say(make('span'), '這是我自己的聲音，或聲音的主人已經同意'), yes), make('div', { className: 'many' }, next, button('取消', close))];
      },
      listen: () => { const name = make('input', { type: 'text', maxLength: 20, value: panel.name ?? '' }); say(name, '給這個聲音取名', 'placeholder'); say(name, '給這個聲音取名', 'aria-label'); name.addEventListener('input', () => { panel.name = name.value; }); name.addEventListener('keydown', e => e.stopPropagation()); return [make('audio', { controls: true, src: panel.url }), name, make('div', { className: 'many' }, button('就用這個', () => save(name.value.trim()), 'main'), button('重錄', () => go('start')), button('取消', close))]; },
      learn: () => [say(make('p'), '正在學這個聲音…')],
    };
    return [box, () => { if (!panel) { box.replaceChildren(); return; } const key = panel.step + (panel.wrong ?? '') + language.now; if (key === drawn) return; drawn = key; const sorry = panel.wrong && say(make('p', { className: 'sorry' }), panel.wrong); sorry?.setAttribute('role', 'alert'); box.replaceChildren(say(make('legend'), '加一個自己的聲音'), ...(sorry ? [sorry] : []), ...views[panel.step](), ...(panel.step === 'start' ? [make('p', { textContent: t('第一次要再下載約 {n} MB。', { n: mega(MORE) }) })] : [])); }];
  } });
  const chosen = () => voices.own.find(v => v.id === voice.of(one()).voice);
  row({ is: 'voice-drop', kind: 'own', when: () => on() && !!chosen(), build: act => { const b = make('button', { type: 'button', onclick: () => act(() => { const { id } = chosen(); if (sure !== id) { sure = id; setTimeout(() => { sure = null; menu.refresh(); }, 4000); return; } sure = null; voices.remove(id); voice.drop(id); }) }); return [b, () => { const v = chosen(); if (v) b.textContent = sure === v.id ? t('再按一次就刪除') : t('刪除「{name}」這個聲音', { name: v.name }); }]; } });
  row({ is: 'voice-model', kind: 'button', zh: '刪除下載的聲音模型', when: () => here && !voice.on, run: async () => { await voice.forget(); here = false; menu.refresh(); } });
  return { voice, voices };
}
