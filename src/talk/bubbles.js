// 頭上的對話泡泡。
// What somebody has just said, over their head for a few seconds. It goes where they go, never shows through a wall, and two never lie on each other.
import { hides } from '../mirror.js';
import { clamp } from '../maths.js';

// 可以改：STAYS 是泡泡至少留幾秒，EACH 是每多一個字多留幾秒，MOST 是最多幾秒，FAR 是幾公尺以外看不到，OVER 是離頭多高（公尺）。
const STAYS = 3, EACH = 0.18, MOST = 14, FAR = 16, OVER = 0.36, EVERY = 0.12, GAP = 6;
export const secondsFor = text => Math.min(MOST, STAYS + [...text].length * EACH);

// name: who it is, small over the words, since two may stand behind each other. box: the element they go in. head(id, v): where their head is, or null. ring(id): the colour of their edge. off(): true while nothing may lie on the picture. over(): as in names.js.
export function createBubbles({ box, lens, world, head, ring, off = () => false, over = () => null }) {
  const all = new Map(), v = lens.position.clone(); let since = 0;
  return {
    say({ who, name, text }) {
      let b = all.get(who); if (!b) { const e = document.createElement('p'); box.append(e); all.set(who, b = { e, show: 0 }); }
      const n = document.createElement('b'); n.textContent = name; n.style.color = ring(who); b.e.replaceChildren(n, text); b.e.style.borderColor = ring(who); b.left = secondsFor(text); b.w = b.e.offsetWidth; b.h = b.e.offsetHeight; b.seen = null;
    },
    hush() { for (const b of all.values()) b.e.remove(); all.clear(); },
    // Once a picture, when the camera and everybody stand where they are.
    step(dt) {
      if (!all.size) return; const none = off(), wide = box.clientWidth, high = box.clientHeight, rows = []; since += dt; const check = since >= EVERY; if (check) since = 0;
      for (const [id, b] of all) {
        b.left -= dt; const h = !none && b.left > 0 && head(id, v); b.on = false;
        if (h) {
          h.y += OVER; const d = h.distanceTo(lens.position), to = [h.x, h.y, h.z]; if (check || b.seen === null) { const from = over(), at = from ? from(...to) : lens.position.toArray(); b.seen = (from || d < FAR) && !!at && !hides(world.camBlocks, at, to); } h.project(lens);
          if (b.seen && h.z < 1 && Math.abs(h.x) < 1.05 && h.y > -1.05 && h.y < 1.6) { b.on = true; b.d = d; b.x = clamp((h.x + 1) / 2 * wide, b.w / 2 + 8, Math.max(b.w / 2 + 8, wide - b.w / 2 - 8)); b.y = Math.max(b.h + 8, (1 - h.y) / 2 * high - 20); rows.push(b); }      // 20: over the name
        }
        b.show = clamp(b.show + (b.on ? dt : -dt) / 0.2); b.e.style.opacity = none ? 0 : b.show.toFixed(2); if (b.left < -0.5) { b.e.remove(); all.delete(id); }
      }
      // The closer one stays where it is, the other goes above it, or under it at the top of the picture.
      rows.sort((p, q) => p.d - q.d).forEach((b, i) => {
        const near = rows.slice(0, i).filter(a => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + GAP), hit = () => near.find(a => b.y > a.y - a.h - GAP && b.y - b.h < a.y + GAP); let up = true;
        for (let n = 0, a; n < 12 && (a = hit()); n++) { if (up && a.y - a.h - GAP - b.h < 8) up = false; b.y = up ? a.y - a.h - GAP : a.y + b.h + GAP; }
      });
      for (const b of rows) b.e.style.transform = `translate(${(b.x - b.w / 2).toFixed(1)}px,${(b.y - b.h).toFixed(1)}px)`;
    },
  };
}
