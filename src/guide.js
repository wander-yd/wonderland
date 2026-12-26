// The guide page of the menu, and a short hint the first time you come in.
import { t, language } from './words.js';
import { icon } from './icons.js';

const KEYS = [
  ['換角色', ['C', '選單「角色」']], ['捏角色', ['選單「捏角色」']], ['用自己的模型', ['選單「角色」的「上傳你的模型」', '把 .vrm 或 .glb 檔拖進畫面']], ['走動', ['W A S D', '方向鍵']], ['跑步', ['按住 Shift 走']], ['跳', ['空白鍵']], ['蹲下、趴下', ['X 蹲下，Z 趴下，再按一次起來']], ['當 Lumo 的時候', ['按住空白鍵升高，按住 X 下降', '到了地面就用走的，按空白鍵再飛起來', 'Z 趴在地上']], ['轉視角', ['按住滑鼠拖曳', 'Q、E']], ['拉近、拉遠', ['滾輪']], ['第一人稱、跟在後面', ['V', '右上角的眼睛', '滾輪拉到最近']],
  ['坐下、躺下', ['走近後按 F']], ['起身', ['F', '直接走開']], ['在地板沙發上滾來滾去', ['躺下後按 W A S D 或方向鍵，按 F 起身']], ['和角色互動', ['走近後按 1 揮手、2 聊天、3 擁抱或摸摸、4 叫對方跟著你']], ['做表情', ['5 微笑、6 驚訝、7 難過、8 生氣、9 自然', '選單「動作」']], ['更多動作和日常模式', ['選單「動作」']], ['換房間佈置', ['在門邊的蝴蝶畫框、紅絲帶或三個圓環前按 E', '選單「佈置」']], ['打開冰箱', ['在廚房冰箱前按 E']], ['開關燈', ['走近燈或牆上的開關按 E', '選單「佈置」可以全部打開']], ['換時間和天氣', ['選單「佈置」']], ['浴缸放水', ['在浴缸旁邊按 E', '坐進去後也可以']], ['換衣服', ['在二樓衣帽間的衣櫃前按 E', '選單「捏角色」']], ['擺姿勢、做動作', ['P', '選單「姿勢」，拖曳身上的圓點']], ['拍照、藏起所有按鈕', ['H', '右上角的相機']], ['調整亮度', ['選單「設定」的「畫面」']], ['走動時藏起的按鈕', ['停下來', '點一下畫面', '選單「設定」可以改成一直顯示']], ['平面圖', ['M', '右上角的平面圖']], ['角色名字、圖示、隱藏', ['N', '選單「設定」的「角色名字」']], ['看誰在哪裡', ['滑鼠移到平面圖的小圓臉上']], ['打開、關閉選單', ['Esc', '右上角的三條線']],
];
const TOUCH = [
  ['換角色', ['選單「角色」']], ['捏角色', ['選單「捏角色」']], ['用自己的模型', ['選單「角色」的「上傳你的模型」']], ['走動', ['左手按住螢幕拖曳']], ['跑步', ['左手拖遠一點']], ['跳', ['右邊的「跳」按鈕']], ['蹲下、趴下', ['右邊的「蹲下」「趴下」按鈕，再按一次起來']], ['當 Lumo 的時候', ['按住右邊的向上、向下按鈕升高、下降', '到了地面就用走的，點向上再飛起來', '「趴下」按鈕趴在地上']], ['轉視角', ['右手拖曳']], ['拉近、拉遠', ['右邊用兩指縮放']], ['第一人稱、跟在後面', ['右上角的眼睛', '兩指拉到最近']],
  ['坐下、躺下', ['走近後點「坐下」或「躺下」']], ['起身', ['點「起身」', '直接走開']], ['在地板沙發上滾來滾去', ['躺下後左手拖曳，點「起身」起來']], ['和角色互動', ['走近後點「揮手」「聊天」「擁抱」「跟我來」']], ['做表情', ['選單「動作」的「你的表情」']], ['更多動作和日常模式', ['選單「動作」']], ['換房間佈置', ['在門邊的蝴蝶畫框、紅絲帶或三個圓環前點「換佈置」', '選單「佈置」']], ['打開冰箱', ['在冰箱前點「打開冰箱」']], ['開關燈', ['走近燈或牆上的開關，點「關燈」或「開燈」', '選單「佈置」可以全部打開']], ['換時間和天氣', ['選單「佈置」']], ['浴缸放水', ['在浴缸旁邊點「放水」', '坐進去後也可以']], ['換衣服', ['在二樓衣帽間的衣櫃前點「打開衣櫃」', '選單「捏角色」']], ['擺姿勢、做動作', ['選單「姿勢」，拖曳身上的圓點']], ['拍照、藏起所有按鈕', ['右上角的相機']], ['調整亮度', ['選單「設定」的「畫面」']], ['走動時藏起的按鈕', ['停下來', '點一下畫面', '選單「設定」可以改成一直顯示']], ['平面圖', ['右上角的平面圖，點一下打開或收起']], ['角色名字、圖示、隱藏', ['選單「設定」的「角色名字」']], ['看誰在哪裡', ['點平面圖上的小圓臉']], ['打開選單', ['右上角的三條線']],
];
const SEEN = 'wonderland:hint';

export function addGuide({ menu, hint }) {
  let touch = matchMedia('(pointer:coarse)').matches;
  // Start on what this device has; the other list is one tap away, for a tablet with a keyboard.
  menu.add({ tab: 'guide', kind: 'pick', zh: '你用的是', options: [[false, '鍵盤和滑鼠'], [true, '觸控']], get: () => touch, set: v => { touch = v; } });
  menu.add({ tab: 'guide', kind: 'list', when: () => !touch, rows: KEYS });
  menu.add({ tab: 'guide', kind: 'list', when: () => touch, rows: TOUCH });

  let seen = false, away = 0; try { seen = !!localStorage.getItem(SEEN); } catch { /* storage is off */ }
  language.follow(() => hint.replaceChildren(...(touch ? [['walk', '左手拖曳走動'], ['look', '右手拖曳轉視角'], ['menu', '其他操作在右上角的選單', 'more']] : [['walk', 'WASD 走動'], ['look', '按住滑鼠拖曳轉視角'], ['menu', '其他操作在右上角的選單']]).map(([pic, zh, name = '']) => { const e = document.createElement('span'); e.className = name; if (pic) e.append(icon(pic)); e.append(t(zh)); return e; }))); hint.hidden = seen;
  // Fades once you have moved or opened the menu, and stays away on later visits.
  return {
    // One line in the same place, for something you would not guess.
    tip(keys, fingers) { const e = document.createElement('span'); e.append(t(touch ? fingers : keys)); hint.replaceChildren(e); hint.hidden = false; hint.classList.remove('gone'); clearTimeout(away); away = setTimeout(() => hint.classList.add('gone'), 6000); },
    done() { if (seen) return; seen = true; hint.classList.add('gone'); try { localStorage.setItem(SEEN, '1'); } catch { /* storage is off */ } },
  };
}
