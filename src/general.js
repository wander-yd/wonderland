// 選單裏的一般設定：語言、名字和按鈕，還有平面圖的開關。
// The general settings in the menu, and the floor plan, which opens and folds.
import { read, write } from './kept.js';
import { language, LANGUAGES } from './words.js';
import { HEADS, SHOWN } from './names.js';
import { WAYS } from './clear.js';

// The floor plan is open on a big screen and folded on a phone, until you choose.
export function createPlan(map, changed) {
  const was = read('plan'); map.hidden = was === 'folded' || was === 'open' ? was === 'folded' : matchMedia('(max-width:600px),(max-height:480px)').matches;
  return { get open() { return !map.hidden; }, toggle() { map.hidden = !map.hidden; write('plan', map.hidden ? 'folded' : 'open'); changed(); } };
}
export function addGeneral({ menu, names, clear, odd, home, test, busy }) {
  const { add } = menu;
  add({ is: 'language', kind: 'pick', zh: '語言', options: Object.entries(LANGUAGES).map(([id, l]) => [id, l.name, true]), get: () => language.now, set: language.choose });
  add({ is: 'heads', kind: 'pick', zh: '頭上名字', options: HEADS, get: () => names.heads.now, set: v => names.heads.choose(v) });
  add({ is: 'buttons', kind: 'pick', zh: '畫面按鈕', options: WAYS, get: () => clear.mode, set: clear.choose });
  add({ is: 'plan-people', kind: 'pick', zh: '平面圖上的角色', options: SHOWN, get: () => names.plan.now, set: v => names.plan.choose(v) });
  add({ is: 'odd', kind: 'switch', zh: '「這裏怪怪的」按鈕', when: () => odd.can, get: () => odd.shown, set: odd.show });
  add({ is: 'go-home', kind: 'button', zh: '回客廳', run: home });
  add({ is: 'speed-test', kind: 'button', zh: '測速', when: () => !busy(), run: test });
}
