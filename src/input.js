// 讀鍵盤、滑鼠和觸控。
// Keyboard and mouse, plus two thumbs on a touch screen. Which key is which: keys.js.
import { codesOf, keyOf, chord } from './keys.js';

// 可以改：手指要滑多遠（畫面上的點）才開始走。改大了，更不會誤觸，但起步慢一點。
const SLACK = 14;
export function createInput(el, camera, stick) {
  const down = new Set(), pointers = new Map();
  // pad, padRuns: the left stick of a gamepad, right and back from -1 to 1, and whether it runs (src/gamepad.js).
  const input = { held: 0, stick: [0, 0], run: false, pad: [0, 0], padRuns: false, used: false, still: false, calm: false, flying: false, grab: null, tried: null };                        // still: nobody walks, every finger turns the view. calm: the same for fingers, keys still walk. stays: the same again while you are at something in one place (main.js says when), so that a hand on the screen doesn't end it; its button does. tried(): somebody drags a finger to walk meanwhile. flying: Lumo in the air, where Shift goes down and ahead twice goes faster. grab: { down(x, y, e), move(x, y, e), up(e) }, somebody who may take a press for themselves (src/life/petting.js); then it neither walks nor turns the view
  // A finger that walks already when it begins stops walking there and then, or you would be off again at once.
  let stays = false; Object.defineProperty(input, 'stays', { get: () => stays, set(on) { if (on && !stays) for (const p of pointers.values()) if (p.walk) { halt(); p.walk = false; } stays = on; } });
  const halt = () => { input.stick = [0, 0]; input.run = false; stick.classList.remove('run'); stick.style.opacity = 0; stick.firstElementChild.style.transform = ''; };
  // sinks: the Shift that is down was pressed in the air, so it never makes him run when he lands, and one from running doesn't pull him down when he takes off.
  const AGAIN = 300; let sinks = false, dash = false, ahead = -AGAIN;             // AGAIN: milliseconds between two taps
  input.on = name => codesOf(name).some(c => down.has(c));                  // whether a key is held down now
  addEventListener('keydown', e => {
    if (chord(e)) return; const key = keyOf(e);
    if (key === 'run' && !e.repeat) sinks = input.flying;
    if (key === 'ahead' && !e.repeat) { dash = e.timeStamp - ahead < AGAIN; ahead = e.timeStamp; }
    if (e.code !== 'Space' || !e.target.closest?.('button,input')) down.add(e.code); input.used = true;
    if ((e.ctrlKey || /^(Arrow|Space)/.test(e.code)) && !e.target.closest?.('button,input')) e.preventDefault();
  });
  addEventListener('keyup', e => down.delete(e.code));
  const release = () => { down.clear(); input.held = 0; for (const id of [...pointers.keys()]) end({ pointerId: id }); };
  addEventListener('blur', release);
  // Whoever crouches with Ctrl and walks with W asks the browser to close the page, and no page can refuse that. So it asks first.
  addEventListener('beforeunload', e => { if ([...down].some(c => /^Control/.test(c))) { e.preventDefault(); e.returnValue = true; } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) release(); });

  const looking = () => [...pointers.values()].filter(p => !p.walk && !p.grab);
  el.addEventListener('pointerdown', e => {
    el.focus({ preventScroll: true });
    try { el.setPointerCapture(e.pointerId); } catch {}
    if (input.grab?.down(e.clientX, e.clientY, e)) { pointers.set(e.pointerId, { grab: true }); input.used = true; return; }
    // The first finger on the left walks. Any other finger looks, and two of those pinch.
    const left = !input.still && !input.calm && e.pointerType !== 'mouse' && e.clientX < innerWidth * 0.45 && ![...pointers.values()].some(p => p.walk), walk = left && !stays;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY, walk, tries: left && stays });
    if (walk) stick.style.cssText = `left:${e.clientX}px;top:${e.clientY}px;opacity:0`;      // seen once the finger really goes somewhere
  });
  el.addEventListener('pointermove', e => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    if (p.tries && Math.hypot(e.clientX - p.ox, e.clientY - p.oy) > SLACK * 3) { p.tries = false; input.tried?.(); }
    if (p.grab) input.grab.move(e.clientX, e.clientY, e);
    else if (p.walk) {
      const dx = e.clientX - p.ox, dy = e.clientY - p.oy, d = Math.hypot(dx, dy) || 1; if (!p.goes && d < SLACK) return; if (!p.goes) { p.goes = input.used = true; stick.style.opacity = 1; }
      const s = Math.max(0, Math.min(1, (d - SLACK / 2) / (50 - SLACK / 2)));
      input.stick = [dx / d * s, dy / d * s]; input.run = d > 85; stick.classList.toggle('run', input.run);
      stick.firstElementChild.style.transform = `translate(${dx / d * s * 34}px,${dy / d * s * 34}px)`;
    } else if (looking().length > 1) {
      const [a, b] = looking(), gap = () => Math.hypot(a.x - b.x, a.y - b.y), was = gap();
      p.x = e.clientX; p.y = e.clientY; camera.zoomBy((was - gap()) * 0.012, [(a.x + b.x) / 2, (a.y + b.y) / 2]);
    } else camera.look((e.clientX - p.x) * 0.005, (e.clientY - p.y) * 0.004);
    p.x = e.clientX; p.y = e.clientY;
  });
  const end = e => {
    if (pointers.get(e.pointerId)?.walk) halt();
    if (pointers.get(e.pointerId)?.grab) input.grab.up(e);
    pointers.delete(e.pointerId);
  };
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, end);
  // To Chrome a quick stroke over the picture is still a throw that goes on by itself, and it takes the next tap, on whatever button, only to stop that. Not here.
  el.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  // A notch of a wheel is about 100 pixels, or 3 lines. A touchpad sends many small steps instead, and a pinch on it comes with ctrlKey and smaller still.
  el.addEventListener('wheel', e => { e.preventDefault(); const by = e.deltaY * (e.deltaMode ? 33 : e.ctrlKey ? 4 : 1) / 100; camera.zoomBy(Math.max(-1, Math.min(1, by)) * 0.4, [e.clientX, e.clientY]); }, { passive: false });

  // Direction to walk in, turned to match the camera. rise: up or down, for Lumo; held: the same from a button on the screen.
  input.read = dt => {
    const on = name => input.on(name) ? 1 : 0;
    camera.look((on('turnRight') - on('turnLeft')) * dt * 2, 0);
    let x = on('right') - on('left') + input.stick[0] + input.pad[0];
    let z = on('back') - on('ahead') + input.stick[1] + input.pad[1];
    if (input.still) x = z = 0;
    const n = Math.max(1, Math.hypot(x, z)), s = Math.sin(camera.yaw), c = Math.cos(camera.yaw);
    x /= n; z /= n;
    return { x: x * c + z * s, z: z * c - x * s, run: !!on('run') && !sinks || input.flying && dash && !!on('ahead') || input.run || input.padRuns, rise: input.still ? 0 : Math.sign(input.held + on('jump') - (on('crouch') || input.flying && sinks && on('run'))) };
  };
  return input;
}
