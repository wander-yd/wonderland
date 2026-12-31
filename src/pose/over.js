// 擺姿勢時畫面上的按鈕：前後、轉、歪頭、近看、同動、背面、對調、重設。
// The buttons over the picture while posing, to the right of undo and redo: at most four, for the part that is chosen.
//
//   const over = addOverButtons({ menu, ... })    over.word: said at the hand for a moment after 前後
//   over.tick(dt)   once a frame     over.step()   once a frame, after the view has moved     over.quiet()   when posing is shut
import { dial } from './dial.js';
import { limbOf } from './take.js';
import { icon } from '../icons.js';
import { t, language } from '../words.js';

// 可以改：按一下「轉」和「歪頭」依次換到的角度（度）；word 是手邊那個字停留幾秒。
const TURNS = { hand: [0, 70, -70], foot: [0, 26, -24], head: [0, 16, -16] }, SAID = 1.3;

export function addOverButtons({ menu, lens, sight, now, part, both, together, human, studio, change, edited, mine, mode, shown, use, pulling, stop, stuckNow, unstick, held, eased }) {
  let said = null, behind = false, drawn = '', redraw = () => {};
  // 前後 on the sliders means bending, and keeps that English word; here it means nearer or further.
  const depth = () => language.now === 'en' ? 'Front/back' : t('前後');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const chosen = () => limbOf(part() ?? ''), sort = () => /^(hand|foot)/.test(chosen()) ? chosen().slice(0, 4) : chosen() === 'head' ? 'head' : 'body';
  const turning = () => now().body.sliders(chosen())[sort() === 'head' ? 2 : 0];
  // A dial: a press is one step that can be undone, and so is a whole drag.
  function hold(button, act, { along, press, take, move, done }) {
    let held = null;
    dial(button, {
      along,
      press: () => act(() => { if (pulling() || !now()) return; stop(); studio.edit(now(), press); edited(); }),
      start: () => { held = null; if (pulling() || !now()) return; stop(); studio.note(now()); now().quick = true; held = { of: now(), was: take(now()) }; },
      move: d => { if (held?.of === now()) move(now(), held.was, d); },
      end: () => act(() => { if (held?.of !== now() || !now()) return; now().quick = false; done?.(now()); mine(now(), chosen()); held = null; edited(); }),
    });
  }
  menu.add({ place: 'stage', on: (page, p) => p === 'posing', when: () => shown() && human() && !!now() && !now().player, kind: 'own', build(act) {
    const box = document.createElement('div'); box.className = 'over';
    const make = (zh, draw, run) => { const b = document.createElement('button'), word = document.createElement('span'); b.type = 'button'; b.append(icon(draw), word); if (run) b.addEventListener('click', () => act(run)); box.append(b); b.say = next => { const said = typeof next === 'function' ? next() : t(next); if (word.textContent !== said) { word.textContent = said; b.setAttribute('aria-label', said); b.title = said; } }; b.say(zh); return b; };
    const deep = make(depth, 'deep'), twist = make('轉', 'twist'), tilt = make('歪頭', 'twist'), near = make('近看', 'closer', () => sight.near(sight.closeBy ? null : chosen())), pair = make('同動', 'together', () => together(!both()));
    const round = make('背面', 'round', () => sight.turn((now().rig.group.rotation.y) + (sight.behind ? 0 : Math.PI)));
    const swap = make('對調', 'swap', change(studio.flip));
    const again = make('重設', 'again', change(studio.reset));
    const metre = id => { const h = now(), p = h.body.point(id).applyMatrix4(h.rig.group.matrixWorld); return innerHeight / 2 * lens.projectionMatrix.elements[5] / p.distanceTo(lens.position); };
    hold(deep, act, { along: 'y',
      press(h) { const u = use(); if (!u) return; const where = u.mover.swap(chosen(), both()); said = { word: where || '只有這個位置', left: SAID }; if (!where) return; mine(h, chosen()); if (sort() === 'hand') stuckNow(h, chosen().at(-1)); },
      take: h => h.body.copy(),
      move(h, was, d) { if (sort() === 'hand') unstick(h, both() ? 'LR' : chosen().at(-1)); const u = use(); if (u) u.mover.push(chosen(), was, -d / metre(chosen()) * 1.2, both()); said = { word: d < 0 ? '後面' : '前面', left: SAID }; },
      // Let go, the hand hangs relaxed and lies down again where it was brought to lie.
      done(h) { if (sort() !== 'hand') return; eased(h, chosen()); stuckNow(h, chosen().at(-1)); } });
    hold(twist, act, { along: 'x',
      press(h) { const s = turning(), v = s.get(), list = TURNS[sort()], i = list.reduce((best, a, k) => Math.abs(a - v) < Math.abs(list[best] - v) ? k : best, 0); s.set(list[(i + 1) % list.length], both()); mine(h, chosen()); if (sort() === 'hand') held(h, both() ? 'LR' : chosen().at(-1)); },
      take: () => turning().get(),
      move(h, was, d) { const s = turning(); s.set(clamp(was + d * 0.6 * (chosen().endsWith('L') ? -1 : 1), s.min, s.max), both()); if (sort() === 'hand') held(h, both() ? 'LR' : chosen().at(-1)); } });
    hold(tilt, act, { along: 'x',
      press(h) { const s = turning(), v = s.get(), list = TURNS.head, i = list.reduce((best, a, k) => Math.abs(a - v) < Math.abs(list[best] - v) ? k : best, 0); s.set(list[(i + 1) % list.length]); h.own.add('head'); },
      take: () => turning().get(),
      move(h, was, d) { const s = turning(); s.set(clamp(was - d * 0.25, s.min, s.max)); } });
    redraw = () => {
      if (!now()) return; const k = sort(), limb = k === 'hand' || k === 'foot', whole = k === 'body', pose = mode() === 'pose'; drawn = mode();
      deep.hidden = !limb; twist.hidden = !limb; tilt.hidden = k !== 'head'; near.hidden = whole; pair.hidden = !limb; round.hidden = !whole; swap.hidden = again.hidden = !whole || !pose;
      near.setAttribute('aria-pressed', !!sight.closeBy); pair.setAttribute('aria-pressed', both());
      deep.say(depth); twist.say('轉'); tilt.say('歪頭'); near.say('近看'); pair.say('同動'); behind = sight.behind; round.say(behind ? '正面' : '背面'); swap.say('對調'); again.say('重設');
    };
    language.follow(redraw);
    return [box, redraw];
  } });
  return {
    get word() { return said?.word ?? null; },
    tick(dt) { if (said && (said.left -= dt) <= 0) said = null; },
    step() { if (sight.behind !== behind || mode() !== drawn) redraw(); },
    quiet() { said = null; },
  };
}
