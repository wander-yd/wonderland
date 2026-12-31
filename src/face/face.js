// 會動的臉：眨眼、轉眼珠、表情和說話的嘴形。
// A face that moves: each eye blinks by itself, the irises look about, brows and mouth make expressions, and the mouth moves with talking.
// Two ways to draw it: pieces of their own picture that the graphics card moves (parts.js), or shapes painted on a canvas (wander.js). At rest the character wears their own picture, untouched.
//
//   const face = await createFace(fig, 'wander')      null for someone who has neither pieces nor shapes; or the shapes themselves, as wander.js has them
//   face.feel = 'smile'                               an expression of FEELINGS, null for none
//   face.drive = { shutL: 1, open: 0.4 }              what comes from outside, such as a camera: any of REST, null to let go
//   face.update(dt, { shut, talk, look: [x, y], act, calm })
//   face.head                                         how the head joins in: [to their left, down, to their right shoulder], in degrees (src/people/body.js)
//   face.detail(level)                                'low': fewer drawings, and nothing shows through the hair
import * as THREE from 'three';
import * as wander from './wander.js';
import { createThrough } from './through.js';
import { createSeen, sheetFor } from './seen.js';
import { loadParts, createParts } from './parts.js';
import { clamp, smooth } from '../maths.js';
const DRAWN = { wander };

// Everything that can move. shut 0 open, 1 closed, below 0 wide. look: -1 to 1, to their left and up. brow: up. tilt: the inner ends up. lift: the corners of the mouth up.
// happy: shut eyes that laugh. iris: its size. slant: the upper lids go down towards the nose. inn: the brows go together. arch: they bend. uneven: one brow up, one down. side: one corner of the mouth higher. wave: a wavy mouth. blush, shine: warm cheeks, more light in the eyes.
export const REST = { shutL: 0, shutR: 0, squint: 0, lookX: 0, lookY: 0, browL: 0, browR: 0, tilt: 0, open: 0, wide: 1, round: 0, lift: 0, teeth: 0, happy: 0, iris: 1, slant: 0, inn: 0, arch: 0, uneven: 0, side: 0, wave: 0, blush: 0, shine: 0 };
// 可以改：每種表情的樣子。數字越大越誇張，0 是不動（wide 和 iris 是 1）。每個字的意思在上面。
export const FEELINGS = {
  smile: { shutL: 0.03, shutR: 0.03, squint: 1.1, iris: 1.05, browL: 0.7, browR: 0.7, arch: 0.8, lift: 1.7, wide: 1.35, blush: 0.4, shine: 0.8 },
  laugh: { shutL: 1, shutR: 1, happy: 1, browL: 1.3, browR: 1.3, arch: 1, open: 0.78, wide: 1.3, lift: 1.5, teeth: 1, blush: 0.75 },
  surprise: { shutL: -0.75, shutR: -0.75, iris: 0.82, browL: 2.1, browR: 2.1, arch: 1, open: 0.72, wide: 0.62, round: 1 },
  sad: { shutL: 0.24, shutR: 0.24, slant: -1.1, squint: 0.5, browL: 0.5, browR: 0.5, tilt: 1.9, inn: 0.5, lookY: -0.45, lift: -1.35, wide: 0.8, wave: 0.25, shine: 0.9 },
  angry: { shutL: 0.16, shutR: 0.16, slant: 1.3, squint: 0.9, iris: 0.9, browL: -1.25, browR: -1.25, tilt: -1.8, inn: 0.9, open: 0.5, wide: 1.15, lift: -1.3, round: 0.1, teeth: 1 },
  shy: { shutL: 0.22, shutR: 0.22, squint: 0.5, lookX: 0.95, lookY: -0.3, browL: 0.3, browR: 0.7, tilt: 1.1, lift: -0.3, wide: 0.72, wave: 1, blush: 1.1, shine: 0.3 },
  proud: { shutL: 0.2, shutR: 0.3, squint: 0.9, browL: 1.4, browR: -0.4, uneven: 1, lift: 1, side: 0.9, wide: 1.1, lookX: 0.1 },
};
// 可以改：做表情時頭怎麼動，單位是度：[轉向自己的左邊, 低頭, 歪向自己的右肩]。
export const HEADS = { smile: [0, 0, 5], laugh: [0, -5, -7], surprise: [0, -5, 0], sad: [0, 9, 5], angry: [0, 6, 0], shy: [-12, 5, 4], proud: [5, -4, -5] };
export const MOUTHS = { shut: {}, a: { open: 0.78, wide: 0.86, round: 0.45, teeth: 0.5 }, i: { open: 0.2, wide: 1.1, teeth: 1 }, u: { open: 0.22, wide: 0.42, round: 1 }, e: { open: 0.42, wide: 1, round: 0.2, teeth: 0.8 }, o: { open: 0.58, wide: 0.56, round: 1 } };
// What the face does with a gesture (src/life/acts.js). The gesture moves the head itself.
const WITH = { laugh: FEELINGS.laugh, yawn: { open: 0.85, wide: 0.72, round: 1, browL: 0.4, browR: 0.4 }, wave: FEELINGS.smile, hug: FEELINGS.smile };
const MOUTH = ['open', 'wide', 'round', 'teeth'], KEYS = Object.keys(REST), LIPS = [...MOUTH, 'lift', 'side', 'wave'], EYES = KEYS.filter(k => !LIPS.includes(k)), GLINT = ['glintX', 'glintY'], NONE = {}, BLINK = 0.21;

// How each part gets from one expression to the next. They don't move together: the brows lead, eyes and mouth follow, the cheeks warm up slowly.
// 可以改：[多快, 晃不晃（1 不晃，越小晃得越多）, 晚幾秒才開始]。
export const HOW = {
  browL: [15, 0.5, 0], browR: [15, 0.5, 0], arch: [15, 0.5, 0], uneven: [15, 0.5, 0], tilt: [15, 0.55, 0.02], inn: [15, 0.6, 0.02], slant: [20, 0.7, 0.05], shutL: [26, 0.8, 0.05], shutR: [26, 0.8, 0.05], happy: [40, 1, 0.05], squint: [14, 0.7, 0.08], iris: [18, 0.4, 0.05],
  lookX: [32, 0.9, 0], lookY: [32, 0.9, 0], open: [20, 0.55, 0.09], wide: [18, 0.55, 0.09], round: [20, 0.8, 0.09], teeth: [24, 1, 0.09], lift: [16, 0.55, 0.1], side: [16, 0.55, 0.1], wave: [16, 1, 0.09], blush: [3.2, 1, 0.2], shine: [10, 1, 0.1],
};
const NOD = [8.5, 0.55, 0.06], RIGHT = 0.035;       // the head, and how much later their right eye and brow are than the left ones
const late = k => HOW[k][2] + (k === 'shutR' || k === 'browR' ? RIGHT : 0);
// What comes from a camera moves already and only needs smoothing: it follows at these speeds, without a delay and without swinging.
const RATE = { shutL: 16, shutR: 16, open: 20, wide: 20, round: 20, teeth: 20, lookX: 22, lookY: 22 };

// How far the lids are, a time after a blink began: down quickly, up a little slower.
export const blinkAt = t => t < 0 || t > BLINK ? 0 : t < 0.07 ? t / 0.07 : t < 0.1 ? 1 : 1 - (t - 0.1) / (BLINK - 0.1);

// A value on a spring. s: { x, v }.
function pull(s, to, [quick, swing], dt) { const n = Math.max(1, Math.ceil(dt * 160)), h = Math.min(dt, 0.1) / n; for (let i = 0; i < n; i++) { s.v += ((to - s.x) * quick * quick - 2 * swing * quick * s.v) * h; s.x += s.v * h; } }
// How much of an expression there is, 0 to 1. Small things like a glance, a blink or talking are none.
export const muchOf = s => smooth(Math.max(Math.abs(s.browL), Math.abs(s.browR), Math.abs(s.tilt), Math.abs(s.lift) * 0.7, s.happy * Math.max(s.shutL, 0), s.blush), 0.35, 0.65);

// The movement alone, without a picture, for the tests.
export function createMoves(random = Math.random) {
  const now = { ...REST }, want = { ...REST }, spring = Object.fromEntries(KEYS.map(k => [k, { x: REST[k], v: 0 }])), light = GLINT.map(() => ({ x: 0, v: 0 })), nod = [0, 1, 2].map(() => ({ x: 0, v: 0 })), head = [0, 0, 0];
  let next = 2.5, blink = 1, sound = 'shut', left = 0, glance = [0, 0], still = 3, to = NONE, from = NONE, turn = null, was = null, since = 9, over = 0, before = 0;
  return {
    now, head, feel: null, drive: null,
    update(dt, { shut = false, talk = false, look = null, act = null, calm = false } = {}) {
      const goal = WITH[act] ?? FEELINGS[this.feel] ?? NONE, out = this.drive, joins = WITH[act] ? null : HEADS[this.feel] ?? null;
      if (goal !== to || joins !== turn) { from = to; to = goal; was = turn; turn = joins; since = 0; if (blink > BLINK) { blink = 0; next = Math.max(next, 1); } }       // a new expression often comes with a blink
      since += dt; for (const k of KEYS) want[k] = (since > late(k) ? to : from)[k] ?? REST[k];
      if (talk) {                                     // syllables of uneven length, with a pause now and then
        if ((left -= dt) < 0) { sound = random() < 0.2 || sound !== 'shut' && random() < 0.12 ? 'shut' : 'aiueoae'[Math.floor(random() * 7)]; left = sound === 'shut' && random() < 0.4 ? 0.25 + random() * 0.4 : 0.09 + random() * 0.1; }
        const m = MOUTHS[sound]; for (const k of MOUTH) want[k] = m[k] ?? REST[k]; want.lift *= 0.6; want.browL += want.open * 0.3; want.browR += want.open * 0.3;
      } else left = 0;
      if (!calm && (still -= dt) < 0) { const away = random() < 0.35; glance = away ? [(random() - 0.5) * 0.7, (random() - 0.6) * 0.3] : [0, 0]; still = away ? 0.5 + random() * 0.9 : 2 + random() * 4; }
      const [x, y] = look ?? glance; want.lookX += x; want.lookY += y;
      if ((next -= dt) < 0) { blink = 0; next = random() < 0.15 ? 0.32 : 2.2 + random() * 3.6; } blink += dt;
      if (out) for (const k of KEYS) if (Number.isFinite(out[k])) want[k] = out[k];
      if (shut) want.shutL = want.shutR = 1; want.lookX = clamp(want.lookX, -1, 1); want.lookY = clamp(want.lookY, -1, 1);
      const side = now.lookX; for (const k of KEYS) { const s = spring[k]; if (out && Number.isFinite(out[k])) { s.x += (want[k] - s.x) * (1 - Math.exp(-dt * (RATE[k] ?? 9))); s.v = 0; } else pull(s, want[k], calm ? [HOW[k][0], 1] : HOW[k], dt); now[k] = s.x; }
      const aim = since > NOD[2] ? turn : was; nod.forEach((s, i) => { pull(s, calm ? 0 : aim?.[i] ?? 0, NOD, dt); head[i] = Math.abs(s.x) < 0.01 && !aim ? 0 : s.x; });
      const b = out && ('shutL' in out || 'shutR' in out) ? 0 : blinkAt(blink), seen = { ...now }; for (const k of ['shutL', 'shutR']) seen[k] = now[k] + (1 - now[k]) * b;
      for (const k of ['open', 'teeth', 'happy', 'blush', 'shine', 'squint']) seen[k] = Math.max(0, seen[k]); seen.happy = Math.min(1, seen.happy); for (const k of ['lookX', 'lookY']) seen[k] = clamp(seen[k], -1, 1);
      // The light in the eyes is loose: it stays behind when they move, and sways.
      const push = calm || !dt ? [0, 0] : [-(now.lookX - side) / dt * 0.05 - nod[0].v * 0.005, nod[1].v * 0.007 + (seen.shutL - before) / dt * 0.03]; before = seen.shutL;
      light.forEach((s, i) => { pull(s, clamp(push[i], -0.9, 0.9), [22, 0.3], dt); seen[GLINT[i]] = s.x; });
      over += (muchOf(now) - over) * (1 - Math.exp(-dt * 7)); seen.over = over < 0.01 ? 0 : over; return seen;
    },
  };
}
const near = (a, b, keys = KEYS) => keys.every(k => Math.abs(a[k] - b[k]) < 0.02) && (keys === LIPS || GLINT.every(k => Math.abs((a[k] ?? 0) - (b[k] ?? 0)) < 0.12));       // too little to see

const skins = new Map(), skinOf = url => { if (!skins.has(url)) skins.set(url, new THREE.ImageLoader().loadAsync(url)); return skins.get(url); };
// Shapes on a canvas over the skin, drawn only when something in them has changed, and only as large as they are seen (seen.js): the whole canvas goes to the graphics card
// each time, 5 MB of it, and a phone stands still for a moment while it does.
async function painted(fig, art) {
  const skin = await skinOf(new URL('../' + art.SKIN, import.meta.url).href), [W, H] = art.SIZE, own = fig.skins.map(m => m.map), sheets = new Map(), seen = createSeen(fig), through = createThrough(fig, art); let share = 0, drawn = null, plain = true;
  const sheet = k => {
    if (!sheets.has(k)) {
      const c = () => Object.assign(document.createElement('canvas'), { width: Math.round(W * k), height: Math.round(H * k) }).getContext('2d'), g = c(); let under = skin; g.scale(g.canvas.width / W, g.canvas.height / H); if (k < 1) { const u = c(); u.imageSmoothingQuality = 'high'; u.drawImage(skin, 0, 0, u.canvas.width, u.canvas.height); under = u.canvas; }
      const map = new THREE.CanvasTexture(g.canvas); map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = 4; sheets.set(k, { g, map, skin: under });
    }
    return sheets.get(k);
  };
  const wear = map => fig.skins.forEach((m, i) => { m.map = map ?? own[i]; });
  return {
    get map() { return sheet(share || 1).map; }, through, slow: true, seen,
    // tall: how large it is seen. Without it, as for a picture of the face alone, it is painted whole.
    show(s, tall = Infinity) {
      if (near(s, REST)) { if (!plain) { plain = true; wear(null); } return; }
      const k = sheetFor(tall, H, share), { g, map, skin } = sheet(k), other = k !== share; share = k;
      if (other || !(drawn && near(s, drawn))) { art.paint(g, skin, s); drawn = { ...s }; map.needsUpdate = true; } if (other || plain) { plain = false; wear(map); }
    },
    rest() { if (!plain) { plain = true; wear(null); } },
    dispose() { wear(null); for (const { map } of sheets.values()) map.dispose(); },
  };
}
// Pieces of the own picture. Only the half that moves, eyes or lips, is put together; the other stays the picture.
function pieced(fig, art) {
  const own = createParts(fig, art), through = createThrough(fig, own); let drawn = null;
  return {
    through,
    show(s) { if (drawn && near(s, drawn)) return; drawn = { ...s }; own.show(s, !near(s, REST, EYES), !near(s, REST, LIPS)); },
    dispose() { own.show(REST, false, false); },
  };
}

// brows: for somebody whose brows are not in the face picture but things of their own (src/coco/brows.js): { show(s) }.
export async function createFace(fig, who, brows = null) {
  if (!fig.skins?.length) return null; const known = typeof who === 'string', cut = known && await loadParts(who), art = known ? DRAWN[who] : who, face = cut ? pieced(fig, cut) : art ? await painted(fig, art) : null; if (!face) return null;
  const moves = createMoves(), { through } = face; let wait = 0, low = false;
  const show = (s, tall) => { face.show(s, tall); brows?.show(s); through.show(low ? 0 : s.over ?? 0, s); };
  return {
    get feel() { return moves.feel; }, set feel(v) { moves.feel = v && FEELINGS[v] ? v : null; }, get drive() { return moves.drive; }, set drive(v) { moves.drive = v; }, get head() { return moves.head; }, get now() { return moves.now; },
    get map() { return face.map; }, show, detail(level) { low = level === 'low'; },
    // A painted face is drawn at most 24 times a second, as in a film, and not at all while nobody sees it: each drawing is sent to the graphics card, which a phone and a slow laptop feel. Pieces send nothing and may move with every picture.
    update(dt, o) {
      const s = moves.update(dt, o); if (!face.slow) return show(s);
      if ((wait -= dt) > 0) return; wait = Math.max(0, wait + 1 / (low ? 16 : 24)); const tall = face.seen.take(); if (tall) show(s, tall); else { face.rest(); through.show(0, s); wait = 0; }      // looked at again, it is painted with the very next picture
    },
    dispose() { face.dispose(); through.dispose(); },
  };
}
