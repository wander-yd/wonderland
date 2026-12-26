// 選單裏自己能做的動作和姿勢，每個畫成一個小人。
// The pages of the menu with everything you can do by yourself, each as a small drawn figure: gestures (src/life/acts.js), ready poses and ready motions (presets.js), and those you made.
//
// To put one on a page, add its name to PAGES. A gesture is its own name; a pose is 'pose:<id>' and a motion is 'move:<id>', both from presets.js.
// Only what fits shows: standing, on a seat, or Lumo. A new gesture also needs a line in GESTURES: its name, and how it looks, drawn with the kit of presets.js.
import { t, language } from '../words.js';
import { sliding } from '../menu.js';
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
const PAGES = {
  acts: ['wave', 'nod', 'laugh', 'pose:cheer', 'think', 'stretch', 'pose:folded', 'pose:arms', 'pose:akimbo', 'move:sway', 'pose:legs', 'pose:cheek', 'pose:floor', 'pose:curled', 'pose:looking', 'pose:paw', 'pose:gliding', 'move:wag', 'move:flip'],
  greet: ['wave', 'nod', 'move:bow', 'laugh', 'pose:salute', 'pose:open', 'pose:cheer', 'pose:shy', 'pose:pointing', 'move:clap'],
  daily: ['stretch', 'yawn', 'think', 'hair', 'read', 'drink', 'gaze', 'warm', 'pose:thinking', 'pose:relaxed', 'pose:leaning', 'pose:forward', 'pose:stretched'],
  dance: ['sway', 'move:sway', 'move:step', 'pose:dancing', 'move:jump', 'move:jacks', 'move:squats', 'pose:lunge', 'move:music', 'move:kick'],
  low: ['pose:crouching', 'pose:kneeling', 'pose:heels', 'pose:floor', 'pose:hugging', 'pose:lotus', 'pose:lying', 'pose:cheek', 'pose:legs', 'pose:arms', 'pose:leaning', 'pose:forward', 'pose:stretched'],
};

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
  const mine = () => { const kind = posing.body()?.joints.includes('tail1') ? 'lumo' : 'person', sit = posing.seated; return [...library.motions.all().filter(m => m.kind === kind && m.keys.length && (m.pose === 'any' || (m.pose === 'sit') === sit)).map(m => ({ name: 'move:mine:' + m.id, zh: m.name, look: m.keys[1] ?? m.keys[0], run: () => posing.wear('move:mine:' + m.id, m) })), ...library.poses.list().filter(p => p.kind === kind && !!p.sit === sit).map((p, i) => ({ name: 'pose:mine:' + p.id, zh: t('姿勢 {n}', { n: i + 1 }), look: p, run: () => posing.wear('pose:mine:' + p.id, { pose: p }) }))]; };
  for (const page of [...Object.keys(PAGES), 'mine']) menu.add({ tab: page, kind: 'own', when: () => !!posing.body() && (page !== 'mine' || mine().length > 0), build(act) {
    const line = make('div', { className: 'figures' }), box = make('div', { className: 'whole' }, sliding(line)); let drawn = null, was = '';
    return [box, () => {
      const list = page === 'mine' ? mine() : PAGES[page].map(find).filter(Boolean), key = JSON.stringify([list.map(f => [f.name, page === 'mine' && [f.zh, f.look]]), language.now]), at = posing.body();
      if (key !== was || at !== drawn) {
        was = key; drawn = at;
        line.replaceChildren(...[free, ...list].map(f => { const b = make('button', { type: 'button', className: 'still', onclick: () => act(() => { const again = f.name && now() === f.name; if (again) free.run(); else { shown(); f.run(); } }) }, posing.draw(f.look, f.seat, f.holds), make('span', { textContent: t(f.zh) })); b.dataset.name = f.name; return b; }));
      }
      for (const b of line.children) b.setAttribute('aria-pressed', (now() ?? '') === b.dataset.name);
    }];
  } });
  // A gesture ends by itself: then the page says so.
  let before = null; return { step() { const v = now(); if (v !== before) { before = v; if (menu.isOpen) menu.refresh(); } } };
}
