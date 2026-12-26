// Daisy 房間有哪些佈置，以及記住選了哪個。
// The ways Daisy's room can look, in the order the ribbons turn through them.
// The first one is what you get until you choose. Same exports as src/room/styles.js.
import { createLooks, withLight } from '../looks.js';

// 可以改：第一個是預設的佈置，把想要的移到最前面就好。id 要和檔名一樣。已經選過的人，瀏覽器記住的優先。
export const styles = [{ id: 'den', zh: '暗梅色房間' }, { id: 'boxbed', zh: '窗邊簾子床' }, { id: 'window', zh: '雙人窗邊座' }];
export const { chosen, choose, picture } = createLooks('daisy-room', styles, import.meta.url);
export const load = withLight(id => import(`./${id}.js`), id => import(`./${id}-light.js`), id => import(`./${id}-off.js`));

// Three ribbons hang just inside the door, on the right.
export const RIBBONS = { at: [4.5, 1.72, 0.13] };
// The spot just inside the door.
export const DOORWAY = { at: [4.6, 3, 2.2], facing: -1.72 };
