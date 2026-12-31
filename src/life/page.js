// 選單的「動作」頁，和走近角色時出現的按鈕。
// What you can do with someone who is near, as buttons over the picture and as keys, and the page in the menu: how everyone spends the day. Your own gestures are in src/pose/figures.js.
import { t, language } from '../words.js';
import { icon } from '../icons.js';
import { keyOf, capOf, chord, follow as keysChange } from '../keys.js';
import { choice } from '../kept.js';
import { turning } from '../people/body.js';
import { MODES, SMALL, TRIPS, YOU, LUMO, ROOM } from './habits.js';

// people: [[id, name]]. life: life.js.
export function addLife({ menu, life, people, who, focus, prompts, posing = () => false }) {
  const { habits } = life, $ = id => document.getElementById(id), row = $('meet'), buttons = { wave: $('wave'), talk: $('talk'), hug: $('hug'), along: $('along'), hand: $('hand') }, letGo = $('letgo'); let shown = '', about = people[0][0];
  const run = { wave: () => life.wave(), talk: () => life.can.carry ? life.carry() : life.chat(), hug: () => life.hug(), along: () => { life.along(); menu.refresh(); }, hand: () => life.hand() }; for (const k in buttons) buttons[k].addEventListener('click', () => { run[k](); focus(); });
  addEventListener('keydown', e => { if (e.repeat || chord(e) || e.target.type === 'text' || posing()) return; run[keyOf(e)]?.(); });
  // While you hold a hand or carry Lumo: the button in the corner that ends it. F stays for the things around you.
  const ends = () => life.petting.on ? 'hug' : life.holding?.kind === 'carry' ? 'talk' : 'hand'; letGo.addEventListener('click', () => { run[ends()](); focus(); });
  function offer() {
    const { near: by, can } = life, near = posing() ? null : by, talking = !!life.talking, held = life.holding, strokes = life.petting.on, lumo = near?.id === 'lumo';
    const text = posing() ? {} : strokes ? { hug: t('不摸了') } : held ? { talk: held.kind === 'carry' ? t('放下') : held.kind === 'paw' ? t('抱起來') : '', hand: held.kind === 'carry' ? '' : t('放手') } : { wave: near && can.wave && !talking && !life.busy ? t('揮手') : '', talk: talking ? t('結束聊天') : near && can.chat && !life.busy ? t('聊天') : lumo && can.carry && !life.busy ? t('抱起來') : '', hug: !near || life.busy ? '' : can.stroke ? t('摸摸') : can.hug ? t('擁抱') : '', along: !near || life.busy || talking ? '' : habits.mode(near.id) === 'follow' ? t('不用跟了') : t('跟我來'), hand: !near || !can.hand || life.busy || talking ? '' : lumo ? t('牽小手') : t('牽手') };
    const now = JSON.stringify(text); if (now === shown) return; shown = now; buttons.talk.querySelector('.icon')?.replaceWith(icon(can.carry ? 'carry' : 'chat')); for (const k in buttons) { buttons[k].hidden = !text[k]; buttons[k].querySelector('span').textContent = text[k] ?? ''; } row.hidden = strokes || !Object.values(text).some(Boolean);
    letGo.classList.toggle('stays', strokes); letGo.hidden = !held && !strokes || !text[ends()]; if (!letGo.hidden) { letGo.querySelector('span').textContent = text[ends()]; letGo.querySelector('kbd').textContent = t(capOf(ends())); prompts.pic('letgo', held?.kind === 'carry' ? 'carry' : 'hand'); }
  }
  language.follow(() => { shown = ''; }); keysChange(() => { shown = ''; });

  const made = () => life.made().map(m => ['m:' + m.id, m.name, true]);
  const others = () => people.filter(([id]) => id !== who()), one = () => others().some(([id]) => id === about) ? about : about = others()[0][0], custom = () => habits.mode(one()) === 'custom';
  menu.add({ is: 'whose', kind: 'list', zh: '誰的日常', options: () => others().map(([id, name]) => [id, name, true]), quiet: true, get: one, set: id => { about = id; } });
  menu.add({ is: 'mode', kind: 'list', zh: '日常模式', options: MODES.map(([id, zh]) => [id, zh]), get: () => habits.mode(one()), set: v => habits.choose(one(), v) });
  // Your own mix: how much of each. Moving one shows it once.
  const slider = (what, zh, when, show) => menu.add({ is: 'habit', kind: 'slider', zh, when: () => custom() && when(), get: () => habits.get(one(), what), set: v => { habits.set(one(), what, v); if (show && v) life.show(one(), what); }, show: () => String(habits.get(one(), what)) });
  const person = () => one() !== 'lumo'; slider('lively', '活動量', person); for (const [k, zh] of SMALL) slider(k, zh, person, true); for (const [k, zh] of [...TRIPS, ...YOU]) slider(k, zh, () => person() && (k !== 'room' || !!ROOM[one()])); for (const [k, zh] of LUMO) slider(k, zh, () => !person());
  // Movements that were made by hand get a slider each, as they come.
  const rows = new Set(), follow = () => { for (const [id, name] of made()) if (!rows.has(id)) { rows.add(id); slider(id, name, () => person() && made().some(([k]) => k === id)); } };
  menu.add({ is: 'mode-all', kind: 'button', zh: '全部角色都用這個模式', run: () => { const m = habits.mode(one()); for (const [id] of people) habits.choose(id, m); menu.refresh(); } });
  const over = choice('turns-over', ['on', 'off'], 'on'); turning.on = over.now === 'on';
  menu.add({ is: 'turns-over', kind: 'switch', zh: '躺久了會翻身', get: () => turning.on, set: v => { over.choose(v ? 'on' : 'off'); turning.on = v; } });
  menu.add({ is: 'to-places', kind: 'button', zh: '請大家回自己的位子', run: () => life.home() });
  // about: whose day the page shows.
  return { get about() { return one(); }, update() { offer(); follow(); } };
}
