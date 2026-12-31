// 選了哪個時間和天氣，並讓天空、霧、雪和光跟着變。
// The time of day and the weather: what you chose, and everything that follows from it. The numbers are in times.js.
//
//   sky.time              the time of day it is now, by name, also by the clock
//   sky.now               { time, weather }, as chosen. time 'clock' goes by the clock of this device
//   sky.choose({ time })  changes one or both, and keeps them
//   sky.dress(name, group, part)  the daylight on shapes made by drawShapes. name: a file in light/
//   sky.feel(tracer, p, sum, dir, side) what the sky and the sun add to the light on someone who stands at p
//
// Daylight is worked out ahead of time too (tools/day.mjs), but how much of it there is, is one number for the whole house.
// So a change costs nothing but the first loading, and at dusk nothing is loaded at all.
import * as THREE from 'three';
import { TIMES, WEATHERS, USUAL, atHour, nameAt, mixed, between } from './times.js';
import { SUNS, unpack } from './sun.js';
import { daylight } from '../materials.js';
import { turn } from '../turns.js';
import { readData, write } from '../kept.js';

const SECONDS = 1.6;
const good = o => ({ time: o?.time === 'clock' || Object.hasOwn(TIMES, o?.time ?? '') ? o.time : USUAL.time, weather: Object.hasOwn(WEATHERS, o?.weather ?? '') ? o.weather : USUAL.weather });
export const recall = store => good(readData('sky', store));

const DUSK = TIMES.dusk.light, WAYS = Array.from({ length: 20 }, (_, i) => { const y = (i + 0.5) / 20, a = i * 2.39996, r = Math.sqrt(1 - y * y); return [r * Math.cos(a), y, r * Math.sin(a)]; });
let shown = mixed(TIMES[USUAL.time], WEATHERS[USUAL.weather]);
const plain = () => shown.light === DUSK || shown.light.every((v, i) => Math.abs(v - DUSK[i]) < 1e-4) && !shown.noon[0] && !shown.morning[0];
// side: which way that light leans, for each colour (src/around.js). It is asked for at dusk as well.
export function feel(tracer, p, sum, dir, side = null) {
  if (plain() && !side) return; const free = d => tracer.cast(p, d, 40, true).t >= 40, seen = WAYS.filter(free), much = 2.5 / WAYS.length, sun = (d, s) => side?.forEach((v, i) => { v.x += d[0] * s[i] * 0.5; v.y += d[1] * s[i] * 0.5; v.z += d[2] * s[i] * 0.5; });
  if (side) for (const d of seen) sun(d, shown.light.map(v => 2 * much * v)); if (plain()) return;
  const open = Math.min(1, much * seen.length), c = ['r', 'g', 'b'];                   // 2.5: what the walls hand on
  c.forEach((k, i) => { sum[k] = Math.max(0.02, sum[k] + open * (shown.light[i] - DUSK[i])); });
  if (dir) dir.y += open * shown.light[1];
  for (const n of ['morning', 'noon']) { const s = shown[n], d = SUNS[n]; if (s[0] < 0.01 || !free(d)) continue; c.forEach((k, i) => { sum[k] += s[i] * 0.5; }); if (dir) { dir.x += d[0] * s[1]; dir.y += d[1] * s[1]; dir.z += d[2] * s[1]; } sun(d, s); }
}

// night: which stars stand there (stars.js); without it the usual ones.
// forest: from drawForest. trees: from createTrees. changed(): the house looks different now. dim(k): how bright small things are with the lamps off.
export function createSky({ scene, blinds = null, forest, trees, wish = {}, quick = false, changed = () => {}, dim = () => {}, loud = () => {}, night = { level: v => { forest.air.stars.value = v; } } }) {
  const now = good({ ...recall(), ...Object.fromEntries(Object.entries(wish).filter(([, v]) => v)) }), dressed = new Map(); let from = null, to = null, share = 1, minute = 0, lit = false, asked = null, fallen = 0;
  const hour = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };
  const goal = () => mixed(now.time === 'clock' ? atHour(hour()) : TIMES[now.time], WEATHERS[now.weather]);
  const put = (u, v) => u.value.set(...v);
  function show() {
    const s = shown, f = forest.air;
    daylight.sky.value.set(...s.light.map((v, i) => v - DUSK[i])); put(daylight.morning, s.morning); put(daylight.noon, s.noon); put(daylight.pane, s.out);
    for (const k of ['low', 'mid', 'high', 'glow', 'way', 'disc', 'at']) put(f[k], s[k]); night.level(s.stars);
    scene.fog.color.setRGB(...s.haze); trees.haze(s.near, s.far); forest.tint(s.out);
    put(forest.snow.flake, s.flake); forest.snow.size.value = s.size; forest.fall(s.flakes);
  }
  // The daylight for shapes, fetched when it is first needed.
  async function wear(group, name, part) {
    const light = (await import(`./light/${name}.js`))[part], day = unpack(light); await turn(); let at = 0;
    for (const m of group.children) { const n = m.geometry?.attributes.light?.count; if (!n) continue; if (at + n > day.length / 4) break; m.geometry.setAttribute('day', new THREE.BufferAttribute(day.slice(at * 4, (at + n) * 4), 4, true)); at += n; }
    blinds?.add(group); if (at !== day.length / 4) console.warn('The daylight is out of date. Run "npm run bake".');
  }
  const load = () => asked ??= Promise.all([...dressed].map(([group, [name, part]]) => wear(group, name, part))).then(() => { lit = true; }).catch(e => { asked = null; throw e; });
  const needs = s => s.light.some((v, i) => Math.abs(v - DUSK[i]) > 1e-4) || s.noon[0] > 0 || s.morning[0] > 0;
  async function go(fast) {
    const want = goal(); if (needs(want) && !lit) await load().catch(e => console.warn('The daylight did not load:', e));
    if (fast || quick) { shown = want; share = 1; show(); dim(want.dim); loud(want.wind); changed(); return; }
    from = shown; to = want; share = 0; dim(want.dim); loud(want.wind);
  }
  return {
    now, go, get time() { return now.time === 'clock' ? nameAt(hour()) : now.time; },
    async dress(group, name, part) { dressed.set(group, [name, part]); if (asked) await asked.catch(() => {}); if (lit) await wear(group, name, part).catch(e => console.warn(e)); },
    undress(group) { dressed.delete(group); blinds?.drop(group); },
    async choose(o) { Object.assign(now, good({ ...now, ...o })); write('sky', now); await go(); },
    // outside: whether the camera is out in the open. Indoors the haze begins beyond the windows.
    update(dt, outside) {
      if (share < 1) { share = Math.min(1, share + dt / SECONDS); const k = share * share * (3 - 2 * share); shown = share === 1 ? to : between(from, to, k); show(); if (share === 1) changed(); }
      if (now.time === 'clock' && (minute += dt) > 60) { minute = 0; go(true); }
      trees.outside(outside); forest.snow.fall.value += dt * shown.fall; forest.snow.gust.value += dt * shown.gust; fallen += dt * shown.flakes / WEATHERS.snow.flakes * shown.fall;
    },
    get shown() { return shown; }, get fallen() { return fallen; },      // fallen: how much snow has come down since you came in, in seconds of 小雪
  };
}
