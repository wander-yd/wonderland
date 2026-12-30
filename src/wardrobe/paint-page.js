// 選單裏替衣服選顏色和花紋的一頁。
// The page 顏色和花紋: the colours of the piece worn in one slot, and the pattern on it. See dye.js for how they get onto the cloth.
import { Color } from 'three';
import { t } from '../words.js';
import { SLOTS } from './pieces.js';
import { BIG, TURN, PRINTED, SHOWN } from './dye.js';
import { ownPrints, bringOwn, removeOwn } from './own-prints.js';
import { Refused } from '../guest/load.js';
import { change } from './pieces.js';
import { PRINTS, tile } from './prints.js';

// 可以改：衣服的預設顏色。加一個就是加一組 [色碼, 名字]，名字的英文要加到 src/words/en.js。
const CLOTHS = [['', '原本的顏色'], ['#f3ede3', '米白'], ['#2f2d36', '黑'], ['#8b8791', '灰'], ['#2f3f63', '深藍'], ['#6f93bd', '藍'], ['#4d7a6a', '綠'], ['#a3ad7f', '橄欖'], ['#d8b45f', '芥末黃'], ['#b9714c', '磚橘'], ['#8e3b4c', '酒紅'], ['#d795a8', '粉'], ['#80709f', '紫'], ['#7a5a45', '棕']];
const cards = new Map();
// A small card of a pattern, in the colours it would have on the piece.
function card(id, cloth, ink) { const key = [id, cloth, ink].join(); if (!cards.has(key)) { const c = document.createElement('canvas'); c.width = c.height = 180; const g = c.getContext('2d'); if (id) { const one = tile(id), n = document.createElement('canvas'); n.width = n.height = 256; const q = n.getContext('2d'); q.drawImage(one, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = ink ?? PRINTS[id].ink; q.fillRect(0, 0, 256, 256); g.fillStyle = cloth; g.fillRect(0, 0, 180, 180); const s = PRINTS[id].size > 0.07 ? 120 : 60; for (let x = 0; x < 180; x += s) for (let y = 0; y < 180; y += s) g.drawImage(n, x, y, s, s); } else { g.fillStyle = '#e9e1d6'; g.fillRect(0, 0, 180, 180); g.strokeStyle = '#a79c90'; g.lineWidth = 6; g.beginPath(); g.arc(90, 90, 34, 0, 7); g.moveTo(66, 114); g.lineTo(114, 66); g.stroke(); } if (cards.size > 200) cards.clear(); cards.set(key, c.toDataURL()); } return cards.get(key); }

export function addPaint({ menu, now, apart, choice, at, show, closet, paint, homes, put }) {
  const { add } = menu, worn = () => apart() ? SLOTS.filter(s => choice()[s.id]) : [], slot = () => worn().some(s => s.id === at()) ? at() : worn()[0]?.id, get = k => choice().paint?.[slot() + k], set = (k, v) => paint({ [slot() + k]: v || undefined }), on = () => !!slot(), printed = () => on() && PRINTED.has(slot());
  add({ is: 'paint-slot', kind: 'list', quiet: true, zh: '哪一件', when: on, options: () => worn().map(s => [s.id, s.zh]), get: slot, set: show });
  const own = () => { const c = closet(), id = choice()[slot()]; if (menu.isOpen && menu.at === 'paint') c?.look(id).then(news => news && menu.refresh()).catch(e => console.warn(e)); return c?.coloursIn(slot(), id) ?? []; }, base = () => get('') ?? (own()[0] ? '#' + new Color(...own()[0].rgb).getHexString() : '#7f6f86');
  const second = () => own().filter(c => c.area >= SHOWN).length > 1;
  add({ is: 'cloth', kind: 'colours', zh: '顏色', options: CLOTHS, when: on, get: () => get('') ?? '', set: v => set('', v) });
  add({ is: 'second-cloth', kind: 'colours', zh: '第二個顏色', options: CLOTHS, when: () => on() && second(), get: () => get('.second') ?? '', set: v => set('.second', v) });
  add({ is: 'print', kind: 'list', pic: true, small: true, zh: '花紋', when: printed, options: () => [{ id: '', zh: '沒有花紋', pic: card('') }, ...Object.entries(PRINTS).map(([id, p]) => ({ id, zh: p.zh, pic: card(id, base(), get('.ink')) })), ...ownPrints().map(p => ({ id: p.id, zh: p.name, own: true, pic: p.pic }))], get: () => get('.print') ?? '', set: v => set('.print', v) });
  // A picture of the player's own. It stays in this browser.
  let says = null; const say = (...s) => { says = s[0] ? s : null; menu.refresh(); }, mine = () => ownPrints().some(p => p.id === get('.print')), input = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*', hidden: true, id: 'own-print' }); document.body.append(input);
  input.addEventListener('change', async () => { const [file] = input.files, who = now(), s = slot(); input.value = ''; if (!file) return; try { const { id, kept } = await bringOwn(file); if (now() === who && slot() === s) set('.print', id); say(kept ? '' : '這個瀏覽器存不下這張圖，關閉頁面後要再放一次'); } catch (e) { if (!(e instanceof Refused)) console.warn(e); say(...(e instanceof Refused ? e.says : ['這張圖打不開，請換一張 .png、.jpg 或 .webp'])); } });
  add({ is: 'print-own', kind: 'button', zh: '放自己的圖', when: printed, run: () => input.click() });
  // Whoever has it on gets plain cloth back first.
  async function takeOut(id) { for (const [who, h] of homes()) { const w = h.wears, p = typeof w === 'object' && w?.paint; if (!p || !Object.values(p).includes(id)) continue; await put(who, change({ ...w, paint: Object.fromEntries(Object.entries(p).filter(([, v]) => v !== id)) })); } await removeOwn(id); menu.refresh(); }
  add({ is: 'print-remove', kind: 'button', zh: '移除這張圖', when: () => printed() && mine(), run: () => takeOut(get('.print')).catch(e => console.warn(e)) });
  add({ is: 'print-note', kind: 'text', when: () => printed() && !!says, get: () => says ? t(...says) : '' });
  const has = () => printed() && !!get('.print');
  add({ is: 'print-ink', kind: 'colours', zh: '花紋顏色', options: CLOTHS, when: () => has() && !mine(), get: () => get('.ink') ?? '', set: v => set('.ink', v) });
  add({ is: 'print-big', kind: 'slider', zh: '花紋大小', when: has, range: () => [BIG.min, BIG.max, BIG.step], get: () => get('.big') ?? 1, set: v => paint({ [slot() + '.big']: v }), show: () => Math.round((get('.big') ?? 1) * 100) + '%' });
  add({ is: 'print-turn', kind: 'slider', zh: '花紋方向', when: has, range: () => [TURN.min, TURN.max, TURN.step], get: () => get('.turn') ?? 0, set: v => paint({ [slot() + '.turn']: v }), show: () => (get('.turn') ?? 0) + '°' });
  add({ is: 'paint-reset', kind: 'button', zh: '這件的顏色和花紋回到原本', when: () => on() && Object.keys(choice().paint ?? {}).some(k => k.split('.')[0] === slot()), run: () => paint(Object.fromEntries(['', '.second', '.print', '.ink', '.big', '.turn'].map(k => [slot() + k, undefined]))) });
}
