// Hair and faces to choose from: everyone's own, and the plain faces of the base bodies. Any of them fits any head:
// each skull is measured, and what sits on one is laid on the other. Skin takes the colour of whoever wears the face, hair can be dyed.
import { CORE, unpack, bytes, text, pack } from './body.js';
import { PAINTED } from './faces.js';
import { HAIR_FIT } from './look.js';

// chin and crown: heights. half: half the width above the ears. back, front: how deep. skin: the face's skin colour in its picture.
const HEADS = {
  wander: { files: ['wander/wander'], art: 'wander/', shut: 'shut.webp', chin: 1.4602, crown: 1.6766, half: 0.0604, back: -0.0714, front: 0.0879, skin: '#f1dccf' },
  lotus: { files: ['lotus/six/her'], art: 'lotus/', shut: 'shut.webp', chin: 1.3858, crown: 1.6463, half: 0.0834, back: -0.1009, front: 0.1017, skin: '#fbe9da' },
  daisy: { files: ['daisy-home/base'], art: 'daisy-home/', shut: 'shut.webp', chin: 1.4454, crown: 1.6298, half: 0.0699, back: -0.0737, front: 0.0860, skin: '#ab897b' },
  metachan: { files: ['metachan/base'], art: 'metachan/', shut: 'shut.webp', chin: 1.4000, crown: 1.5898, half: 0.0620, back: -0.0765, front: 0.0765, skin: '#feeedd' },
  a: { files: ['bases/a/base'], art: 'bases/a/', shut: 'face-shut.webp', chin: 1.4514, crown: 1.6500, half: 0.0725, back: -0.0782, front: 0.0908, skin: '#e6d5cd', drawn: true },
  b: { files: ['bases/b/base'], art: 'bases/b/', shut: 'face-shut.webp', chin: 1.4239, crown: 1.6700, half: 0.0901, back: -0.1001, front: 0.1055, skin: '#eed9cf', drawn: true },
  c: { files: ['bases/c/base'], art: 'bases/c/', shut: 'face-shut.webp', chin: 1.3933, crown: 1.6500, half: 0.0951, back: -0.1036, front: 0.1085, skin: '#ebd7cc', drawn: true },
};
export const HAIR = ['wander', 'lotus', 'daisy', 'metachan'], FACES = ['wander', 'lotus', 'daisy', 'metachan', 'a', 'b', 'c'], EYES = FACES, MOUTHS = FACES;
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
function repaint(url, key, change) {
  const k = url + key; if (!painted.has(k)) painted.set(k, (async () => {
    const img = await createImageBitmap(await (await fetch(url)).blob()), c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height); change(d.data); g.putImageData(d, 0, 0); return URL.createObjectURL(await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('no picture')), 'image/png')));
  })().catch(e => { painted.delete(k); throw e; })); return painted.get(k);
}
const put = (D, i, v) => { D[i] = GAM[Math.min(4096, Math.round(v * 4096))]; };
// Only what looks like skin changes: eyes, brows and lines stay as they were painted.
const reskin = (from, to) => D => { const k = to.map((v, a) => v / from[a]), sat0 = 1 - Math.min(...from) / Math.max(...from), v0 = Math.max(...from); for (let i = 0; i < D.length; i += 4) { const r = LIN[D[i]], g = LIN[D[i + 1]], b = LIN[D[i + 2]], v = Math.max(r, g, b); if (r < g || g < b * 0.9) continue; const s = v ? 1 - Math.min(r, g, b) / v : 0, w = smooth(0.18, 0.5, v / v0) * (1 - smooth(sat0 + 0.22, sat0 + 0.42, s)) * smooth(0.02, sat0 * 0.6, s) * (1 - smooth(0.9, 1, (r - g) / (r - b + 1e-4))) * (1 - smooth(0.6, 0.8, (g - b) / (r - b + 1e-4))); if (w <= 0) continue; put(D, i, r * (1 + (k[0] - 1) * w)); put(D, i + 1, g * (1 + (k[1] - 1) * w)); put(D, i + 2, b * (1 + (k[2] - 1) * w)); } };
const luma = (r, g, b) => r * 0.2126 + g * 0.7152 + b * 0.0722;
// Hair keeps its light and shadow and takes the new colour.
const shadeOf = (l, mean, to) => { const k = Math.min(2.2, Math.max(0.25, l / mean)) ** 0.75, over = Math.max(0, k - 1) * 0.16; return to.map(v => Math.min(1, v * k + over * (0.25 + v))); };
const dye = to => D => { let sum = 0, n = 0; for (let i = 0; i < D.length; i += 64) if (D[i + 3] > 128) { sum += luma(LIN[D[i]], LIN[D[i + 1]], LIN[D[i + 2]]); n++; } const mean = Math.max(0.004, sum / Math.max(1, n)); for (let i = 0; i < D.length; i += 4) { const c = shadeOf(luma(LIN[D[i]], LIN[D[i + 1]], LIN[D[i + 2]]), mean, to); for (let a = 0; a < 3; a++) put(D, i + a, c[a]); } };
const tintPart = (p, change) => { const C = bytes(p.col), out = new Uint8Array(C.length); for (let i = 0; i < C.length; i += 3) { const c = change([(C[i] / 255) ** 2, (C[i + 1] / 255) ** 2, (C[i + 2] / 255) ** 2]); for (let a = 0; a < 3; a++) out[i + a] = Math.round(Math.sqrt(Math.min(1, Math.max(0, c[a]))) * 255); } p.col = text(out); };
const inkOf = to => to.map(v => Math.round(gam(v * 0.12) * 255)).reduce((s, v) => s * 256 + v, 0);

// The picture of a face, put together: the face of one, the eyes and the mouth of others, in the skin of whoever wears it. shut: with closed eyes.
// Eyes and mouth go where this face has its own, as large against the head as they were.
function portrait(who, face, eyes, mouth, other, shut) {
  const k = ['portrait', who, face, eyes, mouth, other, shut].join(); if (!painted.has(k)) painted.set(k, (async () => {
    const F = PAINTED[face], H = HEADS[face], to = hex(HEADS[who].skin), load = async (id, n) => createImageBitmap(await (await fetch(`${base}maker/faces/${id}/${n}.webp`)).blob()), [blank, look, lips] = await Promise.all([load(face, other && F.bare ? 'bare' : 'blank'), load(eyes, shut ? 'shut' : 'eyes'), load(mouth, 'mouth')]);
    const c = document.createElement('canvas'); c.width = F.w; c.height = F.h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(blank, 0, 0);
    if (H.drawn || face !== who) { const d = g.getImageData(0, 0, F.w, F.h), D = d.data; if (H.drawn) for (let i = 0; i < D.length; i += 4) for (let a = 0; a < 3; a++) put(D, i + a, LIN[D[i + a]] * to[a]); else reskin(hex(H.skin), to)(D); g.putImageData(d, 0, 0); }
    const lay = (img, id, spot) => { const P = PAINTED[id], r = H.half / HEADS[id].half, sx = F.across * r / P.across, sy = F.down * r / P.down; g.drawImage(img, F.mid - P.mid * sx, F[spot] - P[spot] * sy, P.w * sx, P.h * sy); }; g.imageSmoothingQuality = 'high'; lay(lips, mouth, 'mouth'); lay(look, eyes, 'eyes');
    return URL.createObjectURL(await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('no picture')), 'image/png')));
  })().catch(e => { painted.delete(k); throw e; })); return painted.get(k);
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

// pieces: the character's own files, the first with the bones. Takes off their hair or face, puts the chosen one on, and dyes the hair.
// Returns { blink, hair }: the pictures of open and closed eyes, and whose hair it is now, if not their own.
export async function dressHead(who, pieces, look) {
  const own = HEADS[who], { bones } = pieces[0]; let blink = null;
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
  if (look.face) {
    const { out, H } = await take(look.face, isFace, 'face'); strip(isFace); const from = hex(H.skin), to = hex(own.skin), k = to.map((v, a) => v / from[a]);
    for (const { p, p0 } of out) if (p0.name === 'face') p.name = 'portrait'; else if (!['gold', 'silver'].includes(p0.name)) { if (p.map && !H.drawn) p.map = await repaint(p.map, look.face + who, reskin(from, to)); else tintPart(p, c => c.map((v, a) => v * k[a])); }
    pieces[0].parts.push(...out.map(o => o.p));
  }
  const other = (look.hair ?? who) !== (look.face ?? who);          // not the hair this face was painted for
  if (look.face || look.eyes || look.mouth || other && PAINTED[who].bare) {
    const face = look.face ?? who, [open, shut] = await Promise.all([false, true].map(s => portrait(who, face, look.eyes ?? face, look.mouth ?? face, other, s))); blink = { from: open, to: shut };
    for (const d of pieces) for (const p of d.parts ?? []) if (p.name === (look.face ? 'portrait' : 'face') && p.map) { p.map = open; p.name = 'face'; if (HEADS[face].drawn) tintPart(p, () => [1, 1, 1]); }
  }
  if (look.hair) { const { out } = await take(look.hair, isHair, 'hair'); strip(isHair); pieces[0].parts.push(...out.map(o => o.p)); }
  if (Object.keys(HAIR_FIT).some(k => k in look)) shapeHair(who, pieces, look);
  if (look.dye) {
    const to = hex(look.dye), home = base + own.art; skull = headBones(bones);
    for (const d of pieces) for (const p of d.parts ?? []) {
      if (bead(p)) continue; if (flat(p)) p.main = mains(p, bones); const t = isHair(p, who); if (!t) continue; const mean = (() => { const C = bytes(p.col); let s = 0; for (let i = 0; i < C.length; i += 3) s += luma((C[i] / 255) ** 2, (C[i + 1] / 255) ** 2, (C[i + 2] / 255) ** 2); return Math.max(0.004, s / (C.length / 3)); })();
      if (p.map) { p.map = await repaint(new URL(p.map, home).href, look.dye, dye(to)); if (mean < 0.6) tintPart(p, () => [1, 1, 1]); } else if (t === true) tintPart(p, c => shadeOf(luma(...c), mean, to.map(v => v * (p.name === 'inner' ? 0.6 : 1)))); else { const C = bytes(p.col); tintPart(p, c => c); const D = bytes(p.col), P = unpack(p); for (let i = 0; i < P.length / 3; i++) if (t(i, P, C)) to.forEach((v, a) => { D[i * 3 + a] = Math.round(Math.sqrt(v * 0.35) * 255); }); p.col = text(D); }
      p.look = { ...p.look, ...(p.look.line && { ink: inkOf(to) }), ...(p.look.rim && { rim: to.map(v => v * 0.5) }) };
    }
  }
  for (const d of pieces) for (const p of d.parts ?? []) delete p.main;
  return { blink, hair: look.hair ?? null };
}

// How the hair of someone else swings, wherever it is worn. room(y): half width, front and back of what the hair must stay outside of, in the chest's frame.
const CHAINS = {
  wander: { solo: ['hairF', 'hairB', 'hairL', 'hairR'], ahoge: 1 }, lotus: { back: [5, 3], lock: 2, wisp: 3 }, daisy: { bob: 6, braid: 3 }, metachan: { back: [5, 4], lock: 2 },
};
export function hairChains(from, fig, { calm = 1, room, seat = () => null }) {
  const { bones, at, tips } = fig, C = CHAINS[from], list = [], inv = bones.chest.matrixWorld.clone(), run = (n, k) => Array.from({ length: k }, (_, i) => 'new:' + n + i);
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
  return list;
}
