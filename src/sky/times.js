// 早上、白天、黃昏、晚上，和各種天氣的數字。改這裏不用重新烘焙。
// The times of day and the kinds of weather, as numbers. Change them here; nothing has to be baked again.
// Dusk with a little snow is how the house was made: its light is in the other baked files, and the rest is what is added or taken away.
import { SUNS } from './sun.js';

export const DUSK_SKY = [0.17, 0.26, 0.46];
// light: what the open sky gives. morning, noon: what the two places of the sun give (noon is also where the moon stands).
// low, mid, high: the sky from the horizon up. glow: near the horizon, towards way. disc: the sun or the moon itself, at `at`.
// out: how bright the trees and the snowman are beside dusk. haze: the colour of what is far away. dim: how bright small things are with the lamps off.
// 可以改：每個時間的顏色，[紅, 綠, 藍]。low、mid、high 是天空由低到高，light 是天空照進來的光，haze 是遠處霧的顏色。
export const TIMES = {
  morning: { zh: '早上', light: [0.46, 0.5, 0.66], morning: [2.5, 1.45, 0.75], noon: [0, 0, 0], low: [0.92, 0.66, 0.5], mid: [0.42, 0.52, 0.72], high: [0.13, 0.26, 0.52], glow: [0.9, 0.45, 0.16], way: [0.95, 0.32], disc: [6, 4.2, 2.4], at: SUNS.morning, out: [2.35, 1.75, 1.35], haze: [0.56, 0.49, 0.5], flake: [1.2, 1.12, 1.05], stars: 0, dim: 0.6 },
  day: { zh: '白天', light: [0.72, 0.84, 1.05], morning: [0, 0, 0], noon: [1.9, 1.7, 1.42], low: [0.72, 0.84, 1], mid: [0.3, 0.52, 0.88], high: [0.1, 0.27, 0.62], glow: [0.1, 0.1, 0.1], way: [-0.34, 0.94], disc: [9, 8.6, 8], at: SUNS.noon, out: [2.7, 2.2, 1.75], haze: [0.62, 0.74, 0.9], flake: [1.5, 1.4, 1.25], stars: 0, dim: 0.8 },
  dusk: { zh: '黃昏', light: DUSK_SKY, morning: [0, 0, 0], noon: [0, 0, 0], low: [0.36, 0.42, 0.54], mid: [0.12, 0.2, 0.38], high: [0.03, 0.07, 0.17], glow: [0.3, 0.132, 0.072], way: [-0.85, 0.53], disc: [0, 0, 0], at: [-0.8, 0.1, 0.5], out: [1, 1, 1], haze: [0.1095, 0.1714, 0.2831], flake: [1, 1, 1], stars: 0.7, dim: 0.22 },
  night: { zh: '晚上', light: [0.02, 0.035, 0.08], morning: [0, 0, 0], noon: [0.07, 0.1, 0.17], low: [0.022, 0.036, 0.075], mid: [0.008, 0.016, 0.042], high: [0.003, 0.006, 0.02], glow: [0, 0, 0], way: [-0.85, 0.53], disc: [1.5, 1.6, 1.7], at: SUNS.noon, out: [0.15, 0.17, 0.22], haze: [0.012, 0.02, 0.044], flake: [0.3, 0.32, 0.38], stars: 1, dim: 0.14 },
};
// sun: how much of it comes through. bright: how bright the sky still is. pale: how far the sky goes into the haze. near, far: where the haze begins and hides everything, in metres.
// flakes: the share of all the snow that falls. fall, gust: how fast it falls, and how far the wind carries it. size: how large the flakes are. wind: how loud it is. dry: its name in a season without snow, when only the clouds and the wind are left of it.
// 可以改：每種天氣。flakes 雪有多少（0 到 1），fall 落得多快，gust 風吹多遠，near、far 霧從幾公尺開始、到幾公尺完全看不見。
export const WEATHERS = {
  clear: { zh: '晴', sun: 1, bright: 1, pale: 0, near: 16, far: 62, flakes: 0, fall: 1, gust: 1, size: 1, wind: 0.6 },
  snow: { zh: '小雪', dry: '多雲', sun: 0.5, bright: 1, pale: 0, near: 16, far: 62, flakes: 0.2, fall: 1, gust: 1, size: 1, wind: 1 },
  storm: { zh: '大雪', dry: '風大', sun: 0.04, bright: 0.8, pale: 0.85, near: 3, far: 32, flakes: 1, fall: 2.3, gust: 14, size: 1.9, wind: 2.2 },
  fog: { zh: '霧', sun: 0.1, bright: 0.9, pale: 0.95, near: 1, far: 21, flakes: 0, fall: 1, gust: 1, size: 1, wind: 0.35 },
};
// 可以改：第一次來時的時間和天氣，用上面的英文名字。已經選過的人，瀏覽器記住的優先。
export const USUAL = { time: 'dusk', weather: 'snow' };

// The hours of the clock: which time of day it is from when to when. In between, one turns into the next.
// 可以改：選「跟着時鐘」時，幾點是什麼時間。兩個時刻之間會慢慢變過去。
const HOURS = [[0, 'night'], [6, 'night'], [7.5, 'morning'], [9, 'morning'], [11, 'day'], [14.5, 'day'], [16.5, 'dusk'], [17.75, 'dusk'], [19.25, 'night'], [24, 'night']];
export const between = (a, b, k) => Object.fromEntries(Object.entries(a).filter(([, v]) => typeof v !== 'string').map(([n, v]) => [n, Array.isArray(v) ? v.map((x, i) => x + (b[n][i] - x) * k) : v + (b[n] - v) * k]));
export function atHour(h) {
  const i = HOURS.findIndex(([x]) => x > h), [h0, a] = HOURS[i - 1], [h1, b] = HOURS[i], k = (h - h0) / (h1 - h0);
  return between(TIMES[a], TIMES[b], a === b ? 0 : k * k * (3 - 2 * k));
}
// The name of the time of day it is then.
export const nameAt = h => { const i = HOURS.findIndex(([x]) => x > h), [h0, a] = HOURS[i - 1], [h1, b] = HOURS[i]; return h - h0 < h1 - h ? a : b; };
// Everything the picture needs, for a time and a weather.
export function mixed(time, w) {
  const t = between(time, time, 0), sun = c => c.map(v => v * w.sun), sky = c => c.map(v => v * w.bright);
  Object.assign(t, { light: sky(t.light), morning: sun(t.morning), noon: sun(t.noon), disc: t.disc.map(v => v * w.sun ** 2), glow: t.glow.map(v => v * (1 - w.pale)), out: t.out.map(v => v * w.bright * (1 - 0.35 * (1 - w.sun) * Math.min(1, Math.max(0, t.out[0] - 1)))), haze: sky(t.haze), stars: t.stars * (1 - w.pale) });
  for (const k of ['low', 'mid', 'high']) t[k] = t[k].map((v, i) => v + (t.haze[i] - v) * w.pale);
  const { sun: _, bright, pale, zh, dry, ...rest } = w; return { ...t, ...rest };
}
