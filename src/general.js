// 選單「一般」那一頁：語言、視角、平面圖、名字和按鈕。
// The general page of the menu, and the floor plan that it opens and folds.
import { read, write } from './kept.js';
import { language, LANGUAGES } from './words.js';
import { HEADS, SHOWN } from './names.js';
import { WAYS } from './clear.js';

// The floor plan is open on a big screen and folded on a phone, until you choose.
export function createPlan(map, changed) {
  const was = read('plan'); map.hidden = was === 'folded' || was === 'open' ? was === 'folded' : matchMedia('(max-width:600px),(max-height:480px)').matches;
  return { get open() { return !map.hidden; }, toggle() { map.hidden = !map.hidden; write('plan', map.hidden ? 'folded' : 'open'); changed(); } };
}
// zoom(): between your own eyes and from behind.
export function addGeneral({ menu, camera, plan, names, clear, odd, zoom, home }) {
  const add = row => menu.add({ tab: 'general', ...row });
  add({ kind: 'pick', zh: '語言', options: Object.entries(LANGUAGES).map(([id, l]) => [id, l.name, true]), get: () => language.now, set: language.choose });
  add({ kind: 'pick', zh: '視角', options: [[false, '跟在後面'], [true, '第一人稱']], get: () => !camera.zoom, set: zoom });
  add({ kind: 'switch', zh: '平面圖', get: () => plan.open, set: plan.toggle });
  add({ kind: 'pick', zh: '平面圖上的角色', options: SHOWN, get: () => names.plan.now, set: v => names.plan.choose(v) });
  add({ kind: 'pick', zh: '頭上的名字', options: HEADS, get: () => names.heads.now, set: v => names.heads.choose(v) });
  add({ kind: 'pick', zh: '畫面上的按鈕', options: WAYS, get: () => clear.mode, set: clear.choose });
  add({ kind: 'text', get: () => ({ auto: '走動或轉視角時藏起來，停下來或點一下畫面就回來。', always: '走動時也留在畫面上。', hidden: '點一下畫面才出現幾秒。坐下、開關燈這類按鈕還是會出現。' })[clear.mode] });
  if (odd.can) add({ kind: 'switch', zh: '「這裏怪怪的」按鈕', get: () => odd.shown, set: odd.show });
  add({ kind: 'button', zh: '回客廳', run: home });
}
