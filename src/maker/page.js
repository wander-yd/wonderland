// 選單的「捏角色」頁。
// The page where everyone can be changed: which body they stand on, how tall and how broad, whose hair, face, eyes and mouth, and what they wear.
// Every choice shows at once, is kept for each of them, and there is one button back to how they were made.
import { t } from '../words.js';
import { PEOPLE, CM, SHARES, HAIR_FIT, FACE_FIT, SKINS, DYES, tidy, plain, kept, keep } from './look.js';
import { BASES } from './bases.js';
import { HAIR, FACES, EYES, MOUTHS } from './heads.js';

const KNOWN = { bases: Object.keys(BASES), heads: { hair: HAIR, face: FACES, eyes: EYES, mouth: MOUTHS } };
const picture = (kind, id) => new URL(`./pictures/${kind}-${id}.webp`, import.meta.url).href;
const NAMES = { wander: 'Wander', lotus: 'Lotus', daisy: 'Daisy', metachan: 'Metachan', a: '素體一', b: '素體二', c: '素體三',
  amber: '琥珀', coral: '珊瑚紅', blue: '藍', round: '圓亮', droopy: '下垂', fierce: '銳利', heart: '愛心', dot: '豆豆', smile: '微笑', sad: '難過', open: '張嘴', grin: '露齒笑' }, HAIRS = { wander: '蓬鬆短髮', lotus: '黑長直', daisy: '編髮', metachan: '及腰長髮',
  shino: '齊劉海長髮', twin: '雙馬尾', cat: '貓耳雙馬尾', short: '俐落短髮', duo: '雙色短髮', curls: '爆炸捲', quiff: '飛機頭', waves: '外翻長髮' };
const percent = v => Math.round(v * 100) + '%', signed = (v, unit) => (v > 0 ? '+' : '') + Math.round(v * 10) / 10 + unit;

// The look someone was left with. Homes need it before the menu is there.
export const lookOf = id => tidy(id, kept(id), KNOWN);
export const tallOf = (id, look = lookOf(id)) => (look.cm ?? PEOPLE[id].cm) / PEOPLE[id].cm;

// people: [id, name, a promise of their home { remake(look) }]; without a look of their own (Lumo) they only have clothes. stage: src/stage.js, shows you from the front, the back, or your face.
export function addMaker({ menu, cast, people, stage, frame }) {
  const looks = new Map(), homes = new Map(); const view = what => stage.show(what); let part = 'body', shown = null, late = 0, waiting = 0;
  const known = id => people.some(p => p[0] === id), now = () => shown ?? (known(cast.who) ? cast.who : people[0][0]), can = () => !!PEOPLE[now()], look = () => looks.get(now()) ?? {}, me = () => now() === cast.who;
  for (const [id, , ready] of people) if (PEOPLE[id]) { looks.set(id, lookOf(id)); cast.size(id, tallOf(id)); ready.then(h => homes.set(id, h), () => {}); }

  // The new figure is made a moment after the last touch, so that a slider can be dragged.
  async function show(id) { const ready = people.find(p => p[0] === id)[2]; waiting++; menu.refresh(); try { const h = await ready; await h.remake(looks.get(id)); cast.size(id, tallOf(id, looks.get(id))); } catch (e) { console.warn(`${id} stays as they were:`, e); failed = true; } finally { waiting--; menu.refresh(); frame?.fit(); } }
  let failed = false; const due = new Set();
  function change(patch, id = now()) {
    const next = tidy(id, { ...looks.get(id), ...patch }, KNOWN); looks.set(id, next); keep(id, next); failed = false; due.add(id);
    clearTimeout(late); late = setTimeout(() => { for (const id of due) show(id); due.clear(); }, 140);
  }

  // The page is long, so it shows one part of them at a time. Lumo only has clothes.
  const at = () => can() ? part : 'clothes', add = row => menu.add({ tab: 'maker', ...row, when: () => (!row.of || row.of === at()) && (!row.when || row.when()) }); let of = null; const row = r => add({ of, ...r });
  add({ place: 'head', strip: true, kind: 'pick', zh: '誰', options: people.map(([id, zh]) => [id, zh, true]), get: now, set: id => { shown = id; frame?.off(); } });
  add({ place: 'stage', kind: 'pick', zh: '看哪裏', when: me, options: [['front', '正面'], ['back', '背面'], ['face', '臉']], get: () => stage.what, set: view });
  add({ place: 'head', kind: 'pick', zh: '改哪裏', when: can, options: [['body', '身材'], ['hair', '頭髮'], ['face', '臉'], ['clothes', '衣服']], get: at, set: v => { part = v; frame?.off(); if (me()) view(v === 'face' ? 'face' : v === 'hair' ? 'hair' : 'front'); } });
  add({ kind: 'text', when: () => !me(), get: () => t('你現在不是 {name}，所以看不到改變。', { name: people.find(p => p[0] === now())[1] }) });
  add({ kind: 'button', main: true, zh: '變成這個角色', when: () => !me(), run: () => cast.play(now()) });
  add({ place: 'status', kind: 'text', when: () => waiting > 0 || failed, get: () => failed ? '沒換成，請再試一次' : '正在換…' });

  const cards = (key, zh, ids, names, own = () => now()) => row({ kind: 'pictures', small: true, zh, options: ids.map(id => ({ id, zh: names[id], pic: picture(key, id) })), get: () => look()[key] ?? own(), set: id => change({ [key]: id }) });
  const slider = (key, { zh, min, max, step, plain }, show, more = {}) => row({ kind: 'slider', zh, range: () => [min, max, step], get: () => look()[key] ?? plain, set: v => change({ [key]: v }), show: () => show(look()[key] ?? plain), ...more });

  of = 'body';
  row({ kind: 'pictures', small: true, tall: true, zh: '素體', options: [{ id: 'own', zh: '原本的', pic: picture('base', 'own') }, ...KNOWN.bases.map(id => ({ id, zh: BASES[id].zh, pic: picture('base', id) }))], get: () => look().base ?? 'own', set: id => change({ base: id }) });
  row({ kind: 'colours', zh: '膚色', options: SKINS, get: () => look().skin ?? '', set: skin => change({ skin }) });
  row({ kind: 'slider', zh: '身高', range: () => [...CM, 1], get: () => look().cm ?? PEOPLE[now()].cm, set: cm => change({ cm }), show: () => t('{cm} 公分', { cm: look().cm ?? PEOPLE[now()].cm }) });
  for (const [k, s] of Object.entries(SHARES)) slider(k, { zh: s.zh, min: s.least, max: s.most, step: 0.01, plain: 1 }, percent);
  const without = test => change(Object.fromEntries(Object.keys(look()).filter(test).map(k => [k, undefined])));
  row({ kind: 'button', zh: '身材回到原本', when: () => Object.keys(look()).some(k => k in SHARES || ['cm', 'base', 'skin'].includes(k)), run: () => without(k => k in SHARES || ['cm', 'base', 'skin'].includes(k)) });

  of = 'hair';
  cards('hair', '髮型', HAIR, HAIRS);
  row({ kind: 'colours', zh: '髮色', options: DYES, get: () => look().dye ?? '', set: dye => change({ dye }) });
  row({ kind: 'colours', zh: '第二個髮色（挑染、內層、髮尾）', options: DYES, get: () => look().dye2 ?? '', set: dye2 => change({ dye2 }) });
  let fine = false; const hair = { box: () => homes.get(now())?.hairBox?.(), get: k => look()['hair.' + k] ?? HAIR_FIT['hair.' + k].plain, set: o => { change(Object.fromEntries(Object.entries(o).map(([k, v]) => ['hair.' + k, v]))); menu.refresh(); }, limits: k => HAIR_FIT['hair.' + k] };
  if (frame) row({ kind: 'switch', zh: '用框直接拉頭髮', when: me, get: () => frame.on(hair), set: on => { if (on) { frame.show(hair); view('front'); } else frame.off(); } });
  const unit = k => /all|long|wide|jaw|chin|tip|open/.test(k) ? percent : /crop/.test(k) ? v => Math.round(v * 100) + '%' : /tilt|nod|turn/.test(k) ? v => signed(v, '°') : v => t('{cm} 公分', { cm: signed(v, '') });
  for (const k of ['all', 'long', 'wide', 'crop']) slider('hair.' + k, HAIR_FIT['hair.' + k], unit(k));
  row({ kind: 'switch', zh: '移動和旋轉頭髮', get: () => fine, set: v => { fine = v; } });
  for (const k of ['up', 'side', 'front', 'tilt', 'nod', 'turn']) slider('hair.' + k, HAIR_FIT['hair.' + k], unit(k), { when: () => fine });
  row({ kind: 'button', zh: '頭髮大小和位置回到原本', when: () => Object.keys(look()).some(k => k.startsWith('hair.')), run: () => without(k => k.startsWith('hair.')) });

  of = 'face';
  const fits = of => { for (const k in FACE_FIT) if (k.startsWith(of + '.')) slider(k, FACE_FIT[k], unit(k)); };
  cards('face', '臉型', FACES, NAMES); fits('face');
  cards('eyes', '眼睛', EYES, NAMES, () => look().face ?? now()); fits('eyes');
  cards('mouth', '嘴巴', MOUTHS, NAMES, () => look().face ?? now()); fits('mouth');
  row({ kind: 'button', zh: '五官大小和位置回到原本', when: () => Object.keys(look()).some(k => k in FACE_FIT), run: () => without(k => k in FACE_FIT) });
  add({ kind: 'button', zh: '全部回到原本的樣子', when: () => can() && at() !== 'clothes' && !plain(look()), run: () => { frame?.off(); without(() => true); } });
  // wearing: who the clothes rows are for, while they show. clothes(): opens the page there, for yourself.
  return { now, wearing: () => at() === 'clothes' ? now() : null, clothes() { part = 'clothes'; shown = null; menu.refresh(); }, look: id => looks.get(id), change, get busy() { return waiting > 0 || due.size > 0; } };
}
