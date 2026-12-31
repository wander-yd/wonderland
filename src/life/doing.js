// 小地圖上「正在做什麼」的文字。
// What somebody is doing, in a few words: the small map says it next to their name. Every sentence has its English in src/words/en.js.
const ACT = { read: '正在看書', drink: '正在喝熱飲', brew: '正在泡熱飲', think: '正在想事情', look: '正在四處看看', stretch: '正在伸懶腰', yawn: '正在打呵欠', hair: '正在撥頭髮', draw: '正在畫圖', doze: '正在睡覺', play: '正在打電動', snack: '正在吃零食', talk: '正在聊天', listen: '正在聊天', warm: '正在取暖', gaze: '正在看風景', browse: '正在看書架', wave: '正在揮手', hug: '正在擁抱', patted: '正在被摸頭' };
const LUMO = { sleep: '正在睡覺', lie: '正在趴著', sit: '正在坐著', along: '正在跟著你', visit: '正在來找你', stroll: '正在走路' };

// held: 'hand', 'paw' or 'carry' while you hold them. act: the movement of the moment (acts.js). state: what life.js has them do.
export function doing({ held, act, state, speed = 0, lying, seated, tv }) {
  if (held) return '正牽著你的手'; if (state === 'talk') return ACT.talk; if (ACT[act]) return ACT[act]; if (state === 'follow') return '正在跟著你'; if (state === 'comes' && speed > 0.2) return LUMO.visit; if (speed > 0.2) return state === 'home' ? '正要回自己的位子' : '正在走路';
  return lying ? '正在躺著' : seated ? tv ? '正在看電視' : '正在坐著' : '正在站著';
}
// me: Lumo's own state (src/lumo/mind.js).
export const lumoDoing = (me, held) => held === 'carry' ? '在你懷裡' : held ? '正牽著你的手' : me.asleep ? LUMO.sleep : LUMO[me.doing] ?? '正在飛來飛去';
