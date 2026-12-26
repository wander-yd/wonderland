// 捏角色：換頭髮、臉、眼睛、嘴巴和顏色。
// Hair and faces to choose from: everyone's own, and the plain faces of the base bodies. Any of them fits any head:
// each skull is measured, and what sits on one is laid on the other. Skin takes the colour of whoever wears the face, hair can be dyed.
import { CORE, unpack, bytes, text, pack } from './body.js';
import { PAINTED } from './faces.js';
import { HAIR_FIT, FACE_FIT } from './look.js';

// chin and crown: heights. half: half the width above the ears. back, front: how deep. skin: the face's skin colour in its picture.
const HEADS = {
  wander: { files: ['wander/wander'], art: 'wander/', shut: 'shut.webp', chin: 1.4602, crown: 1.6766, half: 0.0604, back: -0.0714, front: 0.0879, skin: '#f1dccf' },
  lotus: { files: ['lotus/six/her'], art: 'lotus/', shut: 'shut.webp', chin: 1.3883, crown: 1.6227, half: 0.0751, back: -0.0952, front: 0.0872, skin: '#fbe9da' },
  daisy: { files: ['daisy-home/base'], art: 'daisy-home/', shut: 'shut.webp', chin: 1.4454, crown: 1.6298, half: 0.0699, back: -0.0737, front: 0.0860, skin: '#ab897b' },
  metachan: { files: ['metachan/base'], art: 'metachan/', shut: 'shut.webp', chin: 1.4000, crown: 1.5898, half: 0.0620, back: -0.0765, front: 0.0765, skin: '#feeedd' },
  a: { files: ['bases/a/base'], art: 'bases/a/', shut: 'face-shut.webp', chin: 1.4514, crown: 1.6500, half: 0.0725, back: -0.0782, front: 0.0908, skin: '#e6d5cd', drawn: true },
  b: { files: ['bases/b/base'], art: 'bases/b/', shut: 'face-shut.webp', chin: 1.4239, crown: 1.6700, half: 0.0901, back: -0.1001, front: 0.1055, skin: '#eed9cf', drawn: true },
  c: { files: ['bases/c/base'], art: 'bases/c/', shut: 'face-shut.webp', chin: 1.3933, crown: 1.6500, half: 0.0951, back: -0.1036, front: 0.1085, skin: '#ebd7cc', drawn: true },
  // Hair by itself, from free models (CREDITS.md). It is fetched when someone chooses it.
  shino: { files: ['maker/hair/shino'], art: 'maker/hair/', chin: 1.3833, crown: 1.6250, half: 0.0931, back: -0.1162, front: 0.1080 },
  twin: { files: ['maker/hair/twin'], art: 'maker/hair/', chin: 1.3887, crown: 1.6293, half: 0.0927, back: -0.1164, front: 0.1067 },
  cat: { files: ['maker/hair/cat'], art: 'maker/hair/', chin: 1.3887, crown: 1.6293, half: 0.0927, back: -0.1164, front: 0.1067 },
  short: { files: ['maker/hair/short'], art: 'maker/hair/', chin: 1.4962, crown: 1.7496, half: 0.0914, back: -0.0995, front: 0.1277 },
  duo: { files: ['maker/hair/duo'], art: 'maker/hair/', chin: 1.6242, crown: 1.8683, half: 0.0883, back: -0.0988, front: 0.1200 },
  curls: { files: ['maker/hair/curls'], art: 'maker/hair/', chin: 1.3887, crown: 1.6293, half: 0.0927, back: -0.1164, front: 0.1067 },
  quiff: { files: ['maker/hair/quiff'], art: 'maker/hair/', chin: 1.3887, crown: 1.6293, half: 0.0927, back: -0.1164, front: 0.1067 },
  waves: { files: ['maker/hair/waves'], art: 'maker/hair/', chin: 1.3887, crown: 1.6293, half: 0.0927, back: -0.1164, front: 0.1067 },
};
export const HAIR = ['wander', 'lotus', 'daisy', 'metachan', 'shino', 'twin', 'cat', 'short', 'duo', 'curls', 'quiff', 'waves'], FACES = ['wander', 'lotus', 'daisy', 'metachan', 'a', 'b', 'c'], EYES = [...FACES, 'amber', 'coral', 'blue', 'round', 'droopy', 'fierce', 'heart', 'dot'], MOUTHS = [...FACES, 'smile', 'sad', 'open', 'grin'];
// The colours each head of hair has by itself. streak: how much a point has of the second one, by its colour (linear), or by how far down it is: 0 at the ears, 1 at the ends.
const TINTS = {
  wander: { second: '#a99bb5', gain: 1.5, streak: ([, g, b]) => smooth(0.08, 0.3, (b - g) / (b + 1e-4)) },
  daisy: { second: '#a82f55', gain: 1.05, streak: ([r, g]) => smooth(0.1, 0.18, r) * smooth(0.7, 0.86, 1 - g / (r + 1e-4)) },
  lotus: { main: '#30303c', ends: true }, metachan: { main: '#eef0f8', ends: true },
  shino: { main: '#1e283b', ends: true }, twin: { main: '#25212b', ends: true }, short: { main: '#25202a', ends: true },
  curls: { main: '#b5522f', ends: true }, quiff: { main: '#2b2526', ends: true }, waves: { main: '#dcb878', ends: true },
  cat: { main: '#211c27', second: '#e0d6d9', gain: 1, streak: ([r]) => smooth(0.2, 0.4, r) }, duo: { main: '#e1b8a0', second: '#7f3db2', gain: 1, streak: ([r, , b]) => smooth(0, 0.3, (b - r) / (b + 1e-4)) },
};
const base = new URL('../', import.meta.url).href, files = new Map();
const read = f => { if (!files.has(f)) files.set(f, fetch(base + f + '.json').then(r => { if (!r.ok) throw new Error(`${f}.json ${r.status}`); return r.json(); }).catch(e => { files.delete(f); throw e; })); return files.get(f); };
const lin = v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4, gam = v => v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055, hex = h => [1, 3, 5].map(i => lin(parseInt(h.slice(i, i + 2), 16) / 255));
const LIN = Float32Array.from({ length: 256 }, (_, i) => lin(i / 255)), GAM = Uint8ClampedArray.from({ length: 4097 }, (_, i) => Math.round(gam(i / 4096) * 255)), smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// Which part of a model is hair and which is face. Each says how much of a part it is: all, or the triangles whose corners pass.
const pale = (c, i) => (c[i * 3] / 255) ** 2 > 0.5 && c[i * 3] > c[i * 3 + 2] * 1.12;          // skin among the flat bits
const BARE = new Set(['a', 'b', 'c']), HAIRY = new Set(['hair', 'inner', 'slit', 'braid', 'hairback', 'front']), bead = p => p.name === 'gold' && p.hi[2] < 0.03, flat = p => p.name === 'flat';
const isHair = (p, who) => BARE.has(who) ? false : HAIRY.has(p.name) || bead(p) ? true : flat(p) ? (i, P, C) => !pale(C, i) && onHead(p, i) : false;
const isFace = (p, who, H) => p.name === 'face' || p.name === 'ear' || p.name === 'gold' && !bead(p) ? true : flat(p) ? (i, P, C) => pale(C, i) : ['scalp', 'silver'].includes(p.name) || p.name === 'skin' && BARE.has(who) ? (i, P) => P[i * 3 + 1] > jaw(H, P[i * 3 + 2]) - 0.03 : false;
// The plain faces are one piece with their neck: under this line it goes inside the wearer's own.
const jaw = (H, z) => H.chin - 0.004 + Math.max(0, 0.06 - z) * 0.35;
let skull = new Set(); const onHead = (p, i) => skull.has(p.main[i]);

// The triangles of a part that pass, as a part of their own.
function cut(p, test, P) {
  const n = P.length / 3, C = bytes(p.col), I = n < 65536 ? new Uint16Array(bytes(p.idx).buffer) : new Uint32Array(bytes(p.idx).buffer), ok = new Uint8Array(n), out = []; for (let i = 0; i < n; i++) ok[i] = test(i, P, C) ? 1 : 0;
  for (let i = 0; i < I.length; i += 3) if (ok[I[i]] && ok[I[i + 1]] && ok[I[i + 2]]) out.push(I[i], I[i + 1], I[i + 2]); return n < 65536 ? Uint16Array.from(out) : Uint32Array.from(out);
}
const mains = (p, bones) => { const J = bytes(p.joint), W = bytes(p.weight); return Array.from({ length: J.length / 4 }, (_, i) => { let b = 0; for (let c = 1; c < 4; c++) if (W[i * 4 + c] > W[i * 4 + b]) b = c; return bones[J[i * 4 + b]]?.name; }); };
const headBones = bones => { const set = new Set(['head']); for (const b of bones) if (set.has(b.parent) && b.name !== 'halo') set.add(b.name); return set; };

// Pictures with another skin or hair colour. The address of the changed picture lasts as long as the page.
const painted = new Map();
// Sliders make many of them, so the oldest go.
const spare = () => { const old = [...painted.keys()]; for (const k of old.slice(0, Math.max(0, old.length - 60))) { painted.get(k).then(URL.revokeObjectURL, () => {}); painted.delete(k); } };
function repaint(url, key, change) {
  const k = url + key; if (!painted.has(k)) painted.set(k, (async () => {
    const img = await createImageBitmap(await (await fetch(url)).blob()), c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height); change(d.data); g.putImageData(d, 0, 0); return URL.createObjectURL(await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('no picture')), 'image/png')));
  })().catch(e => { painted.delete(k); throw e; })); return painted.get(k);
}
const put = (D, i, v) => { D[i] = GAM[Math.min(4096, Math.round(v * 4096))]; };
// Only what looks like skin changes: eyes, brows and lines stay as they were painted.
// all: for a face without its eyes, where everything light is skin.
const reskin = (from, to, all) => D => { const k = to.map((v, a) => v / from[a]), sat0 = 1 - Math.min(...from) / Math.max(...from), v0 = Math.max(...from); for (let i = 0; i < D.length; i += 4) { const r = LIN[D[i]], g = LIN[D[i + 1]], b = LIN[D[i + 2]], v = Math.max(r, g, b); if (!all && (r < g || g < b * 0.9)) continue; const s = v ? 1 - Math.min(r, g, b) / v : 0, w = smooth(0.18, 0.5, v / v0) * (all ? 1 : (1 - smooth(sat0 + 0.22, sat0 + 0.42, s)) * smooth(0.02, sat0 * 0.6, s) * (1 - smooth(0.9, 1, (r - g) / (r - b + 1e-4))) * (1 - smooth(0.6, 0.8, (g - b) / (r - b + 1e-4)))); if (w <= 0) continue; put(D, i, r * (1 + (k[0] - 1) * w)); put(D, i + 1, g * (1 + (k[1] - 1) * w)); put(D, i + 2, b * (1 + (k[2] - 1) * w)); } };
const luma = (r, g, b) => r * 0.2126 + g * 0.7152 + b * 0.0722;
// Hair keeps its light and shadow and takes the new colour.
const shadeOf = (l, mean, to) => { const k = Math.min(2.2, Math.max(0.25, l / mean)) ** 0.75, over = Math.max(0, k - 1) * 0.16; return to.map(v => Math.min(1, v * k + over * (0.25 + v))); };
const dye = to => D => { let sum = 0, n = 0; for (let i = 0; i < D.length; i += 64) if (D[i + 3] > 128) { sum += luma(LIN[D[i]], LIN[D[i + 1]], LIN[D[i + 2]]); n++; } const mean = Math.max(0.004, sum / Math.max(1, n)); for (let i = 0; i < D.length; i += 4) { const c = shadeOf(luma(LIN[D[i]], LIN[D[i + 1]], LIN[D[i + 2]]), mean, to); for (let a = 0; a < 3; a++) put(D, i + a, c[a]); } };
const tintPart = (p, change) => { const C = bytes(p.col), out = new Uint8Array(C.length); for (let i = 0; i < C.length; i += 3) { const c = change([(C[i] / 255) ** 2, (C[i + 1] / 255) ** 2, (C[i + 2] / 255) ** 2]); for (let a = 0; a < 3; a++) out[i + a] = Math.round(Math.sqrt(Math.min(1, Math.max(0, c[a]))) * 255); } p.col = text(out); };
// Parts of a model that are bare skin.
const SKIN = new Set(['face', 'ear', 'neck', 'nape', 'scalp', 'hands', 'skin', 'body']);
const inkOf = to => to.map(v => Math.round(gam(v * 0.12) * 255)).reduce((s, v) => s * 256 + v, 0);

// The picture of a face, put together: the face of one, the eyes and the mouth of others, in the given skin colour. shut: with closed eyes.
// Eyes and mouth go where this face has its own, as large against the head as they were.
function portrait(who, tone, face, eyes, mouth, other, look, shut) {
  const f = k => look[k] ?? FACE_FIT[k].plain, moved = Object.keys(FACE_FIT).filter(k => !k.startsWith('face')).map(f), k = ['portrait', who, tone, face, eyes, mouth, other, moved, shut].join(); if (!painted.has(k)) painted.set(k, (async () => {
    const F = PAINTED[face], H = HEADS[face], to = hex(tone), load = async (id, n) => createImageBitmap(await (await fetch(`${base}maker/faces/${id}/${n}.webp`)).blob()), [blank, eyed, lips] = await Promise.all([load(face, other && F.bare ? 'bare' : 'blank'), load(eyes, shut ? 'shut' : 'eyes'), load(mouth, 'mouth')]);
    const c = document.createElement('canvas'); c.width = F.w; c.height = F.h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(blank, 0, 0);
    if (H.drawn || tone !== H.skin) { const d = g.getImageData(0, 0, F.w, F.h), D = d.data; if (H.drawn) for (let i = 0; i < D.length; i += 4) for (let a = 0; a < 3; a++) put(D, i + a, LIN[D[i + a]] * to[a]); else reskin(hex(H.skin), to, true)(D); g.putImageData(d, 0, 0); }
    const size = id => { const P = PAINTED[id], r = H.half / (P.half ?? HEADS[id].half); return [P, F.across * r / P.across, F.down * r / P.down]; }; g.imageSmoothingQuality = 'high';
    const [M, mx, my] = size(mouth), lip = f('mouth.all'); g.drawImage(lips, F.mid - M.mid * mx * lip, F.mouth - f('mouth.up') / 100 * F.down - M.mouth * my * lip, M.w * mx * lip, M.h * my * lip);
    const [E, ex, ey] = size(eyes); for (const s of [-1, 1]) {          // each eye by itself, round its own middle
      const x0 = s < 0 ? 0 : E.mid, w = s < 0 ? E.mid : E.w - E.mid; g.save(); g.translate(F.mid + s * (E.side * ex + f('eyes.apart') / 100 * F.across), F.eyes - f('eyes.up') / 100 * F.down); g.rotate(-s * f('eyes.tilt') * Math.PI / 180); g.scale(f('eyes.all'), f('eyes.all') * f('eyes.open'));
      g.drawImage(eyed, x0, 0, w, E.h, (x0 - E.mid - s * E.side) * ex, -E.eyes * ey, w * ex, E.h * ey); g.restore();
    }
    return URL.createObjectURL(await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('no picture')), 'image/png')));
  })().catch(e => { painted.delete(k); throw e; })); return painted.get(k);
}

// Another shape of face: wider or narrower at the cheeks and the jaw, a longer or shorter chin, more or less pointed. The space round the face is bent, so hair, ears and glasses go along.
const HEADY = new Set([...HAIRY, ...SKIN, 'flat', 'gold', 'silver']);
function shapeFace(who, pieces, look) {
  const H = HEADS[who], tall = H.crown - H.chin, middle = (H.front + H.back) / 2, deep = (H.front - H.back) / 2, [wide, jaw, chin, tip] = ['wide', 'jaw', 'chin', 'tip'].map(k => (look['face.' + k] ?? 1) - 1), hump = (h, at, w) => Math.exp(-(((h - at) / w) ** 2));
  const bend = ([x, y, z], jaw) => { const h = (y - H.chin) / tall, f = smooth(-0.1, 0.6, (z - middle) / deep); if (h < -0.4) return [x, y, z]; return [x * (1 + wide * hump(h, 0.42, 0.3) + jaw * hump(h, 0.17, 0.13) + tip * 0.6 * hump(h, 0, 0.08) * f), y - chin * 0.16 * tall * f * (h > 0 ? 1 - smooth(0, 0.36, h) : 1 - smooth(0, 0.16, -h)), z]; };
  for (const d of pieces) for (const p of d.parts ?? []) if (HEADY.has(p.name)) { const P = unpack(p), side = HAIRY.has(p.name) ? jaw * 0.3 : jaw; for (let i = 0; i < P.length; i += 3) { const q = bend([P[i], P[i + 1], P[i + 2]], side); for (let a = 0; a < 3; a++) P[i + a] = q[a]; } pack(p, P); }
}

// Transforms the hair: longer or shorter below the ears, fuller, cut off straight, larger, moved and turned. The fringe keeps its length, so the eyes stay free.
function shapeHair(who, pieces, look) {
  const H = HEADS[who], { bones } = pieces[0], g = Object.fromEntries(Object.entries(HAIR_FIT).map(([k, r]) => [k.slice(5), look[k] ?? r.plain])), h = H.crown - H.chin, y0 = H.chin + h * 0.42, c = [0, H.chin + h * 0.55, (H.front + H.back) / 2], deep = (H.front - H.back) / 2, D = Math.PI / 180;
  const [ct, st, cn, sn, cy, sy] = [g.tilt, g.nod, g.turn].flatMap(a => [Math.cos(a * D), Math.sin(a * D)]), long = y => y0 - (y0 - y) * g.long; let low = y0; skull = headBones(bones);
  const fringe = p => smooth(0.25, 0.6, (p[2] - c[2]) / deep) * (1 - smooth(0.6, 0.95, Math.abs(p[0]) / H.half)), hairs = [];
  for (const d of pieces) for (const p of d.parts ?? []) { if (flat(p)) p.main = mains(p, bones); const t = isHair(p, who); if (!t) continue; const P = unpack(p), C = bytes(p.col); hairs.push({ p, P, on: i => t === true || t(i, P, C) }); }
  const grow = p => p[1] >= y0 ? p : [p[0], p[1] + (long(p[1]) - p[1]) * (1 - fringe(p)), p[2]];
  for (const o of hairs) for (let i = 0; i < o.P.length / 3; i++) if (o.on(i)) { const q = grow([o.P[i * 3], o.P[i * 3 + 1], o.P[i * 3 + 2]]); o.P[i * 3 + 1] = q[1]; low = Math.min(low, q[1]); }
  const edge = low + (y0 - low) * g.crop, place = ([x, y, z]) => {
    const up = y > c[1] ? 1 + (g.wide - 1) * 0.5 : 1; x = x * g.wide * g.all; y = (y - c[1]) * up * g.all; z = (z - c[2]) * g.wide * g.all;
    [x, z] = [x * cy + z * sy, z * cy - x * sy]; [y, z] = [y * cn - z * sn, z * cn + y * sn]; [x, y] = [x * ct - y * st, y * ct + x * st]; return [x + c[0] + g.side / 100, y + c[1] + g.up / 100, z + c[2] + g.front / 100];
  };
  for (const { p, P, on } of hairs) {
    if (g.crop) {                                  // what is left ends where its edges cross the line
      const all = cut(p, () => true, P), keep = [], ends = new Map(), above = i => !on(i) || P[i * 3 + 1] > edge; for (let i = 0; i < all.length; i += 3) { const T = [all[i], all[i + 1], all[i + 2]], up = T.filter(above); if (!up.length) continue; keep.push(...T); for (const v of T) if (!above(v)) for (const u of up) { const k = (P[u * 3 + 1] - edge) / (P[u * 3 + 1] - P[v * 3 + 1]), e = ends.get(v) ?? ends.set(v, [0, 0, 0]).get(v); e[0] += P[u * 3] + (P[v * 3] - P[u * 3]) * k; e[1] += P[u * 3 + 2] + (P[v * 3 + 2] - P[u * 3 + 2]) * k; e[2]++; } }
      p.idx = text(all.constructor.from(keep)); for (const [v, e] of ends) { P[v * 3] = e[0] / e[2]; P[v * 3 + 1] = edge; P[v * 3 + 2] = e[1] / e[2]; }
    }
    for (let i = 0; i < P.length / 3; i++) if (on(i)) { const q = place([P[i * 3], Math.max(P[i * 3 + 1], g.crop ? edge : -9), P[i * 3 + 2]]); for (let a = 0; a < 3; a++) P[i * 3 + a] = q[a]; } pack(p, P);
  }
  for (const b of bones) if (skull.has(b.name) && b.name !== 'head') { b.at = place(grow(b.at)); if (b.tip) b.tip = place(grow(b.tip)); }
}

// Colours the hair. What is streaked stays streaked: the first colour takes the place of the main one, the second that of the streaks.
// Hair of one colour gets the second towards its ends and inside. Wander's extension is all second colour.
async function tint(who, pieces, look) {
  const id = look.hair ?? who, T = TINTS[id], H = HEADS[who], home = base + H.art, main = hex(look.dye ?? T.main ?? '#808080'), second = hex(look.dye2 ?? T.second ?? look.dye), top = main.map((v, a) => Math.max(v, second[a], 1e-3)), keeps = !look.dye && T.gain; skull = headBones(pieces[0].bones);
  const mix = (a, b, w) => a.map((v, i) => v + (b[i] - v) * w), ears = H.chin + (H.crown - H.chin) * 0.35, hairs = []; let low = ears - 0.01;
  for (const d of pieces) for (const p of d.parts ?? []) {
    if (bead(p)) continue; if (flat(p)) p.main = mains(p, pieces[0].bones); const strand = p.name === 'flow', t = strand ? !!look.dye2 : isHair(p, who); if (!t || flat(p) && !look.dye) continue;
    const P = unpack(p), C = Float32Array.from(bytes(p.col), v => (v / 255) ** 2); hairs.push({ p, P, C, t, strand }); if (!strand && !flat(p)) for (let i = 1; i < P.length; i += 3) low = Math.min(low, P[i]);
  }
  for (const { p, P, C, t, strand } of hairs) {
    const n = P.length / 3, col = i => [C[i * 3], C[i * 3 + 1], C[i * 3 + 2]], D = bytes(p.col), set = (i, c) => { for (let a = 0; a < 3; a++) D[i * 3 + a] = Math.round(Math.sqrt(Math.min(1, Math.max(0, c[a]))) * 255); };
    if (t !== true) { for (let i = 0; i < n; i++) if (t(i, P, D)) set(i, main.map(v => v * 0.35)); p.col = text(D); continue; }
    const share = i => { const c = col(i); return strand ? 1 : !T.ends ? T.streak(c) : !look.dye2 ? 0 : p.name === 'inner' ? 1 : smooth(0.35, 0.95, (ears - P[i * 3 + 1]) / (ears - low)); }, W = Float32Array.from({ length: n }, (_, i) => share(i));
    const mean = [0, 0], all = [1e-6, 1e-6]; for (let i = 0; i < n; i++) { const l = luma(...col(i)), w = W[i]; mean[0] += l * (1 - w); all[0] += 1 - w; mean[1] += l * w; all[1] += w; } for (const g of [0, 1]) mean[g] = Math.max(0.004, mean[g] / all[g]);
    const deep = p.name === 'inner' && !look.dye2 ? 0.6 : 1;
    if (p.map && !keeps) {                         // the picture takes the lighter of both colours, the points bring it down to theirs
      const bright = mean[0] * all[0] + mean[1] * all[1] > 0.6 * n; p.map = await repaint(new URL(p.map, home).href, [look.dye, look.dye2, id].join(), dye(top));
      for (let i = 0; i < n; i++) { const w = W[i], l = luma(...col(i)), s = bright ? l : Math.min(1, l / (mean[0] + (mean[1] - mean[0]) * w)) ** 0.4; set(i, mix(main, second, w).map((v, a) => v / top[a] * s)); }
    } else for (let i = 0; i < n; i++) {
      const c = col(i), w = W[i], l = luma(...c); if (l > 0.8 && !p.map && !T.ends) continue;       // a pearl in the braid
      const b = shadeOf(l, mean[1], second).map(v => v * (p.map ? T.gain : 1)); set(i, mix(keeps && !strand ? c : shadeOf(l, mean[0], main), b, w).map(v => v * deep));
    }
    p.col = text(D); if (look.dye && !strand) p.look = { ...p.look, ...(p.look.line && { ink: inkOf(main) }), ...(p.look.rim && { rim: main.map(v => v * 0.5) }) };
  }
}

// pieces: the character's own files, the first with the bones. Colours their skin, takes off their hair or face, puts the chosen one on, and dyes the hair.
// Returns { blink, hair }: the pictures of open and closed eyes, and whose hair it is now, if not their own.
export async function dressHead(who, pieces, look) {
  const own = HEADS[who], { bones } = pieces[0], tone = look.skin ?? own.skin; let blink = null;
  const take = async (from, is, name) => {
    const H = HEADS[from], src = await read(H.files[0]); skull = headBones(src.bones);
    const s = (own.crown - own.chin) / (H.crown - H.chin), sx = own.half / H.half, sz = (own.front - own.back) / (H.front - H.back), z = own.front - H.front * sz, fit = p => [p[0] * sx, own.chin + (p[1] - H.chin) * s, p[2] * sz + z], out = [], number = new Map(bones.map((b, i) => [b.name, i])), by = new Map(src.bones.map(b => [b.name, b]));
    if (name === 'hair') for (const b of src.bones) if (skull.has(b.name) && b.name !== 'head') { number.set('new:' + b.name, bones.length); bones.push({ name: 'new:' + b.name, parent: b.parent === 'head' ? 'head' : 'new:' + b.parent, at: fit(b.at), ...(b.tip && { tip: fit(b.tip) }) }); }
    const index = src.bones.map(b => { while (b) { const i = number.get('new:' + b.name) ?? (CORE.test(b.name) ? number.get(b.name) : undefined); if (i !== undefined) return i; b = by.get(b.parent); } return number.get('head'); });
    for (const p0 of src.parts) {
      const p = { ...p0, look: { ...p0.look }, name, under: undefined }; p0.main ??= flat(p0) ? mains(p0, src.bones) : null; p.main = p0.main; const want = is(p0, from, H); if (!want) continue; const P = unpack(p0); if (want !== true) { const I = cut(p0, want, P); if (!I.length) continue; p.idx = text(I); }
      if (H.drawn && p0.name === 'skin') for (let i = 0; i < P.length; i += 3) { const k = 1 - 0.55 * smooth(0, 0.022, jaw(H, P[i + 2]) - P[i + 1]); P[i] *= k; P[i + 2] = (P[i + 2] + 0.012) * k - 0.012; }
      for (let i = 0; i < P.length; i += 3) { const q = fit([P[i], P[i + 1], P[i + 2]]); P[i] = q[0]; P[i + 1] = q[1]; P[i + 2] = q[2]; } pack(p, P); p.joint = text(Uint8Array.from(bytes(p0.joint), j => index[j] ?? 0)); if (p.map) p.map = base + H.art + p.map; delete p.main; out.push({ p, p0 });
    }
    return { out, H };
  };
  const strip = is => { skull = headBones(bones); for (const d of pieces) d.parts = (d.parts ?? []).flatMap(p => { if (flat(p)) p.main = mains(p, bones); const t = is(p, who, own); if (!t) return [p]; if (t === true) return []; const I = cut(p, (i, P, C) => !t(i, P, C), unpack(p)); return I.length ? [{ ...p, idx: text(I) }] : []; }); };
  spare(); if (look.skin) {
    const from = hex(own.skin), to = hex(tone), k = to.map((v, a) => v / from[a]);
    for (const d of pieces) for (const p of d.parts ?? []) if (SKIN.has(p.name)) { if (!p.map) tintPart(p, c => c.map((v, a) => v * k[a])); else if (p.name !== 'face') p.map = await repaint(new URL(p.map, base + own.art).href, 'skin' + tone, reskin(from, to)); } else if (flat(p)) tintPart(p, c => c[0] > 0.5 && c[0] > c[2] * 1.12 ? c.map((v, a) => v * k[a]) : c);
  }
  if (look.face) {
    const { out, H } = await take(look.face, isFace, 'face'); strip(isFace); const from = hex(H.skin), to = hex(tone), k = to.map((v, a) => v / from[a]);
    for (const { p, p0 } of out) if (p0.name === 'face') p.name = 'portrait'; else if (!['gold', 'silver'].includes(p0.name)) { if (p.map && !H.drawn) p.map = await repaint(p.map, look.face + tone, reskin(from, to)); else tintPart(p, c => c.map((v, a) => v * k[a])); }
    pieces[0].parts.push(...out.map(o => o.p));
  }
  const other = (look.hair ?? who) !== (look.face ?? who);          // not the hair this face was painted for
  if (look.skin || look.face || look.eyes || look.mouth || Object.keys(look).some(k => /^(eyes|mouth)\./.test(k)) || other && PAINTED[who].bare) {
    const face = look.face ?? who, [open, shut] = await Promise.all([false, true].map(s => portrait(who, tone, face, look.eyes ?? face, look.mouth ?? face, other, look, s))); blink = { from: open, to: shut };
    for (const d of pieces) for (const p of d.parts ?? []) if (p.name === (look.face ? 'portrait' : 'face') && p.map) { p.map = open; p.name = 'face'; if (HEADS[face].drawn) tintPart(p, () => [1, 1, 1]); }
  }
  if (look.hair) { const { out } = await take(look.hair, isHair, 'hair'); strip(isHair); pieces[0].parts.push(...out.map(o => o.p)); }
  if (Object.keys(look).some(k => k.startsWith('face.'))) shapeFace(who, pieces, look);
  if (Object.keys(HAIR_FIT).some(k => k in look)) shapeHair(who, pieces, look);
  if (look.dye || look.dye2) await tint(who, pieces, look);
  for (const d of pieces) for (const p of d.parts ?? []) delete p.main;
  return { blink, hair: look.hair ?? null };
}

// How the hair of someone else swings, wherever it is worn. room(y): half width, front and back of what the hair must stay outside of, in the chest's frame.
const CHAINS = {
  wander: { solo: ['hairF', 'hairB', 'hairL', 'hairR'], ahoge: 1 }, lotus: { back: [5, 3], lock: 2, wisp: 3 }, daisy: { bob: 6, braid: 3 }, metachan: { back: [5, 4], lock: 2 },
};
export function hairChains(from, fig, { calm = 1, room, seat = () => null }) {
  const { bones, at, tips } = fig, C = CHAINS[from] ?? {}, list = [], inv = bones.chest.matrixWorld.clone(), run = (n, k) => Array.from({ length: k }, (_, i) => 'new:' + n + i);
  const clear = (names, gap, back) => (p, i) => {
    p.applyMatrix4(inv.copy(bones.chest.matrixWorld).invert()).add(at.chest); if (back) p.z = Math.min(p.z, (at[names[i + 1]] ?? tips[names[i]]).z + 0.02);
    const [w0, f, b] = room(p.y); if (w0) { const w = w0 + gap, d = (p.z > 0 ? f : -b) + gap, r = Math.hypot(p.x / w, p.z / d); if (r < 1 && Math.abs(p.x) < w) p.z = (p.z > 0 && !back ? d : -(-b + gap)) * Math.sqrt(Math.max(0, 1 - (p.x / w) ** 2)); }
    p.sub(at.chest).applyMatrix4(bones.chest.matrixWorld); const s = seat(); if (s && s.share > 0.4 && p.y < s.y + s.h + 0.03) p.y = s.y + s.h + 0.03;
  };
  const add = (names, part, more, gap = 0.018, back = false) => { if (names.every(n => bones[n])) list.push({ names, part, hair: true, along: 0.65, ...more, ...(gap !== null && { keep: clear(names, gap, back) }) }); };
  for (const n of C.solo ?? []) add(['new:' + n], 'hair', { stiff: 9, drag: 0.22, fall: 0, sway: 0.35 * calm, limit: 0.3 }, null);
  if (C.ahoge) add(['new:ahoge'], 'wisp', { stiff: 14, drag: 0.12, fall: 0, sway: 1.2 * calm, limit: 0.45 }, null);
  if (C.back) for (let c = 0; c < C.back[0]; c++) add(run('back' + c, C.back[1]), 'back', { stiff: 3.1, drag: 0.16, fall: 1, sway: 0.15 * calm, limit: 0.8 }, 0.022, true);
  for (const s of ['L', 'R']) { if (C.lock) add(run('lock' + s, C.lock), 'lock', { stiff: 3.4, drag: 0.18, fall: 1.4, sway: 0.1 * calm, limit: 0.7 }); if (C.wisp) add(run('wisp' + s, C.wisp), 'wisp', { stiff: 2.2, drag: 0.12, fall: 0.8, sway: 0.34 * calm, limit: 0.8 }, 0.022, true); }
  for (let i = 0; i < (C.bob ?? 0); i++) add(['new:bob' + i], 'bob', { stiff: 5.5, drag: 0.2, fall: 0.5, sway: 0.16 * calm, limit: 0.35, along: 0.5 }, null);
  if (C.braid) add(run('braid', C.braid), 'braid', { stiff: 3.4, drag: 0.22, fall: 0.8, sway: 0.08 * calm, limit: 0.7, along: 0.5 }, 0.02, true);
  // Hair of its own file says by its bones what swings: sway<B behind, S at the side><number>_<bone>.
  for (const n of Object.keys(bones)) if (/^new:sway.\d+_0$/.test(n)) { const names = [n], behind = n[8] === 'B'; for (let i = 1; bones[n.slice(0, -1) + i]; i++) names.push(n.slice(0, -1) + i); add(names, behind ? 'back' : 'lock', behind ? { stiff: 3.1, drag: 0.16, fall: 1, sway: 0.15 * calm, limit: 0.8 } : { stiff: 3.4, drag: 0.18, fall: 1.2, sway: 0.12 * calm, limit: 0.7 }, behind ? 0.022 : 0.018, behind); }
  return list;
}
// The colour of bare skin beside the clothes (skin: what it is by itself), for someone with another skin colour.
export function bare(who, tone, skin) { const from = hex(HEADS[who].skin), to = hex(tone), c = hex(skin).map((v, a) => Math.min(1, v * to[a] / from[a])); return '#' + c.map(v => Math.round(gam(v) * 255).toString(16).padStart(2, '0')).join(''); }
