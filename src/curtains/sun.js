// 拉上窗簾時，把從那裏照進來的太陽擋住。
// Keeps out the sun behind curtains that are drawn. The daylight on every corner of the house is worked out ahead of time (tools/day.mjs);
// here each corner whose ray to the sun goes through such curtains is found once, with the place where it does, and is dark while cloth hangs there.
//
//   const blinds = createBlinds()
//   blinds.join(c), blinds.leave(c)            a pair of curtains, a line as in cloth.js
//   blinds.add(group), blinds.drop(group)      shapes that have just got their daylight, or are gone
//   blinds.set(c, spans)                       spans: where cloth hangs, [from, to] along the wall each
//   blinds.step()                              once a picture; what changed is sent to the graphics chip here
import { SUNS } from '../sky/sun.js';
import { floorOf, isX } from './cloth.js';

const WAYS = Object.values(SUNS), EDGE = 0.12;                        // metres over which the edge of the shadow is soft
// Where along the curtains the ray from a corner to the sun goes through them, or null when it goes past.
export function through(c, p, sun) {
  const [u, v] = isX(c) ? [0, 2] : [2, 0], t = (c.at - p[v]) / sun[v]; if (!(t > 0.02)) return null;
  const X = p[u] + sun[u] * t, Y = p[1] + sun[1] * t - floorOf(c); return X > c.x[0] && X < c.x[1] && Y > c.y[0] && Y < c.y[1] ? X : null;
}

export function createBlinds() {
  const groups = new Map(), lines = new Map(), late = new Set();     // groups: for each the corners behind each pair. lines: { c, spans }
  // The corners behind c, by their byte in `day`, where their ray crosses, and how bright they are.
  function find(group, c) {
    const out = []; group.updateWorldMatrix(true, true); const m = group.matrixWorld.elements;
    for (const mesh of group.children) {
      const day = mesh.geometry?.attributes.day, pos = mesh.geometry?.attributes.position?.array; if (!day || !pos) continue; const at = [], x = [], full = [], p = [0, 0, 0];
      for (let i = 0, n = day.count; i < n; i++) for (let k = 0; k < WAYS.length; k++) { const v = day.array[i * 4 + 1 + k]; if (!v) continue; for (let j = 0; j < 3; j++) p[j] = pos[i * 3 + j] + m[12 + j]; const X = through(c, p, WAYS[k]); if (X !== null) { at.push(i * 4 + 1 + k); x.push(X); full.push(v); } }
      if (at.length) out.push({ c: c.id, day, at, x, full });
    }
    return out;
  }
  const shade = (o, cloth = lines.get(o.c)?.spans ?? []) => {
    let changed = false;
    for (let i = 0; i < o.at.length; i++) { let open = 1; for (const [a, b] of cloth) open = Math.min(open, Math.max(0, Math.min(1, Math.max(a - o.x[i], o.x[i] - b) / EDGE))); const v = Math.round(o.full[i] * open); if (o.day.array[o.at[i]] !== v) { o.day.array[o.at[i]] = v; changed = true; } }
    if (changed) o.day.needsUpdate = true;
  };
  return {
    join(c) { lines.set(c.id, { c, spans: [] }); for (const [group, list] of groups) list.push(...find(group, c)); },
    leave(c) { lines.delete(c.id); for (const [group, list] of groups) groups.set(group, list.filter(o => o.c !== c.id || (shade(o, []), false))); },
    add(group) { const list = [...lines.values()].flatMap(({ c }) => find(group, c)); groups.set(group, list); for (const o of list) shade(o); }, drop(group) { groups.delete(group); },
    set(c, spans) { const l = lines.get(c.id); if (l) { l.spans = spans; late.add(c.id); } },
    step() { if (!late.size) return; for (const list of groups.values()) for (const o of list) if (late.has(o.c)) shade(o); late.clear(); },
  };
}
