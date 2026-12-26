// Who is who: small names over the heads, and one setting for them and for the faces on the floor plan, in three steps like the nameplates of VRChat.
//   names    a name over everybody in sight, and beside each face on the plan
//   icons    faces on the plan only; a name comes over a head when you are close or the mouse is on them
//   hidden   neither names nor faces
// A name gets fainter with the distance, and never shows through walls, doors or big furniture. The numbers to change are the ones just below.
import { t } from './words.js';
import { hides } from './mirror.js';

const KEY = 'wonderland:names', NEAR = 2.2, FADE = [6, 11], SIZE = [13, 10.5], OVER = 0.36, EVERY = 0.12;      // metres: how close is close, from where to where a name fades; its size in pixels, close and far; how far over the head bone it floats; seconds between two looks round the corner
export const NAMES = [['names', '名字'], ['icons', '圖示'], ['hidden', '隱藏']];

// box: the element the names go in. people(): [{ id, zh, x, y, z }], everybody but you. head(id, v): where their head is, or null. off(): true while nothing may lie on the picture.
export function createNames({ box, view, lens, world, player, people, head, off = () => false }) {
  let mode = 'icons', mouse = null, since = EVERY; const tags = new Map(), at = new Map(), v = lens.position.clone(), rows = [];
  try { const m = localStorage.getItem(KEY); if (NAMES.some(([id]) => id === m)) mode = m; } catch { /* storage is off */ }
  view.addEventListener('pointermove', e => { mouse = e.pointerType === 'mouse' && !e.buttons ? { x: e.clientX, y: e.clientY } : null; }); view.addEventListener('pointerleave', () => { mouse = null; });
  const tag = id => { let e = tags.get(id); if (!e) { e = document.createElement('span'); e.style.opacity = 0; box.append(e); tags.set(id, e); at.set(id, { seen: false, show: 0 }); } return e; };
  // The mouse is on somebody: between their head and their feet, and not further to the side than a body is wide.
  const pointed = (p, x, y, high, d) => { if (!mouse) return false; const tall = high / (2 * Math.tan(lens.fov * Math.PI / 360) * d); return Math.abs(mouse.x - x) < 0.3 * tall + 6 && mouse.y > y - 10 && mouse.y < y + (p.id === 'lumo' ? 0.7 : 1.9) * tall; };

  const names = {
    get mode() { return mode; },
    choose(m) { mode = m; try { localStorage.setItem(KEY, m); } catch { /* storage is off */ } },
    next() { names.choose(NAMES[(NAMES.findIndex(([id]) => id === mode) + 1) % NAMES.length][0]); return NAMES.find(([id]) => id === mode)[1]; },
    // Once a picture, when the camera and everybody stand where they are.
    step(dt) {
      const none = mode === 'hidden' || off(), wide = box.clientWidth, high = box.clientHeight, eye = lens.position; since += dt; const check = since >= EVERY; if (check) since = 0; rows.length = 0;
      for (const p of none ? [] : people()) {
        const e = tag(p.id), a = at.get(p.id), h = head(p.id, v); a.want = false; if (!h) continue;
        h.y += p.id === 'lumo' ? 0.42 : OVER; const d = h.distanceTo(eye), to = [h.x, h.y, h.z]; if (d > FADE[1]) continue; h.project(lens); if (h.z > 1 || Math.abs(h.x) > 1.05 || Math.abs(h.y) > 1.05) continue;
        const x = (h.x + 1) / 2 * wide, y = (1 - h.y) / 2 * high; if (check || !a.show) a.seen = !hides(world.camBlocks, eye.toArray(), to);
        a.want = a.seen && (mode === 'names' || Math.hypot(p.x - player.x, p.z - player.z) < NEAR && Math.abs(p.y - player.y) < 1.6 || pointed(p, x, y, high, d)); a.d = d; a.x = x; a.y = y;
        const text = t(p.zh); if (e.textContent !== text) e.textContent = text; if (a.want || a.show) rows.push(a), a.e = e;
      }
      // Two names never lie on each other: the one further away goes up.
      rows.sort((p, q) => p.d - q.d); rows.forEach((a, i) => { for (let j = 0; j < i; j++) { const b = rows[j]; if (Math.abs(a.x - b.x) < 58 && Math.abs(a.y - b.y) < 19) a.y = b.y - 19; } });
      for (const [id, e] of tags) {
        const a = at.get(id), on = !none && a.want; a.show = off() ? 0 : Math.max(0, Math.min(1, a.show + (on ? dt : -dt) / 0.2)); if (!on) { e.style.opacity = a.show && !none ? a.show * (a.full ?? 1) : 0; if (none) a.show = 0; continue; }
        const far = Math.max(0, Math.min(1, (a.d - FADE[0]) / (FADE[1] - FADE[0]))); a.full = 1 - far; e.style.opacity = (a.show * a.full).toFixed(2); e.style.fontSize = `${(SIZE[0] + (SIZE[1] - SIZE[0]) * Math.min(1, a.d / FADE[1])).toFixed(1)}px`; e.style.transform = `translate(${a.x.toFixed(1)}px,${a.y.toFixed(1)}px) translate(-50%,-100%)`;
      }
    },
  };
  return names;
}
