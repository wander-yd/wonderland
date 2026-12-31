// 按住身體拉：分辨點一下、拉、轉鏡頭和兩指縮放，拉的時候在人身上畫記號。
// Taking hold of a body: a press on it pulls that part, a tap chooses it, a tap beside the body chooses the whole of it. Dragging beside
// the body still turns the view and two fingers pinch, through src/input.js as ever. Also draws the marks over the figure.
//
//   const take = createTake({ view, lens, tools, chosen, near, both, start, picked, end, cancel, tap, said })
//   take.open(on)     listens and lays a canvas over the picture only while posing
//   take.step(dt)     once a frame, before the figure moves: brings the pulled part under the pointer
//   take.draw()       once a frame, after it has: the marks
//   take.cancel()     gives up the pull that is going on, as if it had never begun
//
// tools(canvas): { h, body, mover, touch } for whoever is posed by pressing, or null; the marks are drawn on that canvas. chosen(): the part that is chosen. near(): looked at close by.
import { HINTS, NAMES } from './touch.js';
import { t } from '../words.js';
// 可以改：按下之後要移多遠（畫面上的點）才算拉，不算點一下。
const SLOP = { mouse: 4, touch: 7 };
export const limbOf = id => id.replace('elbow', 'hand').replace('knee', 'foot');
// What a tap or a pull on a part makes the chosen one: elbows and knees go with their hand or foot, the chest with the whole body.
export const chosenBy = id => /^(chest|hips)$/.test(id) ? 'all' : limbOf(id);
const side = sel => /[LR]$/.test(sel) ? sel.at(-1) : null;

export function createTake({ view, lens, tools, chosen, near = () => false, both = () => false, start, picked, end, cancel, tap, said = () => null, stuck = () => [] }) {
  let canvas = null, on = false, press = null, pull = null, aside = null, hover = null; const through = new Set();
  const sort = e => e.pointerType === 'mouse' ? 'mouse' : 'touch', sel = () => chosenBy(chosen()), mine = () => canvas && tools(canvas);
  // Where everything is now, before anything is looked up.
  const look = use => { use.h.rig.group.updateWorldMatrix(true, true); lens.updateMatrixWorld(); use.touch.look(); return use.touch; };
  // The part under the pointer. Close by, fingertips and toes can be taken by themselves, and the rest of that limb turns the hand or foot.
  function find(use, x, y, kind) {
    const s = sel(), close = near() && side(s), got = look(use).pick(x, y, kind, close ? s : null); return close && got && limbOf(got.id) === s ? { id: s, end: true } : got;
  }
  const hold = id => { try { view.setPointerCapture(id); } catch { /* the pointer is gone already */ } };
  // A second finger before the pull has begun: the two of them pinch, so the first one is handed on to the view after all.
  function handOver() {
    const first = press; press = null; through.add(first.id);
    const e = new PointerEvent('pointerdown', { pointerId: first.id, pointerType: first.type, clientX: first.lx, clientY: first.ly, button: 0, buttons: 1, bubbles: true, cancelable: true }); e.handOver = true; view.dispatchEvent(e);
  }
  // Heard before the view hears it, as src/grips.js does.
  function down(e) {
    if (e.handOver || e.target !== view || document.body.classList.contains('photo') || e.button > 0) return;
    if (pull) { e.stopPropagation(); e.preventDefault(); return; }                        // a second finger during a pull does nothing
    if (press) { handOver(); through.add(e.pointerId); return; }
    if (aside) aside = null;
    const use = through.size ? null : mine(), got = use && find(use, e.clientX, e.clientY, sort(e));
    if (!got) { if (!through.size && use) aside = { id: e.pointerId, x: e.clientX, y: e.clientY, type: sort(e) }; through.add(e.pointerId); return; }
    e.stopPropagation(); e.preventDefault(); view.focus({ preventScroll: true }); hold(e.pointerId);
    press = { id: e.pointerId, type: e.pointerType, sort: sort(e), x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, got, going: false }; view.classList.add('grip');
  }
  function begin() {
    const use = mine(); if (!use) return; const { got, x, y } = press, { body, mover } = use; start(got);
    pull = { ...got, x: press.lx, y: press.ly, both: both() && /[LR]$/.test(got.id), from: body.copy(), body };
    // Close by, the end of the hand or foot goes after the pointer; otherwise the pressed spot stays under it.
    if (got.end) { const p = mover.screen(mover.tipOf(got.id)); pull.gx = p.x - x; pull.gy = p.y - y; } else mover.grab(got.id, x, y, got.bone);
    picked(got.id);
  }
  function move(e) {
    if (press && e.pointerId === press.id) {
      e.stopPropagation(); press.lx = e.clientX; press.ly = e.clientY;
      if (!press.going && Math.hypot(e.clientX - press.x, e.clientY - press.y) > SLOP[press.sort]) { press.going = true; begin(); }
      if (pull) { pull.x = e.clientX; pull.y = e.clientY; }
      return;
    }
    if (aside && e.pointerId === aside.id && Math.hypot(e.clientX - aside.x, e.clientY - aside.y) > SLOP[aside.type]) aside = null;
    if (!press && e.pointerType === 'mouse' && !e.buttons) { const use = e.target === view && mine(); hover = use ? find(use, e.clientX, e.clientY, 'mouse') : null; view.classList.toggle('grip', !!hover); }
  }
  function lift(e) {
    through.delete(e.pointerId);
    if (press && e.pointerId === press.id) {
      e.stopPropagation(); const p = press; press = null; view.classList.remove('grip');
      if (pull) finish(); else if (!p.going && e.type === 'pointerup') tap(p.got);
      return;
    }
    if (aside && e.pointerId === aside.id) { const a = aside; aside = null; if (e.type === 'pointerup' && Math.hypot(e.clientX - a.x, e.clientY - a.y) <= SLOP[a.type]) tap(null); }
  }
  // Lets go: the last place of the pointer counts too.
  function finish() {
    step(0.05); if (!pull) return; const p = pull; pull = null; const use = mine(); if (!use) return; if (!p.end) use.mover.drop(); end(p.id);
  }
  // Gives up the pull: the page puts everything back as it was.
  function giveUp() { const p = press; press = null; view.classList.remove('grip'); if (!pull) return false; const use = mine(); pull = null; use?.mover.quit(); if (p) through.delete(p.id); cancel(); return true; }
  function step(dt) {
    if (!pull) return; const use = mine(); if (!use || use.body !== pull.body) return void giveUp();
    const { mover, body, h } = use;
    if (pull.end) mover.aim(pull.id, pull.from, pull.x + pull.gx, pull.y + pull.gy, pull.both); else mover.pull(pull.x, pull.y, dt, { both: pull.both });
    // An arm that has to go round to the other way swings there, instead of being there at once.
    h.quick = !body.joints.some(n => h.rig.bones[n].quaternion.angleTo(body.q[n]) > 0.6);
  }
  const key = e => { if (e.code === 'Escape' && pull) { e.preventDefault(); e.stopImmediatePropagation(); giveUp(); } };
  const blur = () => { through.clear(); aside = null; if (pull) finish(); press = null; };
  // Otherwise the browser takes a quick tap on a button, just after a pull, for the second half of a double tap.
  const quiet = e => e.preventDefault();
  const heard = [['pointerdown', down], ['pointermove', move], ['pointerup', lift], ['pointercancel', lift], ['keydown', key], ['blur', blur]];
  function open(next) {
    if (next === on) return; on = next;
    for (const [name, f] of heard) if (on) addEventListener(name, f, name !== 'blur'); else removeEventListener(name, f, name !== 'blur');
    if (on) { view.addEventListener('touchstart', quiet, { passive: false }); canvas = Object.assign(document.createElement('canvas'), { className: 'marks' }); canvas.setAttribute('aria-hidden', 'true'); view.after(canvas); }
    else { view.removeEventListener('touchstart', quiet); giveUp(); press = aside = hover = null; through.clear(); view.classList.remove('grip'); canvas?.remove(); canvas = null; }
  }

  // --- the marks ---
  function draw() {
    if (!on) return; const use = mine(); canvas.hidden = !use; if (!use) return; const touch = look(use); touch.size(); touch.clear();
    const s = sel(), part = chosen(), lit = pull ?? press?.got ?? hover, close = near() && side(s);
    if (lit && !lit.end) touch.glow(lit.id, lit.bone, !!pull, both() && !!side(s));
    // Small dots where one can take hold, none for what is behind the body. What is chosen has a ring, so that the hand or foot in it can be seen.
    if (!pull && !near()) {
      for (const id of HINTS) { const p = touch.hintOf(id), no = touch.hidden(p, id); if (id === s) touch.ring(touch.flat(p), !no); else if (!no) touch.dot(touch.flat(p), { r: 5.5 }); }
      if (part === 'chest') { const p = touch.hintOf('chest'); touch.ring(touch.flat(p), !touch.hidden(p, 'chest')); }
      // The chosen limb also shows its elbow or knee.
      if (side(s)) { const id = (s.startsWith('hand') ? 'elbow' : 'knee') + side(s), p = touch.hintOf(id); if (!touch.hidden(p, id)) touch.dot(touch.flat(p), { r: 4.5, colour: '#ffd0b0' }); }
    }
    if (close || pull?.end) touch.dot(touch.flat(touch.at[(s.startsWith('hand') ? 'end' : 'toes') + side(s)]), { r: 7, held: !!pull?.end });
    // A hand that stays where it lies is marked, while that hand or the whole body is chosen.
    if (!pull) for (const p of stuck()) touch.link(touch.flat(p));
    // With a finger on it the part is hidden, so its name stands above.
    const held = pull ?? press?.got, word = said();
    if (held && press?.sort === 'touch') touch.tag(pull ?? touch.flat(touch.hintOf(HINTS.includes(held.id) ? held.id : held.id in NAMES ? held.id : 'hips')), t(NAMES[held.id]));
    else if (word && side(s)) touch.tag(touch.flat(touch.hintOf(s)), t(word));
  }
  return { open, step, draw, cancel: giveUp, get pulling() { return !!pull; }, get held() { return pull?.id ?? null; }, get canvas() { return canvas; } };
}
