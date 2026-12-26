// 會動的臉：眨眼、轉眼珠、表情和說話的嘴形。
// A face that moves: each eye blinks by itself, the irises look about, brows and mouth make expressions, and the mouth moves with talking.
// The face is drawn on a canvas, only when something in it has changed. At rest the character wears their own picture, untouched.
//
//   const face = await createFace(fig, 'wander')      null for someone whose face has no shapes yet
//   face.feel = 'smile'                               an expression of FEELINGS, null for none
//   face.drive = { shutL: 1, open: 0.4 }              what comes from outside, such as a camera: any of REST, null to let go
//   face.update(dt, { shut, talk, look: [x, y], act })
import * as THREE from 'three';
import * as wander from './wander.js';
const DRAWN = { wander };

// Everything that can move. shut 0 open, 1 closed, below 0 wide. look: -1 to 1, to their left and up. brow: up. tilt: the inner ends up. lift: the corners of the mouth up.
export const REST = { shutL: 0, shutR: 0, squint: 0, lookX: 0, lookY: 0, browL: 0, browR: 0, tilt: 0, open: 0, wide: 1, round: 0, lift: 0, teeth: 0 };
export const FEELINGS = {
  smile: { squint: 0.5, browL: 0.12, browR: 0.12, lift: 0.85, wide: 1.12 },
  surprise: { shutL: -0.3, shutR: -0.3, browL: 1, browR: 1, tilt: 0.15, open: 0.34, wide: 0.5, round: 1 },
  sad: { shutL: 0.2, shutR: 0.2, browL: 0.1, browR: 0.1, tilt: 1, lookY: -0.35, lift: -0.75, wide: 0.88 },
  angry: { shutL: 0.14, shutR: 0.14, squint: 0.35, browL: -0.75, browR: -0.75, tilt: -1, lift: -0.6, wide: 0.92 },
};
export const MOUTHS = { shut: {}, a: { open: 0.78, wide: 0.86, round: 0.45, teeth: 0.5 }, i: { open: 0.2, wide: 1.1, teeth: 1 }, u: { open: 0.22, wide: 0.42, round: 1 }, e: { open: 0.42, wide: 1, round: 0.2, teeth: 0.8 }, o: { open: 0.58, wide: 0.56, round: 1 } };
// What the face does with a gesture (src/life/acts.js).
const WITH = { laugh: { ...FEELINGS.smile, open: 0.5, wide: 1.05, teeth: 0.9 }, yawn: { open: 0.85, wide: 0.72, round: 1, browL: 0.4, browR: 0.4 }, wave: FEELINGS.smile, hug: FEELINGS.smile };
const MOUTH = ['open', 'wide', 'round', 'teeth'], KEYS = Object.keys(REST), BLINK = 0.21;
const RATE = { shutL: 16, shutR: 16, open: 20, wide: 20, round: 20, teeth: 20, lookX: 22, lookY: 22 };

// How far the lids are, a time after a blink began: down quickly, up a little slower.
export const blinkAt = t => t < 0 || t > BLINK ? 0 : t < 0.07 ? t / 0.07 : t < 0.1 ? 1 : 1 - (t - 0.1) / (BLINK - 0.1);

// The movement alone, without a picture, for the tests.
export function createMoves(random = Math.random) {
  const now = { ...REST }, want = { ...REST }; let next = 2.5, blink = 1, sound = 'shut', left = 0, glance = [0, 0], still = 3;
  return {
    now, feel: null, drive: null,
    update(dt, { shut = false, talk = false, look = null, act = null, calm = false } = {}) {
      const from = WITH[act] ?? FEELINGS[this.feel] ?? {}, out = this.drive; Object.assign(want, REST, from);
      if (talk) {                                     // syllables of uneven length, with a pause now and then
        if ((left -= dt) < 0) { sound = random() < 0.2 || sound !== 'shut' && random() < 0.12 ? 'shut' : 'aiueoae'[Math.floor(random() * 7)]; left = sound === 'shut' && random() < 0.4 ? 0.25 + random() * 0.4 : 0.09 + random() * 0.1; }
        const m = MOUTHS[sound]; for (const k of MOUTH) want[k] = m[k] ?? REST[k]; want.lift *= 0.6;
      } else left = 0;
      if (!calm && (still -= dt) < 0) { const away = random() < 0.35; glance = away ? [(random() - 0.5) * 0.7, (random() - 0.6) * 0.3] : [0, 0]; still = away ? 0.5 + random() * 0.9 : 2 + random() * 4; }
      const [x, y] = look ?? glance; want.lookX += x; want.lookY += y;
      if ((next -= dt) < 0) { blink = 0; next = random() < 0.15 ? 0.32 : 2.2 + random() * 3.6; } blink += dt;
      if (out) for (const k of KEYS) if (Number.isFinite(out[k])) want[k] = out[k];
      if (shut) want.shutL = want.shutR = 1; want.lookX = Math.min(1, Math.max(-1, want.lookX)); want.lookY = Math.min(1, Math.max(-1, want.lookY));
      for (const k of KEYS) now[k] += (want[k] - now[k]) * (1 - Math.exp(-dt * (RATE[k] ?? 9)));
      const b = out && ('shutL' in out || 'shutR' in out) ? 0 : blinkAt(blink), seen = { ...now }; for (const k of ['shutL', 'shutR']) seen[k] = Math.max(now[k], now[k] + (1 - now[k]) * b); return seen;
    },
  };
}
const near = (a, b) => KEYS.every(k => Math.abs(a[k] - b[k]) < 0.012);

const skins = new Map(), skinOf = url => { if (!skins.has(url)) skins.set(url, new THREE.ImageLoader().loadAsync(url)); return skins.get(url); };
export async function createFace(fig, who) {
  const art = DRAWN[who]; if (!art || !fig.skins?.length) return null; const skin = await skinOf(new URL('../' + art.SKIN, import.meta.url).href);
  const canvas = Object.assign(document.createElement('canvas'), { width: art.SIZE[0], height: art.SIZE[1] }), g = canvas.getContext('2d'), own = fig.skins.map(m => m.map), map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = 4;
  const moves = createMoves(); let drawn = null, plain = true, wait = 0;
  // The own picture at rest, the drawing otherwise.
  const show = s => { const rest = near(s, REST); if (rest !== plain) { plain = rest; fig.skins.forEach((m, i) => { m.map = rest ? own[i] : map; }); } if (rest || drawn && near(s, drawn)) return; art.paint(g, skin, s); drawn = { ...s }; map.needsUpdate = true; };
  art.paint(g, skin, REST); map.needsUpdate = true;
  return {
    get feel() { return moves.feel; }, set feel(v) { moves.feel = v && FEELINGS[v] ? v : null; }, get drive() { return moves.drive; }, set drive(v) { moves.drive = v; },
    map, show,
    // At most 30 drawings a second: each one is sent to the graphics card, which a slow laptop feels.
    update(dt, o) { const s = moves.update(dt, o); if ((wait -= dt) > 0) return; wait = Math.max(0, wait + 1 / 31); show(s); },
    dispose() { fig.skins.forEach((m, i) => { m.map = own[i]; }); map.dispose(); },
  };
}
