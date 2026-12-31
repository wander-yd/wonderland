// 屋子裏的聲音：柴火、風、腳步、水、小聲音和音樂，隨你的位置變大變小。
// All that is heard. The parts are in src/hearing: ways.js (doors and walls), air.js (loudness, sides, echo), music.js, doings.js (what everyone does), recorded.js (the small sounds that are files), steps.js (footsteps), limit.js (nothing crackles when much is loud at once).
// Everything follows where you are: louder by the hearth, dull behind a wall and through the doorway, windy outside.
//
//   sound.at(name, [x, y, z], loud, { after, turn })      a small sound at a place, after so many seconds, played so many times faster; the names are in recorded.js and src/small-sounds.js
//   sound.taste(kind)                    one sound of a slider, for the menu
//   sound.water([{ at, much }])          where water runs just now        sound.purr(at, loud)      Lumo; at: null when he is quiet
//   sound.speak(samples, hz, where, { high, bright })    somebody says it; where(): [x, y, z] of their mouth just now, or null for you. Resolves when it is over. sound.quiet() stops them all
//   sound.outside([{ name, at, much, long, reach }])     the brook and the waterfall: a loop in sounds/small, where it is, how loud
//   sound.trySnow()                      a few steps in the chosen snow, for the menu
//   sound.music                          src/hearing/music.js
import { landY, floorOf, shape } from './land.js';
import { fire, furniture, SIZE, FLOOR_Y } from './layout.js';
import { snowY } from './house.js';
import { readData, write } from './kept.js';
import { SMALL, render } from './small-sounds.js';
import { RECORDED } from './hearing/recorded.js';
import { stepOn, inSnow, snowOf, snowTone, nextPiece, HANDS } from './hearing/steps.js';
import { createWays } from './hearing/ways.js';
import { createAir } from './hearing/air.js';
import { createMusic } from './hearing/music.js';
import { createOwnSongs } from './hearing/own-songs.js';
import { createLimit } from './hearing/limit.js';

// 可以改：第一次來時的音量，0 到 1。small 是開關、翻書這些小聲音，water 是水和沖水，flame 是火柴、蠟燭和添柴，ball 是玩雪，voice 是念出對話，music 是唱片機，score 是很淡的背景音樂。snow 是踩雪聲的種類（src/hearing/steps.js），crisp 是踩雪和小聲音的高音。已經調過音量的人，瀏覽器記住的優先。
export const usual = { on: true, fire: 0.8, wind: 0.6, steps: 0.6, small: 0.6, water: 0.6, flame: 0.6, ball: 0.6, voice: 0.8, music: 0.6, score: 0.3, song: 'ai-piano', snow: 'powder', crisp: 1 };
const FIRE = [fire.at[0] + 0.1, 0.9, fire.at[2]];

// How loud the wind is at the ears, and how clear (the highest pitch let through, in Hz): everywhere outside, through the walls inside.
export function windAt([x, , z]) {
  const inside = x > 0 && x < SIZE.w && z > 0 && z < SIZE.d, near = inside ? Math.exp(-Math.min(x, z, SIZE.w - x, SIZE.d - z) / 0.9) : 1;
  return inside ? { gain: 0.14 + 0.16 * near, tone: 420 + 500 * near } : { gain: 1, tone: 9000 };
}
export const fireAt = (ways, ear) => ways.heard(ear, FIRE);
// How deep the soft snow lies there, metres.
export const snowDeep = (x, z) => Math.max(0, shape.soft ? shape.soft(x, z) : snowY(x, z) - landY(x, z));
export function underfoot(x, y, z) {
  const own = shape.under?.(x, y, z); if (own) return own;
  if (y < landY(x, z) + 0.07) return 'snow';
  const f = floorOf(x, y, z);
  return furniture.some(({ k, f: g, r: [a, b, w, d] }) => (k === 'rug' || k === 'tatami' || k === 'pad') && g === f && Math.abs(y - FLOOR_Y[f]) < 0.2 && x > a && x < a + w && z > b && z < b + d) ? 'soft' : 'wood';
}

export function createSound(world) {
  const set = { ...usual };
  // Whoever had turned all small sounds down keeps that for the ones that now have a slider of their own.
  { const s = readData('sound'); if (typeof s?.small === 'number') for (const k of ['water', 'flame', 'ball']) s[k] ??= s.small; for (const k in usual) if (typeof s?.[k] === typeof usual[k]) set[k] = typeof usual[k] === 'number' ? Math.min(1, Math.max(0, s[k])) : s[k]; set.snow = snowOf(set.snow).id; }
  let blow = 1, burn = 1, camp = null, ways = null, ctx = null, main, air = null, wind = null, level = 'high', beds = {}, clips = {}, files = new Map(), last = 0, foot = 0, trod = [], held = {}, wait = 0, flows = [], talkers = new Set(), pet = { at: null, loud: 0 }, count = {};
  // blow: how hard the wind blows. burn: how high the fire burns. camp: where the one in the snow house burns, or null
  let far = [];                                                      // brook and waterfall: what always sounds outside
  const s = { set, outside: list => { far = list; }, failed: false, blow: v => { blow = v; }, burn: v => { burn = v; }, camp: at => { camp = at; }, water: list => { flows = list; }, purr: (at, loud) => { pet = { at, loud }; }, detail(l) { level = l; air?.detail(l); } };
  const own = s.own = createOwnSongs(), music = s.music = createMusic({ own, song: set.song, chosen: id => { set.song = id; write('sound', set); s.told?.(); } });
  // The doorways are looked for in a quiet moment, so that the first touch does not wait for them.
  const find = () => ways ??= createWays(world); (globalThis.requestIdleCallback ?? (f => setTimeout(f, 800)))(find);

  const load = async name => { const r = await fetch(new URL(`../sounds/${name}.mp3`, import.meta.url)); if (!r.ok) throw new Error(`${name}: ${r.status}`); return ctx.decodeAudioData(await r.arrayBuffer()); };
  const miss = e => { s.failed = true; console.warn('A sound did not load.', e); };
  // Something that goes on and on. The loops have 0.3 s to spare at both ends, because MP3 adds a little silence there.
  function loop(name, into, long) { load(name).then(buffer => { const q = ctx.createBufferSource(); Object.assign(q, { buffer, loop: true, loopStart: 0.3, loopEnd: 0.3 + long }); q.connect(into); q.start(0, 0.3); }).catch(miss); }
  function begin() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { /* only on iPhone */ }
    ctx = new (globalThis.AudioContext ?? globalThis.webkitAudioContext)();
    main = ctx.createGain(); main.gain.value = 0; main.connect(createLimit(ctx, ctx.destination)); air = createAir(ctx, main, find()); air.detail(level);
    beds.fire = air.voice(); loop('fire-soft', beds.fire.in, 56);
    // The wind is all round, so it has no place and no echo.
    wind = { tone: ctx.createBiquadFilter(), gain: ctx.createGain() }; wind.tone.type = 'lowpass'; wind.tone.Q.value = 0.3; wind.gain.gain.value = 0; wind.tone.connect(wind.gain).connect(main); loop('breeze-soft', wind.tone, 22);
    for (const on of ['wood', 'snow']) feet(on); load('sit-chair').then(b => { clips.sit = b; }).catch(miss); setTimeout(ahead, 3000);
    music.plug(ctx, air);
  }
  // The file of a floor's steps. Only the snow that is chosen gets loaded.
  function feet(on) { const { file } = stepOn(on, set.snow); return clips[file] ??= load(file).then(b => { clips[file] = b; return b; }).catch(e => { delete clips[file]; miss(e); }); }
  // The files of the small sounds, one after the other once it is quiet, so that a sound falls on its movement also the first time.
  const fetchOne = name => { files.set(name, load('small/' + RECORDED[name].file).then(b => { files.set(name, b); return b; }).catch(e => { files.delete(name); miss(e); })); return files.get(name); };
  const ahead = async () => { for (const name in RECORDED) if (!files.has(name)) await fetchOne(name); };
  let film = false; const hushed = () => music.hush(document.hidden || !set.on || film);
  // While a film is on, the record and the background music wait. Two players on one page also make the headset's button start the wrong one.
  Object.defineProperty(s, 'waits', { get: () => film }); s.film = on => { if (film === !!on) return; film = !!on; hushed(); };
  // Browsers stay silent until the first tap or key.
  s.wake = () => { if (!set.on || document.hidden) return; try { if (!ctx) begin(); if (ctx.state !== 'running') ctx.resume().catch(() => {}); hushed(); } catch (e) { s.failed = true; console.warn(e); } };
  s.change = (k, v) => { set[k] = v; write('sound', set); wait = 0; s.wake(); hushed(); };
  for (const n of ['pointerup', 'keydown']) addEventListener(n, s.wake, true);
  document.addEventListener('visibilitychange', () => { hushed(); if (document.hidden) ctx?.suspend().catch(() => {}); else if (ctx) s.wake(); });

  const ready = () => ctx && set.on && ctx.state === 'running', clip = (buffer, loud, o) => { if (buffer && ready()) air.shot(buffer, null, loud, o); };
  // Sitting down and getting up: the seat creaks when it is one to sit up on, and the clothes rustle.
  s.sit = seat => { if (!seat?.tub && seat?.pose !== 'lie') clip(clips.sit, 3.2 * set.steps); if (!seat?.tub) s.at('cloth', null); };

  // deep: how deep the snow is there, metres.
  function tread(on, run, deep = 0.08) {
    const b = feet(on), { level, tone, parts } = stepOn(on, set.snow); if (!b || b instanceof Promise) return;
    const loud = level * (run ? 1.35 : 1) * (0.86 + Math.random() * 0.28) * set.steps, by = on === 'snow' ? inSnow(deep) : null, top = by ? snowTone(set.crisp) * by.top : tone;
    parts.forEach(({ first, many, every, long, after }, i) => { const n = trod[i] = nextPiece(many, trod[i] ?? -1, Math.random()); clip(b, loud * (by ? by.loud * (i ? by.ball : 1) : 1), { from: 0.03 + (first + n) * every, long, after: (run ? after * 0.6 : after) * (by?.late ?? 1), rate: (0.93 + Math.random() * 0.14) * (by?.rate ?? 1), tone: top }); });
  }
  // A few steps in the snow, wherever you are: for whoever chooses in the menu.
  let trying = 0, left = 0;
  s.trySnow = () => { left = 5; if (trying || !ready()) return; trying = setInterval(() => { if (left-- > 0) tread('snow'); else { clearInterval(trying); trying = 0; } }, 330); };
  // One footfall. Wander's own feet call this; the plain figure counts metres instead.
  s.step = ({ x, y, z, run }) => {
    if (!ctx) return; foot++;
    const on = underfoot(x, y, z); if (on === 'water') s.at('wade', null, 0.6 + 0.4 * Math.random()); else if (on === 'leaves') { tread('soft', run); s.at('leaves', null, run ? 1.2 : 0.9); } else tread(on, run, on === 'snow' ? snowDeep(x, z) : 0);
  };

  // A small sound at a place in the house, or right here when at is null. A recording that is not loaded yet comes a moment late.
  s.at = (name, at, loud = 1, { after = 0, turn = 1 } = {}) => {
    const file = RECORDED[name], made = SMALL[name]; if (!ready() || !file && !made) return; count[name] = (count[name] ?? 0) + 1;
    const { level, top = 20000, of = 'small' } = file ?? made, hands = HANDS[name], b0 = hands && feet('snow');
    if (b0 && !(b0 instanceof Promise)) {
      const { level } = stepOn('snow', set.snow); held[name] ??= [];
      hands.forEach(({ first, many, every, long, after, loud: k }, i) => { const n = held[name][i] = nextPiece(many, held[name][i] ?? -1, Math.random()); air.shot(b0, at, loud * k * level * set.ball, { from: 0.03 + (first + n) * every, long, after, rate: 0.9 + Math.random() * 0.12, tone: snowTone(set.crisp), reach: 2 }); });
      if (name !== 'splat') return;
    }
    const n = file?.many ? held[name] = nextPiece(file.many, held[name] ?? -1, Math.random()) : 0, piece = file?.many ? { from: 0.03 + n * file.every, long: file.long } : {};
    const play = buffer => { if (ready()) air.shot(buffer, at, loud * level * 1.6 * set[of], { ...piece, after: Math.max(0, after - (after ? Math.min(0.12, ctx.outputLatency || ctx.baseLatency || 0) : 0)), rate: turn * (0.96 + Math.random() * 0.08), tone: Math.min(20000, top * 2 ** ((set.crisp - 1) * 2.2)), reach: 2 }); };
    if (!files.has(name)) file ? fetchOne(name) : files.set(name, (() => { const a = render(name, ctx.sampleRate), b = ctx.createBuffer(1, a.length, ctx.sampleRate); b.copyToChannel(a, 0); return b; })());
    const b = files.get(name); b instanceof Promise ? b.then(b => { if (b) play(b); }) : play(b);
  };

  // What a slider in the menu changes, right here, a moment after the last move of the slider.
  let soon = 0; const TASTE = { small: 'click', water: 'flush', flame: 'strike', ball: 'splat' };
  s.taste = k => { clearTimeout(soon); soon = setTimeout(() => s.at(TASTE[k], null), 250); };

  // Somebody speaking. It follows them through the house, and comes dull through a wall like everything else. high: how much higher and faster; bright: decibels more of what is high.
  s.speak = (samples, hz, where, { high = 1, bright = 0 } = {}) => {
    if (!ready() || !samples.length) return Promise.resolve(false);
    const b = ctx.createBuffer(1, samples.length, hz), q = ctx.createBufferSource(), f = ctx.createBiquadFilter(), v = air.voice(2.6), one = { move: soon => v.set(where(), 2.4 * set.voice, soon), stop: () => q.stop() };
    b.copyToChannel(samples, 0); q.buffer = b; q.playbackRate.value = high; f.type = 'highshelf'; f.frequency.value = 2200; f.gain.value = bright; q.connect(f).connect(v.in); talkers.add(one); one.move(true);
    return new Promise(done => { q.onended = () => { talkers.delete(one); f.disconnect(); v.end(); done(true); }; q.start(); });
  };
  s.quiet = () => { for (const one of [...talkers]) one.stop(); };

  // What is only heard at times: its file is loaded the first time.
  const later = (name, long, reach) => beds[name] ??= (v => { loop('small/' + name, v.in, long); return v; })(air.voice(reach));
  // walked: metres so far. run: whether the steps are long.
  s.update = (dt, { x, y, z, eye, yaw, walked, speed }) => {
    if (!ctx) { last = walked; return; }
    const stride = speed > 3 ? 1.05 : 0.68;
    if (speed < 0.3) last = walked - stride * 0.6;                   // the first step comes soon after setting off
    else if (walked - last > stride) { last = walked; s.step({ x, y, z, run: speed > 3 }); }
    music.step(dt, set);
    if ((wait -= dt) > 0) return; wait = 0.1;
    const ear = [x, eye, z], now = ctx.currentTime, w = windAt(ear); air.ears(ear, yaw); main.gain.setTargetAtTime(set.on ? 1 : 0, now, 0.15);
    { const near = camp && Math.hypot(camp[0] - x, camp[2] - z) < 7; beds.fire.set(near ? camp : FIRE, set.fire * (near ? 1.5 : 2.2 * burn)); } wind.gain.gain.setTargetAtTime(Math.min(1.6, w.gain * set.wind * blow), now, 0.35); wind.tone.frequency.setTargetAtTime(w.tone, now, 0.35);
    if (flows.length || beds.water) { let most = null, top = 0; for (const f of flows) { const g = air.heard(f.at, 1.8).gain * f.much; if (g > top) { top = g; most = f; } } if (most || beds.water) later('water', 6, 1.8).set(most?.at ?? null, most ? most.much * 0.81 * set.water : 0); }
    for (const f of far) if (beds[f.name] || air.heard(f.at, f.reach).gain * f.much > 0.004) later(f.name, f.long, f.reach).set(f.at, f.much * set.water);
    for (const one of talkers) one.move();
    if (pet.at || beds.purr) later('purr', 7.8, 0.8).set(pet.at, pet.loud * 0.74 * set.small);
  };
  s.state = () => ({ on: set.on, running: ctx?.state ?? 'waiting', fire: beds.fire?.gain.value, wind: wind?.gain.gain.value, water: beds.water?.gain.value ?? 0, purr: beds.purr?.gain.value ?? 0, far: Object.fromEntries(far.map(f => [f.name, beds[f.name]?.gain.value ?? 0])), room: air?.room ?? null, steps: foot, small: count, talkers: talkers.size, music: music.state(), failed: s.failed });
  return s;
}
