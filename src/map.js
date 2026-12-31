// 右上角的小地圖。
// The small floor plan in the corner: the house from above as it stands now (above.js), its walls from the layout, with you as an arrow and a small round face for everybody else.
// Whoever is on the other floor is fainter, with a mark that points up or down. Pointing at a face, or a tap on it, says who it is and what they do.
import * as L from './layout.js';
import { t } from './words.js';
import { floorOf } from './land.js';
import { EVERYBODY, pictureOf } from './people/all.js';

const EVERY = 50, STAYS = 4000;      // milliseconds between two drawings, and how long a tapped name stays

// Where the faces go so that none hides another, or your arrow. All in the units of the plan. list: { x, z, far }: far ones give way.
export function spread(list, you, r) {
  const push = (a, b, least, share) => { let dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz); if (d >= least) return; if (d < 0.01) { dx = 1; dz = 0; d = 1; least += 1; } const k = (least - d) / d; a.x += dx * k * share; a.z += dz * k * share; b.x -= dx * k * (1 - share); b.z -= dz * k * (1 - share); };
  for (let n = 0; n < 6; n++) { for (let i = 0; i < list.length; i++) { for (let j = 0; j < i; j++) { const a = list[i], b = list[j]; push(a, b, r * 1.75, a.far === b.far ? 0.5 : a.far ? 1 : 0); } push(list[i], { ...you }, r + 5, 1); } }
  return list;
}

// above: what gives the pictures of the house from above, for the piece of ground AREA (above.js); without it, or until it is ready, the rooms are plain colours.
// label: the element for the name. people: () => [{ id, zh, x, y, z, doing }], everybody but you (life.everyone). named: whether their names are written beside the faces (names.js).
// yard(canvas, pad, k): the plan of the outside, if there is one (src/outdoors/plan.js). It is shown while you are out there.
const S = 10, PAD = 8, k = 2;      // the plan: units for a metre, the margin, and points of the canvas for a unit
export const AREA = [-PAD / S, -PAD / S, 18 + PAD / S, 12 + PAD / S], FINE = S * k * 2;
export function createMap(canvas, { above = null, label = null, people = () => [], named = () => false, yard = null } = {}) {
  const c = canvas.getContext('2d'), plans = [];
  canvas.width = (18 * S + PAD * 2) * k; canvas.height = (12 * S + PAD * 2) * k;
  // pic: a floor from above, or null.
  function draw(f, pic) {
    const o = document.createElement('canvas'); o.width = canvas.width; o.height = canvas.height;
    const g = o.getContext('2d'); g.scale(k, k); g.translate(PAD, PAD);
    if (pic) { const p = document.createElement('canvas'); p.width = pic.w; p.height = pic.h; p.getContext('2d').putImageData(new ImageData(pic.data, pic.w, pic.h), 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(p, -PAD, -PAD, 18 * S + PAD * 2, 12 * S + PAD * 2); }
    else for (const r of [...L.rooms].reverse()) if (r.f === f && !r.open) {
      g.fillStyle = '#' + r.tint.toString(16).padStart(6, '0'); const [x, z, w, d] = r.r; g.fillRect(x * S, z * S, w * S, d * S);
    }
    g.strokeStyle = '#3c3833'; g.lineCap = 'square';
    for (const w of L.walls) if (w.f === f) {
      const ax = w.a[1] === w.b[1]; let at = ax ? w.a[0] : w.a[1]; const end = ax ? w.b[0] : w.b[1], fix = ax ? w.a[1] : w.a[0];
      g.lineWidth = w.t > 0.2 ? 2.2 : 1.4;
      const seg = (p, q) => { g.beginPath(); ax ? (g.moveTo(p * S, fix * S), g.lineTo(q * S, fix * S)) : (g.moveTo(fix * S, p * S), g.lineTo(fix * S, q * S)); g.stroke(); };
      for (const [m, s] of w.doors ?? []) { seg(at, m - s / 2); at = m + s / 2; }
      seg(at, end);
    }
    g.lineWidth = 1; g.strokeStyle = '#8c7f70';
    for (const r of L.rails) if (r.f === f) { g.beginPath(); g.moveTo(r.a[0] * S, r.a[1] * S); g.lineTo(r.b[0] * S, r.b[1] * S); g.stroke(); }
    g.fillStyle = '#6f6a64'; { const [x, z, w, d] = L.chimney.r; g.fillRect(x * S, z * S, w * S, d * S); }
    plans[f] = o;
  }
  const out = yard?.(canvas, PAD, k);
  let pictures = null; draw(0); draw(1);

  // The faces, cut out once.
  const D = 64, faces = {};
  function face(id) {
    if (faces[id]) return faces[id]; const f = EVERYBODY.find(p => p.id === id)?.face, o = faces[id] = document.createElement('canvas'), g = o.getContext('2d'); o.width = o.height = D; o.ring = f?.ring ?? '#5b6b62'; g.fillStyle = '#efe7da'; g.beginPath(); g.arc(D / 2, D / 2, D / 2, 0, 7); g.fill(); if (!f) return o;
    const { x, y, r: half } = f, pic = new Image(); pic.onload = () => { g.clip(); g.drawImage(pic, x - half, y - half, half * 2, half * 2, 0, 0, D, D); was = ''; }; pic.src = pictureOf(id); return o;
  }
  let was = '', at = 0, shown = [], over = null, tapped = null, until = 0, r = 9;
  // Whose face is there on the page.
  const find = e => { const b = canvas.getBoundingClientRect(), u = canvas.width / k / b.width, x = (e.clientX - b.left) * u - PAD, z = (e.clientY - b.top) * u - PAD, near = r + (e.pointerType === 'mouse' ? 1 : 5) * u; let best = null, d = near; for (const q of shown) { const far = Math.hypot(q.x - x, q.z - z); if (far < d) { d = far; best = q.id; } } return best; };
  if (label) {
    canvas.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') over = find(e); }); canvas.addEventListener('pointerleave', () => { over = null; });
    canvas.addEventListener('click', e => { const id = find(e); if (!id) return; e.stopPropagation(); tapped = id; until = performance.now() + STAYS; });      // anywhere else, the click folds the plan
  }
  function name(now) {
    if (now > until) tapped = null; const id = over ?? tapped, q = !canvas.hidden && shown.find(q => q.id === id); label.hidden = !q; if (!q) return null;
    const text = t('{name}・{what}', { name: t(q.zh), what: t(q.doing) }) + (q.far ? t(q.up ? '（在樓上）' : '（在樓下）') : ''); if (label.textContent !== text) label.textContent = text;
    const b = canvas.getBoundingClientRect(); label.style.top = `${Math.round(b.bottom + 10)}px`; label.style.right = `${Math.round(Math.max(8, innerWidth - canvas.parentElement.getBoundingClientRect().right))}px`; return id;
  }
  // Only when something moved, and at most twenty times a second.
  return p => {
    if (canvas.hidden) { if (label) label.hidden = true; was = ''; return; } const now = performance.now(); { const got = out?.holds(p.x, p.z) ? pictures : above?.step(2); if (got && got !== pictures) { pictures = got; got.forEach((pic, f) => draw(f, pic)); was = ''; } } if (now - at < EVERY && was) return; at = now;
    const wide = !!out?.holds(p.x, p.z), clip = (v, a, b) => Math.max(a, Math.min(b, v)), place = (px, pz, more) => { const [u, v] = wide ? out.at(px, pz) : [px * S, pz * S]; return [clip(u / S, -more, 18 + more), clip(v / S, -more, 12 + more)]; }, high = q => floorOf(q.x, q.y, q.z) === 1, [x, z] = place(p.x, p.z, 0.5), upstairs = high(p); r = 9 * Math.max(1, Math.min(1.35, 196 / (canvas.clientWidth || 196)));
    shown = spread(people().filter(q => !wide || out.holds(q.x, q.z)).map(q => { const [u, v] = place(q.x, q.z, 0.3); return { ...q, x: u * S, z: v * S, up: high(q), far: high(q) !== upstairs }; }), { x: x * S, z: z * S }, r).sort((a, b) => b.far - a.far);
    const picked = label && name(now), key = [x, z, p.facing, ...shown.flatMap(q => [q.id, q.x / S, q.z / S, q.far])].map(v => typeof v === 'number' ? Math.round(v * 40) : v).join() + upstairs + wide + picked + r + (named() ? t('名字') : ''); if (key === was) return; was = key;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height);
    c.drawImage(wide ? out.picture : plans[upstairs ? 1 : 0], 0, 0);
    for (const q of shown) {
      const o = face(q.id), R = q.far ? r * 0.85 : r; c.setTransform(k, 0, 0, k, (PAD + q.x) * k, (PAD + q.z) * k); c.globalAlpha = q.far && q.id !== picked ? 0.55 : 1;
      c.fillStyle = q.id === picked ? '#fff' : o.ring; c.beginPath(); c.arc(0, 0, R + (q.id === picked ? 1.2 : 0), 0, 7); c.fill(); if (q.id === picked) { c.fillStyle = o.ring; c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill(); } c.drawImage(o, 1.4 - R, 1.4 - R, (R - 1.4) * 2, (R - 1.4) * 2); c.globalAlpha = 1;
      if (q.far) { const m = r * 0.42, j = q.up ? -1 : 1; c.translate(R * 0.8, j * R * 0.7); c.fillStyle = '#3c3833'; c.beginPath(); c.arc(0, 0, m, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, j * m * 0.65); c.lineTo(m * 0.6, -j * m * 0.4); c.lineTo(-m * 0.6, -j * m * 0.4); c.fill(); }
    }
    // The names come last, each on the first free side of its face: under, over, right, left. Where a crowd leaves no room, the face has to do.
    if (named()) {
      const big = r * 1.1, H = big * 0.95; c.setTransform(k, 0, 0, k, PAD * k, PAD * k); c.font = `700 ${big}px system-ui, sans-serif`; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = 3;
      const full = [{ x: x * S, z: z * S, w: 6, h: 6 }, ...shown.map(q => ({ x: q.x, z: q.z, w: r * 0.85, h: r * 0.85 }))], meets = (a, b) => Math.abs(a.x - b.x) < a.w + b.w && Math.abs(a.z - b.z) < a.h + b.h;
      for (const q of [...shown].reverse()) {
        const text = t(q.zh), w = c.measureText(text).width / 2, fit = v => Math.max(w - PAD + 2, Math.min(18 * S + PAD - 2 - w, v)), side = r + w + 2;
        const at = [[fit(q.x), q.z + r + H / 2 + 1], [fit(q.x), q.z - r - H / 2 - 1], [q.x + side, q.z], [q.x - side, q.z]].map(([x, z]) => ({ x, z, w, h: H / 2 })).find(a => a.x - w > -PAD && a.x + w < 18 * S + PAD && a.z - a.h > -PAD && a.z + a.h < 12 * S + PAD && !full.some(b => meets(a, b))); if (!at) continue;
        full.push(at); c.globalAlpha = q.far ? 0.6 : 1; c.strokeStyle = '#fffdf8'; c.strokeText(text, at.x, at.z + big * 0.35); c.fillStyle = '#2b2622'; c.fillText(text, at.x, at.z + big * 0.35);
      }
      c.globalAlpha = 1;
    }
    c.setTransform(k, 0, 0, k, (PAD + x * S) * k, (PAD + z * S) * k); c.rotate(-p.facing);
    c.fillStyle = '#c2410c'; c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.lineJoin = 'round'; c.beginPath(); c.moveTo(0, 7); c.lineTo(4.5, -5); c.lineTo(-4.5, -5); c.closePath(); c.stroke(); c.fill();
  };
}
