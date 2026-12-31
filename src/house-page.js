// 選單裏和房子有關的東西：時間、天氣、燈、裝飾，還有每個房間的佈置。
// What the menu has about the house itself: time and weather, each room's looks, lamps and decorations.
import { shape } from './land.js';
import { TIMES, WEATHERS } from './sky/times.js';
import { SKIES } from './sky/stars.js';
import { styles as decors } from './festive/styles.js';
import { styles as paints, painting } from './painted.js';

// decor(id): hangs something else up. paint(id): another style of the whole picture.
// again(): everything one can use back to how it was at first.
// snow: { any, clear() }: the snow outside smooth again, without balls, snowmen and tracks.
export function addHouse({ menu, sky, stars, snow, lamps, festive, rooms, decor, paint, again }) {
  const { list } = rooms, add = menu.add, named = r => r.short ?? r.zh; let shown = list[0], before = 'dusk';
  add({ is: 'time', kind: 'pick', zh: '時間', options: Object.entries(TIMES).map(([id, v]) => [id, v.zh]), get: () => sky.time, set: time => sky.choose({ time }) });
  add({ is: 'clock', kind: 'switch', zh: '跟著時鐘', get: () => sky.now.time === 'clock', set: on => { if (on) before = sky.now.time; return sky.choose({ time: on ? 'clock' : before }); } });
  add({ is: 'weather', kind: 'pick', zh: '天氣', options: Object.entries(WEATHERS).map(([id, v]) => [id, !shape.snowy && v.dry || v.zh]), get: () => sky.now.weather, set: weather => sky.choose({ weather }) });
  add({ is: 'stars', kind: 'pick', zh: '星空', options: SKIES, get: () => stars.now, set: id => stars.choose(id) });
  let sure = 0; const asked = () => performance.now() < sure;      // everything built out there is lost, so it takes a second press
  add({ is: 'snow-flat', kind: 'button', zh: '把雪地抹平', when: () => snow.any && !asked(), run: () => { sure = performance.now() + 6000; setTimeout(() => menu.refresh(), 6100); } });
  add({ is: 'snow-flat', kind: 'button', zh: '真的抹平？雪球、雪人和雪屋都會不見', when: () => snow.any && asked(), run: () => { sure = 0; snow.clear(); } });
  add({ is: 'lamps', kind: 'switch', zh: '全部的燈', short: '燈', icon: 'lamp', get: () => lamps.anyOn, set: on => lamps.all(on) });
  add({ is: 'room', kind: 'list', zh: '房間', options: () => list.map(r => [r.id, named(r)]), get: () => shown.id, set: id => { shown = list.find(r => r.id === id); } });
  for (const r of list) add({ is: 'room-look', kind: 'pictures', bare: true, zh: r.zh, when: () => shown === r, options: r.set.styles.map(s => ({ ...s, pic: r.set.picture(s.id) })), get: () => r.room.look.id, set: id => rooms.change(r, id) });
  add({ is: 'room-look', kind: 'button', zh: '去看看', when: () => rooms.here !== shown, run: () => rooms.goTo(shown) });
  add({ is: 'festive', kind: 'pick', zh: '裝飾', options: decors.map(d => [d.id, d.zh]), get: () => festive.now, set: decor });
  add({ is: 'again', kind: 'button', zh: '全部放回原位', run: again });
  add({ is: 'painted', kind: 'pick', zh: '畫風', options: paints.map(p => [p.id, p.zh]), get: () => painting.now, set: paint });
  // at(): which room the page is about. It starts with the one you are in.
  return { get room() { return shown.id; }, at(id) { shown = list.find(r => r.id === id) ?? shown; } };
}
// The switches by the doors, painted on boards: each picture is a look.
export const signs = (rooms, player, { within, box }) => () => rooms.list.filter(r => rooms.inside(r.id)).flatMap(r => r.room.tiles.filter(q => q.id !== r.room.look.id && within(player, q.at)).map(q => ({ id: r.id + q.id, zh: r.set.styles.find(s => s.id === q.id).zh, box: box(q.at, q.w, q.h, 0.04), flat: true, use: () => rooms.change(r, q.id) })));
