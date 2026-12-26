// The guide page of the menu, with the language, and a short hint the first time you come in.
import { t, language, LANGUAGES } from './words.js';

const KEYS = [
  ['換角色', ['C', '選單「走動」']], ['捏角色', ['選單「捏角色」']], ['用自己的模型', ['選單「走動」的「上傳你的模型」', '把 .vrm 或 .glb 檔拖進畫面']], ['走動', ['W A S D', '方向鍵']], ['跑步', ['按住 Shift 走']], ['轉視角', ['按住滑鼠拖曳', 'Q、E']], ['拉近、拉遠', ['滾輪']], ['第一人稱、跟在後面', ['V', '滾輪拉到最近', '坐著時也能換']],
  ['坐下、躺下', ['走近後按 F']], ['起身', ['F', '直接走開']], ['和角色互動', ['走近後按 1 揮手、2 聊天、3 擁抱或摸摸、4 叫對方跟著你']], ['更多動作和日常模式', ['選單「動作」']], ['換房間佈置', ['在門邊的蝴蝶畫框、紅絲帶或三個圓環前按 E', '選單「佈置」']], ['打開冰箱', ['在廚房冰箱前按 E']], ['換衣服', ['在二樓衣帽間的衣櫃前按 E', '選單「捏角色」']], ['擺姿勢、做動作', ['P', '選單「姿勢」，拖曳身上的圓點']], ['平面圖', ['M']], ['打開、關閉選單', ['Esc', '右下角「選單」']],
];
const TOUCH = [
  ['換角色', ['右下角「換角色」', '選單「走動」']], ['捏角色', ['選單「捏角色」']], ['用自己的模型', ['選單「走動」的「上傳你的模型」']], ['走動', ['左手按住螢幕拖曳']], ['跑步', ['左手拖遠一點']], ['轉視角', ['右手拖曳']], ['拉近、拉遠', ['右邊用兩指縮放']], ['第一人稱、跟在後面', ['兩指拉到最近', '坐著時點「第一人稱」', '選單「走動」']],
  ['坐下、躺下', ['走近後點「坐下」或「躺下」']], ['起身', ['點「起身」', '直接走開']], ['和角色互動', ['走近後點「揮手」「聊天」「擁抱」「跟我來」']], ['更多動作和日常模式', ['選單「動作」']], ['換房間佈置', ['在門邊的蝴蝶畫框、紅絲帶或三個圓環前點「換佈置」', '選單「佈置」']], ['打開冰箱', ['在冰箱前點「打開冰箱」']], ['換衣服', ['在二樓衣帽間的衣櫃前點「打開衣櫃」', '選單「捏角色」']], ['擺姿勢、做動作', ['選單「姿勢」，拖曳身上的圓點']], ['平面圖', ['選單「走動」']], ['打開選單', ['右下角「選單」']],
];
const SEEN = 'wonderland:hint';

export function addGuide({ menu, hint }) {
  let touch = matchMedia('(pointer:coarse)').matches;
  menu.add({ tab: 'guide', kind: 'pick', zh: '語言', options: Object.entries(LANGUAGES).map(([id, l]) => [id, l.name, true]), get: () => language.now, set: language.choose });
  // Start on what this device has; the other list is one tap away, for a tablet with a keyboard.
  menu.add({ tab: 'guide', kind: 'pick', zh: '你用的是', options: [[false, '鍵盤和滑鼠'], [true, '觸控']], get: () => touch, set: v => { touch = v; } });
  menu.add({ tab: 'guide', kind: 'list', when: () => !touch, rows: KEYS });
  menu.add({ tab: 'guide', kind: 'list', when: () => touch, rows: TOUCH });

  let seen = false; try { seen = !!localStorage.getItem(SEEN); } catch { /* storage is off */ }
  language.follow(() => hint.replaceChildren(t(touch ? '左手拖曳走動，右手拖曳轉視角' : 'WASD 走動，按住滑鼠拖曳轉視角'), document.createElement('br'), t('其他操作在「選單」裏'))); hint.hidden = seen;
  // Fades once you have moved or opened the menu, and stays away on later visits.
  return { done() { if (seen) return; seen = true; hint.classList.add('gone'); try { localStorage.setItem(SEEN, '1'); } catch { /* storage is off */ } } };
}
