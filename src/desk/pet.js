// 桌面上的角色：沒有木屋，只畫這一位，把畫好的圖交給 Windows 程式貼在桌面上。
// One character alone, for the Windows app (apps/windows/Pet.cs). This page is never seen itself: the app says when a picture is due,
// this draws it, and lays the pixels in memory that both share. The app puts them on the desktop, where the empty parts let the mouse through.
//
// From the app: { kind: 'screen', left, right, floor, scale, at } (at: where they were, if they have been drawn before) · { kind: 'tick', dt, mouse: [x, y], others: [x, …] } · 'click' · { kind: 'hold', x, y } · 'drop'
// To the app:   { kind: 'ready', words } · { kind: 'picture', x, y, wait }      x, y: the left upper corner on the screen. wait: milliseconds until the next.
import * as THREE from 'three';
import { person } from '../people/all.js';
import { lean } from '../around.js';
import { actsOf } from '../life/acts.js';
import { lookOf } from '../maker/page.js';
import { wornBy } from '../wardrobe/page.js';
import { createStudio } from '../pose/before/studio.js';
import { POSES, solve } from '../pose/presets.js';
import { createMind } from './mind.js';
import { t } from '../words.js';

const app = globalThis.chrome?.webview, who = new URLSearchParams(location.search).get('who') ?? 'daisy', one = person(who);
// The part of the world in the picture, in metres. LOW is under the soles.
const WIDE = 1.7, TALL = 2.0, LOW = 0.05;
// 可以改：坐着和打瞌睡時的姿勢，名字在 src/pose/presets.js。TURN 是坐下時轉向旁邊多少，0 是正對你。
const SITS = { sit: 'floor', doze: 'hugging' }, TURN = 0.55;
// 可以改：穿裙子的角色（person.js 的 skirt）跪坐，手放在腿上。
const KNEES = { run(k) { k.kneel(); k.up(0.045); k.trunk(-4); k.hand('LR', 'upperLeg', [-0.05, -0.14, 0.03], { x: -60 }); } };

// 可以改：桌面上的光。BRIGHT 是多亮；SUN 是光從哪裏來（右、上、前），數字越大，亮暗差越多。
const BRIGHT = 0.9, SUN = [-0.25, 0.3, 0.5];
// 可以改：被拎起來時腿垂下多少，0 是縮起膝蓋，4 是完全伸直。
const HANG = 3.2;

// wide, tall: the size of the picture in metres, where another one fits better (a phone, src/desk/phone.js). base: its lower edge above the soles. pivot: the height that mind.tilt leans them about.
export async function createPet({ canvas, scale, mind = createMind(), wide = WIDE, tall = TALL, base = -LOW, pivot = 0 }) {
  const w = Math.round(wide * scale / 4) * 4, h = Math.round(tall * scale / 4) * 4;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power', preserveDrawingBuffer: true }), gl = renderer.getContext();
  renderer.setPixelRatio(1); renderer.setSize(w, h, false); renderer.setClearColor(0, 0);
  const cam = new THREE.OrthographicCamera(-w / scale / 2, w / scale / 2, base - pivot + h / scale, base - pivot, 1, 14), scene = new THREE.Scene();
  const her = await one.make(() => 0, 1, { shape: lookOf(who) }); scene.add(her.group); her.group.visible = true; her.detail('medium'); her.setLight?.(new THREE.Color(BRIGHT, BRIGHT, BRIGHT)); if (her.sun) lean(her.sun, { side: [0, 1, 2].map(() => new THREE.Vector3(...SUN)) });
  const worn = await wornBy(who); if (worn) await her.wear(worn);
  const { motion } = her, acts = actsOf(motion), studio = createStudio({ people: () => [{ id: who, zh: one.zh, motion }] }), player = { x: 0, y: 0, z: 0, facing: 0, speed: 0, vx: 0, vz: 0, moves: null }, eye = new THREE.Vector3();
  let sits = null, turned = 0;
  const pet = {
    w, h, her, mind,
    step(dt, mouse = null) {
      mind.step(dt); const pose = SITS[mind.doing] ?? null, to = pose ? TURN : 0; turned += (to - turned) * (1 - Math.exp(-dt * 5));
      if (pose !== sits) { const down = sits && pose && one.skirt; sits = pose; if (down) { /* the same on their knees, asleep or not */ } else if (pose) { const { body } = studio.take(who); body.pose = solve(body, one.skirt ? KNEES : POSES.find(p => p.id === pose)); } else studio.release(who); if (mind.doing === 'doze') acts.play('doze', { long: Infinity }); else if (acts.name === 'doze') acts.stop(); }
      if (mind.act) { acts.play(mind.act); mind.act = null; }
      // Long steps are made of short ones, or hair and ribbons would leap.
      const n = Math.max(1, Math.ceil(dt * 30)), d = dt / n;
      for (let i = 0; i < n; i++) {
        player.vx = mind.speed; player.speed = Math.abs(mind.speed); player.x += mind.speed * d; player.y = mind.air ? 0.3 : 0; player.facing = mind.facing + turned;
        player.moves = { crouch: 0, prone: 0, air: mind.air, wind: 0, vy: mind.doing === 'carried' ? HANG : 0 };
        studio.step(d); her.update(d, mouse && !sits ? eye.set(player.x + (mouse[0] - mind.x) / scale, (mind.y - mouse[1]) / scale, 1.6) : null, { player, seating: null });
      }
    },
    // The feet are lifted while they hang in the air, so the picture comes down by as much.
    draw() { cam.position.set(player.x, player.y + pivot, 7); cam.rotation.z = -(mind.tilt ?? 0) * Math.PI / 180; cam.updateMatrixWorld(); renderer.render(scene, cam); },
    // Gets the graphics card ready before the first picture, without holding up the app meanwhile.
    warm: () => { cam.position.set(player.x, player.y + pivot, 7); return renderer.compileAsync(scene, cam); },
    corner: () => mind.corner?.(w, h) ?? [Math.round(mind.x - w / 2), Math.round(mind.y + LOW * scale - h)],
    renderer, gl,
  };
  pet.step(0.5); return pet;
}

if (app) start();
function start() {
  let pet = null, making = null, pixels = null, sent = null; const mind = createMind();
  // Reads the picture without waiting for the graphics card: it is asked for now and fetched at the next tick.
  function reader({ gl, w, h }) {
    const store = gl.createBuffer(); let fence = null, at = null; gl.bindBuffer(gl.PIXEL_PACK_BUFFER, store); gl.bufferData(gl.PIXEL_PACK_BUFFER, w * h * 4, gl.STREAM_READ); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    return {
      get busy() { return !!fence; },
      ask(corner) { at = corner; gl.bindBuffer(gl.PIXEL_PACK_BUFFER, store); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); },
      take(out) { const s = gl.clientWaitSync(fence, 0, 0); if (s === gl.TIMEOUT_EXPIRED) return null; gl.deleteSync(fence); fence = null; gl.bindBuffer(gl.PIXEL_PACK_BUFFER, store); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, out); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); return at; },
    };
  }
  let read = null, owed = 0, lost = false;
  const make = async scale => {
    pet = await createPet({ canvas: document.createElement('canvas'), scale, mind }); read = reader(pet);
    // The graphics card was taken away (a new driver, a sleep): begin again when it is back. The app sends everything a second time then.
    const canvas = pet.renderer.domElement; canvas.addEventListener('webglcontextlost', () => { lost = true; }); canvas.addEventListener('webglcontextrestored', () => location.reload());
    app.postMessage({ kind: 'ready', w: pet.w, h: pet.h, words: { home: t('{who} 回家', { who: one.zh }), open: t('打開木屋') } });
  };
  app.addEventListener('sharedbufferreceived', e => { pixels = new Uint8Array(e.getBuffer()); });
  app.addEventListener('message', ({ data: m }) => {
    if (m.kind === 'screen') { mind.screen(m); making ??= make(m.scale).catch(e => app.postMessage({ kind: 'failed', why: String(e?.message ?? e) })); }
    if (m.kind === 'click') mind.click(); if (m.kind === 'hold') mind.hold(m.x, m.y); if (m.kind === 'drop') mind.drop();
    if (m.kind !== 'tick') return; mind.others = m.others ?? []; owed += Math.min(m.dt, 0.5);
    if (!pixels || !pet || lost) return app.postMessage({ kind: 'wait', wait: lost ? 500 : 100 });
    if (read.busy) { const at = read.take(pixels); if (!at) return app.postMessage({ kind: 'wait', wait: 10 }); sent = at; }
    pet.step(owed, m.mouse); owed = 0; pet.draw(); read.ask(pet.corner());
    app.postMessage(sent ? { kind: 'picture', x: sent[0], y: sent[1], wait: mind.wait } : { kind: 'wait', wait: 10 }); sent = null;
  });
  app.postMessage({ kind: 'here' });
}
