// 手機上的角色：自己決定什麼時候畫，再告訴 Android 程式窗口該放在哪裏。
// One character over the other apps of a phone. Android shows this page itself in a small see-through window (apps/android/java/…/DeskPet.java), so no pixels are copied, as Windows needs.
// Where they are, and when they come out, is in peek.js. What of the window lies outside the screen takes no touches.
//
// Android calls: desk.screen({ left, right, floor, bottom, scale, at }), desk.click(), desk.hold(x, y), desk.drop(), desk.sleep(on), desk.others([x, …])
// The page calls: phone.ready(w, h), phone.place(x, y), phone.failed(why), phone.cost(pictures a second, milliseconds for one, the longest)      in pixels of the screen
import { createPet } from './pet.js';
import { createPeek, PIVOT } from './peek.js';

// 可以改：圖有多寬多高（公尺），BASE 是圖的底部離鞋底多高。改了 WIDE 和 TALL，DeskPet.java 的也要一樣。
const WIDE = 1.0, TALL = 1.12, BASE = 0.66;
const { phone } = globalThis, mind = createPeek({ base: BASE, tall: BASE + TALL }), canvas = document.querySelector('canvas');
let pet = null, making = false, asleep = false, timer = 0, last = 0, told = '';
const count = { n: 0, ms: 0, most: 0, from: 0 };

function next() { clearTimeout(timer); if (!asleep && pet) timer = setTimeout(tick, mind.wait); }
function tick() {
  const now = performance.now(), dt = Math.min(0.5, (now - last) / 1000); last = now;
  pet.step(dt); pet.draw();
  const [x, y] = pet.corner(), at = `${x} ${y}`; if (at !== told) { told = at; phone.place(x, y); }
  const ms = performance.now() - now; count.n++; count.ms += ms; count.most = Math.max(count.most, ms);
  if (now - count.from > 10000) { phone.cost(count.n / (now - count.from) * 1000, count.ms / count.n, count.most); Object.assign(count, { n: 0, ms: 0, most: 0, from: now }); }
  next();
}
const wake = () => { if (pet && !asleep) { clearTimeout(timer); timer = setTimeout(tick, 0); } };

globalThis.desk = {
  async screen(area) {
    mind.screen(area); wake(); if (making) return; making = true;
    try {
      pet = await createPet({ canvas, scale: area.scale, mind, wide: WIDE, tall: TALL, base: BASE, pivot: PIVOT }); canvas.style.width = pet.w / devicePixelRatio + 'px'; canvas.style.height = pet.h / devicePixelRatio + 'px';
      canvas.addEventListener('webglcontextlost', () => { asleep = true; }); canvas.addEventListener('webglcontextrestored', () => location.reload());
      await pet.warm(); phone.ready(pet.w, pet.h); last = count.from = performance.now(); next();
    } catch (e) { phone.failed(String(e?.message ?? e)); }
  },
  click() { mind.click(); wake(); }, hold(x, y) { mind.hold(x, y); wake(); }, drop() { mind.drop(); wake(); }, others(list) { mind.others = list; },
  sleep(on) { asleep = on; last = performance.now(); Object.assign(count, { n: 0, ms: 0, most: 0, from: last }); if (on) clearTimeout(timer); else next(); },
  mind,
};
phone.here();
