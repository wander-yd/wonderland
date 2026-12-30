// 手機桌面上的角色：自己決定什麼時候畫，再告訴 Android 程式窗口該放在哪裏。
// One character over the other apps of a phone. Android shows this page itself in a small see-through window (apps/android/java/…/DeskPet.java), so no pixels are copied, as Windows needs.
//
// Android calls: desk.screen({ left, right, floor, scale, at }), desk.click(), desk.hold(x, y), desk.drop(), desk.sleep(on), desk.others([x, …])
// The page calls: phone.ready(w, h), phone.place(x, y, cut), phone.failed(why), phone.cost(pictures a second, milliseconds for one, the longest)      in pixels of the screen; cut: how much of the top of the picture is empty
import { createPet } from './pet.js';
import { createMind } from './mind.js';

// 可以改：窗口有多寬多高（公尺）。越小，擋住下面 app 的地方越少，但是動作大的時候會被切掉。LOW 是坐着時多高。
const WIDE = 1.3, TALL = 1.85, LOW = 1.15;
const { phone } = globalThis, mind = createMind(), canvas = document.querySelector('canvas');
let pet = null, making = false, asleep = false, timer = 0, last = 0, told = '', cut = 0, scale = 1;
const count = { n: 0, ms: 0, most: 0, from: 0 };

function next() { clearTimeout(timer); if (!asleep && pet) timer = setTimeout(tick, mind.wait); }
function tick() {
  const now = performance.now(), dt = Math.min(0.5, (now - last) / 1000); last = now;
  pet.step(dt); pet.draw();
  const down = mind.doing === 'sit' || mind.doing === 'doze'; cut += ((down ? Math.round((TALL - LOW) * scale) : 0) - cut) * (down ? Math.min(1, dt * 2) : 1); if (down && cut > (TALL - LOW) * scale - 2) cut = Math.round((TALL - LOW) * scale);      // sits first, then the window follows; up at once
  const [x, y] = pet.corner(), at = `${x} ${y} ${Math.round(cut)}`; if (at !== told) { told = at; phone.place(x, y, Math.round(cut)); }
  const ms = performance.now() - now; count.n++; count.ms += ms; count.most = Math.max(count.most, ms);
  if (now - count.from > 10000) { phone.cost(count.n / (now - count.from) * 1000, count.ms / count.n, count.most); Object.assign(count, { n: 0, ms: 0, most: 0, from: now }); }
  next();
}
const wake = () => { if (pet && !asleep) { clearTimeout(timer); timer = setTimeout(tick, 0); } };

globalThis.desk = {
  async screen(area) {
    mind.screen(area); wake(); if (making) return; making = true; scale = area.scale;
    try {
      pet = await createPet({ canvas, scale, mind, wide: WIDE, tall: TALL }); canvas.style.width = pet.w / devicePixelRatio + 'px'; canvas.style.height = pet.h / devicePixelRatio + 'px';
      canvas.addEventListener('webglcontextlost', () => { asleep = true; }); canvas.addEventListener('webglcontextrestored', () => location.reload());
      await pet.warm(); phone.ready(pet.w, pet.h); last = count.from = performance.now(); next();
    } catch (e) { phone.failed(String(e?.message ?? e)); }
  },
  click() { mind.click(); wake(); }, hold(x, y) { mind.hold(x, y); wake(); }, drop() { mind.drop(); wake(); }, others(list) { mind.others = list; },
  sleep(on) { asleep = on; last = performance.now(); Object.assign(count, { n: 0, ms: 0, most: 0, from: last }); if (on) clearTimeout(timer); else next(); },
  mind,
};
phone.here();
