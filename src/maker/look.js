// 捏角色：可以選什麼、滑桿能拉多遠，並記住結果。
// What a character can be made of, and what the player chose for each. An empty look is the character as they are.
//
//   { base: 'a', hair: 'lotus', face: 'daisy', eyes: 'lotus', mouth: 'a', skin: '#cfa07c', dye: '#5b86bd', dye2: '#d98aa8', cm: 170, head: 1.05, shoulders: 1, waist: 1, arms: 1, legs: 1, build: 1 }
//
// Only what differs from the character's own is kept, one record for each of them: 'wonderland:look:<id>'. What this version does not know is ignored when read.
const KEY = 'wonderland:look:';
export const PEOPLE = { wander: { zh: 'Wander', cm: 167 }, lotus: { zh: 'Lotus', cm: 158 }, daisy: { zh: 'Daisy', cm: 160 }, metachan: { zh: 'Metachan', cm: 175 } };
// 可以改：身高滑桿的最矮和最高，公分。
export const CM = [140, 195];
// The sliders: how far each may go, as a share of what the body has by itself. General build only.
// 可以改：least 和 most 是滑桿的兩端，1 是原本的大小。範圍拉太大，衣服和頭髮可能會穿幫，所以要試最小和最大。
export const SHARES = { head: { zh: '頭的大小', least: 0.85, most: 1.2 }, shoulders: { zh: '肩寬', least: 0.85, most: 1.2 }, waist: { zh: '腰圍', least: 0.88, most: 1.2 }, arms: { zh: '手臂長度', least: 0.88, most: 1.12 }, legs: { zh: '腿長', least: 0.85, most: 1.15 }, build: { zh: '體型', least: 0.88, most: 1.2 } };
// The hair on its own, as a picture is transformed: whole size, length and fullness as shares; moved in cm; turned in degrees; cut off so far up.
// 可以改：min、max 是滑桿的兩端，step 是每格多少，plain 是「沒有改過」的值，不要動 plain。下面的 FACE_FIT 也一樣。
export const HAIR_FIT = {
  'hair.all': { zh: '頭髮大小', min: 0.92, max: 1.3, step: 0.01, plain: 1 }, 'hair.long': { zh: '頭髮長度', min: 0.4, max: 1.5, step: 0.02, plain: 1 }, 'hair.wide': { zh: '頭髮份量', min: 0.92, max: 1.35, step: 0.01, plain: 1 }, 'hair.crop': { zh: '剪短', min: 0, max: 0.9, step: 0.01, plain: 0 },
  'hair.up': { zh: '上下移動', min: -2, max: 4, step: 0.1, plain: 0 }, 'hair.side': { zh: '左右移動', min: -2, max: 2, step: 0.1, plain: 0 }, 'hair.front': { zh: '前後移動', min: -2.5, max: 2.5, step: 0.1, plain: 0 },
  'hair.tilt': { zh: '左右傾斜', min: -20, max: 20, step: 1, plain: 0 }, 'hair.nod': { zh: '前後傾斜', min: -15, max: 15, step: 1, plain: 0 }, 'hair.turn': { zh: '轉向', min: -40, max: 40, step: 1, plain: 0 },
};
// Colours to start from; any other colour can be mixed. dye is the hair, dye2 its second colour: streaks, underside or ends.
// The face: its shape as shares, eyes and mouth as shares, moved in cm and turned in degrees.
export const FACE_FIT = {
  'face.wide': { zh: '臉寬', min: 0.92, max: 1.1, step: 0.01, plain: 1 }, 'face.jaw': { zh: '下顎寬', min: 0.85, max: 1.15, step: 0.01, plain: 1 }, 'face.chin': { zh: '下巴長度', min: 0.7, max: 1.4, step: 0.02, plain: 1 }, 'face.tip': { zh: '下巴尖圓', min: 0.7, max: 1.4, step: 0.02, plain: 1 },
  'eyes.all': { zh: '眼睛大小', min: 0.8, max: 1.25, step: 0.01, plain: 1 }, 'eyes.open': { zh: '眼睛高度', min: 0.75, max: 1.25, step: 0.01, plain: 1 }, 'eyes.up': { zh: '眼睛上下', min: -0.8, max: 0.8, step: 0.05, plain: 0 }, 'eyes.apart': { zh: '兩眼距離', min: -0.4, max: 0.5, step: 0.05, plain: 0 }, 'eyes.tilt': { zh: '眼尾角度', min: -10, max: 10, step: 1, plain: 0 },
  'mouth.all': { zh: '嘴巴大小', min: 0.7, max: 1.6, step: 0.02, plain: 1 }, 'mouth.up': { zh: '嘴巴上下', min: -0.5, max: 0.5, step: 0.05, plain: 0 },
};
const FITS = { ...HAIR_FIT, ...FACE_FIT };
// 可以改：預設的膚色和髮色。加一個就是加一組 [色碼, 名字]，名字的英文要加到 src/words/en.js。
export const SKINS = [['', '原本的'], ['#fdeee2', '白皙'], ['#f3dccb', '淺'], ['#e6c2a6', '暖米'], ['#cfa07c', '小麥'], ['#ab897b', '淺褐'], ['#8d5f45', '褐'], ['#6a4433', '深褐'], ['#4a2f26', '黝黑']];
export const DYES = [['', '原本的'], ['#2b2a33', '黑'], ['#6b4a3a', '棕'], ['#c9a26a', '金'], ['#e9e6ee', '銀白'], ['#b8475a', '紅'], ['#d98aa8', '粉'], ['#7d6bb0', '紫'], ['#5b86bd', '藍'], ['#5f9a86', '綠']];

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// Leaves out what is not known, out of range or no change.
export function tidy(who, look, { bases, heads }) {
  const out = {}, own = PEOPLE[who]; if (!own || !look || typeof look !== 'object') return out;
  if (bases.includes(look.base)) out.base = look.base;
  for (const k of ['hair', 'face', 'eyes', 'mouth']) if (heads[k].includes(look[k]) && look[k] !== (k === 'eyes' || k === 'mouth' ? out.face ?? who : who)) out[k] = look[k];
  for (const k of ['skin', 'dye', 'dye2']) if (/^#[0-9a-f]{6}$/i.test(look[k])) out[k] = look[k].toLowerCase();
  if (Number.isFinite(look.cm)) { const cm = clamp(Math.round(look.cm), ...CM); if (cm !== own.cm) out.cm = cm; }
  for (const k in SHARES) if (Number.isFinite(look[k])) { const v = Math.round(clamp(look[k], SHARES[k].least, SHARES[k].most) * 100) / 100; if (v !== 1) out[k] = v; }
  for (const k in FITS) if (Number.isFinite(look[k])) { const { min, max, plain } = FITS[k], v = Math.round(clamp(look[k], min, max) * 100) / 100; if (v !== plain) out[k] = v; }
  return out;
}
export const same = (a, b) => { const k = o => JSON.stringify(Object.entries(o).sort()); return k(a) === k(b); };
export const plain = look => !look || !Object.keys(look).length;
export function kept(who) { try { return JSON.parse(localStorage.getItem(KEY + who)) ?? {}; } catch { return {}; } }
export function keep(who, look) { try { if (plain(look)) localStorage.removeItem(KEY + who); else localStorage.setItem(KEY + who, JSON.stringify({ v: 1, ...look })); } catch { /* storage is off */ } }
