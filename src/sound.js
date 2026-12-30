// 火聲、風聲和腳步聲，隨你的位置變大變小。
// The fire, the wind and your footsteps. Everything follows where you are:
// louder by the hearth, muffled behind a wall, windy outside.
import { fire, furniture, SIZE, FLOOR_Y } from './layout.js';
import { clearShare } from './camera.js';
import { readData, write } from './kept.js';
import { SMALL, render } from './small-sounds.js';

// 可以改：第一次來時的音量，0 到 1。已經調過音量的人，瀏覽器記住的優先。
export const usual = { on: true, fire: 0.8, wind: 0.6, steps: 0.6 };

// How loud and how clear (the highest pitch let through, in Hz) things are at the ears.
export function heard(world, [x, y, z]) {
  const d = Math.hypot(x - fire.at[0], y - fire.at[1], z - fire.at[2]);
  const inside = x > 0 && x < SIZE.w && z > 0 && z < SIZE.d, open = inside && clearShare(world, [x, y, z], [fire.at[0] + 0.1, 0.9, fire.at[2]]) === 1;
  const edge = Math.min(x, z, SIZE.w - x, SIZE.d - z);               // to the nearest outside wall
  return {
    fire: (open ? 1 : inside ? 0.5 : 0.06) / (1 + (d / 2.6) ** 2), fireTone: open ? 12000 : inside ? 1100 : 400,
    wind: inside ? 0.14 + 0.16 * Math.exp(-edge / 0.9) : 1, windTone: inside ? 420 + 500 * Math.exp(-edge / 0.9) : 9000,
  };
}
export function underfoot(x, y, z) {
  if (y < -0.05) return 'snow';
  const f = y > 1.9 ? 1 : 0;
  return furniture.some(({ k, f: g, r: [a, b, w, d] }) => (k === 'rug' || k === 'tatami' || k === 'pad') && g === f && Math.abs(y - FLOOR_Y[f]) < 0.2 && x > a && x < a + w && z > b && z < b + d) ? 'soft' : 'wood';
}

export function createSound(world) {
  const set = { ...usual };
  { const s = readData('sound'); for (const k in usual) if (typeof s?.[k] === typeof usual[k]) set[k] = k === 'on' ? s[k] : Math.min(1, Math.max(0, s[k])); }
  let blow = 1, burn = 1, ctx = null, main, beds = {}, clips = {}, last = 0, foot = 0, wait = 0;
  const s = { set, failed: false, blow: v => { blow = v; }, burn: v => { burn = v; } };      // blow: how hard the wind blows. burn: how high the fire burns

  const load = async name => { const r = await fetch(new URL(`../sounds/${name}.mp3`, import.meta.url)); if (!r.ok) throw new Error(`${name}: ${r.status}`); return ctx.decodeAudioData(await r.arrayBuffer()); };
  // The loops have 0.3 s to spare at both ends, because MP3 adds a little silence there.
  function bed(name, part, long) {
    const gain = ctx.createGain(), tone = ctx.createBiquadFilter(), side = ctx.createStereoPanner?.() ?? null;
    gain.gain.value = 0; tone.type = 'lowpass'; tone.Q.value = 0.3; tone.connect(gain);
    side ? gain.connect(side).connect(main) : gain.connect(main);
    beds[part] = { gain, tone, side };
    return load(name).then(buffer => { const q = ctx.createBufferSource(); Object.assign(q, { buffer, loop: true, loopStart: 0.3, loopEnd: 0.3 + long }); q.connect(tone); q.start(0, 0.3); });
  }
  function snow() {                                                  // three crunches to pick from: noise that breaks up into grains
    const rate = ctx.sampleRate;
    return [0, 1, 2].map(() => {
      const b = ctx.createBuffer(1, rate * 0.3, rate), a = b.getChannelData(0); let low = 0, slow = 0, grain = 0;
      for (let i = 0; i < a.length; i++) {
        const t = i / rate; if (i % 90 === 0) grain = Math.random() ** 2.5;
        low += (Math.random() * 2 - 1 - low) * 0.32; slow += (low - slow) * 0.04;
        a[i] = (low - slow) * (0.25 + grain) * Math.min(1, t / 0.02) * Math.exp(-t * 15) * 0.9;
      }
      return b;
    });
  }
  function begin() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { /* only on iPhone */ }
    ctx = new (globalThis.AudioContext ?? globalThis.webkitAudioContext)();
    main = ctx.createGain(); main.gain.value = 0; main.connect(ctx.destination);
    clips.snow = snow();
    const miss = e => { s.failed = true; console.warn('A sound did not load.', e); };
    bed('fire-soft', 'fire', 56).catch(miss); bed('breeze-soft', 'wind', 22).catch(miss);
    load('steps-soft').then(b => { clips.steps = b; }).catch(miss); load('sit-chair').then(b => { clips.sit = b; }).catch(miss);
  }
  // Browsers stay silent until the first tap or key.
  s.wake = () => { if (!set.on || document.hidden) return; try { if (!ctx) begin(); if (ctx.state !== 'running') ctx.resume().catch(() => {}); } catch (e) { s.failed = true; console.warn(e); } };
  s.change = (k, v) => { set[k] = v; write('sound', set); wait = 0; s.wake(); };
  for (const n of ['pointerup', 'keydown']) addEventListener(n, s.wake, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) ctx?.suspend().catch(() => {}); else if (ctx) s.wake(); });

  function clip(buffer, level, { at = 0, long, rate = 1, tone = 20000, side = 0 } = {}) {
    if (!buffer || !set.on || ctx.state !== 'running') return;
    const q = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    q.buffer = buffer; q.playbackRate.value = rate; g.gain.value = level; f.type = 'lowpass'; f.frequency.value = Math.min(tone, ctx.sampleRate / 2.1);
    const p = side && ctx.createStereoPanner?.(); if (p) p.pan.value = Math.max(-1, Math.min(1, side));
    q.connect(f).connect(g); p ? g.connect(p).connect(main) : g.connect(main); q.start(ctx.currentTime, at, long);
  }
  s.sit = () => ctx && clip(clips.sit, 3.2 * set.steps);

  // One footfall. Wander's own feet call this; the plain figure counts metres instead.
  s.step = ({ x, y, z, run }) => {
    if (!ctx) return; foot++;
    const on = underfoot(x, y, z), rate = 0.92 + Math.random() * 0.16, hard = run ? 1.35 : 1;
    if (on === 'snow') clip(clips.snow[foot % 3], 0.5 * hard * set.steps, { rate });
    else clip(clips.steps, (on === 'soft' ? 1.6 : 3) * hard * set.steps, { at: 0.03 + foot % 6 * 0.35, long: 0.3, rate, tone: on === 'soft' ? 700 : 5000 });
  };

  // walked: metres so far. run: whether the steps are long.
  s.update = (dt, { x, y, z, eye, yaw, walked, speed }) => {
    Object.assign(ear, { x, y: eye, z, yaw });
    if (!ctx) { last = walked; return; }
    const stride = speed > 3 ? 1.05 : 0.68;
    if (speed < 0.3) last = walked - stride * 0.6;                   // the first step comes soon after setting off
    else if (walked - last > stride) {
      last = walked; s.step({ x, y, z, run: speed > 3 });
    }
    if ((wait -= dt) > 0) return; wait = 0.1;
    const h = heard(world, [x, eye, z]), now = ctx.currentTime, ease = (p, v) => p.setTargetAtTime(v, now, 0.35);
    main.gain.setTargetAtTime(set.on ? 1 : 0, now, 0.15);
    ease(beds.fire.gain.gain, Math.min(1.6, h.fire * set.fire * 2.2 * burn)); ease(beds.fire.tone.frequency, h.fireTone);
    ease(beds.wind.gain.gain, Math.min(1.6, h.wind * set.wind * blow)); ease(beds.wind.tone.frequency, h.windTone);
    if (beds.fire.side) {                                            // the fire crackles from its own side
      const dx = fire.at[0] - x, dz = fire.at[2] - z, d = Math.hypot(dx, dz) || 1;
      ease(beds.fire.side.pan, 0.6 * (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / d * Math.min(1, d / 1.5));
    }
  };
  // A small sound at a place in the house: further away it is softer, behind a wall or on another floor duller, and it comes from its side.
  const ear = { x: 0, y: 0, z: 0, yaw: 0 }, small = {};
  s.small = (name, [x, y, z]) => {
    if (!ctx || !SMALL[name]) return; const dx = x - ear.x, dz = z - ear.z, d = Math.hypot(dx, dz, (y - ear.y) * 1.5), open = clearShare(world, [ear.x, ear.y, ear.z], [x, y, z]) > 0, loud = SMALL[name].level * (open ? 1 : 0.4) / (1 + (d / 2) ** 2); if (loud < 0.004) return;
    if (!small[name]) { const a = render(name, ctx.sampleRate); small[name] = ctx.createBuffer(1, a.length, ctx.sampleRate); small[name].copyToChannel(a, 0); }
    clip(small[name], loud * 1.4 * set.steps, { rate: 0.96 + Math.random() * 0.08, tone: open ? 9000 : 900, side: 0.6 * (dx * Math.cos(ear.yaw) - dz * Math.sin(ear.yaw)) / (d || 1) * Math.min(1, d) });
  };
  // Water running into a bathtub or out of it, made of noise. loud: 0 to 1, at your ears.
  let tap = null;
  s.water = loud => {
    if (!ctx || !loud && !tap) return;
    if (!tap) {
      const b = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), a = b.getChannelData(0); let low = 0, drop = 0; for (let i = 0; i < a.length; i++) { if (Math.random() < 0.004) drop = 0.6 + Math.random(); drop *= 0.9985; low += (Math.random() * 2 - 1 - low) * 0.35; a[i] = low * (0.45 + drop * 0.5) * Math.min(1, i / 2000, (a.length - i) / 2000); }
      const q = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); q.buffer = b; q.loop = true; f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.5; g.gain.value = 0; q.connect(f).connect(g).connect(main); q.start(); tap = g;
    }
    tap.gain.setTargetAtTime(loud * 0.8 * set.steps, ctx.currentTime, 0.2);
  };
  s.state = () => ({ on: set.on, running: ctx?.state ?? 'waiting', fire: beds.fire?.gain.gain.value, wind: beds.wind?.gain.gain.value, steps: foot, failed: s.failed });
  return s;
}
