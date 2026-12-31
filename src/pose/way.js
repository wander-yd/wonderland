// 擺姿勢用新的擺法還是原來的：一個開關，記在瀏覽器裏。
// Which way of posing the house uses: the old one (src/pose/before/) or the new one (src/pose/). Off at first. The two share what is saved.
// Changing over takes a fresh start of the page: each way puts its own rows into the menu (src/places.js), and only the chosen one is loaded.
import { choice } from '../kept.js';

const kept = choice('pose-way', ['before', 'new'], 'before');
// What this visit was started with.
export const way = kept.now;

export function addWaySwitch(menu) {
  menu.add({ is: 'pose-way-reload', kind: 'button', zh: '重新打開網頁換過去', when: () => kept.now !== way, run: () => location.reload() });
  menu.add({ is: 'pose-way', kind: 'switch', zh: '新的擺法', get: () => kept.now === 'new', set: v => kept.choose(v ? 'new' : 'before') });
}
