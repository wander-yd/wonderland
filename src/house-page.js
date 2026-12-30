// 選單「房間」那幾頁：時間、天氣、燈、裝飾，還有每個房間的佈置。
// The pages of the menu about the house itself: time and weather, each room's looks, lamps and decorations.
import { TIMES, WEATHERS } from './sky/times.js';
import { styles as decors } from './festive/styles.js';
import { styles as paints, painting } from './painted.js';

// decor(id): hangs something else up. paint(id): another style of the whole picture.
// again(): everything one can use back to how it was at first.
// snow: { any, clear() }: the snow outside smooth again, without balls, snowmen and tracks.
export function addHouse({ menu, sky, snow, lamps, festive, rooms, decor, paint, again }) {
  const { list } = rooms; menu.page('rooms', 'sky', '時間和天氣'); for (const r of list) menu.page('rooms', 'room-' + r.id, r.short ?? r.zh); menu.page('rooms', 'light', '燈和裝飾');
  menu.add({ tab: 'sky', kind: 'pick', zh: '時間', options: [...Object.entries(TIMES).map(([id, v]) => [id, v.zh]), ['clock', '跟著時鐘']], get: () => sky.now.time, set: time => sky.choose({ time }) });
  menu.add({ tab: 'sky', kind: 'pick', zh: '天氣', options: Object.entries(WEATHERS).map(([id, v]) => [id, v.zh]), get: () => sky.now.weather, set: weather => sky.choose({ weather }) });
  let sure = 0; const asked = () => performance.now() < sure;      // everything built out there is lost, so it takes a second press
  menu.add({ tab: 'sky', kind: 'button', zh: '把雪地抹平', when: () => snow.any && !asked(), run: () => { sure = performance.now() + 6000; menu.refresh(); setTimeout(() => menu.refresh(), 6100); } });
  menu.add({ tab: 'sky', kind: 'button', zh: '真的抹平？雪球、雪人和雪屋都會不見', when: () => snow.any && asked(), run: () => { sure = 0; snow.clear(); menu.refresh(); } });
  menu.add({ tab: 'light', kind: 'button', zh: '全部開燈', when: () => lamps.anyOff, run: () => lamps.all() });
  menu.add({ tab: 'light', kind: 'button', zh: '全部關燈', when: () => lamps.anyOn, run: () => lamps.all(false) });
  menu.add({ tab: 'light', kind: 'button', zh: '全部放回原位', run: again });
  menu.add({ tab: 'light', kind: 'pick', zh: '裝飾', options: decors.map(d => [d.id, d.zh]), get: () => festive.now, set: decor });
  menu.add({ tab: 'light', kind: 'pick', zh: '畫風', options: paints.map(p => [p.id, p.zh]), get: () => painting.now, set: paint });
  menu.add({ tab: 'light', kind: 'text', when: () => painting.brush, get: () => '整間屋子像用油畫筆畫的，火和燈旁邊有一點光暈。筆觸要幾秒才畫好。' });
  for (const r of list) menu.add({ tab: 'room-' + r.id, kind: 'pictures', bare: true, zh: r.zh, options: r.set.styles.map(s => ({ ...s, pic: r.set.picture(s.id) })), get: () => r.room.look.id, set: id => rooms.change(r, id), go: () => rooms.goTo(r) });
}
// The switches by the doors, painted on boards: each picture is a look.
export const signs = (rooms, player, { within, box }) => () => rooms.list.filter(r => rooms.inside(r.id)).flatMap(r => r.room.tiles.filter(q => q.id !== r.room.look.id && within(player, q.at)).map(q => ({ id: r.id + q.id, zh: r.set.styles.find(s => s.id === q.id).zh, box: box(q.at, q.w, q.h, 0.04), flat: true, use: () => rooms.change(r, q.id) })));
