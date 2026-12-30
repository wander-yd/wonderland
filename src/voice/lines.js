// 錄自己的聲音時，請人念的句子。
// What is read for a recording. Drawn anew each time, so that nobody can hold an old recording of somebody else up to the microphone and have it fit. Its words are needed as well: they go to the model with the sample.

// 可以改：錄音時請人念的句子，每次隨機抽兩句。要有各種不同的音，念起來大約三、四秒。
export const LINES = {
  zh: ['早上起床，先喝一杯溫水，再去陽台看看天氣。', '這條小路一直走，過了橋就會看到一家書店。', '他把舊照片放進盒子，寫上日期，收在櫃子最上層。', '晚飯後大家圍著桌子，一邊聊天一邊剝橘子。', '火車快要開了，請拿好你的車票和行李。', '貓從窗台跳下來，把毛線球推到沙發下面。', '下雨的時候，我最喜歡聽屋頂上滴滴答答的聲音。', '你覺得藍色的杯子好看，還是綠色的比較好看？'],
  en: ['After breakfast we walked down to the harbour and counted the boats.', 'Could you pass me the blue cup from the shelf above the sink?', 'The old clock in the hall is always seven minutes too fast.', 'She folded the letter twice and put it inside a green book.', 'It rained all afternoon, so we stayed home and baked some bread.', 'Turn left after the bridge, and you will see a small yellow house.', 'My brother found a warm scarf under the chair near the window.', 'Nobody knew why the cat was sitting on top of the piano.'],
};
export function lines(language, random = Math.random) { const all = LINES[language] ?? LINES.zh, a = Math.floor(random() * all.length), b = (a + 1 + Math.floor(random() * (all.length - 1))) % all.length; return all[a] + (language === 'en' ? ' ' : '') + all[b]; }
