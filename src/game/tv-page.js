// 選單裏電視的那幾行，也在這裏選自己的影片。
// The rows for the television, and choosing a video from the player's own device.
import { t } from '../words.js';
import { TURN } from './tv.js';

// fetch(disc): somebody takes it to the television with their own hands, if they stand where it is; says whether they do.
// here: whether the room has its television now.
export function addTv({ menu, tv, modes, here, watch, fetch = () => false }) {
  let busy = false, says = ''; const film = () => here() && tv.mode === 'own' && !!tv.own;
  const input = Object.assign(document.createElement('input'), { type: 'file', accept: 'video/*,.mkv,.mov,.m4v', hidden: true }); document.body.append(input);
  input.addEventListener('change', () => { const [file] = input.files; input.value = ''; pick(file); });
  async function pick(file) {
    if (!file || busy) return; busy = true; says = '正在打開影片…'; menu.refresh();
    try { await tv.pick(file); says = ''; } catch (e) { console.warn(e); says = '這個影片在這裡放不出來。MP4 或 WebM 通常可以。'; } finally { busy = false; menu.refresh(); }
  }
  menu.add({ is: 'tv', kind: 'list', zh: '電視', when: here, options: modes, get: () => tv.mode, set: m => { says = ''; if (m === 'tube') return void watch.open(); if (!tv.set(m)) input.click(); } });
  menu.add({ is: 'tv-tube', kind: 'button', zh: '看 YouTube', when: () => here() && tv.mode === 'tube', run: () => watch.open() });
  menu.add({ is: 'tv-look', kind: 'button', zh: '看電視', when: () => here() && tv.mode !== 'tube' && tv.mode !== 'off', run: () => watch.look() });
  const { discs } = watch, any = () => here() && discs.all.length > 0;
  menu.add({ is: 'discs', kind: 'list', zh: '放一片', when: any, quiet: true, options: () => discs.all.map((d, i) => [String(i), d.title || `youtu.be/${d.id ?? d.list}`, true]), get: () => String(discs.all.indexOf(discs.now)), set: i => { const disc = discs.all[i]; if (watch.on || watch.floats || !fetch(disc)) watch.play(disc); } });
  menu.add({ is: 'discs-next', kind: 'switch', zh: '播完放下一片', when: any, get: () => discs.going, set: on => { discs.going = on; } });
  menu.add({ is: 'discs-drop', kind: 'button', zh: '拿走這一片', when: () => any() && !!discs.now && !watch.on && !watch.floats, run: () => { watch.forget(); menu.refresh(); } });
  menu.add({ is: 'tv-play', kind: 'switch', zh: '播放', when: film, get: () => !tv.paused, set: on => tv.pause(!on) });
  menu.add({ is: 'tv-loud', kind: 'slider', zh: '影片音量', when: film, get: () => Math.round(tv.loud * 100), set: v => tv.louder(v / 100) });
  menu.add({ is: 'tv-over', kind: 'switch', zh: '頭頂銀幕', when: here, get: () => tv.over, set: on => tv.above(on) });
  menu.add({ is: 'tv-turn', kind: 'slider', zh: '電視的方向', when: here, range: () => [-TURN, TURN, 1], get: () => tv.turn, set: v => tv.aim(v), show: () => tv.turn < 0 ? t('朝左 {n}°', { n: -tv.turn }) : tv.turn ? t('朝右 {n}°', { n: tv.turn }) : t('靠牆') });
  menu.add({ is: 'tv-film', kind: 'button', zh: '選一個影片檔', when: here, run: () => { if (!busy) input.click(); } });
  menu.add({ is: 'tv-note', kind: 'text', when: here, get: () => says || (film() ? tv.own.name : '影片不會傳出去，所以下次來要再選一次。') });
  tv.follow(() => menu.refresh());
  return { pick, get says() { return t(says); } };
}
