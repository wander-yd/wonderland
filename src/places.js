// 選單裏什麼東西放在哪裏，全部在這一頁。要搬東西、加頁，只改這裏。
// Where everything stands in the menu. A feature says only WHAT it is (menu.add({ is: 'time', … }) in its own file); this list says WHERE.
// Something new: AGENTS.md, "Something new in the interface". The limits below are checked by tests/interface.mjs and tools/interface.cjs.
//
//   a page is  id: ['名字', 'what stands on it', …]      in this order, from the top
//   '>id'      a row that opens a page of BEHIND, or a tool of TOOLS
// The same thing may stand in two places. Page ids are used by other files (menu.show('hair')), so don't rename them.

import { way } from './pose/way.js';

// 可以改：上限。改大之前先問 Andrew 或房子的主人。
export const LIMITS = { parts: 6, pages: 4, side: 4, round: 4, top: 3, screens: 2 };

// 可以改：每一類的名字、圖示和裏面的頁。
export const PARTS = {
  top: ['常用', 'star', { top: ['常用', 'who', 'pins', 'time', 'lamps', 'play'] }],
  moves: ['動作', 'dance', {
    acts: ['手勢', 'gestures'], low: ['坐和躺', 'resting'], mood: ['表情', 'mood'], mine: ['自己做', '>posing', '>live', 'own-moves'],
  }],
  wear: ['衣服', 'hanger', {
    clothes: ['整套', 'suits'],
    pieces: ['單件', 'slot', 'pieces', 'bring', 'bring-note', '>fit'],
    paint: ['顏色', 'paint-slot', 'cloth', 'second-cloth', 'print', 'print-own', 'print-note', '>pattern', 'paint-reset'],
  }],
  look: ['外形', 'pencil', {
    saved: ['我的造型', 'looks', 'look', 'look-code'],
    hair: ['頭髮', 'hair', 'dye', 'second-dye', '>hairfit'],
    face: ['臉', 'face-part', 'eyes', 'mouth', 'face', '>facefit'],
    body: ['身體', 'body-part', 'height', 'shares', 'body-reset', 'base', 'skin', 'look-reset'],
  }],
  rooms: ['房子', 'house', {
    sky: ['光和天氣', 'time', 'clock', 'weather', 'lamps', 'snow-flat'],
    decor: ['佈置', 'room', 'room-look', '>tv', 'festive', 'again'],
    music: ['音樂', 'play', 'song', 'own-song', 'own-song-note', 'own-song-remove', 'music-loud'],
    home: ['大家', 'whose', 'seated', 'wings', 'desk', 'desk-note', 'mode', '>habits', 'mode-all', 'to-places'],
  }],
  settings: ['設定', 'sliders', {
    picture: ['畫面', 'bright', 'bright-plain', 'painted', 'quality', 'yard', 'grain', '>fine'],
    sound: ['聲音', 'sound', 'loud', '>steps', '>sounds', 'sound-from'],
    chat: ['對話', 'aloud', 'aloud-ask', 'aloud-load', 'aloud-note', 'aloud-again', 'bubbles', '>signs', '>voice'],
    general: ['一般', 'language', 'heads', 'buttons', '>guide', '>other'],
  }],
};
// Pages behind a row with ›.
export const BEHIND = {
  people: ['更多人物', 'everybody', 'new-person', 'upload', 'upload-note', 'guest-height', 'guest-turn', 'guest-remove'],
  pinned: ['換常用動作', 'pins', 'pin-choice'],
  fit: ['調整這件', 'brought-slot', 'pull-piece', 'piece-size', 'piece-move', 'piece-place', 'piece-reset', 'brought-remove'],
  pattern: ['調整花紋', 'print-ink', 'print-big', 'print-turn', 'print-remove'],
  hairfit: ['調整頭髮', 'pull-hair', 'hair-size', 'hair-move', 'hair-place', 'hair-reset'],
  facefit: ['調整臉', 'face-part', 'face-size', 'face-reset'],
  tv: ['電視', 'tv', 'tv-tube', 'tv-play', 'tv-loud', 'tv-over', 'tv-film', 'tv-note'],
  habits: ['自己調日常', 'habit'],
  fine: ['自己調畫質', 'sharp', 'rate', 'far', 'detail', 'speed'],
  steps: ['踩雪的聲音', 'snow-steps'],
  sounds: ['更多聲音', 'more-loud'],
  signs: ['每個人的前綴', 'signs', 'usual', 'lines-forget'],
  voice: ['每個人的聲音', 'voice-who', 'voice-which', 'voice-how', 'voice-hear', 'voice-own', 'voice-make', 'voice-drop', 'voice-model'],
  guide: ['所有按鍵', 'guide-for', 'guide'],
  other: ['其他', 'plan-people', 'odd', 'go-home'],
};
// 擺姿勢 has two ways, and src/pose/way.js says which one this visit uses: each has its own pages. The old one is as it was, with the switch.
export const POSING = {
  before: { behind: {}, pages: {
    pose: ['姿勢', 'pose-sorry', 'posed', 'pose-ready', 'pose-kept', 'pose-end', 'pose-way-reload', 'pose-way'],
    part: ['部位', 'pose-sorry', 'posed-part', 'posed-both', 'posed-by', 'pose-tools'],
    motion: ['動作', 'pose-sorry', 'motions', 'motion-play', 'motion-keys', 'motion-time', '>motionmore', 'motions-ready'],
  } },
  new: { behind: { finely: ['細調', 'posed-part', 'posed-both', 'posed-by', 'pose-tools'] }, pages: {
    pose: ['姿勢', 'pose-sorry', 'posed', 'pose-of', 'pose-save', 'pose-kept', 'pose-name', 'pose-ready', 'pose-hand', 'pose-arm', 'pose-foot', 'pose-head', 'pose-feel', '>finely', 'pose-end', 'pose-way-reload', 'pose-way'],
    motion: ['動作', 'pose-sorry', 'motions', 'motion-play', 'motion-keys', 'motion-time', '>motionmore', '>finely', 'motions-ready'],
  } },
};
Object.assign(BEHIND, POSING[way].behind);
// Ways of working with their own pages. They all have the same frame: 完成 at the top right ends them, and so does Esc.
export const TOOLS = {
  posing: ['擺姿勢', 'joints', POSING[way].pages],
  live: ['鏡頭動捕', 'camera', { live: ['鏡頭動捕', 'live', 'live-view', 'live-parts'] }],
};
BEHIND.motionmore = ['調整動作', 'motion-name', 'motion-order', 'motion-how', 'motion-drop'];
