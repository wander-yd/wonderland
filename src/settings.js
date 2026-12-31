// 選單的「畫面」和「聲音」頁。
// The picture and sound pages of the menu.
import { t } from './words.js';
import { BRIGHT } from './bright.js';
import { SONGS } from './hearing/music.js';
import { YARDS } from './outdoors/choice.js';
import { SNOWS } from './hearing/steps.js';

export function addSettings({ menu, quality, yard, sound, size, bright }) {
  const NOTE = { auto: '跟著速度自動調整。走動時不夠順就柔一點，站定後變回最清楚。', save: '畫面簡單一點，比較順，也省電。', even: '每秒最多 60 格，清楚和順暢各半。', high: '最清楚，也最耗電。', custom: '逐項調，馬上看到分別。' };
  const mine = () => quality.mode === 'custom', now = k => () => quality.now[k], set = k => v => quality.set(k, v), add = item => menu.add({ tab: 'picture', ...item });
  add({ kind: 'slider', zh: '亮度', range: () => [BRIGHT.min, BRIGHT.max, BRIGHT.step], get: () => bright.now, set: bright.set, show: () => bright.now + '%' });
  add({ kind: 'button', zh: '亮度回到 100%', when: () => bright.now !== BRIGHT.plain, run: () => { bright.set(BRIGHT.plain); menu.refresh(); } });
  add({ kind: 'pick', zh: '模式', options: [['auto', '自動'], ['save', '省電'], ['even', '平衡'], ['high', '高'], ['custom', '自訂']], get: () => quality.mode, set: quality.choose });
  add({ kind: 'text', get: () => NOTE[quality.mode] });
  add({ kind: 'pick', zh: '屋外', options: YARDS, get: () => yard.now, set: yard.choose });
  add({ kind: 'text', get: () => '換屋外會重新打開房子。不夠順的話，選簡單平地。' });
  add({ kind: 'slider', zh: '解析度', when: mine, range: () => { const { min, max } = quality.range(); return [Math.round(min * 100), Math.round(max * 100), 5]; }, get: () => Math.round(quality.now.res * 100), set: v => quality.set('res', v / 100) });
  add({ kind: 'pick', zh: '每秒格數上限', when: mine, options: [[30, '30'], [60, '60'], [0, '不限']], get: now('rate'), set: set('rate') });
  add({ kind: 'pick', zh: '樹林看多遠', when: mine, options: [['near', '近'], ['middle', '中'], ['far', '遠']], get: now('view'), set: set('view') });
  add({ kind: 'pick', zh: '角色和小物細緻度', when: mine, options: [['low', '低'], ['medium', '中'], ['high', '高']], get: now('people'), set: set('people') });
  // The speed right now, so each change can be judged on this very device.
  let drawn = 0, since = 0, fps = 0;
  const speed = add({ kind: 'text', get: () => t(fps ? '現在每秒 {fps} 格，畫面 {size} 點' : '現在正在量速度，畫面 {size} 點', { fps, size: size().join(' × ') }) });
  quality.watch(() => menu.refresh());

  menu.add({ tab: 'sound', kind: 'switch', zh: '開啟聲音', get: () => sound.set.on, set: v => sound.change('on', v) });
  for (const [k, zh] of [['fire', '柴火'], ['wind', '風聲'], ['steps', '腳步'], ['small', '小聲音'], ['voice', '說話'], ['music', '唱片機'], ['score', '背景音樂']]) menu.add({ tab: 'sound', kind: 'slider', zh, when: () => sound.set.on, get: () => sound.set[k] * 100, set: v => sound.change(k, v / 100) });
  menu.add({ tab: 'sound', kind: 'buttons', zh: '踩雪的聲音', when: () => sound.set.on, options: () => SNOWS.map(({ id, zh }) => [id, zh]), get: () => sound.set.snow, run: id => { sound.change('snow', id); sound.trySnow(); menu.refresh(); } });
  menu.add({ tab: 'sound', kind: 'slider', zh: '踩雪的高音', when: () => sound.set.on, get: () => sound.set.crisp * 100, set: v => { sound.change('crisp', v / 100); sound.trySnow(); } });
  menu.add({ tab: 'sound', kind: 'switch', zh: '放唱片', when: () => sound.set.on, get: () => sound.music.on, set: v => { v ? sound.music.play() : sound.music.stop(); } });
  menu.add({ tab: 'sound', kind: 'buttons', zh: '唱片', when: () => sound.set.on, options: () => SONGS.map(({ id, zh, own }) => [id, zh, own]), get: () => sound.music.song, run: id => { sound.music.play(id); menu.refresh(); } });
  menu.add({ tab: 'sound', kind: 'text', html: () => t('柴火錄音：{who}，{licence}，經剪輯', { who: '<a href="https://freesound.org/people/dobroide/sounds/120644/">dobroide</a>', licence: '<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>' }) });
  return { frame(seconds) { if (!menu.isOpen || seconds > 0.5) return; drawn++; since += seconds; if (since >= 1) { fps = Math.round(drawn / since); drawn = since = 0; speed(); } } };
}
