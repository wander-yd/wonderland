// F 鍵：用你面前的那樣東西。椅子、燈、冰箱、浴缸、人，一次只選一個，右下角會先寫出是什麼。
// One key and one button for whatever is in front of you: a seat, a lamp, the fridge, a tub, somebody. While you sit it gets you up.
// Everything within reach is asked for in one list, and the one you face wins, the nearest of those; what is behind you only when there is nothing else.
//
//   use.down         whether the button is held on something with `hold`, which goes on for as long
//   use.add(() => [{ id, at: [x, y, z], zh, icon, use }])     what is within reach right now. id: the same thing keeps it. zh: what F does with it, in Chinese. work: something one stands at, like the board: it goes before the drawer under it
import { t } from './words.js';

// 可以改：TURN 越大，越看重你面向哪裏，越小越看重遠近。HERE 是多近（公尺）就不管方向。STAY 讓選中的東西不會在兩樣之間跳來跳去；WORK 是站在砧板或鍋子前時，那件事比下面的抽屜優先多少。
const TURN = 2, HERE = 0.5, STAY = 0.25, WORK = 0.4, AGAIN = 0.1;                    // AGAIN: seconds between two looks round

const away = (you, o) => Math.hypot(o.at[0] - you.x, o.at[2] - you.z);
const ahead = (you, o) => { const d = away(you, o); return d < 1e-6 ? 1 : ((o.at[0] - you.x) * Math.sin(you.facing) + (o.at[2] - you.z) * Math.cos(you.facing)) / d; };
export const faces = (you, o) => away(you, o) < HERE || ahead(you, o) > 0;
// you: { x, z, facing }. last: the id of the one chosen before.
export function choose(you, list, last = null) {
  let best = null, least = Infinity;
  for (const o of list) { const d = away(you, o), cost = d + TURN * (1 - ahead(you, o)) * Math.min(1, d / HERE) - (o.id === last ? STAY : 0) - (o.work ? WORK : 0); if (cost < least) { least = cost; best = o; } }
  return best;
}

// you(): where you stand and which way you look. first(): what goes before everything else, such as getting up while you sit; or null. free(): false while the picture is for something else.
export function createUse({ button, prompts, you, first, free = () => true, done = () => {} }) {
  const from = []; let now = null, late = 0, shown = '', drawn = '';
  const look = () => { now = free() ? first() ?? choose(you(), from.flatMap(f => f()), now?.id) : null; late = AGAIN; };
  function press() { look(); const it = now; if (it) { it.use(); late = 0; } return !!it; }
  // Work that goes on while the button is held (o.hold) begins when the finger comes down; the click that follows is not a second one.
  let down = false, begun = false; const off = () => { down = false; };
  button.addEventListener('pointerdown', e => { begun = false; look(); if (!now?.hold || e.button > 0) return; down = begun = true; try { button.setPointerCapture(e.pointerId); } catch { /* gone already */ } press(); });
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(k, off); button.addEventListener('contextmenu', e => e.preventDefault());
  button.addEventListener('click', e => { if (!begun || !e.detail) press(); begun = false; done(); });
  return {
    add(f) { from.push(f); }, press,
    get now() { return now; }, get down() { return down; }, faces: () => !now || !now.at || faces(you(), now),
    step(dt) {
      if ((late -= dt) <= 0) look();
      const text = now?.zh ? t(now.zh) : ''; if (text === shown && now?.icon === drawn) return; shown = text; drawn = now?.icon; button.hidden = !text;
      if (text) { button.firstElementChild.textContent = text; prompts.pic(button.id, now.icon); }
    },
  };
}
