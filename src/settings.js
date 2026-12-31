// 選單的「畫面」和「聲音」頁。
// The picture and sound pages of the menu.
import { t } from './words.js';
import { BRIGHT } from './bright.js';
import { addOwnSongs } from './hearing/own-songs.js';
import { YARDS, LANTERNS, finger, lanterns as built } from './outdoors/choice.js';
import { grain, GRAINS } from './outdoors/grain.js';
import { SNOWS } from './hearing/steps.js';

export function addSettings({ menu, quality, yard, outdoors, sound, size, bright }) {
  const mine = () => quality.mode === 'custom', now = k => () => quality.now[k], set = k => v => quality.set(k, v), { add } = menu;
  add({ is: 'bright', kind: 'slider', zh: '亮度', range: () => [BRIGHT.min, BRIGHT.max, BRIGHT.step], get: () => bright.now, set: bright.set, show: () => bright.now + '%' });
  add({ is: 'bright-plain', kind: 'button', zh: '亮度回到 100%', when: () => bright.now !== BRIGHT.plain, run: () => { bright.set(BRIGHT.plain); menu.refresh(); } });
  add({ is: 'quality', kind: 'list', zh: '畫質', options: [['auto', '自動'], ['save', '省電'], ['even', '平衡'], ['high', '最清楚'], ['custom', '自己調']], get: () => quality.mode, set: quality.choose });
  add({ is: 'yard', kind: 'pick', zh: '屋外', options: YARDS, get: () => yard.now, set: yard.choose });
  add({ is: 'grain', kind: 'pick', zh: '石頭和樹皮', when: () => yard.now !== 'plain', options: GRAINS, get: () => grain.now, set: grain.choose });
  add({ is: 'lantern-light', kind: 'switch', zh: '雪地的提燈有影子', when: () => !!outdoors && !finger(), get: () => outdoors.lanterns.on, set: on => { LANTERNS.choose(on ? 'new' : 'plain'); if (on && !built) yard.again(); else outdoors.lamplight(on); } });
  add({ is: 'sharp', kind: 'slider', zh: '解析度', when: mine, range: () => { const { min, max } = quality.range(); return [Math.round(min * 100), Math.round(max * 100), 5]; }, get: () => Math.round(quality.now.res * 100), set: v => quality.set('res', v / 100) });
  add({ is: 'rate', kind: 'pick', quiet: true, zh: '每秒格數上限', when: mine, options: [[30, '30'], [60, '60'], [0, '不限']], get: now('rate'), set: set('rate') });
  add({ is: 'far', kind: 'pick', quiet: true, zh: '樹林看多遠', when: mine, options: [['near', '近'], ['middle', '中'], ['far', '遠']], get: now('view'), set: set('view') });
  add({ is: 'detail', kind: 'pick', quiet: true, zh: '角色和小物細緻度', when: mine, options: [['low', '低'], ['medium', '中'], ['high', '高']], get: now('people'), set: set('people') });
  // The speed right now, so each change can be judged on this very device.
  let drawn = 0, since = 0, fps = 0;
  const speed = add({ is: 'speed', kind: 'text', when: mine, get: () => t(fps ? '現在每秒 {fps} 格，畫面 {size} 點' : '現在正在量速度，畫面 {size} 點', { fps, size: size().join(' × ') }) });
  quality.watch(() => menu.refresh());

  add({ is: 'sound', kind: 'switch', zh: '開啟聲音', get: () => sound.set.on, set: v => sound.change('on', v) });
  const loud = (is, all) => { for (const [k, zh] of all) add({ is, kind: 'slider', zh, when: () => sound.set.on, get: () => sound.set[k] * 100, set: v => { sound.change(k, v / 100); if (['small', 'water', 'flame', 'ball'].includes(k)) sound.taste(k); } }); };
  loud('loud', [['fire', '柴火'], ['wind', '風聲'], ['steps', '腳步'], ['voice', '說話']]); loud('more-loud', [['small', '小聲音'], ['water', '水和沖水'], ['flame', '火柴和蠟燭'], ['ball', '玩雪']]); loud('music-loud', [['music', '唱片音量'], ['score', '背景音量']]);
  add({ is: 'snow-steps', kind: 'list', zh: '哪一種', when: () => sound.set.on, options: () => SNOWS.map(({ id, zh }) => [id, zh]), get: () => sound.set.snow, set: id => { sound.change('snow', id); sound.trySnow(); } });
  add({ is: 'snow-steps', kind: 'slider', zh: '踩雪和小聲音的高音', when: () => sound.set.on, get: () => sound.set.crisp * 100, set: v => { sound.change('crisp', v / 100); sound.trySnow(); } });
  // Music with the sound off would be a switch that does nothing, so it brings the sound with it.
  add({ is: 'play', kind: 'switch', zh: '放音樂', short: '音樂', icon: 'note', get: () => sound.set.on && sound.music.on, set: v => { if (v && !sound.set.on) sound.change('on', true); v ? sound.music.play() : sound.music.stop(); } });
  add({ is: 'song', kind: 'list', zh: '唱片', options: () => sound.music.songs().map(({ id, zh, own }) => [id, zh, own]), get: () => sound.music.song, set: id => { if (!sound.set.on) sound.change('on', true); sound.music.play(id); } });
  addOwnSongs({ menu, music: sound.music, own: sound.own, on: () => { if (!sound.set.on) sound.change('on', true); } });
  add({ is: 'sound-from', kind: 'text', html: () => t('柴火錄音：{who}，{licence}，經剪輯', { who: '<a href="https://freesound.org/people/dobroide/sounds/120644/">dobroide</a>', licence: '<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>' }) });
  return { frame(seconds) { if (!menu.isOpen || seconds > 0.5) return; drawn++; since += seconds; if (since >= 1) { fps = Math.round(drawn / since); drawn = since = 0; speed(); } } };
}
