// 選單「外形」裏的頁：頭髮、臉、身體。
// The pages where you change how you look: which body they stand on, how tall and how broad, whose hair, face, eyes and mouth, and what they wear.
// Every choice shows at once, is kept for each of them, and there is one button back to how they were made.
import { noChoice } from '../people/newer.js';
import { t } from '../words.js';
import { CM, SHARES, HAIR_FIT, FACE_FIT, SKINS, DYES, tidy, plain, same, kept, keep } from './look.js';
import { origin } from './made.js';
import { versionOf, chooseVersion } from './version.js';
import { PEOPLE, person } from '../people/all.js';
import { BASES } from './bases.js';
import { HAIR, FACES, EYES, MOUTHS } from './heads.js';

const KNOWN = { bases: Object.keys(BASES), heads: { hair: HAIR, face: FACES, eyes: EYES, mouth: MOUTHS } };
const picture = (kind, id) => new URL(`./pictures/${kind}-${id}.webp`, import.meta.url).href;
const named = f => Object.fromEntries(PEOPLE.map(p => [p.id, f(p)])), NAMES = { ...named(p => p.zh), a: '素體一', b: '素體二', c: '素體三',
  amber: '琥珀', coral: '珊瑚紅', blue: '藍', round: '圓亮', droopy: '下垂', fierce: '銳利', heart: '愛心', dot: '豆豆', smile: '微笑', sad: '難過', open: '張嘴', grin: '露齒笑' }, HAIRS = { ...named(p => p.measures.hair.zh),
  shino: '齊劉海長髮', twin: '雙馬尾', cat: '貓耳雙馬尾', short: '俐落短髮', duo: '雙色短髮', curls: '爆炸捲', quiff: '飛機頭', waves: '外翻長髮' };
const percent = v => Math.round(v * 100) + '%', signed = (v, unit) => (v > 0 ? '+' : '') + Math.round(v * 10) / 10 + unit;

// What is known of somebody; of a new person, of the one they are built on.
const facts = id => person(origin(id)), sound = (id, look) => tidy(id, look, KNOWN);
// The look someone was left with. Homes need it before the menu is there.
export const lookOf = id => sound(id, kept(id));
export const tallOf = (id, look = lookOf(id)) => (look.cm ?? facts(id).cm) / facts(id).cm;

// people: [id, name, a promise of their home { remake(look) }]; without a look of their own (Lumo) they only have clothes. stage: src/stage.js, shows you from the front, the back, or your face.
// note(id, kind): called before a look changes, so that it can be undone; one pull at a slider is one kind. done(id): the figure has changed.
export function addMaker({ menu, cast, people, stage, frame, note = () => {}, done = () => {} }) {
  const looks = new Map(), homes = new Map(); let late = 0, waiting = 0;
  const known = id => people.some(p => p[0] === id), ours = () => known(cast.who), now = () => ours() ? cast.who : people[0][0], can = () => ours() && !!facts(now()), look = () => looks.get(now()) ?? {};
  const join = (id, ready) => { looks.set(id, lookOf(id)); cast.size(id, tallOf(id)); ready.then(h => homes.set(id, h), () => {}); };
  for (const [id, , ready] of people) if (facts(id)) join(id, ready);

  // The new figure is made a moment after the last touch, so that a slider can be dragged.
  async function show(id) { const ready = people.find(p => p[0] === id)[2]; waiting++; menu.refresh(); try { const h = await ready; await h.remake(looks.get(id)); cast.size(id, tallOf(id, looks.get(id))); if (id === now()) stage?.fit(); } catch (e) { console.warn(`${id} stays as they were:`, e); failed = true; } finally { waiting--; menu.refresh(); frame?.fit(); done(id); } }
  let failed = false; const due = new Set();
  function change(patch, id = now()) {
    const next = sound(id, { ...looks.get(id), ...patch }); if (same(next, looks.get(id))) return;
    const [k, ...more] = Object.keys(patch); note(id, k && Number.isFinite(patch[k]) ? k.split('.')[0] + more.length : ''); set(id, next);
  }
  // A whole look in place of the one they have.
  function set(id, look) {
    const next = sound(id, look); looks.set(id, next); keep(id, next); failed = false; due.add(id);
    clearTimeout(late); late = setTimeout(() => { for (const id of due) show(id); due.clear(); }, 140);
  }

  // Everything here is about who you are now. Uploaded models can't be changed; Lumo only has clothes.
  const add = row => menu.add({ ...row, when: () => (row.free || can()) && (!row.when || row.when()) }); const row = add;
  menu.why = (page, part) => part !== 'look' && part !== 'wear' ? page === 'mood' ? t('{name} 還不能做表情。', { name: cast.list().find(p => p.id === cast.who)?.zh ?? '' }) : '' : ours() ? t('{name} 只能換整套衣服。', { name: people.find(p => p[0] === now())[1] }) : '自己上傳的模型不能在這裏換衣服和外形。';
  add({ place: 'status', free: true, on: (_, part) => part === 'look' || part === 'wear', kind: 'text', when: () => waiting > 0 || failed, get: () => failed ? '沒換成，請再試一次' : '正在換…' });

  const cards = (key, zh, ids, names, own = () => origin(now()), when = null) => row({ is: key, kind: 'pictures', when, small: true, bare: true, zh, options: ids.map(id => ({ id, zh: names[id], pic: picture(key, id) })), get: () => look()[key] ?? own(), set: id => change({ [key]: id }) });
  const slider = (is, key, { zh, min, max, step, plain }, show, more = {}) => row({ is, kind: 'slider', zh, range: () => [min, max, step], get: () => look()[key] ?? plain, set: v => change({ [key]: v }), show: () => show(look()[key] ?? plain), ...more });

  // Somebody whose new model is being tried: the old one stays until you choose the other, and one tap brings it back. A new head can't be seen where the player made a head of their own: then there is nothing to choose.
  row({ is: 'version', kind: 'list', zh: '模型', when: () => !!facts(now()).versions && !noChoice(now(), look()), options: () => facts(now()).versions, get: () => versionOf(facts(now())), set: id => { chooseVersion(facts(now()), id); failed = false; show(now()); } });

  // Two halves of one page: how tall and broad, and what they stand on.
  let half = 'build'; row({ is: 'body-part', kind: 'pick', bare: true, zh: '身體', options: [['build', '身材'], ['skin', '膚色']], get: () => half, set: v => { half = v; } }); const build = () => half === 'build', bare = () => half === 'skin';
  row({ is: 'height', kind: 'slider', when: build, zh: '身高', range: () => [...CM, 1], get: () => look().cm ?? facts(now()).cm, set: cm => change({ cm }), show: () => t('{cm} 公分', { cm: look().cm ?? facts(now()).cm }) });
  for (const [k, s] of Object.entries(SHARES)) slider('shares', k, { zh: s.zh, min: s.least, max: s.most, step: 0.01, plain: 1 }, percent, { when: build });
  const without = test => change(Object.fromEntries(Object.keys(look()).filter(test).map(k => [k, undefined])));
  row({ is: 'body-reset', kind: 'button', zh: '身材回到原本', when: () => build() && Object.keys(look()).some(k => k in SHARES || k === 'cm'), run: () => without(k => k in SHARES || k === 'cm') });

  row({ is: 'base', kind: 'pictures', when: bare, small: true, tall: true, bare: true, zh: '素體', options: [{ id: 'own', zh: '原本的', pic: picture('base', 'own') }, ...KNOWN.bases.map(id => ({ id, zh: BASES[id].zh, pic: picture('base', id) }))], get: () => look().base ?? 'own', set: id => change({ base: id }) });
  row({ is: 'skin', kind: 'colours', when: bare, zh: '膚色', options: SKINS, get: () => look().skin ?? '', set: skin => change({ skin }) });

  cards('hair', '髮型', HAIR, HAIRS);
  row({ is: 'dye', kind: 'colours', zh: '髮色', options: DYES, get: () => look().dye ?? '', set: dye => change({ dye }) });
  row({ is: 'second-dye', kind: 'colours', zh: '第二個髮色', options: DYES, get: () => look().dye2 ?? '', set: dye2 => change({ dye2 }) });
  let fine = false; const hair = { box: () => homes.get(now())?.hairBox?.(), get: k => look()['hair.' + k] ?? HAIR_FIT['hair.' + k].plain, set: o => { change(Object.fromEntries(Object.entries(o).map(([k, v]) => ['hair.' + k, v]))); menu.refresh(); }, limits: k => HAIR_FIT['hair.' + k] };
  if (frame) row({ is: 'pull-hair', kind: 'switch', zh: '用框直接拉頭髮', get: () => frame.on(hair), set: on => { if (on) { frame.show(hair); stage.show('hair'); } else frame.off(); } });
  const unit = k => /all|long|wide|jaw|chin|tip|open/.test(k) ? percent : /crop/.test(k) ? v => Math.round(v * 100) + '%' : /tilt|nod|turn/.test(k) ? v => signed(v, '°') : v => t('{cm} 公分', { cm: signed(v, '') });
  for (const k of ['all', 'long', 'wide', 'crop']) slider('hair-size', 'hair.' + k, HAIR_FIT['hair.' + k], unit(k));
  row({ is: 'hair-move', kind: 'switch', zh: '移動和旋轉頭髮', get: () => fine, set: v => { fine = v; } });
  for (const k of ['up', 'side', 'front', 'tilt', 'nod', 'turn']) slider('hair-place', 'hair.' + k, HAIR_FIT['hair.' + k], unit(k), { when: () => fine });
  row({ is: 'hair-reset', kind: 'button', zh: '頭髮大小和位置回到原本', when: () => Object.keys(look()).some(k => k.startsWith('hair.')), run: () => without(k => k.startsWith('hair.')) });

  let part = 'eyes'; row({ is: 'face-part', kind: 'pick', bare: true, zh: '臉', options: [['eyes', '眼睛'], ['mouth', '嘴巴'], ['face', '臉型']], get: () => part, set: v => { part = v; } });
  const at = which => () => part === which, fits = part => { const mine = k => k.startsWith(part + '.') && k in FACE_FIT; for (const k in FACE_FIT) if (mine(k)) slider('face-size', k, FACE_FIT[k], unit(k), { when: at(part) }); row({ is: 'face-reset', kind: 'button', zh: '大小和位置回到原本', when: () => at(part)() && Object.keys(look()).some(mine), run: () => without(mine) }); };
  cards('face', '臉型', FACES, NAMES, undefined, at('face')); fits('face');
  cards('eyes', '眼睛', EYES, NAMES, () => look().face ?? origin(now()), at('eyes')); fits('eyes');
  cards('mouth', '嘴巴', MOUTHS, NAMES, () => look().face ?? origin(now()), at('mouth')); fits('mouth');
  add({ is: 'look-reset', kind: 'button', zh: '全部回到原本的樣子', when: () => !plain(look()), run: () => { frame?.off(); without(() => true); } });
  // wearing: whose clothes the menu shows.
  return { now, wearing: () => ours() ? now() : null, look: id => looks.get(id) ?? {}, sound, change, set, canShape: id => looks.has(id), home: id => homes.get(id), join, leave(id) { looks.delete(id); homes.delete(id); due.delete(id); }, get busy() { return waiting > 0 || due.size > 0; } };
}
