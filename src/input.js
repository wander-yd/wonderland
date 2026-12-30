// 讀鍵盤、滑鼠和觸控。
// Keyboard and mouse, plus two thumbs on a touch screen. Which key is which: keys.js.
import { KEYS, keyOf } from './keys.js';

export function createInput(el, camera, stick) {
  const down = new Set(), pointers = new Map();
  const input = { held: 0, stick: [0, 0], run: false, used: false, still: false, calm: false, flying: false, grab: null };                        // still: nobody walks, every finger turns the view. calm: the same for fingers, keys still walk. flying: Lumo in the air, where Shift goes down and ahead twice goes faster. grab: { down(x, y, e), move(x, y), up() }, somebody who may take a press for themselves (src/life/petting.js); then it neither walks nor turns the view
  // sinks: the Shift that is down was pressed in the air, so it never makes him run when he lands, and one from running doesn't pull him down when he takes off.
  const AGAIN = 300; let sinks = false, dash = false, ahead = -AGAIN;             // AGAIN: milliseconds between two taps
  const typing = e => e.ctrlKey || e.metaKey || e.altKey;
  addEventListener('keydown', e => {
    if (typing(e)) return; const key = keyOf(e);
    if (key === 'run' && !e.repeat) sinks = input.flying;
    if (key === 'ahead' && !e.repeat) { dash = e.timeStamp - ahead < AGAIN; ahead = e.timeStamp; }
    if (e.code !== 'Space' || !e.target.closest?.('button,input')) down.add(e.code); input.used = true;
    if (/^(Arrow|Space)/.test(e.code) && !e.target.closest?.('button,input')) e.preventDefault();
  });
  addEventListener('keyup', e => down.delete(e.code));
  const release = () => { down.clear(); input.held = 0; for (const id of [...pointers.keys()]) end({ pointerId: id }); };
  addEventListener('blur', release);
  document.addEventListener('visibilitychange', () => { if (document.hidden) release(); });

  const looking = () => [...pointers.values()].filter(p => !p.walk && !p.grab);
  el.addEventListener('pointerdown', e => {
    el.focus({ preventScroll: true });
    try { el.setPointerCapture(e.pointerId); } catch {}
    if (input.grab?.down(e.clientX, e.clientY, e)) { pointers.set(e.pointerId, { grab: true }); input.used = true; return; }
    // The first finger on the left walks. Any other finger looks, and two of those pinch.
    const walk = !input.still && !input.calm && e.pointerType !== 'mouse' && e.clientX < innerWidth * 0.45 && ![...pointers.values()].some(p => p.walk);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY, walk });
    if (walk) { stick.style.cssText = `left:${e.clientX}px;top:${e.clientY}px;opacity:1`; input.used = true; }
  });
  el.addEventListener('pointermove', e => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    if (p.grab) input.grab.move(e.clientX, e.clientY);
    else if (p.walk) {
      const dx = e.clientX - p.ox, dy = e.clientY - p.oy, d = Math.hypot(dx, dy) || 1, s = Math.min(1, d / 50);
      input.stick = [dx / d * s, dy / d * s]; input.run = d > 85; stick.classList.toggle('run', input.run);
      stick.firstElementChild.style.transform = `translate(${dx / d * s * 34}px,${dy / d * s * 34}px)`;
    } else if (looking().length > 1) {
      const [a, b] = looking(), gap = () => Math.hypot(a.x - b.x, a.y - b.y), was = gap();
      p.x = e.clientX; p.y = e.clientY; camera.zoomBy((was - gap()) * 0.02);
    } else camera.look((e.clientX - p.x) * 0.005, (e.clientY - p.y) * 0.004);
    p.x = e.clientX; p.y = e.clientY;
  });
  const end = e => {
    if (pointers.get(e.pointerId)?.walk) { input.stick = [0, 0]; input.run = false; stick.classList.remove('run'); stick.style.opacity = 0; stick.firstElementChild.style.transform = ''; }
    if (pointers.get(e.pointerId)?.grab) input.grab.up();
    pointers.delete(e.pointerId);
  };
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, end);
  el.addEventListener('wheel', e => { e.preventDefault(); camera.zoomBy(Math.sign(e.deltaY) * 0.4); }, { passive: false });

  // Direction to walk in, turned to match the camera. rise: up or down, for Lumo; held: the same from a button on the screen.
  input.read = dt => {
    const on = name => KEYS[name].some(c => down.has(c)) ? 1 : 0;
    camera.look((on('turnRight') - on('turnLeft')) * dt * 2, 0);
    let x = on('right') - on('left') + input.stick[0];
    let z = on('back') - on('ahead') + input.stick[1];
    if (input.still) x = z = 0;
    const n = Math.max(1, Math.hypot(x, z)), s = Math.sin(camera.yaw), c = Math.cos(camera.yaw);
    x /= n; z /= n;
    return { x: x * c + z * s, z: z * c - x * s, run: !!on('run') && !sinks || input.flying && dash && !!on('ahead') || input.run, rise: input.still ? 0 : Math.sign(input.held + on('jump') - (on('crouch') || input.flying && sinks && on('run'))) };
  };
  return input;
}
