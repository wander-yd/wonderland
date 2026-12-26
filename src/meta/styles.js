// Metachan 房間有哪些佈置，以及記住選了哪個。
// The ways Metachan's room can look, in the order the three rings turn through them.
// The first one is what you get until you choose.
import { createLooks, withLight } from '../looks.js';

// 可以改：第一個是預設的佈置，把想要的移到最前面就好。id 要和檔名一樣。已經選過的人，瀏覽器記住的優先。
export const styles = [{ id: 'halo', zh: '天光' }, { id: 'orbit', zh: '星軌' }, { id: 'maple', zh: '楓庭茶室' }];
export const { chosen, choose, picture } = createLooks('metachan-room', styles, import.meta.url);
export const load = withLight(id => import(`./${id}.js`), id => import(`./${id}-light.js`), id => import(`./${id}-off.js`));

// Three small rings hang just inside the door, on the north wall.
export const PICTURE = { at: [4.66, 1.52, 5.625], w: 0.54, h: 0.24 };
// The spot just inside the door that it was taken from.
export const DOORWAY = { at: [4.6, 3, 6.85], facing: -Math.PI / 2 };
