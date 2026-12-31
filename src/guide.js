// 選單裏的操作說明，和第一次進來時的提示。按鍵本身在 keys.js，那裏改了，這裏會跟着變。
// The guide page of the menu, the same keys over the picture with "?", and a short hint the first time you come in.
// Change a line here when a control changes:
//
//   { what: '跳', keys: 'jump', touch: '@jump', note: '…' }
//
// keys and touch are what to press, with spaces between: a name from keys.js, or @name for a drawing from icons.js. Leave one out where that device has no such thing.
// pad: the same for a gamepad, with # before what is printed (HELD below: a button by its number, or words); without it, keys is used where the gamepad has every one of them (PADS in keys.js), or else the row is left out.
// note is a few words under the name; tapNote (and tapWhat for the name) is said on touch screens instead. not: 'lumo' or only: 'lumo' is for controls that differ for one character.
import { t, language } from './words.js';
import { icon } from './icons.js';
import { read, write } from './kept.js';
import { KEYS, PADS, keyOf, capOf, chord, buttonOf, padNow, follow } from './keys.js';

// What everyone needs, as cards.
const FIRST = [
  { what: '走動', keys: 'ahead left back right', touch: '@left', pad: '#L', note: '或方向鍵', padNote: '推多少走多快', tapNote: '左手拖曳' },
  { what: '轉視角', keys: '@mouse', touch: '@right', pad: '#R', note: '按住滑鼠拖曳', padNote: '', tapNote: '右手拖曳' },
  { what: '用面前的東西', keys: 'use', touch: '@seat', note: '坐下、開燈、和人互動', tapNote: '右下角的按鈕' },
  { what: '選單', keys: 'menu', touch: '@menu', note: '或右上角的三條線', padNote: '', tapNote: '右上角' },
];
const GROUPS = [
  ['移動', [
    { what: '跑步', keys: 'run', touch: '@left', note: '按住再走', tapNote: '左手拖遠一點', not: 'lumo' },
    { what: '跑步', keys: 'run', note: '在地上，按住再走', only: 'lumo' },
    { what: '飛快一點', keys: 'ahead ahead', touch: '@left', note: '連按兩下，第二下按住', tapNote: '左手拖遠一點', only: 'lumo' },
    { what: '跳', keys: 'jump', touch: '@jump', note: '按住跳得更高', not: 'lumo' },
    { what: '飛高', keys: 'jump', touch: '@jump', note: '按住；在地上按一下是跳，連按兩下或按住就飛起來', only: 'lumo' },
    { what: '飛低', keys: 'run crouch', touch: '@crouch', note: '按住；貼近地面時再按一次就着地', only: 'lumo' },
    { what: '蹲下', keys: 'crouch', touch: '@crouch', note: '再按一次起來', not: 'lumo' },
    { what: '坐在地上', keys: 'floor', touch: '@crouch', note: '再按一次、或走開就起來；坐法是「坐和躺」那頁最後選的', tapNote: '按住「蹲下」久一點；坐法是「坐和躺」那頁最後選的', not: 'lumo' },
    { what: '趴下', keys: 'prone', touch: '@prone', note: '再按一次起來' },
    { what: '起身', keys: 'use', touch: '@jump', note: '或直接走開', tapNote: '右下角的按鈕' },
    { what: '在地板沙發上滾', keys: 'ahead left back right', touch: '@left', note: '先躺下' },
  ]],
  ['看', [
    { what: '拉近、拉遠', keys: '@wheel', touch: '@pinch', pad: '#RB #LB', note: '滾輪，朝滑鼠指的地方', padNote: '按住', tapNote: '右邊用兩指，朝手指中間' },
    { what: '第一人稱', keys: 'view', touch: '@eye', note: '再按一次回到後面' },
    { what: '從上面看全屋', keys: 'observe', touch: '@eye @observe', note: '再按一次回到自己那裏；點一個人可以跟著看或變成對方', tapNote: '再點一次回到自己那裏；點一個人可以跟著看或變成對方' },
    { what: '觀察時飛高、飛低', keys: 'jump run', touch: '@jump @sink', note: '按住' },
    { what: '在選單裏選', pad: '#cross #A #B', padNote: '前一個是按下去，後一個是回去' },
    { what: '看書時翻頁', pad: '#LB #RB', padNote: '或十字鍵左右' },
    { what: '用鍵盤轉視角', keys: 'turnLeft turnRight' },
    { what: '平面圖', keys: 'plan', touch: '@eye @map', note: '指到小圓臉，看是誰、在做什麼', tapNote: '點小圓臉，看是誰、在做什麼' },
    { what: '頭上的名字', keys: 'names', note: '一直、走近時、不顯示' },
  ]],
  ['和別人', [
    { what: '打開互動選單', keys: 'use @click', touch: '@tap', pad: 'use', note: '走近後面向對方，或點對方', padNote: '走近後面向對方', tapNote: '走近後點對方' },
    { what: '揮手', keys: 'wave', touch: '@wave' },
    { what: '聊天', keys: 'talk', touch: '@chat', not: 'lumo' },
    { what: '替大家說話', keys: 'say', touch: '@chat', note: '前面加前綴換人說，例如 w: 或 l:' },
    { what: '擁抱、摸摸', keys: 'hug', touch: '@heart', not: 'lumo' },
    { what: '摸摸', keys: 'hug', touch: '@heart', only: 'lumo' },
    { what: '摸 Lumo', keys: '@mouse', touch: '@tap', note: '按住 Lumo 拖動，手就跟着毛走；走開就結束', tapNote: '按住 Lumo 拖動，手就跟着毛走；右下角「不摸了」結束', not: 'lumo' },
    { what: '跟我來', keys: 'along', touch: '@steps', note: '再按一次就不用跟了' },
    { what: '做表情', keys: 'smile – plain', note: '微笑、驚訝、難過、生氣、自然' },
    { what: '牽手、放手', keys: 'hand', touch: '@hand' },
    { what: '抱起 Lumo、放下', keys: 'talk', touch: '@carry', not: 'lumo' },
  ]],
  ['房間和家具', [
    { what: '用滑鼠點', keys: '@click', touch: '@tap', note: '燈、開關、椅子、電視、冰箱', tapWhat: '直接點東西', tapNote: '燈、開關、椅子、電視、冰箱' },
    { what: '坐下、躺下', keys: 'use', touch: '@seat', note: '走近椅子或床' },
    { what: '蓋上、掀開被子', keys: 'floor', touch: '@quilt', note: '躺在床上時；也可以點被子' },
    { what: '開關燈', keys: 'use', touch: '@lamp', note: '門邊牆上的開關，或燈的拉鏈' },
    { what: '打開冰箱', keys: 'use', touch: '@fridge', note: '在廚房' },
    { what: '廚房的櫃子和抽屜', keys: 'use', touch: '@drawer', note: '焗爐也可以；想開下面的抽屜，蹲下或直接點它' },
    { what: '窗簾和床簾', keys: 'use', touch: '@curtain', note: '走到窗邊；拉上後陽光照不進來' },
    { what: '切菜、煮湯', keys: 'use', touch: '@pot', note: '在砧板或紅鍋前面；切好的會放進鍋裏' },
    { what: '爐火', keys: 'use', touch: '@fire', note: '每個爐頭都能開；水壺燒滾會響' },
    { what: '開水、關水', keys: 'use', touch: '@water', note: '水龍頭；浴缸滿了拔塞子放掉' },
    { what: '用馬桶', keys: 'use', touch: '@toilet', note: '掀蓋、坐下、沖水、蓋上' },
    { what: '壁爐和蠟燭', keys: 'use', touch: '@fire', note: '點火、滅火；旁邊的木柴可以加進去' },
    { what: '捏雪球、堆雪人', keys: 'use', touch: '@snow', note: '在外面的雪地；走向雪球就能推大，點畫面就丟出去', tapNote: '在外面的雪地；走向雪球就能推大，點畫面丟出去' },
    { what: '用鏟子蓋雪屋', keys: 'use', touch: '@dig', note: '鏟子插在屋子前面的雪地；按住一直堆，點畫面就鏟那一點', tapNote: '鏟子插在屋子前面的雪地；按住右下角一直堆，點畫面就鏟那一點' },
    { what: '換鏟子的動作', keys: 'tool', touch: '@heap', note: '堆雪、拍平、挖' },
    { what: '在雪屋裏生火', keys: 'use', touch: '@fire', note: '頭上有雪的地方' },
    { what: '換衣服', keys: 'use', touch: '@hanger', note: '在二樓的衣帽間' },
    { what: '換這個房間的佈置', keys: '@click', touch: '@tap', note: '點門邊牆上的小圖示' },
    { what: '換電視節目', keys: 'use @click', touch: '@tv', note: '遊戲室擺成電視房時；坐着時用點的' },
  ]],
  ['創作和拍照', [
    { what: '擺姿勢、做動作', keys: 'pose', note: '拖曳身上的圓點' },
    { what: '藏起所有按鈕來拍照', keys: 'photo', touch: '@camera', note: '再按一次就回來', tapNote: '點一下畫面就回來' },
    { what: '換角色', keys: 'people' },
    { what: '這裏怪怪的', keys: 'odd', note: '存一張圖，之後能重現這個畫面' },
  ]],
];
const make = (tag, className, ...kids) => { const e = document.createElement(tag); e.className = className; e.append(...kids); return e; };
const HELD = { '#L': '左搖桿', '#R': '右搖桿', '#cross': '十字鍵', '#A': 0, '#B': 1, '#LB': 4, '#RB': 5 };
const cap = (key, by = null) => { if (key[0] === '@') return make('span', 'cap pic', icon(key.slice(1))); const zh = key[0] === '#' ? typeof HELD[key] === 'number' ? buttonOf(HELD[key]) : HELD[key] : KEYS[key] ? capOf(key, by) : key; return make('kbd', zh.length > 1 ? 'cap wide' : 'cap', t(zh)); };

// who(): the character you are. sheet: the element for the keys over the picture. free(): false while something else has the screen.
export function addGuide({ menu, hint, sheet, who = () => null, free = () => true }) {
  const device = matchMedia('(pointer:coarse)').matches; let hand = device ? 'touch' : 'keys', drawnFor = 0;      // hand: whose list is shown, 'keys', 'touch' or 'pad'
  const padded = row => row.pad ?? (row.keys?.split(' ').every(k => k in PADS) ? row.keys : null), press = row => hand === 'touch' ? row.touch : hand === 'pad' ? padded(row) : row.keys, fits = row => press(row) && row.not !== who() && (!row.only || row.only === who());
  const caps = row => make('span', 'caps', ...press(row).split(' ').map(k => cap(k, hand === 'pad' ? padNow() ?? 'xbox' : null)));
  const name = row => { const note = (hand === 'touch' ? row.tapNote : hand === 'pad' ? row.padNote : null) ?? row.note; return make('span', 'what', t(hand === 'touch' && row.tapWhat || row.what), ...(note ? [make('small', '', t(note))] : [])); };
  const first = () => make('div', 'first', ...FIRST.map(row => { const e = make('div', 'card', caps(row), name(row)); if (press(row) === 'ahead left back right') e.classList.add('cross'); return e; }));
  const groups = () => GROUPS.map(([zh, rows]) => make('section', 'group', make('h3', '', t(zh)), ...rows.filter(fits).map(row => make('div', 'way', name(row), caps(row)))));

  menu.add({ is: 'guide', kind: 'own', build() {
    const box = make('div', 'guide'); let drawn = '';
    return [box, () => {
      const now = [hand, who(), language.now, drawnFor].join(); if (now === drawn) return; drawn = now;
      box.replaceChildren(first(), ...(hand !== 'keys' ? [] : [make('p', 'ask', cap('guide'), t('走動時按一下，所有按鍵就會出現在畫面上'))]), ...groups());
    }];
  } });
  // It starts on what this device has; the other list is one tap away, for a tablet with a keyboard.
  menu.add({ is: 'guide-for', kind: 'pick', quiet: true, zh: '你用的是', options: [['keys', '鍵盤'], ['touch', '觸控'], ['pad', '手把']], get: () => hand, set: v => { hand = v; } });
  // Another key, or a gamepad in your hands: drawn again, and the page turns to the gamepad by itself.
  let held = null; follow(() => { drawnFor++; if (padNow() !== held) { held = padNow(); if (held) hand = 'pad'; else if (hand === 'pad') hand = device ? 'touch' : 'keys'; } menu.refresh(); });

  // Every key over the picture. You can go on walking; "?", Esc or a click on it puts it away.
  sheet.hidden = true; const show = on => { if (on === !sheet.hidden) return; const was = hand; if (hand === 'touch') hand = 'keys'; if (on) sheet.replaceChildren(make('div', 'all', first(), ...groups())); hand = was; sheet.hidden = !on; };
  sheet.addEventListener('click', () => show(false)); language.follow(() => show(false));
  addEventListener('keydown', e => {
    if (e.target.type === 'text' || chord(e)) return;
    if (keyOf(e) === 'menu' && !sheet.hidden) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) show(false); }
    else if ((keyOf(e) ?? (e.key === '?' ? 'guide' : '')) === 'guide' && !e.repeat) { e.preventDefault(); if (!sheet.hidden) show(false); else if (free()) { show(true); done(); } }
  }, true);

  let seen = !!read('hint'), away = 0;
  language.follow(() => hint.replaceChildren(...(device ? [['walk', '左手拖曳走動'], ['look', '右手拖曳轉視角'], ['menu', '其他操作在右上角的選單', 'more']] : [['walk', 'WASD 走動'], ['look', '按住滑鼠拖曳轉視角'], ['', '按 ? 看所有按鍵']]).map(([pic, zh, name = '']) => { const e = make('span', name); if (pic) e.append(icon(pic)); e.append(t(zh)); return e; }))); hint.hidden = seen;
  // Fades once you have moved or opened the menu, and stays away on later visits.
  function done() { if (seen) return; seen = true; hint.classList.add('gone'); write('hint', '1'); }
  return {
    done, close: () => show(false),
    // One line in the same place, for something you would not guess. {use} in it is the key for that, as it is now (the names of keys.js).
    tip(keys, fingers) { const e = make('span', '', t(device ? fingers : keys, Object.fromEntries(Object.keys(KEYS).map(k => [k, t(capOf(k))])))); hint.replaceChildren(e); hint.hidden = false; hint.classList.remove('gone'); clearTimeout(away); away = setTimeout(() => hint.classList.add('gone'), 6000); },
  };
}
