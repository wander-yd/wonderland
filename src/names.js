// 頭上的名字，和小地圖上要不要顯示大家。
// Who is who: two settings that have nothing to do with each other.
//   heads    small names over the heads: always, near (you are close, or the mouse is on them), never
//   plan     everybody else on the floor plan (map.js): faces with names, faces only, nobody
// A name gets fainter with the distance, and never shows through walls, doors or big furniture. The numbers to change are the ones just below.
import { t } from './words.js';
import { hides } from './mirror.js';
import { choice } from './kept.js';

// 可以改：NEAR 是「走近時」有多近；FADE 是名字從幾公尺開始變淡、到幾公尺看不見；SIZE 是名字近看和遠看的字體大小；OVER 是浮在頭上多高。
const NEAR = 2.2, FADE = [6, 11], SIZE = [13, 10.5], OVER = 0.36, EVERY = 0.12;      // metres: how close is close, from where to where a name fades; its size in pixels, close and far; how far over the head bone it floats; seconds between two looks round the corner
export const HEADS = [['always', '一直'], ['near', '走近時'], ['never', '不顯示']], SHOWN = [['names', '小圓臉和名字'], ['faces', '小圓臉'], ['nobody', '不顯示']];
// box: the element the names go in. people(): [{ id, zh, x, y, z }], everybody but you. head(id, v): where their head is, or null. off(): true while nothing may lie on the picture. over(): while you look on from outside (src/observe), a function that says from where a point can be seen, or null; then everybody in sight has their name, however far.
export function createNames({ box, view, lens, world, player, people, head, off = () => false, over = () => null }) {
  const ids = list => list.map(([id]) => id), heads = choice('heads', ids(HEADS), 'near'), plan = choice('faces', ids(SHOWN), 'faces', undefined, 'plan'); let mouse = null, since = EVERY; const tags = new Map(), at = new Map(), v = lens.position.clone(), rows = [];
  view.addEventListener('pointermove', e => { mouse = e.pointerType === 'mouse' && !e.buttons ? { x: e.clientX, y: e.clientY } : null; }); view.addEventListener('pointerleave', () => { mouse = null; });
  const tag = id => { let e = tags.get(id); if (!e) { e = document.createElement('span'); e.style.opacity = 0; box.append(e); tags.set(id, e); at.set(id, { seen: false, show: 0 }); } return e; };
  // The mouse is on somebody: between their head and their feet, and not further to the side than a body is wide.
  const pointed = (p, x, y, high, d) => { if (!mouse) return false; const tall = high / (2 * Math.tan(lens.fov * Math.PI / 360) * d); return Math.abs(mouse.x - x) < 0.3 * tall + 6 && mouse.y > y - 10 && mouse.y < y + (p.id === 'lumo' ? 0.7 : 1.9) * tall; };

  const names = {
    heads, plan,
    // The next choice for the names over the heads. Returns its word.
    next() { const [id, zh] = HEADS[(HEADS.findIndex(([id]) => id === heads.now) + 1) % HEADS.length]; heads.choose(id); return zh; },
    // Once a picture, when the camera and everybody stand where they are.
    step(dt) {
      const none = heads.now === 'never' || off(), wide = box.clientWidth, high = box.clientHeight, eye = lens.position; since += dt; const check = since >= EVERY, from = over(); if (check) since = 0; rows.length = 0;
      for (const p of none ? [] : people()) {
        const e = tag(p.id), a = at.get(p.id), h = head(p.id, v); a.want = false; if (!h) continue;
        h.y += p.id === 'lumo' ? 0.42 : OVER; const d = h.distanceTo(eye), to = [h.x, h.y, h.z]; if (d > FADE[1] && !from) continue; h.project(lens); if (h.z > 1 || Math.abs(h.x) > 1.05 || Math.abs(h.y) > 1.05) continue;
        const x = (h.x + 1) / 2 * wide, y = (1 - h.y) / 2 * high; if (check || !a.show) { const at = from ? from(...to) : eye.toArray(); a.seen = !!at && !hides(world.camBlocks, at, to); }
        a.want = a.seen && (heads.now === 'always' || !!from || Math.hypot(p.x - player.x, p.z - player.z) < NEAR && Math.abs(p.y - player.y) < 1.6 || pointed(p, x, y, high, d)); a.d = d; a.x = x; a.y = y;
        const text = t(p.zh); if (e.textContent !== text) e.textContent = text; if (a.want || a.show) rows.push(a), a.e = e;
      }
      // Two names never lie on each other: the one further away goes up.
      rows.sort((p, q) => p.d - q.d); rows.forEach((a, i) => { for (let j = 0; j < i; j++) { const b = rows[j]; if (Math.abs(a.x - b.x) < 58 && Math.abs(a.y - b.y) < 19) a.y = b.y - 19; } });
      for (const [id, e] of tags) {
        const a = at.get(id), on = !none && a.want; a.show = off() ? 0 : Math.max(0, Math.min(1, a.show + (on ? dt : -dt) / 0.2)); if (!on) { e.style.opacity = a.show && !none ? a.show * (a.full ?? 1) : 0; if (none) a.show = 0; continue; }
        const far = from ? 0 : Math.max(0, Math.min(1, (a.d - FADE[0]) / (FADE[1] - FADE[0]))); a.full = 1 - far; e.style.opacity = (a.show * a.full).toFixed(2); e.style.fontSize = `${(SIZE[0] + (SIZE[1] - SIZE[0]) * Math.min(1, a.d / FADE[1])).toFixed(1)}px`; e.style.transform = `translate(${a.x.toFixed(1)}px,${a.y.toFixed(1)}px) translate(-50%,-100%)`;
      }
    },
  };
  return names;
}
