// 選單裏自己能做的動作和姿勢，每個畫成一個小人。
// What the menu has of everything you can do by yourself, each as a small drawn figure: gestures (src/life/acts.js), ready poses and ready motions (presets.js), and those you made.
//
// To put one in the menu, add its name to a group of PAGES. A gesture is its own name; a pose is 'pose:<id>' and a motion is 'move:<id>', both from presets.js.
// Only what fits shows: standing, on a seat, or Lumo. A new gesture also needs a line in GESTURES: its name, and how it looks, drawn with the kit of presets.js.
import { t, say, language } from '../words.js';
import { icon } from '../icons.js';
import { readData, write } from '../kept.js';
import { POSES, MOTIONS } from './presets.js';

const both = (k, x, y, z) => k.hand('LR', 'chest', [x, y, z]);
const GESTURES = {
  wave: ['揮手', k => { k.hand('R', 'chest', [0.3, 0.42, 0.12]); k.head(0, 0, 6); }],
  nod: ['點頭', k => { k.head(26); k.trunk(8); }],
  laugh: ['笑', k => { k.trunk(10); k.head(-12, 0, 8); k.hand('R', 'head', [0.03, -0.02, 0.13]); k.hand('L', 'hips', [0.02, 0.16, 0.16]); }],
  stretch: ['伸懶腰', k => { k.trunk(-8); k.head(-14); k.hand('LR', 'head', [0.1, 0.5, 0]); }],
  yawn: ['打呵欠', k => { k.trunk(-6); k.head(-16); k.hand('R', 'head', [0.02, -0.02, 0.13]); }],
  think: ['想事情', k => { k.head(8, 10, -6); k.hand('L', 'chest', [-0.1, -0.1, 0.15]); k.hand('R', 'head', [0.02, -0.06, 0.12]); }],
  hair: ['撥頭髮', k => { k.head(4, 0, -12); k.hand('R', 'head', [0.13, 0.06, 0.02]); }],
  sway: ['輕輕搖擺', k => { k.hips(0.07, -0.02, 0); k.trunk(0, 0, 9); k.head(0, 0, -10); }],
  read: ['看書', k => { k.head(20); both(k, 0.06, -0.06, 0.26); }, 'book'],
  drink: ['喝熱飲', k => { k.head(6); k.hand('R', 'head', [0.03, -0.06, 0.18]); k.hand('L', 'head', [0.03, -0.1, 0.17]); }, 'cup'],
  gaze: ['靜靜看著', k => { k.hand('LR', 'hips', [-0.08, -0.04, -0.14]); k.head(-8, 18); }],
  warm: ['暖手', k => { k.head(12); both(k, -0.01, 0.02, 0.24); }],
};
// 可以改：每一頁有哪些，照這個順序，一組一個標題。
const PAGES = {
  gestures: [
    ['打招呼', ['wave', 'nod', 'laugh', 'pose:cheer', 'move:bow', 'pose:salute', 'pose:open', 'pose:shy', 'pose:pointing', 'move:clap', 'pose:paw']],
    ['平時', ['think', 'pose:folded', 'pose:akimbo', 'stretch', 'yawn', 'hair', 'read', 'drink', 'gaze', 'warm', 'pose:thinking', 'pose:relaxed', 'pose:arms', 'pose:cheek', 'pose:looking']],
    ['跳舞和運動', ['sway', 'move:sway', 'move:step', 'pose:dancing', 'move:jump', 'move:jacks', 'move:squats', 'pose:lunge', 'move:music', 'move:kick', 'pose:gliding', 'move:wag', 'move:flip']],
  ],
  resting: [['', ['pose:floor', 'pose:lotus', 'pose:hugging', 'pose:heels', 'pose:lying', 'pose:crouching', 'pose:kneeling', 'pose:legs', 'pose:leaning', 'pose:forward', 'pose:stretched', 'pose:curled']]],
};
// 可以改：常用頁一開始有哪四個。不適合現在這個人的時候，用後面的補上。
const USUAL = ['wave', 'pose:floor', 'pose:lying', 'pose:folded', 'pose:legs', 'pose:leaning', 'pose:cheek', 'pose:arms', 'pose:paw', 'pose:curled', 'pose:looking', 'move:flip'];
export const PINS = 4;

// life: src/life/life.js. posing: page.js, which knows your body and holds you in a pose. shown(): a figure was pressed.
export function addFigures({ menu, life, posing, library, shown = () => {} }) {
  const make = (tag, set = {}, ...kids) => { const e = Object.assign(document.createElement(tag), set); e.append(...kids); return e; };
  // Everything there is, as [name, words, how it looks, what it holds, what a press does].
  function find(name) {
    const [kind, id] = name.split(':'), own = { pose: POSES, move: MOTIONS }[kind]?.find(p => p.id === id);
    if (!own) return life.can.wave && GESTURES[name] ? { name, zh: GESTURES[name][0], look: { run: GESTURES[name][1] }, holds: GESTURES[name][2], run: () => life.gesture(name) } : null;
    return posing.fits(own) ? { name, zh: own.zh, look: own.keys ? own.keys[own.show ?? 1] ?? own.keys[0] : own, seat: own.in === 'sit', run: () => posing.wear(name, own) } : null;
  }
  const now = () => life.doing ?? posing.worn, free = { name: '', zh: '平常', look: { run() {} }, run() { if (life.doing) life.gesture(life.doing); posing.drop(); } };
  // What you made yourself: motions by their name, then the saved poses.
  const mine = () => { const kind = posing.body()?.joints.includes('tail1') ? 'lumo' : 'person', sit = posing.seated; return [...library.motions.all().filter(m => m.kind === kind && m.keys.length && (m.pose === 'any' || (m.pose === 'sit') === sit)).map(m => ({ name: 'move:mine:' + m.id, zh: m.name, look: m.keys[1] ?? m.keys[0], run: () => posing.wear('move:mine:' + m.id, m) })), ...library.poses.list().filter(p => p.kind === kind && !!p.sit === sit).map((p, i) => ({ name: 'pose:mine:' + p.id, zh: p.name ?? t('姿勢 {n}', { n: i + 1 }), look: p, run: () => posing.wear('pose:mine:' + p.id, { pose: p }) }))]; };
  // A grid of figures under their headings. list(): [[heading, figures]]. pressed(f): what a press does; lit(f): whether it is marked. more: buttons after the last one.
  const same = f => [f.name, f.zh, /mine/.test(f.name) && f.look];
  function grid(list, act, { pressed = f => { const again = f.name && now() === f.name; if (again) free.run(); else { shown(); f.run(); } }, lit = f => (now() ?? '') === f.name, more = [] } = {}) {
    const box = make('div', { className: 'whole figures' }); let drawn = null, was = '', all = [];
    return [box, () => {
      const groups = list(), at = posing.body(), key = JSON.stringify([groups.map(([zh, l]) => [zh, l.map(same)]), language.now]);
      if (key !== was || at !== drawn) {
        was = key; drawn = at; all = [];
        box.replaceChildren(...groups.filter(([, l]) => l.length).map(([zh, l], i, { length }) => make('fieldset', {}, make('legend', { textContent: t(zh), hidden: !zh }), make('div', { className: 'stills' }, ...l.map((f, n) => { const b = make('button', { type: 'button', className: 'still', onclick: () => act(() => pressed(f, n)) }, posing.draw(f.look, f.seat, f.holds), make('span', { textContent: t(f.zh) })); b.dataset.name = f.name; all.push([b, f, n]); return b; }), ...(i === length - 1 ? more : [])))));
      }
      for (const [b, f, n] of all) b.setAttribute('aria-pressed', !!lit(f, n));
    }];
  }
  const you = () => !!posing.body(), fitting = page => PAGES[page].map(([zh, l]) => [zh, l.map(find).filter(Boolean)]), named = l => l.map(f => ({ zh: f.zh, own: /mine/.test(f.name), run: () => { shown(); f.run(); } }));
  for (const page in PAGES) menu.add({ is: page, kind: 'own', when: you, finds: () => fitting(page).flatMap(([, l]) => named(l)), build: act => grid(() => fitting(page).map(([zh, l], i) => [zh, i ? l : [free, ...l]]), act) });
  menu.add({ is: 'own-moves', kind: 'own', when: () => you() && mine().length > 0, finds: () => named(mine()), build: act => grid(() => [['我的動作', [free, ...mine()]]], act) });

  // The four on the first page, which you choose yourself. One that doesn't fit whoever you are now gives its place to one that does, and comes back by itself.
  const all = () => [...Object.keys(PAGES).flatMap(p => fitting(p).flatMap(([, l]) => l)), ...mine()], kept = () => { const v = readData('pins'); return Array.isArray(v?.list) ? v.list.filter(n => typeof n === 'string').slice(0, PINS) : USUAL.slice(0, PINS); };
  const pins = () => { const can = new Map(all().map(f => [f.name, f])), spare = USUAL.filter(n => can.has(n) && !kept().includes(n)); return kept().map(n => can.get(n) ?? can.get(spare.shift())).filter(Boolean); };
  let spot = 0; const change = make('button', { type: 'button', className: 'still', onclick: () => menu.show('pinned') }, make('i', { className: 'plus' }, icon('pencil')), say(make('span'), '換'));
  say(change, '換常用動作', 'aria-label');
  menu.add({ is: 'pins', kind: 'own', when: you, build: (act, page) => page === 'top' ? grid(() => [['', pins()]], act, { more: [change] }) : grid(() => [['先選一格，再選動作', pins()]], act, { pressed: (f, n) => { spot = n; }, lit: (f, n) => n === spot }) });
  menu.add({ is: 'pin-choice', kind: 'own', when: you, build: act => grid(() => [...Object.keys(PAGES).flatMap(fitting), ['我的動作', mine()]], act, { lit: f => pins()[spot]?.name === f.name, pressed(f) { const list = kept(), had = pins().findIndex(p => p.name === f.name); if (had >= 0 && had !== spot) list[had] = pins()[spot].name; list[spot] = f.name; write('pins', { v: 1, list }); } }) });
  // A gesture ends by itself: then the page says so.
  let before = null; return { step() { const v = now(); if (v !== before) { before = v; if (menu.isOpen) menu.refresh(); } } };
}
