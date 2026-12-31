// 姿勢那一頁：選部位，和每個部位的手勢、手臂、腳、頭、表情。
// The page 姿勢: which part, and below it only what belongs to that part. src/pose/page.js keeps who is posed, undo, saving and motions.
import { ARMS, FEET, HEADS, WHICH, layArm, layFoot, layHead } from './parts.js';
import { SHAPES } from './hands.js';
import { drawArms, drawHead } from './drawing-parts.js';
import { FEEL } from '../face/page.js';
import { limbOf } from './take.js';
import { t, say, language } from '../words.js';

const make = (tag, set = {}, ...kids) => { const e = Object.assign(document.createElement(tag), set); e.append(...kids); return e; };

// now(): the held figure (studio.js) or null. part(), both(): what is chosen. change(f): f(held) as one step that can be undone.
// use(): { mover, fingers } of src/pose/take.js for whoever is posed. trial(f): f(body) on a copy that nobody sees. face(): their moving face, or null.
export function addPartPages({ menu, unstick, signed, now, part, both, pick, change, use, trial, face, human, seated }) {
  // An elbow or a knee that was pulled counts as its hand or foot.
  const limb = () => limbOf(part() ?? ''), side = () => /^(hand|foot)/.test(limb()) ? limb().at(-1) : null, sides = () => both() ? 'LR' : side(), is = kind => () => human() && limb().startsWith(kind);
  menu.add({ is: 'pose-of', kind: 'words', small: true, bare: true, quiet: true, zh: '部位', when: () => human(), options: WHICH, get: () => /^(chest|hips)$/.test(part()) ? 'hips' : limb(), set: pick });

  // A line of small pictures, or of drawn figures.
  const row = (name, zh, when, items, { picture, pressed, run, cls = 'stills' }) => menu.add({ is: name, kind: 'own', when, build(act) {
    const grid = make('div', { className: cls }), box = make('fieldset', { className: 'whole' }, say(make('legend'), zh), grid); let was = '';
    return [box, () => {
      const list = items(), key = JSON.stringify([now()?.id, side(), seated(), language.now, list.map(i => i.id), !!now()?.body.at]);
      if (key !== was || grid.shown !== now()?.body) {
        was = key; grid.shown = now()?.body; grid.classList.toggle('left', side() === 'L');
        grid.replaceChildren(...list.map(i => make('button', { type: 'button', className: 'still', onclick: () => act(change(h => run(i, h))) }, picture(i), make('span', { textContent: t(i.zh) }))));
      }
      list.forEach((i, n) => grid.children[n].setAttribute('aria-pressed', !!pressed?.(i)));
    }];
  } });
  const photo = name => make('img', { src: new URL(`../pose-pics/${name}.webp`, import.meta.url).href, alt: '', loading: 'lazy' });
  // 可以改：張開和握拳再按一次只做一半。
  const HALF = ['open', 'fist'], named = () => now()?.hands?.[side()] ?? '';
  row('pose-hand', '手勢', () => is('hand')() && !!use()?.fingers, () => SHAPES, {
    cls: 'stills shapes seven', picture: s => photo('hand-' + s.id), pressed: s => named().split('/')[0] === s.id,
    run(s, h) { const next = HALF.includes(s.id) && named() === s.id ? s.id + '/half' : s.id; h.hands = { L: 'easy', R: 'easy', ...h.hands }; for (const c of sides()) { h.hands[c] = next; h.own.add(c); } signed(h, sides()); },
  });
  row('pose-arm', '手臂', is('hand'), () => ARMS, {
    picture: a => trial(b => { const mover = use().twin(b); b.pose = { hip: b.at.hips.toArray().map(v => v / b.at.hips.y), q: {} }; for (const c of a.both ? 'LR' : side()) layArm(b, mover, a, c, null); return drawArms(b, a.both ? 'LR' : side()); }),
    run(a, h) {
      const rest = a.id === 'down' ? h.nature?.was : null; for (const c of a.both ? 'LR' : sides()) layArm(h.body, use().mover, a, c, rest);
      for (const c of a.both ? 'LR' : sides()) { if (a.shape) h.hands = { L: 'easy', R: 'easy', ...h.hands, [c]: a.shape }; else if (/^(point|open)/.test(h.hands?.[c] ?? '')) h.hands = { ...h.hands, [c]: 'easy' }; h.own.add(c); if (a.id === 'down') h.own.delete(c); }
      unstick(h, a.both ? 'LR' : sides());
    },
  });
  row('pose-foot', '腳', is('foot'), () => FEET, { cls: 'stills shapes feet', picture: f => photo('foot-' + f.id), run(f, h) { layFoot(h.body, use().mover, f, [...sides()], !seated()); } });
  row('pose-head', '頭', is('head'), () => HEADS, { picture: a => trial(b => { b.pose = { hip: b.at.hips.toArray().map(v => v / b.at.hips.y), q: {} }; layHead(b, a); return drawHead(b); }), run(a, h) { layHead(h.body, a); h.own.add('head'); } });
  menu.add({ is: 'pose-feel', kind: 'words', quiet: true, zh: '表情', when: () => is('head')() && !!face(), options: () => [['plain', '自然'], ...FEEL], get: () => now()?.feel ?? 'plain', set: v => change(h => { h.feel = v === 'plain' ? null : v; })() });
}
